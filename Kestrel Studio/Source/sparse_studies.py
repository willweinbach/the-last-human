"""CPU-only island atlas for the two sparse Orbit stages.

From Kestrel Studio, with the inspection.dylib built beside this script:
    blender -b -t 2 --factory-startup --disable-autoexec --python-exit-code 1 -P Source/sparse_studies.py
Links selected objects into the factory scene. All outputs stay in Work/Islands.
"""
import base64
from collections import Counter, defaultdict
import csv
import ctypes
from functools import lru_cache
from html import escape
from io import BytesIO
import json
import math
from pathlib import Path
import sys
import time
import zlib

import bpy
from mathutils import Vector
import numpy as np

HOME = Path(__file__).resolve().parents[1]
OUT = HOME / 'Work' / 'Islands'
ORBIT = HOME / '01 Audit' / 'Release' / 'Orbit.csv'
sys.path.append(str(HOME.parent / '.local/signal-studio/lib/python3.13/site-packages'))
from PIL import Image, ImageDraw, ImageFont

project = ctypes.CDLL(str(HOME / 'Source' / 'inspection.dylib')).project
project.argtypes = [ctypes.c_int]*3 + [ctypes.c_void_p]*5
project.restype = ctypes.c_int

# Source/turns.py determines these named orientations and the color transform.
DIRECTIONS = {
    'Plan': (-.333, -.519, 1.),
    'Return': (.941, .31, -.213),
    'Face': (-.28, -1., .187),
    'Underside': (-.406, .515, -1.),
}
ROT = [np.array((-Vector(p)).to_track_quat('-Z', 'Y').to_matrix().inverted(), dtype='f')
       for p in DIRECTIONS.values()]
PIXELS = ('Phase 2 Plan px', 'Phase 2 Return px', 'Phase 3 Face px', 'Phase 3 Underside px')
EXTRA = {'091   row -1 · 1   /   glass', '522   equipment · call'}
PAPER, TEXT, MUTED, RULE = '#121C25', '#F4F6F6', '#B5C6D0', '#385261'
TEAL, GOLD = '#85E3CF', '#FFC786'


def selections():
    rows = []
    with ORBIT.open(encoding='utf-8-sig', newline='') as f:
        for line, r in enumerate(csv.DictReader(f), 2):
            if r['Geometry'] != 'surface':
                continue
            pixels = [int(r[k]) for k in PIXELS]
            primary = all(0 < p <= 17 for p in pixels)
            if not primary and not (r['Stage'] == 'Campus' and r['Object ID'] in EXTRA):
                continue
            assert r['Type'] == 'MESH'
            rows.append(dict(stage=r['Stage'], source=r['Source'], name=r['Object ID'],
                             mesh=r['Object data'], orbit_row=line, orbit_px=pixels,
                             page=int(r['Page']), row=int(r['Row']), column=int(r['Column']),
                             triangles=int(r['Triangles']), audit_flags=r['Audit flags'],
                             cohort='four sparse views' if primary else 'supplementary'))
    assert Counter(r['stage'] for r in rows if r['cohort']=='four sparse views') == {
        'Approach': 13, 'Campus': 31}
    assert len(rows) == 46
    return sorted(rows, key=lambda r: (r['stage'], r['name'] not in EXTRA and
                      not r['name'].endswith('gear · brass'), r['page'], r['row'], r['column']))


def color(material):
    if material is None:
        return (.73, .64, .52)
    base = material.diffuse_color[:3]
    if material.node_tree:
        node = next((n for n in material.node_tree.nodes if n.type=='BSDF_PRINCIPLED'), None)
        if node:
            base = node.inputs['Base Color'].default_value[:3]
    return np.clip(.14 + .853*np.array(base).clip(.008, 1.)**.4545, 0., 1.)


def attr(seq, field, cols, dtype):
    a = np.empty((len(seq), cols), dtype)
    seq.foreach_get(field, a.ravel())
    return a


def components(faces):
    """Stable triangle subsets sharing a vertex, in evaluated triangle order."""
    owner = {}

    def root(i):
        owner.setdefault(i, i)
        while owner[i] != i:
            owner[i] = owner[owner[i]]
            i = owner[i]
        return i

    for a, b, c in faces.tolist():
        a, b, c = root(a), root(b), root(c)
        owner[a] = owner[b] = owner[c] = min(a, b, c)
    bins = defaultdict(list)
    for t, a in enumerate(faces[:, 0].tolist()):
        bins[root(a)].append(t)
    return list(bins.values())


