#!/usr/bin/env python3
"""Build the offline shader contact viewer from complete sample_glaze.py runs.

No image processing is performed. The HTML holds the CSV index, and selects
120 by 120 pixel regions from the paired PNG sheets at display time.
"""
import ast
import csv
import json
import re
import struct
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / 'Work' / 'Materials'
OUTPUT = ROOT / 'Materials.html'
ROLES = ('Incident', 'Approach', 'Campus')
STAGE = re.compile(r'^(Incident|Approach|Campus) v(\d+)$')
COLS, ROWS, CELL = 13, 10, 120
PER_PAGE = COLS * ROWS


def relative(path):
    return quote(path.relative_to(ROOT).as_posix(), safe='/-._~')


def sheet(path):
    with path.open('rb') as source:
        head = source.read(24)
        if head[:8] != b'\x89PNG\r\n\x1a\n' or head[12:16] != b'IHDR':
            raise ValueError(f'{path.name} has an incomplete header')
        if len(head) < 24 or struct.unpack('>II', head[16:24]) != (COLS*CELL, ROWS*CELL):
            raise ValueError(f'{path.name} has unexpected dimensions')
        source.seek(-12, 2)
        if source.read() != b'\0\0\0\0IEND\xaeB\x60\x82':
            raise ValueError(f'{path.name} is still rendering')
    return relative(path)


def read_stage(path, role):
    label = path.stem
    # The source writes its CSV again after each pair. A full page on disk
    # need not mean the entire shader set has been sampled.
    log = path.with_name(label.replace(' ', '_') + '.log')
    report = log.read_text(encoding='utf-8', errors='replace') if log.is_file() else ''
    starts = re.findall(r'^MATERIALS\s+' + re.escape(label) + r'\s+(\d+)\s*$', report, re.M)
    finished = re.findall(r'^MATERIAL REVIEW\s+(\d+)\s*$', report, re.M)
    expected = int((starts or finished)[-1]) if starts or finished else None
    with path.open(encoding='utf-8-sig', newline='') as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise ValueError('empty inventory')
    if expected is not None and len(rows) != expected:
        raise ValueError(f'{len(rows)} of {expected} materials')
    if expected is None and len(rows) % PER_PAGE == 0:
        raise ValueError('full last sheet without a completion count')
    if finished and int(finished[-1]) != len(rows):
        raise ValueError('the completion count does not match')
    data = []
    pages = []
    for i, row in enumerate(rows):
        page, slot = divmod(i, PER_PAGE)
        y, x = divmod(slot, COLS)
        if row['stage'] != label or (int(row['page']), int(row['row']), int(row['column'])) != (page+1, y+1, x+1):
            raise ValueError(f'noncontiguous record {i+1}')
        if slot == 0:
            pages.append([sheet(LAB / f'{label} {page+1:02d} {angle}.png') for angle in ('North', 'Grazing')])
        item = [row['name']]
        if not item[0].strip():
            raise ValueError(f'empty material name at {i+1}')
        if row['attribute_source']:
            values = ast.literal_eval(row['signals'] or '[]')
            if len(values) != 2 or any(len(v) != 4 for v in values):
                raise ValueError(f'incomplete attribute data at {i+1}')
            item += [row['attribute_source'], int(row['face']), values]
        data.append(item)
    return dict(role=role, stage=label, pages=pages, csv=relative(path), data=data)


def review():
    candidates = {role: [] for role in ROLES}
    for csv_path in LAB.glob('*.csv'):
        match = STAGE.fullmatch(csv_path.stem)
        if match:
            candidates[match[1]].append((int(match[2]), csv_path))
    result = []
    for role, runs in candidates.items():
        for _, path in sorted(runs, reverse=True):
            try:
                source = read_stage(path, role)
            except (KeyError, OSError, TypeError, ValueError, SyntaxError, csv.Error) as e:
                print('Pending', path.stem, '·', e, file=sys.stderr)
                continue
            result.append(source)
            print(source['stage'], len(source['data']), 'materials ·', len(source['pages']), 'pairs')
            break
    if not result:
        raise RuntimeError('No completed sheet pairs. Kept the previous viewer.')
    return result


