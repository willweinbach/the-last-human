"""Light the two static camera angles and project the storm through the 3D cameras."""
import json
import math
from random import Random
import cv2
import numpy as np

from cut import RATE

SIZE = (2160, 4096, 3)
TOP = 158


def drops():
    # Use the depot's original seed, shutter streaks, west wind and fall rate.
    rng = Random(19531)
    for _ in range(16872):
        x, y, z = rng.uniform(-11.91, 7.04), rng.uniform(-17.9, -8.02), rng.uniform(-.4, 32.4)
        radius, length = rng.uniform(.0014, .00341), rng.uniform(.082, .161)
        warm = abs(x + z * 1.4/7.24) > 2.29
        strength = rng.choice([1., .46, 1.])
        yield x, y, z, radius, length, warm, strength


def rain(plate, xyz, camera, t, exposure):
    tail = xyz[:, :3] + np.array([1.4, .281, -7.24])*t
    head = tail + [.024, .01, 0]
    head[:, 2] -= xyz[:, 4]

    def project(points):
        clip = points @ camera[:, :3].T + camera[:, 3]
        depth = clip[:, 3]
        px = clip[:, :2] / np.maximum(.1, depth[:, None]) * [2048, -1080] + [2048, 1080]
        return px, depth

    p, distance = project(tail)
    q, _ = project(head)
    active = np.flatnonzero((distance > 1.5) & (distance < 6.4) & (head[:, 2] > .01)
                            & (p[:, 0] > -100) & (p[:, 0] < 4120)
                            & (q[:, 1] > TOP) & (p[:, 1] < 2160-TOP))
    layer = np.zeros_like(plate)
    for i in active:
        z = distance[i]
        r, _, warm, brightness = xyz[i, 3:]
        w = max(1, round(7200*r/z))
        intensity = .64 * brightness * (exposure*.5 + .5) * min(1., (z-1.5)/2)
        tint = (93, 79, 67) if warm else (64, 78, 99)
        colour = tuple(int(v*intensity) for v in tint)
        cv2.line(layer, tuple(np.rint(p[i]*16).astype(int)), tuple(np.rint(q[i]*16).astype(int)),
                 colour, w, cv2.LINE_AA, shift=4)
    # Lens spread on foreground droplets only. No filtering of the subject.
    cv2.GaussianBlur(layer, (9,9), 1.65, dst=layer)
    cv2.add(plate, layer, dst=plate)


def smooth(x):
    v = min(1., max(0., x))
    return v*v*(3.-2.*v)


def locked(work, name, count):
    depot = name == 'bay'
    root = 'bay' if depot else 'empty'
    a, b = [np.fromfile(work/'raw'/f'{root}-{light}.rgb', dtype=np.uint8).reshape(SIZE)
            for light in ['lit','shadow']]
    cv2.setNumThreads(3)
    if depot:
        cloud = np.array(list(drops()))
        camera = np.array(json.loads((work/'renders/bay-camera.json').read_text()))
    for i in range(count):
        if depot:
            # Fluorescent light stumbles as we cut from the ambulance at speed.
            weight = np.interp(i, [0, 3, 6, 8, 14, 26, 42, 52],
                               [1., .85, .21, .66, .88, .75, .24, .16])
            weight += .018*math.sin(i*1.7)
            fade = 1.
        else:
            # The cold window return recedes first. Let the practical lamp
            # linger through the last word and fade to a brief black interval.
            weight = (.86+.11*math.sin(i*.16))*(1.-smooth((i-9)/32))
            fade = 1.-smooth((i-37)/27)
        frame = cv2.addWeighted(a, weight*fade, b, (1.-weight)*fade, 0)
        if depot:
            rain(frame, cloud, camera, (i+15)/RATE, weight)
        frame[:TOP] = frame[-TOP:] = 0
        yield frame