def partitions(points, faces):
    # The second partition only groups coincident corners for display. Render the
    # original vertex/triangle arrays in both cases. No tolerance and no welding.
    islands = components(faces)
    _, coordinate = np.unique(points, axis=0, return_inverse=True)
    groups = components(coordinate.reshape(-1)[faces])
    members, group_of = defaultdict(list), {}
    for g, group in enumerate(groups, 1):
        for t in group:
            group_of[t] = g
    parts = []
    for i, indices in enumerate(islands, 1):
        name = f'I{i:03d}'
        g = group_of[indices[0]]
        assert all(group_of[t] == g for t in indices)
        members[g].append(name)
        parts.append((name, indices, f'G{g:03d}', [name]))
    joined = [(f'G{g:03d}', indices, f'G{g:03d}', members[g])
              for g, indices in enumerate(groups, 1)]
    for partition in (parts, joined):
        assert sorted(t for entry in partition for t in entry[1]) == list(range(len(faces)))
    return parts, joined


def render(v, tri, rgb, matrix, side):
    pixels = np.empty((side, side, 3), 'u1')
    n = project(side, len(v), len(tri), v.ctypes.data, tri.ctypes.data,
                rgb.ctypes.data, matrix.ctypes.data, pixels.ctypes.data)
    if n <= 0:
        raise ValueError(f'Empty projection at {side} px with {len(tri)} triangles')
    return n, pixels


@lru_cache(maxsize=64)
def font(size, bold=False):
    path = 'Arial Bold.ttf' if bold else 'Arial.ttf'
    return ImageFont.truetype('/System/Library/Fonts/Supplemental/' + path, size)


def text(draw, x, y, s, size, fill=TEXT, bold=False, anchor='lt', limit=None):
    f = font(size, bold)
    if limit:
        while f.getlength(s) > limit and size > 12:
            size -= 1
            f = font(size, bold)
        assert f.getlength(s) <= limit, s
    draw.text((x, y), s, font=f, fill=fill, anchor=anchor)


def triplet(values, precision):
    return ' × '.join(f'{n:.{precision}f}' for n in values)


def scale_bar(draw, x, y, side, mm_pixel, count, accent):
    # A bar denotes an actual length on this particular orthographic projection.
    desired = side * .24 * mm_pixel
    power = 10**math.floor(math.log10(desired))
    unit = min([1, 2, 5, 10], key=lambda k: abs(math.log(k*power/desired))) * power
    right = x + round(unit/mm_pixel)
    draw.line((x, y, right, y), fill=accent, width=2)
    for end in (x, right):
        draw.line((end, y-5, end, y+5), fill=accent, width=2)
    text(draw, right+8, y, f'{unit:g} mm', 16, accent, anchor='lm')
    text(draw, x+side, y, f'{count:,} px', 16, MUTED, anchor='rm')


def draw_part(image, draw, y, side, entry, group, model, matrices, world, accent):
    name, indices, code, members = entry
    points, faces, colors = model
    ids, inverse = np.unique(faces[indices], return_inverse=True)
    v = np.ascontiguousarray(points[ids], dtype='f')
    triangles = np.ascontiguousarray(inverse.reshape(-1, 3), dtype='i')
    rgb = np.ascontiguousarray(colors[indices], dtype='f')
    placed = v @ world[:3,:3].T + world[:3,3]
    low, high = placed.min(0), placed.max(0)
    bounds = (high-low) * 1000.
    center = (high+low) * .5
    meta = dict(id=name, coordinate_group=code, islands=members,
                triangle_indices=indices, vertex_count=len(ids),
                size_xyz_mm=bounds.round(6).tolist(), center_xyz_m=center.round(8).tolist(),
                projections={})
    text(draw, 32, y+10, name, 38, accent, True)
    text(draw, 32, y+62, f'{len(indices):,} triangles   /   {len(ids):,} vertices', 20)
    text(draw, 32, y+101, 'WORLD BOUNDS     X × Y × Z    (mm)', 15, MUTED, True)
    text(draw, 32, y+127, triplet(bounds, 3), 20, limit=305)
    text(draw, 32, y+169, 'BOUNDS CENTER     X / Y / Z    (m)', 15, MUTED, True)
    text(draw, 32, y+195, '  /  '.join(f'{n:.4f}' for n in center), 19, limit=305)
    label = '   '.join(members) if group else 'Coordinate group   ' + code
    text(draw, 32, y+side-23, label, 18, accent, limit=304)
    # Remove the common origin for the scale calculation as the C projector does.
    local = v - v[0]
    for k, (view, matrix) in enumerate(zip(DIRECTIONS, matrices)):
        x = 352 + k*(side+16)
        n, a = render(v, triangles, rgb, matrix, side)
        mm_pixel = float(np.ptp(local @ matrix[:2].T, axis=0).max()) * 1000. / (.9*side)
        assert mm_pixel > 0 and np.isfinite(mm_pixel)
        image.paste(Image.fromarray(a), (x, y))
        scale_bar(draw, x, y+side+18, side, mm_pixel, n, accent)
        meta['projections'][view] = dict(x=x, y=y, side=side, pixel_hits=n,
                                        mm_per_pixel=round(mm_pixel, 10),
                                        rgb_crc32=f'{zlib.crc32(a):08x}')
    return meta