HTML = r'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
<title>Materials · Kestrel 07</title>
<style>
:root{color-scheme:dark;--bg:#101113;--board:#0b0c0e;--ink:#f2f1ed;--muted:#a7aab0;--line:#303236;--accent:#ff9966;--button:#1e2023;--gut:clamp(17px,2.35vw,43px);--mono:ui-monospace,"SFMono-Regular",Consolas,"Liberation Mono",monospace}
*{box-sizing:border-box}
body{margin:0;font:14px/1.42 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;color:var(--ink);background:var(--bg)}
svg{fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;flex:none;width:19px;height:19px}
a,button{display:inline-flex;align-items:center;justify-content:center;gap:7px;font:inherit;text-decoration:none;color:inherit;-webkit-tap-highlight-color:transparent}
button{background:transparent;padding:0;border:0;cursor:pointer}
a:hover,button:not(:disabled):hover{color:#fff}
button:disabled{opacity:.36;cursor:default}
:focus-visible{outline:2px solid var(--accent);outline-offset:3px;z-index:5}
button,input,a{touch-action:manipulation}
[hidden]{display:none!important}
.sr{position:absolute;width:1px;height:1px;margin:-1px;border:0;padding:0;clip-path:inset(50%);white-space:nowrap;overflow:hidden}
kbd{font:12px var(--mono);display:inline-grid;place-items:center;border:1px solid #424449;border-bottom-width:2px;border-radius:5px;min-width:24px;height:24px;padding:0 5px;color:#d8d9db;background:#26282c}
main{height:100vh;height:100dvh;min-height:650px;display:grid;grid-template-rows:auto 1fr auto}
header,nav,.brand,.tools,.bar,.actions,.group,.mode,.stage-info,footer,.meta,.label,.top,.page-nav,.pair-head,.refs,.readout,.loc,.lights{display:flex;align-items:center}
header{border-bottom:1px solid var(--line);min-height:72px;padding:0 var(--gut);justify-content:space-between;gap:20px}
.brand{gap:12px;flex-shrink:0}
.brand svg{fill:var(--accent);stroke:none;width:34px;height:34px}
.brand strong{display:block;font:700 15px/1.2 "Helvetica Neue",Arial,sans-serif;letter-spacing:.13em;white-space:nowrap}
.brand small{display:block;margin-top:3px;font:10.5px/1.3 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
nav{gap:clamp(17px,2.3vw,38px);align-self:stretch}
nav button{height:100%;font-weight:500;color:var(--muted);position:relative;gap:8px;white-space:nowrap}
nav button span{font:11px var(--mono);color:#9da0a5}
nav button[aria-pressed=true]{color:white}
nav button[aria-pressed=true] span{color:var(--accent)}
nav button[aria-pressed=true]:after{content:"";position:absolute;bottom:-1px;left:0;right:0;background:var(--accent);height:2px}
.tools{gap:12px}
.icon{height:36px;min-width:36px;color:#c4c7ca;border-radius:7px}
.icon:not(:disabled):hover,.tool:hover{background:#292b2f}
.tool{height:36px;padding-inline:10px;border-radius:7px;font-size:13px;color:#c4c7ca}
.tool svg{width:17px;height:17px}
.line{width:1px;height:19px;background:#383a3f}
#layout{display:grid;grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(0,1fr) clamp(368px,32vw,533px);min-height:0}
#chart{position:relative;min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;background:var(--board);min-width:0;padding-inline:var(--gut)}
.bar{min-height:69px;gap:15px;justify-content:space-between}
.stage-info{gap:12px;min-width:0}
#version{font-size:15px;font-weight:530;white-space:nowrap}
#sheetid,.note{font:12px var(--mono);color:var(--muted);white-space:nowrap}
.actions{gap:10px}
.mode{padding:3px;gap:2px;background:#191b1e;border:1px solid #34363a;border-radius:8px}
.mode button{border-radius:5px;min-height:29px;font-size:13px;color:#bfc1c6;padding:0 13px;white-space:nowrap;font-weight:500}
.mode button[aria-pressed=true]{background:#393b3f;color:#fff;box-shadow:0 1px 3px #0003}
.mode svg{width:16px;height:16px}
.mode button[aria-pressed=true] svg{color:var(--accent)}
#bounds{display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;overflow:hidden}
#sheet{position:relative;width:100%;aspect-ratio:13/10;background:#202225;flex:none;isolation:isolate}
#base,#overlay{position:absolute;inset:0;width:100%;height:100%}
#base{pointer-events:none;user-select:none}
#overlay{display:grid;grid-template-columns:repeat(13,1fr);grid-template-rows:repeat(10,1fr)}
#overlay button{position:relative;display:block;min-width:0;min-height:0;user-select:none}
#overlay button[aria-current=true]{box-shadow:inset 0 0 0 2px var(--accent)}
#overlay button[aria-current=true]:after{content:"";position:absolute;width:7px;height:7px;background:var(--accent);top:0;left:0}
#overlay button:focus-visible{outline:2px solid white;outline-offset:-4px}
@media(hover:hover){#overlay button:not(:disabled):not([aria-current=true]):hover{box-shadow:inset 0 0 0 1.5px #f2f1ed;background:#fff1}}
#overlay button:disabled{background:#08090bc7;opacity:1}
#roll{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:63px;min-width:0}
#inspect{font-size:13px;display:flex;align-items:center;gap:14px;min-width:0}
#inspect .pos{font:11px var(--mono);color:var(--accent);white-space:nowrap}
#under{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#cbccd0}
.page-nav{gap:4px;flex-shrink:0}
.page-nav .icon{width:32px;min-width:32px;height:32px}
#pages{display:flex;align-items:center;gap:2px}
#pages button{width:28px;height:30px;color:#babcc0;border-radius:5px;font:12px var(--mono)}
#pages button[aria-current=true]{color:var(--accent);background:#3d2b22}
#pages button:not(:disabled):hover{background:#292b2f}
#empty{position:absolute;inset:0;display:grid;place-items:center;justify-content:center;align-content:center;gap:15px;padding:20px;text-align:center;background:var(--board);z-index:4}
#empty p{margin:0;max-width:40ch;overflow-wrap:anywhere}
#empty button{color:var(--accent);border:1px solid #76513e;padding:7px 14px;border-radius:6px}
aside{display:flex;flex-direction:column;min-width:0;min-height:0;overflow:auto;border-left:1px solid var(--line);padding:21px clamp(18px,2.05vw,35px) 20px}
.search{display:flex;align-items:center;gap:10px;height:41px;flex-shrink:0;padding-inline:12px 9px;background:#191b1f;border:1px solid #383a3e;border-radius:8px;color:#a8acb1}
.search:focus-within{border-color:var(--accent);box-shadow:0 0 0 1.5px #ff996625}
.search input{font-size:14px;min-width:0;flex:1;background:none;border:0;color:white;outline:0;padding:7px 0;appearance:none;-webkit-appearance:none}
.search input::placeholder{color:#9ca0a5}
.search input::-webkit-search-cancel-button{display:none}
.search kbd{font-size:11px;min-width:20px;height:21px}
.search .icon{width:26px;min-width:26px;height:26px}
.search svg{width:17px;height:17px}
#details{display:flex;flex-direction:column;gap:15px;margin-top:22px}
.label{justify-content:space-between;gap:9px;overflow-wrap:anywhere;color:var(--accent);font:11px var(--mono);text-transform:uppercase;letter-spacing:.095em}
#ref{letter-spacing:.015em;color:var(--muted);white-space:nowrap}
h1{font-size:clamp(19px,1.65vw,28px);line-height:1.24;font-weight:530;letter-spacing:-.023em;margin:9px 0 0;overflow-wrap:anywhere}
#title small{display:block;font-size:.72em;letter-spacing:0;font-weight:400;margin-top:4px;color:#bec0c5}
.pair-head{justify-content:space-between;gap:10px}
.pair-head .mode button{font-size:12px;min-height:25px;padding-inline:9px}
.pair-head .mode{padding:2px}
.meta{font:11.5px var(--mono);color:var(--muted);gap:5px}
.pair{position:relative;scroll-margin-bottom:86px}
.lights{gap:12px;align-items:stretch;justify-content:center}
figure{margin:0;min-width:0;flex:1}
.crop{display:block;width:100%;aspect-ratio:1;position:relative;overflow:hidden;background:#25272b}
.crop img{position:absolute;max-width:none;width:1300%;height:1000%;display:block;left:var(--xx);top:var(--yy);pointer-events:none;user-select:none}
figcaption{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:7px;font:12px var(--mono);color:#c5c6ca}
figcaption svg{width:15px;height:15px}
figcaption a{min-height:23px;color:#bcbfc5}
#wipe{position:relative;margin:auto;width:min(100%,260px);--cut:50%;user-select:none;touch-action:none}
#wipe .north{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--cut)) 0 0)}
#splitbar{position:absolute;inset:0 0 28px;overflow:hidden}
#splitbar input{appearance:none;-webkit-appearance:none;position:absolute;inset:0;height:100%;width:100%;opacity:0;cursor:ew-resize;z-index:3;margin:0;padding:0;touch-action:none}
#splitbar input::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:1px;height:24px}
#splitbar input::-moz-range-thumb{width:1px;border:0}
#divider{position:absolute;left:var(--cut);width:2px;height:100%;transform:translateX(-50%);background:var(--ink);box-shadow:0 0 7px #0009;display:grid;place-content:center;pointer-events:none}
#divider span{display:grid;place-items:center;background:var(--ink);border-radius:50%;width:29px;height:29px;color:#191a1c;box-shadow:0 2px 7px #0006}
#divider svg{width:17px;height:17px}
#splitbar input:focus-visible+#divider span{outline:3px solid var(--accent);outline-offset:2px}
#wipe figcaption{margin-top:5px;height:23px}
#source{padding-top:13px;border-top:1px solid var(--line);font-size:13px;color:#c7c9cc;overflow-wrap:anywhere}
#source summary{cursor:pointer;color:#e2e2e1}#source p{color:#b3b5ba;margin:9px 0 0;font-size:12.5px}
#source .measured{font:11.5px/1.75 var(--mono);margin:9px 0 0;color:var(--muted)}
#warning{color:#ffb48e;font-size:13px}
#limit{margin:20px 0 0;padding-top:16px;border-top:1px solid var(--line);font-size:13px;line-height:1.56;color:#aeb1b6}
#limit strong{color:#dadbdc;font-weight:520}
.refs{margin-top:auto;padding-top:20px;gap:8px;justify-content:space-between;font:11px var(--mono);color:var(--muted)}
.refs a{color:#c4c6ca}
.refs svg{width:14px;height:14px}
footer{gap:25px;min-height:72px;padding:10px var(--gut);border-top:1px solid var(--line)}
.readout{gap:14px;min-width:162px;white-space:nowrap}
#count{font:13px var(--mono);font-variant-numeric:tabular-nums;color:var(--muted)}
#count strong{color:var(--ink);font-weight:540}
#scope{font-size:13px;color:#b4b8bd}
#sequence{flex:1;min-width:55px;height:30px;background:transparent;border:0;accent-color:var(--accent);margin:0;cursor:pointer}
#sequence:disabled{cursor:default;opacity:.45}
.group{gap:8px}
.group .move{border:1px solid #33363a;background:#1b1d20;border-radius:7px;font-size:13px;padding-inline:14px;min-height:36px;min-width:91px}
.group .move:hover{background:#26282b}
.group .move svg{width:15px;height:15px}
dialog{max-width:min(90vw,430px);width:100%;border:1px solid #414245;background:#191b1e;color:var(--ink);border-radius:14px;padding:24px;box-shadow:0 18px 130px #000b}
dialog::backdrop{background:#060708b8;backdrop-filter:blur(4px)}
dialog .top{justify-content:space-between;margin-bottom:14px}
dialog h2{font-size:19px;margin:0;font-weight:540;letter-spacing:-.01em}
dl{margin:0}dl>div{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-top:1px solid var(--line);font-size:13px}
dt{color:#d0d2d4}dd{display:flex;align-items:center;gap:5px;margin:0}
dialog p{font-size:13px;color:#b8babc;line-height:1.6;margin:14px 0 0}
@media(max-height:800px) and (min-width:901px){header{min-height:57px}.bar{min-height:57px}#roll,footer{min-height:55px}aside{padding-block:15px}#details{gap:10px;margin-top:15px}#limit{margin-top:14px;padding-top:13px;font-size:12px}.refs{padding-top:11px}.lights{max-width:350px;margin:auto}#wipe{max-width:214px}}
@media(max-width:1090px){.tools{gap:4px}.tools .line,.tool span{display:none}.tool{width:36px;padding:0}nav{gap:19px}#layout{grid-template-columns:minmax(0,1fr) 342px}.stage-info{gap:8px}.actions{gap:4px}.mode button{padding-inline:9px}.bar{gap:8px}#version{font-size:14px}#sheetid{font-size:11px}#pages button{width:22px}#inspect{gap:8px}.page-nav{gap:1px}}
@media(max-width:900px){
 main{min-height:100dvh;height:auto;display:flex;flex-direction:column}
 header{min-height:60px;gap:12px}.brand svg{width:29px;height:29px}.brand{gap:8px}.brand strong{font-size:13px}.brand small{font-size:9px}nav{gap:14px}nav button{gap:5px;font-size:13px}
 #layout{display:contents}
 aside{display:contents}
 .search{order:1;margin:14px var(--gut);background:#191b1f}
 .search input{font-size:16px}
 #chart{order:2;display:flex;flex-direction:column;min-width:0;flex:none}
 #bounds{display:flex;height:auto}
 #sheet{width:min(100%,70vh);width:min(100%,70dvh)}
 .bar{min-height:54px}#roll{min-height:46px}
 #details{order:3;margin:0;padding:18px var(--gut);display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,44%);align-items:start;gap:14px 23px}
 #details .pair-head{justify-content:flex-start;gap:16px}
 .pair{grid-column:2;grid-row:1/5}
 #title{font-size:22px}
 #source{padding-top:10px}
 #limit{order:4;margin:0 var(--gut);padding-top:14px}
 .refs{order:5;margin:0 var(--gut);padding-block:14px}
 footer{position:sticky;order:6;bottom:0;z-index:8;margin-top:auto;background:var(--bg);min-height:62px;padding-bottom:max(10px,env(safe-area-inset-bottom));gap:18px}
}
@media(max-width:680px){
 header{display:grid;grid-template-columns:1fr auto;padding:9px var(--gut) 0;gap:3px 12px}
 .tools{grid-row:1;grid-column:2;gap:3px}.brand strong{font-size:14px}.brand svg{width:27px;height:27px}
 nav{grid-column:1/3;justify-content:space-between;height:39px;gap:12px}
 nav button{font-size:13px}nav button span{display:none}
 .search{height:39px;margin-block:11px}
 #details{display:flex;gap:13px;padding-block:17px}
 #details>*{width:100%}#details .pair-head{justify-content:space-between}
 .lights{margin:auto;max-width:400px}#title{font-size:20px;margin-top:5px}
 .readout{min-width:0}#scope,.group .move span,.stage-info .line{display:none}
 .stage-info{flex-direction:column;align-items:flex-start;gap:2px}
 .mode button{padding-inline:9px;font-size:12px}
 #version{font-size:13px}.bar{min-height:57px}.bar .mode svg{display:none}
 #roll{min-height:46px;gap:6px}#inspect{font-size:12px}.page-nav .icon{min-width:28px;width:28px}
 .group .move{min-width:42px;padding-inline:9px}
 footer{gap:13px}#count{font-size:12px}#ref{font-size:10.5px}
 #limit{font-size:12.5px}
}
@media(max-width:440px){#under{display:none}.page-nav{margin-left:auto}.page-nav .icon{min-width:30px;width:30px}#pages button{width:25px}.pair{width:100%}}
@media(max-width:480px) and (min-height:750px){
 header{padding-top:5px}.search{margin-block:8px;height:36px}nav{height:36px}.bar{min-height:51px}
 #roll{min-height:39px}#details{padding-block:12px;gap:9px}#details .lights{max-width:min(380px,37dvh)}#details .pair-head{max-width:100%}
}
@media(max-width:365px){:root{--gut:12px}nav{gap:7px}nav button{font-size:12px}.tools .tool{display:none}#pages button{width:21px}.bar .mode button{padding-inline:7px;font-size:11.5px}.bar .icon{min-width:29px}footer{gap:8px}#count{font-size:11px}.group .move{min-width:35px}}
@media(max-height:510px) and (orientation:landscape){#sheet{width:68vw}footer{min-height:46px;padding-block:5px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<svg style="position:absolute;width:0;height:0" aria-hidden="true">
 <defs>
  <symbol id="d-help" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5.7 9h.2m3.9 0h.2m3.9 0h.2m3.9 0h.2m-12.5 3h.2m3.9 0h.2m3.9 0h.2m3.9 0h.2m-10 3.5h7.6"/></symbol>
  <symbol id="d-photo" viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="15" rx="2"/><circle cx="8" cy="9.5" r="1.5"/><path d="m3 18 5-5 3 3 5-6 5 5"/></symbol>
  <symbol id="d-search" viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></symbol>
  <symbol id="d-compare" viewBox="0 0 24 24"><path d="M12 2v20M9 5H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h5M15 5h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5"/><path fill="currentColor" stroke="none" d="M4 6h5v12H4z"/></symbol>
  <symbol id="d-north" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="m8.5 12 3.5-5 3.5 5M12 7v10"/></symbol>
  <symbol id="d-side" viewBox="0 0 24 24"><path d="M2 18h20m-15-3a5 5 0 0 1 10 0m-5-8V4m-6 5L4 7m14 2 2-2M4 14H2m18 0h2"/></symbol>
  <symbol id="d-handle" viewBox="0 0 24 24"><path d="m8 7-5 5 5 5m8-10 5 5-5 5"/></symbol>
  <symbol id="d-prev" viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6"/></symbol>
  <symbol id="d-next" viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6"/></symbol>
  <symbol id="d-out" viewBox="0 0 24 24"><path d="M11 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6M14 4h6v6m0-6-10 10"/></symbol>
  <symbol id="d-x" viewBox="0 0 24 24"><path d="m5 5 14 14M5 19 19 5"/></symbol>
  <symbol id="d-table" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 10v10m6-10v10"/></symbol>
 </defs>
</svg>
<main>
 <header>
  <div class="brand"><svg aria-hidden="true" viewBox="0 0 40 40"><path d="M3 4h7v32H3zM12 20 26 4h10L22 20l14 16H26L12 20z"/></svg><div><strong>KESTREL 07</strong><small>Material studies</small></div></div>
  <nav id="filters" aria-label="Filter by stage"></nav>
  <div class="tools">
   <a class="tool" href="Review.html" title="Open photographs" aria-label="Open photographs"><svg aria-hidden="true"><use href="#d-photo"/></svg><span>Photographs</span></a>
   <span class="line"></span>
   <button id="help" class="icon" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" aria-haspopup="dialog"><svg aria-hidden="true"><use href="#d-help"/></svg></button>
  </div>
 </header>
 <div id="layout">
  <section id="chart" aria-label="Material contact sheet">
   <div class="bar">
    <div class="stage-info"><span id="version"></span><span class="line"></span><span id="sheetid"></span></div>
    <div class="actions">
     <div class="mode" role="group" aria-label="Sheet lighting">
      <button id="north" aria-pressed="true" title="North light (N)"><svg aria-hidden="true"><use href="#d-north"/></svg>North</button>
      <button id="grazing" aria-pressed="false" title="Grazing light (G)"><svg aria-hidden="true"><use href="#d-side"/></svg>Grazing</button>
     </div>
     <a id="open" class="icon" target="_blank" rel="noopener" aria-label="Open contact sheet in a new tab" title="Open the full sheet"><svg aria-hidden="true"><use href="#d-out"/></svg></a>
    </div>
   </div>
   <div id="bounds">
    <div id="sheet">
     <img id="base" draggable="false" alt="">
     <div id="overlay" role="group" aria-label="Materials on this sheet" aria-describedby="gridhelp"></div>
     <p class="sr" id="gridhelp">Use the arrow keys to move between materials. Press N or G to change the lighting.</p>
    </div>
   </div>
   <div id="roll">
    <div id="inspect"><span id="coord" class="pos"></span><span id="under"></span></div>
    <div class="page-nav" id="nav">
     <button id="back" class="icon" aria-label="Previous sheet" title="Previous sheet (Page Up)"><svg aria-hidden="true"><use href="#d-prev"/></svg></button>
     <div id="pages" role="group" aria-label="Sheets in this stage"></div>
     <button id="forward" class="icon" aria-label="Next sheet" title="Next sheet (Page Down)"><svg aria-hidden="true"><use href="#d-next"/></svg></button>
    </div>
   </div>
   <div id="empty" hidden><p id="reason"></p><button id="reset">Clear filters</button></div>
  </section>
  <aside aria-label="Material inspector">
   <div class="search">
    <svg aria-hidden="true"><use href="#d-search"/></svg>
    <input type="search" id="search" autocomplete="off" placeholder="Search materials" aria-label="Search materials by name" spellcheck="false">
    <kbd id="hint" aria-hidden="true">/</kbd>
    <button id="clear" class="icon" hidden title="Clear search" aria-label="Clear search"><svg aria-hidden="true"><use href="#d-x"/></svg></button>
   </div>
   <div id="details">
    <div>
     <div class="label"><span id="category"></span><span id="ref"></span></div>
     <h1 id="title"></h1>
    </div>
    <div class="pair-head">
     <div class="mode" role="group" aria-label="Detail comparison">
      <button id="pairMode" aria-pressed="true">Pair</button>
      <button id="wipeMode" aria-pressed="false" title="Drag to compare (C)"><svg aria-hidden="true"><use href="#d-compare"/></svg>Wipe</button>
     </div>
     <span class="meta">120 × 120 px</span>
    </div>
    <div class="pair" id="pair">
     <div class="lights" id="side">
      <figure>
       <div class="crop"><img class="rig0" alt="" draggable="false"></div>
       <figcaption>North<a id="openN" rel="noopener" target="_blank" title="Open the north sheet" aria-label="Open the north sheet in a new tab"><svg aria-hidden="true"><use href="#d-out"/></svg></a></figcaption>
      </figure>
      <figure>
       <div class="crop"><img class="rig1" alt="" draggable="false"></div>
       <figcaption>Grazing<a id="openG" rel="noopener" target="_blank" title="Open the grazing sheet" aria-label="Open the grazing sheet in a new tab"><svg aria-hidden="true"><use href="#d-out"/></svg></a></figcaption>
      </figure>
     </div>
     <figure id="wipe" hidden>
      <div class="crop"><img class="rig1" alt="" draggable="false"></div>
      <div class="crop north"><img class="rig0" alt="" draggable="false"></div>
      <div id="splitbar">
       <input type="range" id="slider" min="0" max="100" step="1" value="50" aria-label="Percentage illuminated by north light">
       <div id="divider" aria-hidden="true"><span><svg><use href="#d-handle"/></svg></span></div>
      </div>
      <figcaption><span>North</span><span>Grazing</span></figcaption>
     </figure>
    </div>
    <div id="warning" role="alert" hidden>One or more sheets are unavailable. Keep the Work/Materials folder beside this viewer.</div>
    <div id="source" hidden></div>
   </div>
   <p id="limit"><strong>Each sample uses the same 140 mm UV sphere.</strong> Both light rigs use a 1,024 px texture limit. Check artwork, texture atlases, volumes and instanced materials on their actual objects. Mapping, depth and vertex data can change the result.</p>
   <div class="refs"><span>Cycles · AgX · ≤10 samples</span><a id="csv" target="_blank" rel="noopener" title="Open this stage’s material index"><svg aria-hidden="true"><use href="#d-table"/></svg>Stage CSV</a></div>
  </aside>
 </div>
 <footer>
  <div class="readout"><span id="count"></span><span id="scope">Materials</span></div>
  <input type="range" id="sequence" min="1" step="1" value="1" aria-label="Browse matching materials">
  <div class="group">
   <button id="prev" class="move" title="Previous material (←)" aria-label="Previous material"><svg aria-hidden="true"><use href="#d-prev"/></svg><span>Previous</span></button>
   <button id="next" class="move" title="Next material (→)" aria-label="Next material"><span>Next</span><svg aria-hidden="true"><use href="#d-next"/></svg></button>
  </div>
 </footer>
 <div id="live" class="sr" aria-live="polite" aria-atomic="true"></div>
</main>
<dialog id="shortcuts" aria-labelledby="shortcutTitle">
 <div class="top"><h2 id="shortcutTitle">Keyboard shortcuts</h2><button id="close" class="icon" autofocus aria-label="Close shortcuts"><svg aria-hidden="true"><use href="#d-x"/></svg></button></div>
 <dl>
  <div><dt>Search by name</dt><dd><kbd>/</kbd></dd></div>
  <div><dt>Previous or next result</dt><dd><kbd>←</kbd><kbd>→</kbd></dd></div>
  <div><dt>Up or down one row</dt><dd><kbd>↑</kbd><kbd>↓</kbd></dd></div>
  <div><dt>First or last result</dt><dd><kbd>Home</kbd><kbd>End</kbd></dd></div>
  <div><dt>Change sheet</dt><dd><kbd>PgUp</kbd><kbd>PgDn</kbd></dd></div>
  <div><dt>North or grazing light</dt><dd><kbd>N</kbd><kbd>G</kbd></dd></div>
  <div><dt>Toggle lighting</dt><dd><kbd>Space</kbd></dd></div>
  <div><dt>Pair or wipe</dt><dd><kbd>C</kbd></dd></div>
  <div><dt>Clear search</dt><dd><kbd>Esc</kbd></dd></div>
 </dl>
 <p>Tap a sphere to inspect it under both lights. Drag the lower slider to scan every match, including matches on other sheets. In Wipe mode, focus the divider to adjust it with the arrow keys.</p>
</dialog>
<noscript>Enable JavaScript for the contact sheets. The PNGs and material index are in Work/Materials.</noscript>
<script id="index" type="application/json">__INDEX__</script>
<script>
'use strict'
const $=s=>document.getElementById(s)
const stages=JSON.parse($('index').textContent)
const input=$('search'),grid=$('overlay'),plate=$('sheet'),bounds=$('bounds'),slider=$('slider'),sequence=$('sequence')
const names=['North','Grazing']
const two=n=>String(n).padStart(2,'0')
const pressed=(b,v)=>b.setAttribute('aria-pressed',String(v))
const text=(node,s)=>node.textContent=s
const normalize=s=>s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const tidy=s=>s.replace(/\s+/g,' ').trim()
const newTag=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el}
const entries=stages.flatMap(stage=>stage.data.map((v,i)=>({
 stage,raw:v,number:i+1,id:stage.role.toLowerCase()+'-'+(i+1),
 page:Math.floor(i/130),row:Math.floor((i%130)/13),col:i%13,name:tidy(v[0]),
 key:normalize(v[0]+' '+v[0].replace(/([a-z])([A-Z])/g,'$1 $2')+' '+stage.stage+' '+(v[1]||''))
})))
const filters=[{role:'All',size:entries.length},...stages.map(s=>({role:s.role,size:s.data.length}))]
let scene='All', matches=[], pageGroups=[], index=0,current=null, pageInfo=null, rig=0, wiping=false
let preview=null,grabbing=false,frame=0
const nodeFor=entry=>entry.row*13+entry.col
const activeCell=()=>current&&grid.children[nodeFor(current)]
const heading=entry=>entry.stage.stage+' · '+entry.name
const address=entry=>'R'+two(entry.row+1)+'  C'+two(entry.col+1)
const selectedPage=()=>current&&pageGroups.findIndex(p=>p.stage===current.stage&&p.num===current.page)
const chosenID=()=>location.hash.slice(1).toLowerCase().split('/')[0]
function writeLocation(){
 if(!current)return
 const path='#'+current.id+(rig?'/grazing':'')
 if(location.hash===path)return
 try{history.replaceState(null,'',path)}catch{}
}
for(const f of filters){
 const button=newTag('button',f.role)
 button.dataset.role=f.role
 button.append(newTag('span',f.size))
 button.title=f.role+' · '+f.size+' materials'
 button.onclick=()=>{scene=f.role;filter(current?.id)}
 $('filters').append(button)
}
function showSummary(item){
 if(!item)return
 text($('coord'),address(item));text($('under'),item.name)
}
function drawChart(){
 const p=pageGroups[selectedPage()]
 if(pageInfo===p)return
 pageInfo=p
 preview=null
 grid.replaceChildren()
 text($('version'),p.stage.stage)
 text($('sheetid'),'Sheet '+two(p.num+1)+' / '+two(p.stage.pages.length))
 $('csv').setAttribute('href',p.stage.csv)
 const cells=entries.filter(e=>e.stage===p.stage&&e.page===p.num)
 const fragment=document.createDocumentFragment()
 for(const cell of cells){
  const b=document.createElement('button')
  b.setAttribute('aria-label',address(cell)+' · '+cell.name)
  b.title=cell.name
  b.tabIndex=-1
  b.disabled=!p.members.has(cell)
  if(!b.disabled){
   b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){preview=cell;showSummary(cell)}})
   b.addEventListener('pointerleave',()=>{if(preview===cell){preview=null;showSummary(current)}})
   b.onclick=()=>select(p.members.get(cell))
  }
  fragment.append(b)
 }
 grid.append(fragment)
 const pages=$('pages')
 pages.replaceChildren()
 p.stage.pages.forEach((url,i)=>{
  const match=pageGroups.find(g=>g.stage===p.stage&&g.num===i)
  const b=newTag('button',two(i+1))
  b.disabled=!match
  b.title='Sheet '+(i+1)
  b.setAttribute('aria-label',p.stage.stage+', sheet '+(i+1))
  if(p.num===i)b.setAttribute('aria-current','true')
  if(match)b.onclick=()=>select(match.first)
  pages.append(b)
 })
 $('nav').hidden=pageGroups.length<2
 const urls=p.stage.pages[p.num]
 $('warning').hidden=true
 for(let j=0;j<2;j++){
  document.querySelectorAll('.rig'+j).forEach(img=>{if(img.getAttribute('src')!==urls[j])img.src=urls[j]})
 }
 $('openN').href=urls[0];$('openG').href=urls[1]
 setLight(rig,false)
}
function setLight(n,write=true){
 rig=n
 pressed($('north'),!rig);pressed($('grazing'),Boolean(rig))
 if(!pageInfo)return
 const url=pageInfo.stage.pages[pageInfo.num][rig]
 const desc=pageInfo.stage.stage+' · '+names[rig]+' · Sheet '+(pageInfo.num+1)
 const img=$('base')
 if(img.getAttribute('src')!==url)img.src=url
 img.alt=desc
 $('open').href=url
 $('open').title='Open '+desc
 if(write)writeLocation()
}
function inspect(e){
 const {name,raw,stage}=e
 let title=name
 let family=stage.role
 const match=title.match(/^([0-9.]+)\s*\|\s*(.+)$/)
 if(match){family+=' · '+match[1];title=match[2]}
 else if(title.includes(' · ')){const parts=title.split(' · ');family+=' · '+parts.shift();title=parts.join(' · ')}
 else if(title.includes(' / ')){const parts=title.split(' / ');family+=' · '+parts.shift();title=parts.join(' / ')}
 const parts=title.split(/\s*•\s*/)
 text($('category'),family)
 text($('ref'),'№ '+String(e.number).padStart(3,'0'))
 text($('title'),parts.shift())
 if(parts.length)$('title').append(newTag('small',parts.join(' · ')))
 $('title').title=raw[0]
 document.title=name+' · '+stage.stage+' · Kestrel 07'
 $('pair').style.setProperty('--xx',e.col*-100+'%')
 $('pair').style.setProperty('--yy',e.row*-100+'%')
 for(let j=0;j<2;j++)document.querySelectorAll('.rig'+j).forEach(el=>el.alt=name+' under '+names[j].toLowerCase()+' light')
 const target=$('source')
 target.hidden=!raw[1]
 const opened=target.firstElementChild?.open
 target.replaceChildren()
 if(raw[1]){
  const details=document.createElement('details')
  details.open=Boolean(opened)
  const note=raw[2]===-1?'Standard vertex values':tidy(raw[1])+' · Face '+raw[2]
  details.append(newTag('summary',note))
  const explanation=newTag('p',raw[2]===-1?'This shader uses standard sample values because its original vertex data was unavailable.':'These values come from a single vertex of the listed face. The original mesh can vary across its surface.')
  details.append(explanation)
  raw[3].forEach((v,i)=>{
   const p=newTag('div',(i===0?'Reflectance':'Instrument')+'  '+v.map(n=>n.toFixed(3)).join('  '))
   p.className='measured';details.append(p)
  })
  target.append(details)
 }
}
function select(i,write=true){
 if(!matches.length)return
 const focus=grid.contains(document.activeElement)
 const last=activeCell()
 if(last){last.removeAttribute('aria-current');last.tabIndex=-1}
 index=(i+matches.length)%matches.length
 current=matches[index]
 drawChart()
 const cell=activeCell()
 cell.setAttribute('aria-current','true')
 cell.tabIndex=0
 if(focus)cell.focus({preventScroll:true})
 sequence.value=String(index+1)
 sequence.setAttribute('aria-valuetext',String(index+1)+' of '+matches.length+', '+heading(current))
 $('count').replaceChildren(newTag('strong',String(index+1)),' / '+matches.length)
 showSummary(current)
 inspect(current)
 text($('live'),heading(current)+', '+address(current)+', '+(index+1)+' of '+matches.length)
 if(write)writeLocation()
}
function filter(id='',write=true){
 const terms=normalize(input.value).split(' ').filter(Boolean)
 matches=entries.filter(e=>(scene==='All'||e.stage.role===scene)&&terms.every(t=>e.key.includes(t)))
 pageGroups=[]
 let page=null
 matches.forEach((e,n)=>{
  if(!page||e.stage!==page.stage||e.page!==page.num){
   page={stage:e.stage,num:e.page,first:n,members:new Map()}
   pageGroups.push(page)
  }
  page.members.set(e,n)
 })
 for(const b of $('filters').children)pressed(b,b.dataset.role===scene)
 const none=matches.length===0
 $('details').hidden=$('csv').hidden=none
 $('empty').hidden=!none
 $('clear').hidden=!input.value
 $('hint').hidden=Boolean(input.value)
 $('prev').disabled=$('next').disabled=sequence.disabled=matches.length<2
 sequence.max=String(Math.max(1,matches.length))
 text($('scope'),terms.length?'Matches':'Materials')
 if(none){
  text($('count'),'0 / 0')
  text($('reason'),'No materials match “'+input.value+'” in '+(scene==='All'?'these stages':scene)+'.')
  text($('live'),$('reason').textContent)
  $('sheet').inert=true
  $('chart').querySelector('.bar').inert=true
  $('nav').inert=true
 }else{
  $('sheet').inert=false
  $('chart').querySelector('.bar').inert=false
  $('nav').inert=false
  select(Math.max(0,matches.findIndex(e=>e.id===id)),write)
 }
}
function step(n){select(index+n)}
function changePage(n){
 if(pageGroups.length<2)return
 const next=pageGroups[(selectedPage()+n+pageGroups.length)%pageGroups.length]
 select(next.first)
}
function vertical(n){
 if(!matches.length)return
 const candidates=matches.filter(e=>e.col===current.col)
 if(candidates.length>1){
  const i=candidates.indexOf(current)
  select(matches.indexOf(candidates[(i+n+candidates.length)%candidates.length]))
 }else step(n)
}
function setStyle(enabled){
 wiping=enabled
 pressed($('pairMode'),!enabled);pressed($('wipeMode'),enabled)
 $('side').hidden=enabled
 $('wipe').hidden=!enabled
 if(matchMedia('(max-width:900px)').matches && !$('details').hidden){
  $('pair').scrollIntoView({block:'nearest',behavior:'auto'})
 }
}
function cut(){
 const n=Number(slider.value)
 $('wipe').style.setProperty('--cut',n+'%')
 slider.setAttribute('aria-valuetext',n+'% north and '+(100-n)+'% grazing')
}
function adjust(e){
 const r=slider.getBoundingClientRect()
 slider.value=String(Math.round(100*(e.clientX-r.left)/r.width))
 cut()
}
slider.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 e.preventDefault()
 slider.setPointerCapture(e.pointerId);slider.focus({preventScroll:true})
 grabbing=true;adjust(e)
}
slider.onpointermove=e=>{if(grabbing&&slider.hasPointerCapture(e.pointerId))adjust(e)}
slider.onpointerup=e=>{if(grabbing)adjust(e);grabbing=false}
slider.onlostpointercapture=slider.onpointercancel=()=>{grabbing=false}
slider.oninput=cut
sequence.oninput=()=>select(Number(sequence.value)-1)
$('prev').onclick=()=>step(-1)
$('next').onclick=()=>step(1)
$('back').onclick=()=>changePage(-1)
$('forward').onclick=()=>changePage(1)
$('north').onclick=()=>setLight(0)
$('grazing').onclick=()=>setLight(1)
$('pairMode').onclick=()=>setStyle(false)
$('wipeMode').onclick=()=>setStyle(true)
$('clear').onclick=()=>{input.value='';filter(current?.id);input.focus()}
$('reset').onclick=()=>{scene='All';input.value='';filter();input.focus()}
input.oninput=()=>filter()
input.onkeydown=e=>{
 if(e.key==='Escape'){e.preventDefault();input.value='';filter(current?.id);input.blur()}
 else if(e.key==='Enter'&&matches.length){e.preventDefault();activeCell().focus({preventScroll:true})}
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();step(e.key==='ArrowDown'?1:-1)}
}
const modal=$('shortcuts')
$('help').onclick=()=>modal.showModal()
$('close').onclick=()=>modal.close()
modal.onclick=e=>{
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||modal.open||e.target===input)return
 const k=e.key.toLowerCase()
 if((e.target===slider||e.target===sequence)&&(k.startsWith('arrow')||['pageup','pagedown','home','end'].includes(k)))return
 if(k===' '&&e.target.closest('button,a')&&!grid.contains(e.target))return
 const actions={
  '/':()=>{input.focus();input.select()},'?':()=>modal.showModal(),
  escape:()=>{input.value='';filter(current?.id)},
  arrowright:()=>step(1),arrowleft:()=>step(-1),arrowup:()=>vertical(-1),arrowdown:()=>vertical(1),
  pageup:()=>changePage(-1),pagedown:()=>changePage(1),
  home:()=>select(0),end:()=>select(matches.length-1),
  n:()=>setLight(0),g:()=>setLight(1),' ':()=>setLight(1-rig),c:()=>setStyle(!wiping)
 }
 if(Object.prototype.hasOwnProperty.call(actions,k)){e.preventDefault();actions[k]()}
})
function fit(){
 if(matchMedia('(max-width:900px)').matches){plate.style.removeProperty('width');return}
 plate.style.width=Math.floor(Math.min(bounds.clientWidth,bounds.clientHeight*1.3))+'px'
}
function resize(){cancelAnimationFrame(frame);frame=requestAnimationFrame(fit)}
if('ResizeObserver' in window)new ResizeObserver(resize).observe(bounds)
window.addEventListener('resize',resize)
document.querySelectorAll('img').forEach(el=>el.addEventListener('error',()=>{$('warning').hidden=false}))
function link(){
 scene='All';input.value=''
 rig=location.hash.toLowerCase().endsWith('/grazing')?1:0
 filter(chosenID(),false)
}
window.addEventListener('hashchange',link)
cut();link();fit()
</script>
</body>
</html>'''


if __name__ == '__main__':
    data = review()
    encoded = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')).replace('<', r'\u003c')
    OUTPUT.write_text(HTML.replace('__INDEX__', encoded), encoding='utf-8')
    print(OUTPUT.name, sum(len(s['data']) for s in data), 'materials')
