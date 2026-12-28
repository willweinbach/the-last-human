#!/usr/bin/env python3
"""Rebuild the offline Kestrel review room from finished PNGs.

Run from any working directory with python3 gallery.py. The optional Pillow
dependency renders compact previews in memory. Original media are read-only.
"""
from pathlib import Path
from urllib.parse import quote
import base64
import io
import json
import os
import re
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]
FINAL = ROOT / '03 Photography'
ORIGINAL = ROOT / '04 Comparisons' / '01 Original'
OUTPUT = ROOT / 'Review.html'
SECTIONS = ('Incident', 'Approach', 'Campus', 'Details')
SHOT = re.compile(r'^(?:(?:\d+)[. -]+)?([A-Z]{1,3}\d{1,4})(?:[ _\-.]+(.*))?$', re.I)
try:
    from PIL import Image
except ImportError:
    Image = None


def png_info(p):
    """Read dimensions and reject renders whose final chunk has not landed."""
    with p.open('rb') as f:
        header = f.read(24)
        if len(header) < 24 or header[:8] != b'\x89PNG\r\n\x1a\n' or header[12:16] != b'IHDR':
            raise ValueError('incomplete PNG header')
        f.seek(-12, 2)
        if f.read(12) != b'\0\0\0\0IEND\xaeB\x60\x82':
            raise ValueError('incomplete PNG')
    width, height = struct.unpack('>II', header[16:24])
    if min(width, height) < 1:
        raise ValueError('invalid dimensions')
    return width, height


def relative(p):
    return quote(p.relative_to(ROOT).as_posix(), safe='/-._~')


def photo_files(base):
    for p in sorted(base.rglob('*'), key=lambda x: x.as_posix().casefold()):
        if p.suffix.lower() != '.png' or not p.is_file():
            continue
        if any(i.startswith('.') or i.casefold() in {'indices', 'thumbs', 'thumbnails'}
               for i in p.relative_to(base).parts):
            continue
        try:
            size = png_info(p)
        except (OSError, ValueError) as e:
            print('Waiting for', p.name, str(e), file=sys.stderr)
            continue
        shot = SHOT.fullmatch(p.stem)
        if not shot:
            print('Unrecognized frame name', p.name, file=sys.stderr)
            continue
        code, title = shot.groups()
        title = (title or code).strip().replace('_', ' ')
        yield p, code.upper(), title[0].upper() + title[1:], size


def section(p, code):
    group = p.relative_to(FINAL).parts[0].casefold()
    for n, key in enumerate(SECTIONS):
        if key.casefold() in group or group.startswith(f'0{n+1} ') or n == 2 and 'facility' in group:
            return key
    return SECTIONS[0 if code[0] in 'ABCD' else 1 if code[0] in 'ERS' else 2]


def metadata(base):
    shots = {}
    for path in base.rglob('render.jsonl'):
        for row in path.read_text(encoding='utf-8', errors='replace').splitlines():
            try:
                data = json.loads(row)
                if isinstance(data.get('name'), str):
                    shots[(path.parent, data['name'])] = data
            except (ValueError, AttributeError):
                continue
    return shots


def preview(p):
    if Image is None:
        return ''
    buf = io.BytesIO()
    with Image.open(p) as source:
        source.thumbnail((264, 154), Image.Resampling.LANCZOS, reducing_gap=2.5)
        im = source.convert('RGB')
        im.info.clear()
        im.save(buf, format='JPEG', quality=87, optimize=True, subsampling=0)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode('ascii')


def old_previews():
    if OUTPUT.is_file():
        try:
            raw = OUTPUT.read_text(encoding='utf-8').split('<script id="stills" type="application/json">', 1)[1]
            return {p['src']: p for p in json.loads(raw.split('</script>', 1)[0])}
        except (ValueError, IndexError, KeyError, OSError):
            pass
    return {}


def frames():
    originals = {}
    for p, key, _, size in photo_files(ORIGINAL):
        if key in originals:
            raise ValueError(f'Ambiguous original for {key}')
        originals[key] = (relative(p), size)
    meta = metadata(FINAL)
    old = {relative(pair[0] / (pair[1] + '.png')):Path(row['file']).stem for pair,row in metadata(ORIGINAL).items() if 'file' in row}
    cached = old_previews()
    seen = {}
    plates = []
    for p, key, title, size in photo_files(FINAL):
        doc = meta.get((p.parent, p.stem), {})
        before, dims = originals.get(key, ('', (0, 0)))
        src = relative(p)
        prior = cached.get(src, {})
        stamp = p.stat()
        token = f'v1-{stamp.st_size:x}-{stamp.st_mtime_ns:x}'
        icon = prior.get('preview', '') if prior.get('token') == token else ''
        if not icon:
            try:
                icon = preview(p)
            except OSError as e:
                print('Preview unavailable for', key, str(e), file=sys.stderr)
        seen[key] = seen.get(key, 0) + 1
        uid = key if seen[key] == 1 else f'{key}-{seen[key]}'
        lens, frame = doc.get('lens'), doc.get('frame')
        plates.append(dict(id=uid, key=key, name=title, group=section(p, key),
                           src=src, w=size[0], h=size[1], before=before, bw=dims[0], bh=dims[1],
                           lens=f'{lens:g}' if isinstance(lens, (int, float)) and lens > 0 else '',
                           frame=frame if isinstance(frame, int) else None,
                           stage=Path(doc.get('file','')).stem, prior=old.get(before,''),
                           token=token, preview=icon))
    details = ROOT / 'Work' / 'FinishDetails'
    captions = ('East roof gate', 'West roof gate', 'Glazed porcelain', 'Entry pull', 'Fan inlet', 'Bearing support', 'Fuse bank', 'Overhead cables')
    for i, caption in enumerate(captions, 1):
        paths = list(details.glob(f'{i:02d} *.png'))
        if not paths: continue
        p, = paths
        w, h = png_info(p)
        doc = json.loads(p.with_suffix('.json').read_text())
        assert doc['width'] == w and doc['name'] == p.stem
        key = f'M{i:02d}'
        stamp = p.stat()
        token = f'v1-{stamp.st_size:x}-{stamp.st_mtime_ns:x}'
        previous = cached.get(relative(p), {})
        icon = previous.get('preview') if previous.get('token') == token else ''
        plates.append(dict(id=key, key=key, name=caption, group='Details', src=relative(p),
                           w=w, h=h, before='', bw=0, bh=0, frame=None, lens=f"{doc['lens']:g}",
                           stage=doc['stage'], prior='', token=token, preview=icon or preview(p)))
    plates.sort(key=lambda a: (SECTIONS.index(a['group']), a['key'], a['src']))
    if not plates:
        raise RuntimeError('No completed photographic plates found. The previous review was preserved.')
    return plates