def sheet(row, entries, group, index, total, side, model, matrices, world):
    name = 'groups' if group else 'islands'
    prefix = f"{row['page']:03d}-R{row['row']:02d}-C{row['column']:02d}"
    path = Path(row['stage']) / f'{prefix}-{name}-{index:03d}.png'
    w = 352 + (side + 16)*4 + 16
    h = 192 + (side+58)*len(entries) + 44
    image = Image.new('RGB', (w, h), PAPER)
    draw = ImageDraw.Draw(image)
    accent = GOLD if group else TEAL
    title = 'EXACT COORDINATE GROUPS' if group else 'MESH ISLANDS'
    source = Path(row['source']).stem.upper()
    text(draw, 32, 22, f'KESTREL 07     /     {source}     /     {title}', 19, accent, True)
    text(draw, w-32, 22, f'{prefix}      ·      {index:02d} / {total:02d}', 19, TEXT, True, 'rt')
    text(draw, 32, 56, row['name'], 35, bold=True, limit=w-64)
    old_counts = ' / '.join(map(str, row['orbit_px']))
    text(draw, 32, 109, f"Orbit.csv row {row['orbit_row']}     ·     {row['cohort']}     ·     "
         f"Original coverage {old_counts} px     ·     {row['islands']} islands     ·     "
         f"{row['coordinate_groups']} groups     ·     {row['triangles']:,} triangles", 19, MUTED, limit=w-64)
    draw.line((32, 143, w-32, 143), fill=RULE)
    text(draw, 32, 157, 'GROUP' if group else 'ISLAND', 17, MUTED, True)
    for k, view in enumerate(DIRECTIONS):
        title = view.upper() + ('    /    PLACED' if k < 2 else '    /    LOCAL')
        text(draw, 352+k*(side+16), 157, title, 17, MUTED, True)
    records = []
    for j, entry in enumerate(entries):
        y = 192 + j*(side+58)
        part = draw_part(image, draw, y, side, entry, group, model, matrices, world, accent)
        part.update(sheet=path.as_posix(), sheet_row=j+1)
        records.append(part)
        draw.line((32, y+side+41, w-32, y+side+41), fill=RULE)
    note = ('Shared positions group separate islands without altering any triangles.' if group else
            'Each island follows shared vertex indices in the evaluated mesh.')
    text(draw, 32, h-39, note + '     Each view has its own scale.     Technical projection only.',
         17, MUTED, limit=w-64)
    image.save(OUT / path, compress_level=2)
    image.close()
    with Image.open(OUT / path) as check:
        assert check.size == (w,h) and check.mode == 'RGB'
        check.verify()
    return records


