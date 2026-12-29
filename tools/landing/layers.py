"""Cut the rooftop key art and portraits into the landing page's depth layers.

uv run --with opencv-python-headless --with pillow python tools/landing/layers.py

The outlines are in key-art pixels. GrabCut settles them onto the painted
edge. Nothing is repainted: every visible pixel comes from the original art.
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[2]
art = root / 'src/landing/art'
public = root / 'public/interface'
key = np.asarray(Image.open(art / 'horizon.webp').convert('RGB'))
H, W = key.shape[:2]

ada = [(0,0),(225,0),(290,20),(335,70),(365,120),(383,170),(389,230),(389,262),(412,290),(441,316),(448,335),
       (441,355),(418,372),(411,386),(424,403),(421,430),(411,445),(409,470),(391,490),(389,520),(378,547),(345,571),
       (300,573),(240,563),(200,556),(180,600),(160,650),(0,650)]
atlas = [(1672,0),(1350,0),(1320,70),(1300,130),(1285,190),(1274,235),(1282,280),(1268,330),(1249,370),(1250,395),
         (1272,411),(1306,416),(1306,445),(1312,470),(1329,490),(1332,515),(1356,535),(1364,580),(1385,612),(1430,624),
         (1480,614),(1530,592),(1560,600),(1600,650),(1672,650)]
person = [(797,628),(826,609),(850,612),(852,638),(866,660),(872,700),(873,728),(866,740),(868,770),(872,828),
          (854,828),(846,770),(840,745),(828,770),(821,828),(803,828),(810,770),(814,740),(803,728),(806,690),(812,655)]


def cut(outline, loose, tight, box, feather):
    solid = np.zeros((H, W), np.uint8)
    cv2.fillPoly(solid, [np.array(outline)], 1)
    disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    # Pad so the frame edge never counts as an outline.
    pad = np.pad(solid, 40, mode='edge')
    outer = cv2.dilate(pad, disc(loose))[40:-40, 40:-40]
    inner = cv2.erode(pad, disc(tight))[40:-40, 40:-40]
    mask = np.where(inner > 0, cv2.GC_FGD, np.where(outer > 0, cv2.GC_PR_BGD, cv2.GC_BGD)).astype(np.uint8)
    mask[(outer > 0) & (inner == 0) & (solid > 0)] = cv2.GC_PR_FGD
    cv2.setRNGSeed(7)
    cv2.grabCut(key[..., ::-1].copy(), mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    alpha = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.float32)
    alpha = cv2.GaussianBlur(alpha, (0, 0), feather)
    x0, y0, x1, y1 = box
    return alpha[y0:y1, x0:x1], key[y0:y1, x0:x1]


def save(name, rgb, alpha, quality=86):
    rgba = np.dstack([rgb, np.clip(alpha * 255, 0, 255).astype(np.uint8)])
    Image.fromarray(rgba, 'RGBA').save(art / name, quality=quality, alpha_quality=90, method=6)
    print(name, rgba.shape[1], rgba.shape[0], (art / name).stat().st_size)


for name, outline, box in [('left', ada, (0, 0, 460, 650)), ('right', atlas, (1236, 0, 1672, 650))]:
    alpha, rgb = cut(outline, 13, 9, box, 1.1)
    # The necks end in fog in the painting. Dissolve them the same way.
    rows = np.arange(box[1], box[3])[:, None]
    alpha = alpha * np.clip((645 - rows) / 90, 0, 1)
    save('face-' + name + '.webp', rgb, alpha)

# The distant operator is dark against a bright red sky, so key her by colour.
x0, y0, x1, y1 = 784, 596, 888, 836
solid = np.zeros((H, W), np.uint8)
cv2.fillPoly(solid, [np.array(person)], 1)
near = cv2.GaussianBlur(cv2.dilate(solid, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 2)
excess = key[..., 0].astype(np.float32) - key[..., 1:].max(axis=2)
feet = np.clip((832 - np.arange(H)[:, None]) / 5, 0, 1)
alpha = (near * feet * np.clip((84 - excess) / 40, 0, 1))[y0:y1, x0:x1]
rgb = key[y0:y1, x0:x1].copy()
rgb[..., 0] = np.minimum(rgb[..., 0], rgb[..., 1:].max(axis=2).astype(int) + 34)
save('person.webp', rgb, alpha, 92)

for name in ('ada', 'atlas', 'eve'):
    image = Image.open(public / (name + '.webp')).convert('RGBA')
    image = image.crop(image.getchannel('A').point(lambda a: 255 * (a > 6)).getbbox())
    image.save(art / ('head-' + name + '.webp'), quality=88, alpha_quality=90, method=6)
    print(name, image.size, (art / ('head-' + name + '.webp')).stat().st_size)
image = Image.open(public / 'operator.webp').convert('RGBA')
image = image.crop(image.getchannel('A').point(lambda a: 255 * (a > 6)).getbbox())
image.thumbnail((900, 1200))
image.save(art / 'operator.webp', quality=84, alpha_quality=90, method=6)
print('operator', image.size, (art / 'operator.webp').stat().st_size)
Image.open(art / 'dispatch.webp').convert('RGB').save(art / 'ring.webp', quality=74, method=6)
print('ring', (art / 'ring.webp').stat().st_size)
