"""Print Dispatch from RGB camera plates. Use a 24,000 tick clock across reels."""
from pathlib import Path
import subprocess
import sys
import numpy as np
from cut import picture, SOURCE, RATE, LENGTH

# Assemble as closed reels to avoid retranscoding when a camera changes.
REELS = [(0, 769), (769, 819), (819, 1039), (1039, LENGTH)]
FIRST = {s['name']: s['first'] for s in SOURCE['shots']}
FIRST['june-call'] = 48
SHAPE = (2160, 4096, 3)
BYTES = 2160 * 4096 * 3
COLOUR = ('scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,'
          'format=yuv420p,setsar=1,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709')
# Brief horizontal slips on relay contacts. Keep every pixel outside these
# scan lines, including the 1.90:1 container's subtitle space, untouched.
FAULTS = {344: 1, 348: 3, 349: 1, 800: 1, 802: 2, 803: 1,
          842: 2, 1578: 2, 1588: 2, 1598: 2, 1606: 3, 1607: 1}


def interference(frame, number):
    power = FAULTS[number]
    rng = np.random.default_rng(number)
    for i in range(4 + power):
        y = rng.integers(168, 1892)
        strip = frame[y:y+rng.integers(7, 65)]
        shift = power * rng.choice([-1, 1]) * rng.integers(6, 29)
        for channel, fringe in enumerate([-5, 0, 6]):
            strip[:, :, channel] = np.roll(strip[:, :, channel], shift + power*fringe, axis=1)


def footage(work, shot):
    name = shot['name']
    count = shot['count']
    if name == 'black':
        yield from [bytes(BYTES)]*count
        return
    if shot.get('lighting'):
        from weather import locked
        yield from locked(work, name, count)
        return
    with (work/'raw'/f'{name}.rgb').open('rb') as reader:
        reader.seek((shot['first'] - FIRST[name]) * BYTES)
        for i in range(shot['start'], shot['start']+count):
            data = reader.read(BYTES)
            assert len(data) == BYTES, (name, i)
            if i in FAULTS:
                data = np.frombuffer(data, 'u1').reshape(SHAPE).copy()
                interference(data, i)
            yield data


def encode(work, begin, stop):
    shots = [s for s in picture() if begin <= s['start'] < stop]
    assert shots[0]['start'] == begin and sum(s['count'] for s in shots) == stop-begin
    keys = ','.join(f"{(s['start']-begin)/RATE:.9f}" for s in shots)
    target = work/'stage'/f'r{begin}.mp4'
    pending = target.with_suffix('.next.mp4')
    flags = ['ffmpeg', '-v', 'error', '-nostdin', '-xerror', '-y', '-threads', '2', '-f', 'rawvideo',
             '-pixel_format', 'rgb24', '-video_size', '4096x2160', '-framerate', str(RATE), '-i', 'pipe:0',
             '-filter_threads', '4', '-vf', COLOUR, '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '5.1',
             '-crf', '14', '-preset', 'slow', '-tune', 'film', '-threads', '10', '-g', '24',
             '-maxrate', '120M', '-bufsize', '160M', '-x264-params', 'open-gop=0:ref=3:b-adapt=0',
             '-force_key_frames', keys, '-movie_timescale', '24000', '-video_track_timescale', '24000',
             '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
             '-movflags', '+faststart', pending]
    with subprocess.Popen(flags, stdin=subprocess.PIPE) as ff:
        for s in shots:
            print(s['start'], s['name'], s['count'], flush=True)
            for data in footage(work, s):
                assert ff.stdin.write(data) == BYTES
    if ff.returncode:
        raise RuntimeError(f'Encoding failed on reel {begin}')
    pending.replace(target)


def combine(work):
    stage = work/'stage'
    sequence = stage/'reels.ffconcat'
    sequence.write_text('ffconcat version 1.0\n'+''.join(
        f'file r{a}.mp4\nduration {(b-a)/RATE:.9f}\n' for a,b in REELS))
    target = stage/'Dispatch.mp4'
    temp = target.with_suffix('.next.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-y', '-f', 'concat', '-safe', '1',
        '-i', sequence, '-i', work/'mix/Dispatch.wav', '-map', '0:v', '-map', '1:a',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movie_timescale', '24000',
        '-video_track_timescale', '24000', '-metadata', 'title=The Last Human',
        '-metadata:s:a:0', 'language=eng', '-movflags', '+faststart', temp], check=True)
    temp.replace(target)


if __name__ == '__main__':
    workspace = Path(sys.argv[1])
    (workspace/'stage').mkdir(exist_ok=True)
    for start, end in REELS:
        if not sys.argv[2:] or str(start) in sys.argv[2:]:
            encode(workspace, start, end)
    if not sys.argv[2:] or 'combine' in sys.argv[2:]:
        combine(workspace)