def study(row, obj, mesh):
    points = attr(mesh.vertices, 'co', 3, 'f')
    faces = attr(mesh.loop_triangles, 'vertices', 3, 'i')
    assert len(faces) == row['triangles'], (row['name'], len(faces), row['triangles'])
    assert np.isfinite(points).all() and faces.min() >= 0 and faces.max() < len(points)
    palette = np.asarray([color(mat) for mat in mesh.materials] or [(.71,.69,.641)], dtype='f')
    slots = attr(mesh.loop_triangles, 'material_index', 1, 'i').reshape(-1)
    colors = np.ascontiguousarray(palette[slots.clip(0, len(palette)-1)])
    model = points, faces, colors
    world = np.asarray(obj.matrix_world, dtype='d')
    local = np.diag(obj.matrix_world.to_scale())
    matrices = [np.ascontiguousarray(R @ (world[:3,:3].astype('f') if j < 2 else local), dtype='f')
                for j, R in enumerate(ROT)]
    full = [render(*model, r, 112)[0] for r in matrices]
    if row['orbit_px'] != full:
        print('ORBIT COVERAGE DIFFERENCE', row['orbit_row'], row['orbit_px'], full, flush=True)
    islands, groups = partitions(points, faces)
    row.update(islands=len(islands), coordinate_groups=len(groups), world_matrix=world.tolist(),
               full_mesh_check_px=full, material_names=[m.name if m else None for m in mesh.materials],
               camera_matrices=[r.tolist() for r in matrices],
               object_size_xyz_m=np.ptp(points @ world[:3,:3].T, axis=0).round(8).tolist(),
               studies=[], group_studies=[])
    for key, entries, joined in [('studies', islands, False), ('group_studies', groups, True)]:
        if joined and len(islands) == len(groups):
            break
        side = 416 if len(entries) <= 4 else 336 if len(entries) <= 12 else 272
        total = math.ceil(len(entries) / 12)
        per_page = math.ceil(len(entries) / total)
        for j in range(total):
            batch = entries[j*per_page:(j+1)*per_page]
            records = sheet(row, batch, joined, j+1, total, side, model, matrices, world)
            row[key].extend(records)
    print('SHEETS', row['orbit_row'], row['name'], len(islands), len(groups),
          f'{time.monotonic()-START:.1f}s', flush=True)


def load_stage(rows):
    paths = {str((HOME.parent / r['source']).resolve()) for r in rows}
    assert len(paths) == 1
    objects = [r['name'] for r in rows]
    with bpy.data.libraries.load(paths.pop(), link=True) as (source, target):
        assert set(objects).issubset(source.objects)
        target.objects = objects
    # Distinct stage libraries can contain identically named objects.
    collection = bpy.context.scene.collection
    linked = {}
    for obj in target.objects:
        while obj and obj.as_pointer() not in linked:
            collection.objects.link(obj)
            linked[obj.as_pointer()] = obj
            obj = obj.parent
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    try:
        for row, obj in zip(rows, target.objects):
            assert obj.name == row['name'] and obj.data.name == row['mesh']
            evaluated = obj.evaluated_get(graph)
            mesh = evaluated.to_mesh()
            try:
                study(row, evaluated, mesh)
            finally:
                evaluated.to_mesh_clear()
    finally:
        for obj in linked.values():
            collection.objects.unlink(obj)


def links(studies):
    paths = list(dict.fromkeys(s['sheet'] for s in studies))
    return ' '.join(f'[{i:02d}]({path})' for i, path in enumerate(paths, 1)) or 'Same as islands'


