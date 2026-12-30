"""Check the finished files independently of the render and encode steps.

Confirm presentation time, sync, cut access, English text and sample levels.
Report the strongest motion within each shot to guide a visual review.
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
import pyloudnorm
import soundfile as sf

from production import CUT, HERE, ROOT, digest
from delivery import files
from screening import seconds

FPS, RATE, COUNT = 24, 48000, 720
FF = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-threads', '3', '-i']
STEMS = ['Air', 'Foley', 'Score', 'Speech']


def subtitles(vtt):
    rows = []
    for cue in vtt.strip().split('\n\n')[1:]:
        times, text = cue.split('\n', 1)
        a, b = times.split(' --> ')
        # WebVTT permits either MM:SS or HH:MM:SS clock notation.
        ms = [round(1000 * seconds(s if s.count(':') == 2 else '00:' + s)) for s in (a, b)]
        rows.append((ms, text.strip()))
    return rows


def packets(path, starts, count):
    info = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                                    '-show_packets', '-show_entries', 'packet=pts_time,duration_time,flags',
                                    '-of', 'json', path])
    frames = sorted(json.loads(info)['packets'], key=lambda pkt: float(pkt['pts_time']))
    assert len(frames) == count
    for i, pkt in enumerate(frames):
        assert abs(float(pkt['pts_time']) - i/FPS) < .00001, (path.name, i)
        assert abs(float(pkt['duration_time']) - 1/FPS) < .00001
    assert all('K' in frames[t]['flags'] for t in starts), path.name


def levels(film):
    mix = ROOT/'mix'/film
    master, rate = sf.read(mix/'print.wav')
    assert rate == RATE and master.shape == (COUNT * 2000, 2)
    summed = np.zeros_like(master)
    for name in STEMS:
        component, rate = sf.read(mix/(name+'.flac'))
        assert rate == RATE and component.shape == master.shape
        summed += component
    # Four stems and one print round independently at 24 bit.
    assert np.max(np.abs(summed - master)) <= 4 / 2**23
    loudness = pyloudnorm.Meter(RATE).integrated_loudness(master)
    peak = 20*np.log10(np.abs(master).max())
    assert -18 < loudness < -15 and peak < -1, (loudness, peak)
    print(f'{film}  {loudness:.2f} LUFS  {peak:.2f} dBFS   stems summed', flush=True)
    return master


def sound(path, original):
    data = subprocess.check_output([*FF, path, '-map', '0:a:0', '-f', 'f32le', '-'])
    decoded = np.frombuffer(data, '<f4').reshape(-1, 2)
    # AAC may return padding in the last codec frame.
    assert 0 <= len(decoded) - len(original) < 1024, path.name
    decoded = decoded[:len(original)]
    if path.suffix == '.mov':
        assert np.array_equal(original, decoded)
    peak = 20*np.log10(np.abs(decoded).max())
    assert peak < 0
    # Check each channel at zero lag, including beginnings and ends.
    correlation = min(np.corrcoef(a, b)[0, 1] for a, b in zip(decoded.T, original.T))
    assert correlation > .98, (path.name, correlation)
    return correlation, peak


def picture(path, count):
    # The camera aperture stays 20:9 across the three different containers.
    # Compare the central 320 x 144 in full-range luma at presentation time.
    graph = 'scale=320:170:flags=area+accurate_rnd:in_range=tv:out_range=full,format=gray,crop=320:144'
    reduced = subprocess.check_output([*FF, path, '-map', '0:v:0', '-filter_threads', '2',
                                       '-vf', graph, '-f', 'rawvideo', '-'])
    return np.frombuffer(reduced, np.uint8).reshape(count, 144, 320)


def motion(film, pixels):
    i = 0
    for shot, _, source, length in CUT[film]:
        if i >= len(pixels):
            break
        seq = pixels[i:i+length].astype('f')
        delta = np.abs(np.diff(seq, axis=0)).mean(axis=(1, 2))
        if len(delta):
            largest = delta.argmax() + 1
            print(f'{shot:16}  {i:>3}   Y {seq.mean():5.1f}   motion {np.median(delta):4.2f}'
                  f'   max {delta.max():4.2f} at {source+largest:04}')
        i += length
    if len(pixels) == COUNT:
        # A brief fade up and a final fade down are intentional.
        black = np.flatnonzero(pixels.max(axis=(1, 2)) < 10)
        assert all(t < 6 or t >= COUNT - 14 for t in black), black.tolist()
        assert pixels[-1].max() < 4


def review(film, folder):
    record = json.loads((folder/(film+'.json')).read_text())
    assert record['frames'] == COUNT and record['fps'] == FPS
    assert digest(ROOT/'mix'/film/'print.wav') == record['stereo']
    starts = list(np.cumsum([0]+[row[3] for row in CUT[film]][:-1]))
    assert starts == record['cuts']
    for name, sha in record['prints'].items():
        assert digest(folder/name) == sha
    for name, sha in record['finishing'].items():
        assert digest(HERE/name) == sha
    speech = levels(film)
    reference = None
    names = files(film)
    for name in (names.master, names.screen, names.game, names.hd):
        path = folder/name
        packets(path, starts, COUNT)
        agreement, peak = sound(path, speech)
        pixels = picture(path, COUNT)
        if reference is None:
            reference = pixels.astype('i2')
            motion(film, pixels)
        diff = np.abs(reference - pixels).mean(axis=(1, 2))
        print(f'{name:22}  audio correlation {agreement:.5f}  peak {peak:.2f} dBFS'
              f'   frame error {diff.mean():.3f}  max {diff.max():.3f}', flush=True)
        assert diff.mean() < 2.0 and diff.max() < 6, (path.name, diff.argmax())
    subs = subprocess.check_output([*FF, folder/names.screen, '-map', '0:s:0',
                                    '-f', 'webvtt', '-']).decode()
    timed = subtitles((HERE/(film+'.vtt')).read_text())
    assert timed == subtitles(subs) == subtitles((folder/(film+'.vtt')).read_text())
    print(f'Checked {len(timed)} English cues, {len(starts)} cuts and four prints of {film}', flush=True)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('titles', nargs='+', choices=list(CUT))
    p.add_argument('--folder', type=Path, default=ROOT/'Films')
    args = p.parse_args()
    for title in args.titles:
        review(title, args.folder)