HTML = r'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
<title>Kestrel 07 · The Last Human</title>
<style>
:root{color-scheme:dark;--body:#101113;--ink:#f2f1ed;--secondary:#a4a7ac;--edge:#303135;--accent:#ff9966;--grey:#1c1e21;--space:clamp(16px,2.55vw,52px);--mono:ui-monospace,"SFMono-Regular",Consolas,"Liberation Mono",monospace;--ease:160ms ease}
*{box-sizing:border-box}
html,body{background:var(--body);color:var(--ink);margin:0;height:100%;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
button,a{display:inline-flex;align-items:center;justify-content:center;gap:.5em;color:inherit;font:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent}
button{background:none;border:0;padding:0;cursor:pointer}
[hidden]{display:none!important}
button:not(:disabled):hover,a:hover{color:white}
button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px;z-index:5}
:disabled{opacity:.35;cursor:default}
svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;flex:none}
.sr{position:absolute;width:1px;height:1px;margin:-1px;border:0;padding:0;clip-path:inset(50%);white-space:nowrap;overflow:hidden}
#room{height:100%;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;background:var(--body)}
header,.tools,.brand,.left,.right,.section,.captions,.group,.shot,.railfoot,.modes,.zoom,.status{display:flex;align-items:center}
header{justify-content:space-between;min-height:74px;padding:0 var(--space);gap:24px;border-bottom:1px solid var(--edge)}
.brand{gap:13px;flex-shrink:0}
.brand svg{color:var(--accent);width:34px;height:34px;fill:currentColor;stroke:none}
.brand strong{font-family:"Helvetica Neue",Arial,sans-serif;white-space:nowrap;font-size:15px;letter-spacing:.13em;font-weight:700}
.brand small{display:block;letter-spacing:.185em;color:var(--secondary);font:10.5px/1.4 var(--mono);letter-spacing:.14em;text-transform:uppercase;margin-top:2px}
.section{gap:clamp(15px,2.5vw,40px);align-self:stretch;justify-content:center}
.section button{position:relative;color:var(--secondary);font-size:14px;font-weight:500;height:100%;padding-inline:2px}
.section button[aria-current=true]{color:var(--ink)}
.section button[aria-current=true]:after{content:"";position:absolute;bottom:-1px;left:0;right:0;background:var(--accent);height:2px}
.section .number{font:11px var(--mono);color:#908f92}
.section button[aria-current=true] .number{color:var(--accent)}
.tools{gap:6px;justify-content:flex-end}
.square{color:#c4c7ca;border-radius:7px;min-width:36px;height:36px;transition:background var(--ease),color var(--ease)}
.square:hover,.square[aria-pressed=true]{background:#2b2d30}
.tools .square{width:38px;height:38px}
.pairsonly{gap:7px;color:#babcc0;font-size:13px;white-space:nowrap;min-height:35px;padding-inline:10px;border-radius:6px}
.pairsonly[aria-pressed=true]{background:#3d2b22;color:#ffb28b}
.pairsonly svg{width:16px;height:16px}
.tools:only-child{margin-left:auto}
.sep{height:19px;width:1px;background:#37383b;margin-inline:5px}
#stage{position:relative;isolation:isolate;overflow:hidden;background:#090a0b;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none}
#window{position:absolute;inset:0;overflow:hidden}
#screen{position:absolute;overflow:hidden;left:50%;top:50%;transform:translate(-50%,-50%);background:#111315;touch-action:manipulation}
#screen[data-zoom=true]{cursor:grab;touch-action:none}
#screen.dragging{cursor:grabbing}
#screen:not([data-zoom=true]){cursor:zoom-in;touch-action:pan-y pinch-zoom}
#view{position:absolute;top:0;left:0;pointer-events:none;transform-origin:0 0}
#view img{width:100%;height:100%;position:absolute;inset:0;display:block;object-fit:contain;pointer-events:none;background:#090a0b}
#view:not(.loaded) img{visibility:hidden}
#before{z-index:2}
#view[data-mode=final] #before,#view[data-mode=before] #after{display:none}
#split{position:absolute;inset:0;z-index:3;pointer-events:none;--division:50%}
#slider{appearance:none;-webkit-appearance:none;position:absolute;inset:0;width:100%;height:100%;z-index:4;cursor:ew-resize;opacity:0;margin:0;padding:0;pointer-events:auto;touch-action:none}
#slider::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;height:40px;width:1px}
#slider::-moz-range-thumb{width:1px;height:40px;border:0}
#screen[data-zoom=true] #slider{width:46px;left:var(--division);transform:translateX(-50%)}
#rule{position:absolute;height:100%;width:2px;left:var(--division);transform:translateX(-50%);background:#f7f6f0;box-shadow:0 0 8px #050505aa;display:flex;justify-content:center;align-items:center}
#handle{width:44px;height:44px;display:grid;place-items:center;flex-shrink:0;background:#f7f6f0;color:#191a1d;border-radius:100%;box-shadow:0 3px 12px #0007}
#handle svg{width:23px;height:23px;stroke-width:2}
#slider:focus-visible+#rule #handle{outline:3px solid var(--accent);outline-offset:2px}
#slider:active+#rule #handle{background:var(--accent)}
.tag{position:absolute;bottom:15px;display:block;color:#fff;background:#0d0f12d1;font:500 11px var(--mono);text-transform:uppercase;letter-spacing:.09em;border-radius:4px;padding:7px 10px}
.tag.is-before{left:16px}.tag.is-after{right:16px}
#message{position:absolute;inset:0;display:grid;place-content:center;pointer-events:none;color:#c6c9cb;font:12px/1.55 var(--mono);letter-spacing:.03em;text-align:center;padding:25px;background:#101113}
#message.loading:before{content:"";width:24px;height:24px;justify-self:center;margin-bottom:13px;animation:spin 1.2s infinite linear;border:1px solid #414247;border-top-color:var(--accent);border-radius:50%}
@keyframes spin{to{transform:rotate(360deg)}}
.captions{min-height:76px;border-top:1px solid var(--edge);padding:10px var(--space);gap:16px;justify-content:space-between}
.left{gap:16px;min-width:0;flex:1}
#shotcode{color:var(--accent);font:500 14px var(--mono);letter-spacing:.055em;min-width:3ch}
.shot{display:block;min-width:0;border-left:1px solid #3d3f43;padding-left:16px}
h1{font-size:clamp(17px,1.35vw,23px);font-weight:520;letter-spacing:-.023em;margin:0;line-height:1.24;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
#meta{font:11.5px/1.4 var(--mono);color:var(--secondary);margin-top:3px;white-space:nowrap;display:flex;gap:12px}
.right{gap:17px;flex-shrink:0}
.modes{padding:3px;background:#1a1c1f;border:1px solid #35363a;border-radius:8px;gap:2px}
.modes button{font-size:13px;border-radius:5px;min-height:29px;min-width:66px;padding:0 13px;font-weight:500;color:#bcbfc3;transition:background var(--ease),color var(--ease)}
.modes button svg{width:16px;height:16px}
.modes button[aria-pressed=true]{background:#383a3e;color:#fff;box-shadow:0 2px 3px #0002}
#compare[aria-pressed=true] svg{color:var(--accent)}
.zoom{gap:2px}
.zoom button svg{width:18px;height:18px}
#actual{width:53px;font:12px var(--mono);font-variant-numeric:tabular-nums}
#actual[aria-pressed=true]{color:var(--accent)}
.railfoot{border-top:1px solid var(--edge);padding-inline:var(--space);gap:20px;min-width:0}
#film{display:flex;align-items:center;gap:9px;flex:1;min-width:0;padding:16px 4px 15px;overflow:auto;overscroll-behavior-inline:contain;scroll-padding-inline:8px;scroll-snap-type:x proximity;scrollbar-width:thin;scrollbar-color:#424448 transparent}
#film::-webkit-scrollbar{height:4px}
#film::-webkit-scrollbar-thumb{background:#383a3e;border-radius:6px}
#film button{position:relative;flex:none;width:clamp(90px,8.2vw,137px);display:grid;gap:7px;text-align:left;justify-content:stretch;scroll-snap-align:start;color:#b4b6ba;border-radius:4px}
#film button[aria-current=true]{color:var(--accent)}
#film .thumb{display:block;height:auto;aspect-ratio:16/9;border-radius:3px;overflow:hidden;background:#26282b;position:relative}
#film img{width:100%;height:100%;object-fit:cover;display:block;opacity:.73;transition:opacity var(--ease)}
#film button:is(:hover,:focus-visible,[aria-current=true]) img{opacity:1}
#film button[aria-current=true] .thumb{outline:2px solid var(--accent);outline-offset:1px}
#film .num{font:11.5px/1.12 var(--mono);display:flex;align-items:center;gap:8px;letter-spacing:.04em}
#film svg{width:13px;height:13px;stroke-width:1.55}
#film .new{margin-left:21px}
#film .new:before{content:"";position:absolute;left:-16px;top:0;bottom:0;width:1px;background:var(--edge)}
.status{gap:6px;flex-shrink:0}
.status .square{background:#1a1c1e;border:1px solid #323437}
.status .square:hover{background:#2b2d30}
#count{font:12px var(--mono);font-variant-numeric:tabular-nums;white-space:nowrap;text-align:center;min-width:9ch;padding:0 .3em}
#count span{color:var(--secondary)}
dialog{max-width:min(90vw,420px);width:100%;border:1px solid #414245;background:#191b1e;color:var(--ink);border-radius:14px;padding:24px;box-shadow:0 18px 130px #000b}
dialog::backdrop{background:#060708ba;backdrop-filter:blur(4px)}
dialog .group{justify-content:space-between;margin-bottom:14px}
dialog h2{font-size:19px;margin:0;font-weight:540;letter-spacing:-.01em}
dl{margin:0}dl>div{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-top:1px solid var(--edge);font-size:13px}
dt{color:#d0d2d4}dd{display:flex;align-items:center;gap:5px;margin:0}
kbd{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 6px;font:12px var(--mono);border:1px solid #45464a;border-bottom-width:2px;background:#292b2e;border-radius:5px}
dialog p{font-size:13px;color:#b8babc;line-height:1.6;margin:14px 0 0}
@media(max-width:1000px){.section{gap:18px}.section .number,.wide,.tools .sep{display:none}.tools{gap:2px}.pairsonly{padding-inline:8px}.captions,.right{gap:10px}.status{gap:2px}.railfoot{gap:14px}}
@media(max-width:800px){.modes button{min-width:52px;padding-inline:9px}.right .sep,#minus,#plus{display:none}.right{gap:6px}.brand small{font-size:9px}.brand{gap:9px}.brand svg{width:28px;height:28px}.brand strong{font-size:13px}.section{gap:12px}header{gap:10px;min-height:63px}.tools .square{width:34px;min-width:34px}.tools{gap:3px}.left{gap:10px}.shot{padding-left:10px}#meta{font-size:11px;gap:8px}}
@media(max-width:670px){
 header{display:grid;grid-template-columns:1fr auto;padding:10px var(--space) 0;gap:7px 12px}
 .brand small{display:none}.brand svg{width:26px;height:26px}.brand strong{font-size:14px}
 .tools{grid-row:1;grid-column:2}.section{grid-column:1/3;justify-content:flex-start;gap:24px;height:38px}
 .section .number{display:block}.section button{font-size:13px}.tools .square{width:36px;height:36px}.pairsonly{padding-inline:9px}
 .captions{display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;gap:12px 8px;padding:14px var(--space)}
 .left{grid-column:1;grid-row:1}.right{display:contents}
 .modes{grid-column:1;grid-row:2;justify-self:start}.zoom{grid-column:2;grid-row:2;justify-self:end}.right>a{grid-column:2;grid-row:1;justify-self:end}
 #actual{width:46px}.zoom button{min-width:31px}.modes button{min-width:50px;font-size:12px;min-height:30px;padding-inline:8px}
 #minus,#plus{display:inline-flex}#meta{font-size:10.5px}#shotcode{font-size:12px}
 .railfoot{padding-inline:0;display:grid;grid-template-rows:auto auto;gap:0}
 #film{padding:13px var(--space) 11px;gap:10px}#film button{width:90px}
 .status{padding:0 var(--space) max(10px,env(safe-area-inset-bottom));justify-content:space-between}
 .status .square{min-width:58px;height:34px}#count{font-size:13px}
 #handle{width:36px;height:36px}.tag{font-size:10px;bottom:10px}.tag.is-before{left:10px}.tag.is-after{right:10px}
}
@media(max-width:366px){.section{gap:14px}.brand{gap:7px}.brand strong{font-size:12px}#minus,#plus{display:none}.captions{gap:9px 2px}.modes button{padding-inline:7px}.modes button svg{display:none}.tools #help{display:none}}
@media(max-height:800px) and (min-width:671px){header{min-height:57px}.captions{min-height:63px;padding-block:8px}#film{padding-block:12px 10px}#film button{width:clamp(83px,7vw,111px);gap:6px}}
@media(max-height:620px) and (orientation:landscape){.brand small,.railfoot #film,.tools .sep,.number,.wide,#meta,.right .sep,#minus,#plus{display:none!important}header{min-height:45px;padding-block:4px;display:flex;gap:10px}.brand svg{width:26px;height:26px}.section{gap:13px}.tools .square{height:34px}.captions{display:flex;min-height:51px;padding-block:6px}.right{display:flex}.captions h1{font-size:15px}.railfoot{position:absolute;bottom:0;right:var(--space);height:51px;border:0;padding:0}.status .square{height:31px;min-width:31px}.status{padding:0}.captions{padding-right:calc(var(--space) + 164px)}.status #count{font-size:11px}.modes button{padding-inline:9px;min-width:0;font-size:12px}.modes{padding:2px}}
@media(max-height:620px) and (orientation:landscape) and (max-width:720px){.captions .shot,.brand strong,.tools #help,.right>a,.section .number{display:none}header{padding-inline:10px}.section{height:36px;justify-content:center;gap:16px}.section button{font-size:12px}.captions{padding-left:10px;gap:5px}.captions #shotcode{font-size:12px}.railfoot{right:10px}}
@media(max-height:620px) and (orientation:landscape) and (max-width:500px){.left,#actual,.tools #expand{display:none}.modes button{font-size:11px;padding-inline:7px}.modes button svg{display:none}.captions{padding-right:135px}.status .square{min-width:28px}.status #count{min-width:7ch}.section{gap:10px}header{gap:3px}}
@media(max-width:340px) and (orientation:portrait) and (max-height:500px){.railfoot #film{display:none}.status{padding-top:8px}.brand{padding-block:5px}.captions{padding-block:8px}.section{height:31px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
#meta .edition{color:#c8b499}
@media(max-width:1080px){#meta .edition{display:none}.section .number{display:none}.section{gap:16px}.tools .wide{display:none}}
@media(max-width:795px) and (min-width:671px){header{gap:8px;padding-inline:14px}.section{gap:11px}.section button{font-size:13px}.tools #help{display:none}.tools{gap:0}}
@media(max-width:670px){.section{width:100%;justify-content:space-between;gap:5px}.section .number{display:none}.tools{gap:1px}}
@media(max-width:389px){.tools #help{display:none}.tools a.square{min-width:31px;width:31px}.section button{font-size:12px}.tools button.square{min-width:31px;width:31px}.pairsonly{padding-inline:6px}#meta{gap:6px}}
@media(max-width:590px) and (orientation:landscape) and (max-height:420px){.brand{display:none}.section{gap:7px}.section button{font-size:12px}.tools .square{min-width:30px;width:30px}.pairsonly{padding-inline:5px}}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute;width:0;height:0" aria-hidden="true">
  <defs>
    <symbol id="d-compare" viewBox="0 0 24 24"><path d="M12 2v20M9 5H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h5M15 5h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5"/><path fill="currentColor" stroke="none" d="M4 6h5v12H4z"/></symbol>
    <symbol id="d-panel" viewBox="0 0 24 24"><path d="M6 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2M18 5h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2M8.5 3.5h7v17h-7z"/></symbol>
    <symbol id="d-help" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5.7 9h.2m3.9 0h.2m3.9 0h.2m3.9 0h.2m-12.5 3h.2m3.9 0h.2m3.9 0h.2m3.9 0h.2m-10 3.5h7.6"/></symbol>
    <symbol id="d-expand" viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></symbol>
    <symbol id="d-contract" viewBox="0 0 24 24"><path d="M9 4v5H4m11-5v5h5m-5 11v-5h5m-11 5v-5H4"/></symbol>
    <symbol id="d-handle" viewBox="0 0 24 24"><path d="m8 7-5 5 5 5m8-10 5 5-5 5"/></symbol>
    <symbol id="d-prev" viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6"/></symbol>
    <symbol id="d-next" viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6"/></symbol>
    <symbol id="d-out" viewBox="0 0 24 24"><path d="M11 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6M14 4h6v6m0-6-10 10"/></symbol>
    <symbol id="d-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>
    <symbol id="d-plus" viewBox="0 0 24 24"><path d="M5 12h14m-7-7v14"/></symbol>
    <symbol id="d-x" viewBox="0 0 24 24"><path d="m5 5 14 14M5 19 19 5"/></symbol>
  </defs>
</svg>
<main id="room">
 <header>
    <div class="brand"><svg aria-hidden="true" viewBox="0 0 40 40"><path d="M3 4h7v32H3zM12 20 26 4h10L22 20l14 16H26z"/></svg><div><strong>KESTREL 07</strong><small>The Last Human</small></div></div>
    <nav id="sections" class="section" aria-label="Scenes"></nav>
    <div class="tools">
      <button id="pairs" class="pairsonly" aria-pressed="false" title="Only show frames with an original" aria-label="Only show comparison pairs"><svg aria-hidden="true"><use href="#d-compare"/></svg><span class="wide">Pairs only</span></button>
      <span class="sep"></span>
      <a class="square" href="Materials.html" title="Browse material samples" aria-label="Browse material samples"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12a9 5 0 0 0 18 0M12 3a5 9 0 0 0 0 18M12 3a5 9 0 0 1 0 18"/></svg></a>
      <button id="help" class="square" aria-haspopup="dialog" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><svg aria-hidden="true"><use href="#d-help"/></svg></button>
      <button id="expand" class="square" title="Full screen (F)" aria-label="Enter full screen" hidden><svg aria-hidden="true"><use href="#d-expand"/></svg></button>
    </div>
 </header>
 <section id="stage" aria-labelledby="shotname" aria-describedby="hint">
  <div id="window">
   <div id="screen" data-zoom="false">
    <div id="view" data-mode="final">
      <img id="after" draggable="false" decoding="async" alt="">
      <img id="before" draggable="false" decoding="async" alt="">
    </div>
    <div id="split" hidden>
      <input id="slider" aria-label="Amount of the original visible" aria-describedby="dragtip" type="range" min="0" max="1000" step="1" value="500">
      <div id="rule" aria-hidden="true"><span id="handle"><svg><use href="#d-handle"/></svg></span></div>
      <span id="ltag" class="tag is-before">Before</span><span id="rtag" class="tag is-after">After</span>
    </div>
   </div>
  </div>
  <div id="message" role="status" class="loading">Loading photograph</div>
  <div class="sr" id="hint">Double click the image or press Z to inspect pixels. Drag to pan a magnified image.</div>
  <div class="sr" id="dragtip">Drag the divider or use the arrow keys to reveal more or less of the original.</div>
  <div id="announce" class="sr" aria-live="polite" aria-atomic="true"></div>
 </section>
 <div class="captions">
    <div class="left">
      <span id="shotcode"></span>
      <div class="shot"><h1 id="shotname">Kestrel 07</h1><div id="meta"></div></div>
    </div>
    <div class="right">
      <div id="modes" class="modes" role="group" aria-label="Display" hidden>
        <button id="original" data-mode="before" aria-pressed="false" title="Show original (B)">Before</button>
        <button id="compare" data-mode="split" aria-pressed="false" title="Drag to compare (C)"><svg aria-hidden="true"><use href="#d-compare"/></svg>Compare</button>
        <button id="refined" data-mode="final" aria-pressed="true" title="Show final (A)">After</button>
      </div>
      <span class="sep" id="modesep"></span>
      <div class="zoom" role="group" aria-label="Image size">
        <button id="minus" class="square" title="Zoom out (−)" aria-label="Zoom out"><svg aria-hidden="true"><use href="#d-minus"/></svg></button>
        <button id="actual" class="square" title="Actual size (Z)" aria-label="View actual size" aria-pressed="false">1:1</button>
        <button id="plus" class="square" title="Zoom in (+)" aria-label="Zoom in"><svg aria-hidden="true"><use href="#d-plus"/></svg></button>
      </div>
      <a id="open" class="square" target="_blank" rel="noopener" title="Open full-resolution PNG" aria-label="Open full-resolution PNG in a new tab"><svg aria-hidden="true"><use href="#d-out"/></svg></a>
    </div>
 </div>
 <footer class="railfoot">
    <nav id="film" aria-label="Photographs"></nav>
    <div class="status">
      <button id="prev" class="square" title="Previous photograph (←)" aria-label="Previous photograph"><svg aria-hidden="true"><use href="#d-prev"/></svg></button>
      <div id="count"></div>
      <button id="next" class="square" title="Next photograph (→)" aria-label="Next photograph"><svg aria-hidden="true"><use href="#d-next"/></svg></button>
    </div>
 </footer>
</main>
<dialog id="shortcuts" aria-labelledby="shorttitle">
 <div class="group"><h2 id="shorttitle">Keyboard shortcuts</h2>
 <button class="square" id="close" autofocus aria-label="Close keyboard shortcuts"><svg aria-hidden="true"><use href="#d-x"/></svg></button></div>
 <dl>
  <div><dt>Previous or next frame</dt><dd><kbd>←</kbd><kbd>→</kbd></dd></div>
  <div><dt>Before or after</dt><dd><kbd>B</kbd><kbd>A</kbd></dd></div>
  <div><dt>Compare the pair</dt><dd><kbd>C</kbd></dd></div>
  <div><dt>Show only pairs</dt><dd><kbd>P</kbd></dd></div>
  <div><dt>Actual size or fit</dt><dd><kbd>Z</kbd></dd></div>
  <div><dt>Zoom out or in</dt><dd><kbd>−</kbd><kbd>+</kbd></dd></div>
  <div><dt>Pan while zoomed</dt><dd><kbd>Shift</kbd><kbd>Arrows</kbd></dd></div>
  <div id="fullhelp"><dt>Full screen</dt><dd><kbd>F</kbd></dd></div>
  <div><dt>Close or reset view</dt><dd><kbd>Esc</kbd></dd></div>
 </dl>
 <p>Drag the divider to compare a pair. Double-click for a closer look, then drag to pan. Use Tab to focus the divider and the arrow keys to move it.</p>
</dialog>
<noscript>This local gallery uses JavaScript. The original PNGs are in 04 Comparisons and the finished frames are in 03 Photography.</noscript>
<script id="stills" type="application/json">__PLATES__</script>
<script>
'use strict'
const $ = key => document.getElementById(key)
const all = JSON.parse($('stills').textContent)
const root=$('room'), film=$('film'), area=$('window'), screenBox=$('screen'), view=$('view')
const slider=$('slider'), split=$('split'), before=$('before'), after=$('after'), note=$('message')
const modes=Array.from($('modes').querySelectorAll('button'))
const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const px=n=>n+'px'
const two=n=>String(n).padStart(2,'0')
const assign=(el,txt)=>el.textContent=txt
const pressed=(button,value)=>button.setAttribute('aria-pressed',String(value))
const label=(el,title,tip=title)=>{el.setAttribute('aria-label',title);el.title=tip}
const sections=[...new Set(all.map(f=>f.group))]
let list=all, current, position=-1, preference='final', mode='final', busy=0
let fit=1, scale=1, dx=0, dy=0, W=0, H=0, tracking=null, loaded=false
let grab=false, pin=0
const viewport=()=>({w:area.clientWidth,h:area.clientHeight})
const active=()=>film.children[position]
const output=()=>mode==='before'?current.before:current.src
function nativeScale(){
 if(!current||!current.before||mode==='final')return 1
 return mode==='before'?current.bw/current.w:Math.max(1,current.bw/current.w)
}
const slideKey=()=>location.hash.slice(1).split('/')[0].toUpperCase()
function linkMode(){
 const attr=(location.hash.split('/')[1]||'').toLowerCase()
 return attr==='compare'||attr==='split'?'split':attr==='before'?'before':'final'
}
function writeHash(){
 const path='#'+current.id+(mode==='split'?'/compare':mode==='before'?'/before':'')
 if(location.hash===path)return
 try{history.replaceState(null,'',path)}
 catch{location.replace(path)}
}
const choose=(id,update=true)=>select(Math.max(0,list.findIndex(p=>p.id===id)),update)
const totalPairs=all.reduce((n,p)=>n+Boolean(p.before),0)
$('pairs').hidden=!totalPairs||totalPairs===all.length
$('pairs').nextElementSibling.hidden=$('pairs').hidden
$('pairs').title='Only show the '+totalPairs+' matched pairs (P)'
function drawFilm(){
 film.replaceChildren()
 $('sections').replaceChildren()
 for(const group of sections){
  const first=list.findIndex(p=>p.group===group)
  const button=document.createElement('button')
  button.dataset.group=group
  const num=document.createElement('span')
  num.className='number'
  num.setAttribute('aria-hidden','true')
  assign(num,two(sections.indexOf(group)+1))
  button.append(num,group)
  button.disabled=first<0
  button.onclick=()=>select(first)
  $('sections').append(button)
 }
 list.forEach((p,i)=>{
  const button=document.createElement('button')
  button.id='plate-'+p.id
  button.dataset.id=p.id
  if(i && list[i-1].group!==p.group)button.className='new'
  label(button,p.group+' · '+p.key+' · '+p.name+(p.before?' · Matched pair':''))
  const thumb=document.createElement('span')
  thumb.className='thumb'
  if(p.preview){
    const photo=document.createElement('img')
    photo.src=p.preview;photo.alt='';photo.draggable=false
    thumb.append(photo)
  }
  const number=document.createElement('span')
  number.className='num'
  assign(number,p.key)
  if(p.before) number.append($('compare').querySelector('svg').cloneNode(true))
  button.append(thumb,number)
  button.onclick=()=>select(i)
  film.append(button)
 })
 $('prev').disabled=$('next').disabled=list.length<2
}
function centerThumb(animated){
 const tile=active()
 if(!tile || film.clientWidth===0)return
 const a=tile.getBoundingClientRect(),b=film.getBoundingClientRect()
 const left=film.scrollLeft+a.left-b.left-(b.width-a.width)*.5
 film.scrollTo({left,behavior:animated&&!motion.matches?'smooth':'auto'})
}
function select(i,update=true){
 const changed=current&&current.id!==list[i].id
 const fromFilm=film.contains(document.activeElement)
 position=i
 current=list[i]
 swipe=null
 Array.from(film.children).forEach((button,n)=>{
  if(n===i)button.setAttribute('aria-current','true')
  else button.removeAttribute('aria-current')
  button.tabIndex=n===i?0:-1
 })
 if(fromFilm)active().focus({preventScroll:true})
 for(const button of $('sections').children){
  if(button.dataset.group===current.group)button.setAttribute('aria-current','true')
  else button.removeAttribute('aria-current')
 }
 centerThumb(Boolean(changed))
 assign($('count'),two(i+1)+' ')
 const total=document.createElement('span')
 assign(total,'/ '+two(list.length));$('count').append(total)
 $('count').setAttribute('aria-label','Frame '+(i+1)+' of '+list.length)
 assign($('shotcode'),current.key)
 assign($('shotname'),current.name)
 $('shotname').title=current.name
 document.title=current.key+' · '+current.name+' · Kestrel 07'
 $('modes').hidden=$('modesep').hidden=!current.before
 slider.value='500'
 tracking=null;grab=false
 fitToWindow()
 display(current.before?preference:'final',false,update)
}
function step(n){select((position+n+list.length)%list.length)}
function pairs(){
 if($('pairs').hidden)return
 const id=current.id
 list=list===all?all.filter(p=>p.before):all
 pressed($('pairs'),list!==all)
 drawFilm()
 choose(id)
}
function setMeta(){
 const info=$('meta')
 info.replaceChildren()
 const dimensions=mode==='before'?[current.bw,current.bh]:[current.w,current.h]
 const fields=[dimensions[0]+' × '+dimensions[1]]
 if(current.lens)fields.push(current.lens+' mm')
 if(current.frame!==null)fields.push('Frame '+current.frame)
 else if(current.group==='Details')fields.push('Studio')
 const source=mode==='before'?current.prior:current.stage
 info.title=mode==='split'?current.prior+' → '+current.stage:source
 if(source)fields.push(source)
 for(const text of fields){
  const part=document.createElement('span')
  if(text===source)part.className='edition'
  assign(part,text);info.append(part)
 }
}
function request(img,url,alt){
 img.alt=alt
 if(img.getAttribute('src')!==url)img.src=url
 if(img.decode)return img.decode()
 return new Promise((resolve,reject)=>{
   if(img.complete){img.naturalWidth?resolve():reject();return}
   img.onload=resolve;img.onerror=reject
 })
}
async function display(wanted,save=true,update=true){
 if(!current.before && wanted!=='final')return
 if(save)preference=wanted
 mode=wanted
 if(update)writeHash()
 if(scale>Math.max(fit,nativeScale()))zoom(nativeScale())
 const token=++busy
 const p=current
 const desc=p.group+' · '+p.key+' · '+p.name
 const detail=mode==='split'?'Comparing original and final':mode==='before'?'Original':'Final'
 const beforeOnly=mode==='before'
 setMeta()
 modes.forEach(button=>pressed(button,button.dataset.mode===mode))
 label($('open'),'Open '+(beforeOnly?'original':'final')+' PNG in a new tab')
 $('open').setAttribute('href',output())
 assign($('announce'),desc+' · '+detail)
 view.dataset.mode=mode
 split.hidden=true
 loaded=false
 for(const [img,url] of [[after,p.src],[before,p.before]]){
  if(img.getAttribute('src')!==url)img.removeAttribute('src')
 }
 view.classList.remove('loaded')
 note.className='loading';note.hidden=true
 const timer=setTimeout(()=>{
   if(token!==busy)return
   note.hidden=false
   assign(note,'Loading '+p.key)
 },130)
 const promises=[]
 if(mode!=='before')promises.push(request(after,p.src,p.name+', final render'))
 if(mode!=='final')promises.push(request(before,p.before,p.name+', original render'))
 try{
  await Promise.all(promises)
  if(token!==busy)return
  loaded=true
  view.classList.add('loaded')
  split.hidden=mode!=='split'
  note.hidden=true
  layout()
 }catch(e){
  if(token!==busy)return
  note.className='';note.hidden=false
  assign(note,'Could not load '+p.key+'. Keep Review.html beside the photography and comparison folders.')
 }finally{clearTimeout(timer)}
}
function divide(){
 const ratio=Number(slider.value)/1000
 split.style.setProperty('--division',ratio*100+'%')
 const cut=clamp((ratio*W-dx)/(current.w*scale),0,1)
 before.style.clipPath=mode==='split'?'inset(0 '+(1-cut)*100+'% 0 0)':'none'
 slider.setAttribute('aria-valuetext',Math.round(ratio*100)+'% before, '+Math.round((1-ratio)*100)+'% after')
 $('ltag').hidden=ratio*W<112
 $('rtag').hidden=(1-ratio)*W<112
}
function layout(){
 const size=viewport(),w=current.w*scale,h=current.h*scale
 const zoomed=scale>fit+.00001
 W=Math.min(size.w,w);H=Math.min(size.h,h)
 dx=clamp(dx,W-w,0);dy=clamp(dy,H-h,0)
 screenBox.style.width=px(W);screenBox.style.height=px(H)
 screenBox.dataset.zoom=String(zoomed)
 view.style.width=px(w);view.style.height=px(h)
 view.style.transform='translate('+px(dx)+','+px(dy)+')'
 divide()
 const full=scale>=nativeScale()-.00001
 const prompt=zoomed?'Fit to window':'View actual size'
 label($('actual'),prompt,prompt+' (Z) · '+Math.round(scale/nativeScale()*100)+'%')
 assign($('actual'),zoomed?'Fit':'1:1')
 pressed($('actual'),zoomed)
 $('minus').disabled=!zoomed
 $('plus').disabled=full
}
function fitToWindow(){
 const {w,h}=viewport()
 fit=Math.max(.00001,Math.min(w/current.w,h/current.h,1))
 scale=fit;dx=0;dy=0
 layout()
}
function zoom(absolute,x,y){
 const anchorX=(x??W/2)-dx,anchorY=(y??H/2)-dy
 const next=clamp(absolute,fit,Math.max(fit,nativeScale()))
 const {w,h}=viewport()
 const wide=Math.min(w,current.w*next),tall=Math.min(h,current.h*next)
 dx=(x===undefined?wide/2:x+(wide-W)/2)-anchorX*next/scale
 dy=(y===undefined?tall/2:y+(tall-H)/2)-anchorY*next/scale
 scale=next
 layout()
}
function toggleZoom(x,y){if(scale>fit+.00001)fitToWindow();else zoom(nativeScale(),x,y)}
function resize(){
 if(!current)return
 const wasFull=scale>fit+.00001
 const cx=(W/2-dx)/(scale*current.w),cy=(H/2-dy)/(scale*current.h)
 const oldScale=scale
 fitToWindow()
 if(wasFull){
  scale=Math.max(fit,oldScale)
  const {w,h}=viewport()
  dx=Math.min(w,current.w*scale)*.5-cx*current.w*scale
  dy=Math.min(h,current.h*scale)*.5-cy*current.h*scale
  layout()
 }
 centerThumb(false)
}
function moveDivider(e){
 const box=screenBox.getBoundingClientRect()
 slider.value=String(Math.round(1000*clamp((e.clientX-box.left)/box.width,0,1)))
 divide()
}
slider.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return
 e.preventDefault();e.stopPropagation()
 slider.setPointerCapture(e.pointerId)
 slider.focus({preventScroll:true})
 grab=true;moveDivider(e)
})
slider.addEventListener('pointermove',e=>{if(grab&&slider.hasPointerCapture(e.pointerId))moveDivider(e)})
slider.addEventListener('lostpointercapture',()=>{grab=false})
slider.addEventListener('pointerup',e=>{if(grab)moveDivider(e);grab=false})
slider.addEventListener('pointercancel',()=>{grab=false})
slider.addEventListener('input',divide)
slider.addEventListener('keydown',e=>{
 const map={ArrowUp:10,ArrowRight:10,ArrowLeft:-10,ArrowDown:-10,PageUp:100,PageDown:-100}
 if(map[e.key]===undefined)return
 e.preventDefault();e.stopPropagation()
 slider.value=String(Number(slider.value)+map[e.key]*(e.shiftKey?5:1));divide()
})
let swipe=null
screenBox.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||!loaded||mode==='split'||scale>fit+.00001||!e.isPrimary){swipe=null;return}
 swipe={x:e.clientX,y:e.clientY,id:e.pointerId,time:e.timeStamp}
})
screenBox.addEventListener('pointercancel',()=>{swipe=null})
screenBox.addEventListener('pointerup',e=>{
 if(!swipe||swipe.id!==e.pointerId)return
 const moveX=e.clientX-swipe.x,moveY=e.clientY-swipe.y,delay=e.timeStamp-swipe.time
 swipe=null
 if(Math.abs(moveX)>48&&Math.abs(moveX)>Math.abs(moveY)*2&&delay<850)step(moveX<0?1:-1)
})
screenBox.addEventListener('pointerdown',e=>{
 if(e.target===slider||!e.isPrimary||e.button!==0||scale<=fit+.00001)return
 screenBox.setPointerCapture(e.pointerId)
 screenBox.classList.add('dragging')
 tracking={id:e.pointerId,x:e.clientX,y:e.clientY,left:dx,top:dy}
})
screenBox.addEventListener('pointermove',e=>{
 if(!tracking||tracking.id!==e.pointerId)return
 dx=tracking.left+e.clientX-tracking.x;dy=tracking.top+e.clientY-tracking.y;layout()
})
screenBox.addEventListener('lostpointercapture',()=>{tracking=null;screenBox.classList.remove('dragging')})
screenBox.addEventListener('dblclick',e=>{
 if(!loaded)return
 const bounds=screenBox.getBoundingClientRect()
 toggleZoom(e.clientX-bounds.left,e.clientY-bounds.top)
})
$('stage').addEventListener('wheel',e=>{
 if(!loaded||e.ctrlKey||e.metaKey||!e.deltaY)return
 const box=screenBox.getBoundingClientRect()
 if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)return
 e.preventDefault()
 zoom(scale*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-120,120)*.003),e.clientX-box.left,e.clientY-box.top)
},{passive:false})
film.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||film.scrollWidth<=film.clientWidth)return
 e.preventDefault();film.scrollLeft+=e.deltaY*(e.deltaMode?16:1)
},{passive:false})
$('prev').onclick=()=>step(-1)
$('next').onclick=()=>step(1)
$('pairs').onclick=pairs
$('plus').onclick=()=>zoom(scale*1.6)
$('minus').onclick=()=>zoom(scale/1.6)
$('actual').onclick=()=>toggleZoom()
modes.forEach(button=>button.onclick=()=>display(button.dataset.mode))
const keyboard=$('shortcuts')
$('help').onclick=()=>keyboard.showModal()
$('close').onclick=()=>keyboard.close()
keyboard.addEventListener('click',e=>{
 const rect=keyboard.getBoundingClientRect()
 if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)keyboard.close()
})
const full=$('expand')
full.hidden=$('fullhelp').hidden=!document.fullscreenEnabled
full.onclick=async()=>{
 if(full.hidden)return
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch(e){full.hidden=$('fullhelp').hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
 const value=!!document.fullscreenElement
 full.querySelector('use').setAttribute('href',value?'#d-contract':'#d-expand')
 label(full,value?'Exit full screen':'Enter full screen','Full screen (F)')
 resize()
})
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||keyboard.open)return
 const key=e.key.toLowerCase()
 if(e.target===slider&&(key.startsWith('arrow')||['pageup','pagedown','home','end'].includes(key)))return
 if(e.shiftKey&&key.startsWith('arrow')&&scale>fit+.00001){
  e.preventDefault()
  dx+=({arrowleft:75,arrowright:-75})[key]||0
  dy+=({arrowup:75,arrowdown:-75})[key]||0
  layout();return
 }
 const actions={
  arrowleft:()=>step(-1), arrowright:()=>step(1), home:()=>select(0), end:()=>select(list.length-1),
  a:()=>display('final'),b:()=>display('before'),c:()=>display(mode==='split'?'final':'split'),
  p:pairs,'?':()=>keyboard.showModal(),z:()=>toggleZoom(),'0':fitToWindow,'1':()=>zoom(nativeScale()),
  '+':()=>zoom(scale*1.6),'=':()=>zoom(scale*1.6),'-':()=>zoom(scale/1.6),f:()=>full.click(),
  escape:()=>{if(scale>fit+.00001)fitToWindow();else if(mode!=='final')display('final')}
 }
 if(Object.prototype.hasOwnProperty.call(actions,key)){e.preventDefault();actions[key]()}
})
window.addEventListener('resize',()=>{cancelAnimationFrame(pin);pin=requestAnimationFrame(resize)})
window.addEventListener('hashchange',()=>{
 if(slideKey()===current.id&&linkMode()===mode)return
 preference=linkMode()
 if(list!==all&&!list.some(p=>p.id===slideKey())){list=all;pressed($('pairs'),false);drawFilm()}
 choose(slideKey(),false)
})
drawFilm()
preference=linkMode()
choose(slideKey(),false)
</script>
</body>
</html>
'''


def build():
    photos = frames()
    content = json.dumps(photos, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    OUTPUT.write_text(HTML.replace('__PLATES__', content), encoding='utf-8')
    print(OUTPUT.name, '·', len(photos), 'frames ·', sum(bool(p['before']) for p in photos), 'pairs')
    for name in SECTIONS:
        shots = [p for p in photos if p['group'] == name]
        if shots:
            print(name, len(shots), '·', ', '.join(p['key'] for p in shots if p['before']))


if __name__ == '__main__':
    local = ROOT.parent / '.local' / 'signal-studio' / 'bin' / 'python'
    if Image is None and local.is_file() and Path(sys.executable) != local and not os.getenv('GALLERY_RETRY'):
        os.execve(str(local), [str(local), str(Path(__file__).resolve())], dict(os.environ, GALLERY_RETRY='1'))
    build()