def gallery(rows, stats):
    """An offline, self-contained thumbnail index with links to every source PNG."""
    def ranges(studies):
        paths = defaultdict(list)
        for study in studies:
            paths[study['sheet']].append(study['id'])
        return ' '.join(f'<a href="{escape(p)}">{ids[0]}–{ids[-1]}</a>' for p, ids in paths.items())

    def thumbnail(study):
        strip = Image.new('RGB', (4*224, 224), PAPER)
        with Image.open(OUT / study['sheet']) as page:
            for p, view in enumerate(study['projections'].values()):
                x, y, n = view['x'], view['y'], view['side']
                tile = page.crop((x, y, x+n, y+n))
                strip.paste(tile.resize((220, 220), Image.Resampling.LANCZOS), (p*224+2, 2))
        encoded = BytesIO()
        strip.save(encoded, format='PNG')
        return base64.b64encode(encoded.getvalue()).decode('ascii')

    page = ['''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kestrel 07 · Mesh islands</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:25px 4% 70px;max-width:1520px;background:#121c25;
color:#f4f6f6;font:16px/1.48 system-ui,sans-serif}
h1,h2,h3,p{margin:0}h1{font-size:clamp(30px,4.3vw,58px);letter-spacing:-.04em}
h2{font-size:25px;margin:42px 0 4px}h3{font-size:21px;line-height:1.25;margin:6px 0 10px}
header p{max-width:78ch}p{color:#b5c6d0}a{color:#85e3cf;text-underline-offset:3px}
nav{display:flex;gap:10px 22px;flex-wrap:wrap;margin-top:16px}
article{display:grid;grid-template-columns:minmax(250px,1fr) minmax(0,2.3fr);gap:26px;
padding:26px 0;border-top:1px solid #385261;scroll-margin-top:16px}
article:target{border-color:#85e3cf}article:target h3{color:#85e3cf}
small{color:#85e3cf;letter-spacing:.04em}img{width:100%;display:block;height:auto}
.labels{display:grid;grid-template-columns:repeat(4,1fr);text-align:center;color:#b5c6d0;
font-size:clamp(12px,1.25vw,16px);margin-top:3px}
.pages{font-size:14px;line-height:1.9;margin-top:12px}summary{cursor:pointer}
.pages a{white-space:nowrap;margin-right:8px}.groups a{color:#ffc786}footer{margin-top:30px}
@media(max-width:760px){article{grid-template-columns:1fr;gap:12px}h2{margin-top:28px}}
</style><body id="top"><header><small>KESTREL 07 &nbsp; / &nbsp; ORBIT</small>
<h1>Mesh islands</h1>''',
            f"<p>{stats['objects']} objects · {stats['islands']:,} islands · {stats['sheets']} full-size sheets</p>",
            '''<p>Open a preview for the scaled drawing. Each preview shows one island or group
of touching pieces in four views. I numbers follow connected vertex indices.
G numbers group islands at matching coordinates. All measurements appear on the sheets.</p>
<nav><a href="#Approach">Approach</a><a href="#Campus">Campus</a>
<a href="#Extra">Supplementary</a><a href="Islands.csv">Study index</a>
<a href="Manifest.json">Manifest</a></nav></header>''']
    for section, title in [('Approach','Approach v043'), ('Campus','Campus v004'),
                           ('Extra','Supplementary · Campus v004')]:
        page.append(f'<h2 id="{section}">{title}</h2>')
        for r in rows:
            if section != ('Extra' if r['cohort'] == 'supplementary' else r['stage']):
                continue
            # Show the most detailed component, using the first for ties.
            study = max(r['group_studies'] or r['studies'], key=lambda s: len(s['triangle_indices']))
            name = escape(r['name'])
            oid = r['orbit_row']
            info = f"PAGE {r['page']:03d} &nbsp; R{r['row']:02d} &nbsp; C{r['column']:02d} &nbsp; / &nbsp; ORBIT {oid}"
            page.extend([f'<article id="orbit-{oid}"><div><small>{info}</small><h3>{name}</h3>',
                         f"<p>{r['islands']} islands · {r['triangles']:,} triangles</p>",
                         f"<p>Showing {study['id']} · {triplet(study['size_xyz_mm'], 3)} mm</p>"])
            ranges_html = ranges(r['studies'])
            if r['group_studies']:
                ranges_html += '<div class="groups">' + ranges(r['group_studies']) + '</div>'
            if ranges_html.count('href=') > 3:
                ranges_html = '<details><summary>All sheets by ID</summary>' + ranges_html + '</details>'
            page.extend([f'<div class="pages">{ranges_html}</div></div><div>',
                         f'<a href="{escape(study["sheet"])}"><img width="896" height="224" '
                         f'loading="lazy" alt="{name}, {study["id"]}, four views" '
                         f'src="data:image/png;base64,{thumbnail(study)}"></a>',
                         '<div class="labels"><span>Plan</span><span>Return</span><span>Face</span>'
                         '<span>Underside</span></div></div></article>'])
        page.append('<a href="#top">Back to top</a>')
    page.append('<footer>Isolated technical projections · The production lighting and motion are omitted.</footer></body></html>')
    (OUT / 'Gallery.html').write_text('\n'.join(page), encoding='utf-8')


