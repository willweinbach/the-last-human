"""Remix the four existing stem prints against the 75 s picture, at 48 kHz."""
from pathlib import Path
import sys

import numpy as np
import pyloudnorm
from scipy import ndimage, signal
import soundfile as sf

from cut import LENGTH, LIFTS, RATE, SIGNAL, SOURCE

SR = 48000
F = SR // RATE
N = F * LENGTH
assert F * RATE == SR


def stem(name):
    bus, rate = sf.read(SIGNAL / 'sound' / f'{name}.flac', dtype='float32')
    assert rate == SR and bus.shape == (F * SOURCE['frames'], 2)
    return bus


def gain(db):
    return np.power(10., np.asarray(db) * .05)


def ride(x, points):
    time, levels = zip(*points)
    db = np.interp(np.arange(N), np.array(time)*F, levels).astype('float32')
    x *= gain(db)[:, None]


def lay(bus, roll, start, end, src, db=0, attack=.008, release=.012):
    """Edge ramps are inside the clip. Preserve the position of the attack."""
    x = roll[round(src*F):round((src+end-start)*F)].copy()
    up, down = round(attack*SR), round(release*SR)
    assert up+down <= len(x)
    if up:
        x[:up] *= np.sin(np.linspace(0, np.pi/2, up))[:, None]
    if down:
        x[-down:] *= np.cos(np.linspace(0, np.pi/2, down))[:, None]
    bus[round(start*F):round(end*F)] += x*gain(db)


def dialogue():
    voice = stem('Dialogue')
    out = np.zeros((N, 2), 'float32')
    pos = prev = 0
    for a, b in LIFTS:
        stop = pos + a-prev
        lay(out, voice, pos, stop, prev)
        pos, prev = stop, b
    assert pos == LENGTH
    return out


def bridge(roll, splices):
    """(out frame, source offset, transition radius in frames)."""
    out = np.zeros((N, 2), 'float32')
    for (a, slip, l), (b, _, r) in zip(splices, splices[1:]+[(LENGTH, 0, 0)]):
        lay(out, roll, a-l, b+r, a-l+slip, attack=2*l/RATE, release=2*r/RATE)
    return out


def music():
    # Carry the original note across the dropped call. The next downbeat
    # and the silence before Eve's question stay locked to the final reels.
    out = bridge(stem('Score'), [(0, 0, 0), (77, 180, 5), (479, 194, 4),
                                 (788, 234, 5), (870, 282, 5)])
    ride(out, [(0, 0), (65, .3), (86, 1.6), (292, 1.1), (340, 2.4),
               (371, .6), (477, 1.3), (553, 2), (628, 1), (670, 1.8),
               (686, -1), (757, 0), (827, -.6), (901, -1), (953, -5),
               (1012, -13), (1038, 2.6), (1072, 1.2), (1270, .8),
               (1392, 1), (1515, 1.7), (1576, 2.4), (1608, 1.8),
               (1729, 0), (1734, 2.6), (1766, 2), (1785, 0), (1796, -48)])
    return out


def effects():
    fx = stem('Foley')
    out = np.zeros((N, 2), 'float32')
    # Rain and engine carry into the lab. Connector closes on frame 140.
    lay(out, fx, 0, 94, 0, 1.7, .005, .46)
    lay(out, fx, 78, 128, 149, 2, .24, .13)
    lay(out, fx, 117, 162, 216, 2.4, .13, .21)
    lay(out, fx, 143, 193, 276, 3, .07, .25)
    lay(out, fx, 190, 256, 393, 2.8, .09, .19)
    lay(out, fx, 251, 311, 464, 2.6, .1, .19)
    lay(out, fx, 299, 333, 236, -.2, .04, .21)
    lay(out, fx, 321, 342, 499, .6, .015, .20)
    # Three rising breaker contacts under the births. Bring the same
    # low end back under their votes without masking consonants.
    low = signal.sosfilt(signal.butter(3, 175, fs=SR, output='sos'), fx, axis=0)
    lay(out, fx, 68, 87, 87, -.4, .31, .12)
    for i, frame in enumerate([85, 146, 192]):
        lay(out, fx, frame-1, frame+10, 1338+18*i, -2+i*1.3, .007, .14)
        lay(out, low, frame-2, frame+16, 2014, -4+i, .02, .28)
    for i, frame in enumerate([351, 423, 487]):
        lay(out, low, frame-2, frame+22, 2014, -2+i, .01, .4)
    # Two short transmission artifacts just before relay failure.
    for frame in [344, 348, 800, 802]:
        lay(out, fx, frame, frame+1.6, 1667, -3 if frame < 750 else -8, .001, .029)
    # Low pressure before the three voices, then all tower relays and
    # the impact of June's phone use their original synchronous production FX.
    lay(out, fx, 338, 466, 518, 3.1, .06, .1)
    lay(out, fx, 468, 558, 656, 3, .11, .11)
    lay(out, fx, 558, 726, 752, 2.3)
    lay(out, fx, 755, 818, 996, 2.8)
    lay(out, fx, 819, 875, 1083, 3.8)
    # Glimpse of the rescue that never left. Cut the engine on the garage.
    lay(out, fx, 887, 902, 93, 1.4, .085, .014)
    lay(out, fx, 901, 922, 239, -7, .005, .51)
    lay(out, fx, 1038, 1605, 1320, 2.2)
    # Small mechanical contacts over three match cuts. End on a breath.
    for i, src in enumerate([1746, 1767, 1788]):
        lay(out, fx, 1577+i*10, 1586+i*10, src-1, 1.5, .006, .09)
    lay(out, fx, 1608, 1728, 1890, .2)
    lay(out, fx, 1733, 1796, 2015, 2.8, .003, .16)
    return out


def mix(path):
    room = bridge(stem('Ambience'), [(0, 0, 0), (85, 120, 6), (260, 180, 7),
                  (478, 194, 5), (810, 264, 4), (910, 282, 5)])
    ride(room, [(0, 0), (887, 0), (903, -3), (978, -2), (1019, -50), (1038, 0)])
    master = dialogue() + music() + room + effects()
    # Use the full-length mix's stereo-linked limiter and leave AAC headroom.
    meter = pyloudnorm.Meter(SR)
    master *= gain(-16.5 - meter.integrated_loudness(master))
    peaks = ndimage.maximum_filter1d(abs(master).max(axis=1), int(.085*SR), origin=int(.035*SR))
    reduction = np.minimum(1., gain(-1.9)/np.maximum(.00001, peaks))
    master *= ndimage.uniform_filter1d(reduction, int(.008*SR))[:, None]
    master[-8000:] = 0
    level = meter.integrated_loudness(master)
    peak = 20*np.log10(abs(master).max())
    print(f'{len(master)} samples, {level:.2f} LUFS, {peak:.2f} dBFS')
    assert -17 < level < -16 and peak < -1 and np.isfinite(master).all()
    sf.write(path, master, SR, subtype='PCM_24')


if __name__ == '__main__':
    mix(Path(sys.argv[1]))