def index(rows):
    all_rows = [s for r in rows for s in r['studies'] + r['group_studies']]
    stats = dict(objects=len(rows), four_sparse_views=sum(r['cohort']=='four sparse views' for r in rows),
                 islands=sum(r['islands'] for r in rows),
                 coordinate_groups=sum(r['coordinate_groups'] for r in rows),
                 extra_group_drawings=sum(len(r['group_studies']) for r in rows),
                 triangles=sum(r['triangles'] for r in rows),
                 sheets=len({s['sheet'] for s in all_rows}), views=4*len(all_rows),
                 minimum_coverage_px=min(p['pixel_hits'] for s in all_rows for p in s['projections'].values()),
                 original_coverage_matches=sum(r['orbit_px']==r['full_mesh_check_px'] for r in rows))
    manifest = dict(source='../../01 Audit/Release/Orbit.csv', renderer='../../Source/inspection.dylib',
                    generator='../../Source/sparse_studies.py', blender=bpy.app.version_string,
                    views=DIRECTIONS, original_tile_px=112, metres_per_blender_unit=1,
                    note='Evaluated triangles use zero-based indices. Island and group numbers are local to '
                         'each Orbit row. Shared vertex indices define islands. Exact coordinate matches '
                         'connect islands into groups for an additional view without welding geometry.',
                    counts=stats, objects=rows)
    (OUT / 'Manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, allow_nan=False, indent=2)+'\n')
    with (OUT / 'Islands.csv').open('w', encoding='utf-8', newline='') as out:
        w = csv.writer(out)
        w.writerow(['Stage', 'Object ID', 'Orbit row', 'Cohort', 'Orbit page', 'Orbit row on sheet',
                    'Orbit column', 'Study ID', 'Group', 'Member islands', 'Triangles',
                    'Size X mm','Size Y mm','Size Z mm', 'Center X m','Center Y m','Center Z m',
                    'Sheet', 'Sheet row', 'Tile px'] + [k+' px' for k in DIRECTIONS] +
                    [k+' mm per pixel' for k in DIRECTIONS])
        for r in rows:
            for s in r['studies']+r['group_studies']:
                views = list(s['projections'].values())
                w.writerow([r['stage'],r['name'],r['orbit_row'],r['cohort'],r['page'],r['row'],r['column'],
                            s['id'],s['coordinate_group'],' '.join(s['islands']),len(s['triangle_indices']),
                            *s['size_xyz_mm'],*s['center_xyz_m'],s['sheet'],s['sheet_row'],views[0]['side'],
                            *(p['pixel_hits'] for p in views), *(p['mm_per_pixel'] for p in views)])
    lines = ['# Kestrel 07 · Mesh islands', '',
             '[Thumbnail gallery](Gallery.html) · [Study index](Islands.csv) · [Manifest](Manifest.json) · [Orbit](../../01%20Audit/Release/Orbit.md) · [Generator](../../Source/sparse_studies.py)', '',
             f"The 44 surfaces with 1–17 pixels in every Orbit view appear first. Campus 091 and 522 each "
             f"have 24 pixels in Face and appear separately. All {stats['islands']:,} evaluated islands have "
             f"four independent projections. The {stats['sheets']} PNG sheets contain {stats['views']:,} views "
             f"including the additional coordinate groups.", '',
             'Each **I** number identifies a set of triangles connected by shared vertex indices. '
             'The **G** sheets show which pieces meet at exactly matching coordinates across split seams. '
             'A combined view keeps the original triangles. All IDs restart per object and follow evaluated '
             'triangle order. Index fields in the manifest start at zero.', '',
             'Plan and Return use placed orientation. Face and Underside retain scale in local orientation. '
             'The bars measure lengths in each view. Bounds follow the world axes, with one Blender unit per metre. '
             'Pixel counts measure visible coverage. These diagrams omit production lighting, textures and motion.', '',
             f"The CPU projector reproduced all four original coverage counts for {stats['original_coverage_matches']} "
             f"of {stats['objects']} objects at 112 px. The smallest isolated projection covers "
             f"{stats['minimum_coverage_px']:,} pixels.", '']
    for title, cohort in [('Four sparse views', 'four sparse views'), ('Supplementary views', 'supplementary')]:
        lines.extend(['## '+title, '', '| Stage | Orbit page / row / column | Object | Islands | Island sheets | Coordinate group sheets |',
                      '| --- | --- | --- | ---: | --- | --- |'])
        for r in sorted(rows, key=lambda r: (r['stage'],r['page'],r['row'],r['column'])):
            if r['cohort'] != cohort:
                continue
            loc = f"{r['page']:03d} / {r['row']} / {r['column']}"
            link = f"../../01%20Audit/Release/Orbit.csv#row={r['orbit_row']}"
            lines.append(f"| {r['stage']} | [{loc}]({link}) | {r['name']} | {r['islands']} | "
                         f"{links(r['studies'])} | {links(r['group_studies'])} |")
        lines.append('')
    (OUT / 'README.md').write_text('\n'.join(lines))
    gallery(rows, stats)
    print('ATLAS', stats, flush=True)


if __name__ == '__main__':
    if bpy.data.filepath or not bpy.app.background:
        raise RuntimeError('Use a new background process with --factory-startup')
    START = time.monotonic()
    selection = selections()
    for stage in ('Approach', 'Campus'):
        (OUT / stage).mkdir(parents=True, exist_ok=True)
        load_stage([r for r in selection if r['stage']==stage])
    index(selection)
