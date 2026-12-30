"""Build a self-contained Blender editing folder and re-open every file.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
    -P Cinema/Afterlight/studio.py -- --film first-call
Repeat with --verify to check without changing files. Build in an unused
destination. The editor and cameras do not depend on these scripts at runtime.
"""
import argparse
from contextlib import chdir
from functools import lru_cache
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

import bpy as b

HERE = Path(__file__).resolve().parent
WORK = HERE.parent/'work/afterlight'
CUT = json.loads((HERE/'cut.json').read_text())
ROLLS = {row[0]: row for film in CUT.values() for row in film}
TITLES = {'first-call': 'First Call', 'daybreak': 'Daybreak', 'blackout': 'Blackout'}
STEMS = ('Speech', 'Foley', 'Air', 'Score')
LABELS = json.loads((HERE/'chapters.json').read_text())
FPS, FRAMES = 24, 720


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def copy(src, dst):
    dst.parent.mkdir(parents=True, exist_ok=True)
    if not dst.exists():
        with src.open('rb') as original, dst.open('xb') as f:
            shutil.copyfileobj(original, f, length=1024*1024)
    assert not dst.is_symlink() and sha(dst) == sha(src), 'Existing work at ' + str(dst)


def local(file):
    return '//' + file.relative_to(STUDIO).as_posix()


def checked(path):
    assert path.startswith('//'), path
    p = Path(b.path.abspath(path)).resolve()
    assert p.is_relative_to(STUDIO) and p.is_file(), p
    return p


def redirect(item, field, value):
    """Replace a path including the previous value's unused trailing bytes.

    Blender serializes the entire fixed-size buffer. A short RNA assignment
    alone can leave part of the original path after the first null byte.
    """
    previous = getattr(item, field)
    blank = b' ' * max(256, len(os.fsencode(previous)))
    setattr(item, field, blank if isinstance(previous, bytes) else blank.decode())
    setattr(item, field, value)


def save(dst):
    if dst.exists():
        raise FileExistsError('Choose another --out to keep the existing edit at ' + str(dst))
    # Factory Shading layouts can retain the artist's home directory even
    # when every asset is packed. Start each file browser beside the edit.
    for screen in b.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == 'FILE_BROWSER' and space.params:
                    redirect(space.params, 'directory', b'//')
    dst.parent.mkdir(parents=True, exist_ok=True)
    assert 'FINISHED' in b.ops.wm.save_as_mainfile(
        filepath=str(dst), compress=True, relative_remap=False)


def camera_file(shot):
    return STUDIO/'Cameras'/(shot+'.blend')


def window_focus(s, shot):
    """Check the opposite focus pulls through the two rain-covered windows."""
    dioptres = []
    for frame in range(s.frame_start, s.frame_end+1):
        s.frame_set(frame)
        optics = s.camera.data.dof
        assert optics.use_dof and optics.focus_distance > 0
        dioptres.append(1 / optics.focus_distance)
    # An old infinity key in the shared dolly Action can survive a lens
    # change. It will be invisible in the first and middle stills.
    steps = [b-a for a, b in zip(dioptres, dioptres[1:])]
    assert max(map(abs, steps)) < .1, 'Focus jump in ' + shot
    if shot == 'ten-minutes':
        assert max(dioptres[:44]) < .01 and min(steps) >= -1e-5
        assert all(.425 < 1/d < .431 for d in dioptres[-22:]), 'Hold on the rain through the fade'
    else:
        assert dioptres[0] > 1 and all(8.6 < 1/d < 9 for d in dioptres[28:])


def window_light(s):
    """A passing car takes a few seconds to leave the bedroom wall."""
    names = ('Rainy side light', 'Window edge', 'Street reflection', 'Side of the window')
    curves = {name: [] for name in names}
    for frame in range(s.frame_start, s.frame_end + 1):
        s.frame_set(frame)
        for name, values in curves.items():
            values.append(s.objects[name].data.energy)
    for name, values in curves.items():
        peak = max(values)
        assert 0 < values[-1] < .3 * peak and values[0] < peak
        assert max(abs(a-b) for a, b in zip(values, values[1:])) < .04 * peak, name


def camera(shot):
    _, stage, first, length = ROLLS[shot]
    target = camera_file(shot)
    if not args.verify:
        negative = WORK/'negative/Stages'/(shot+'.blend')
        b.ops.wm.open_mainfile(filepath=str(negative), use_scripts=False, load_ui=False)
        s = b.context.scene
        assert s['Camera roll'] == shot and s['Afterlight source'] == stage
        s.name = 'Afterlight  /  ' + shot
        redirect(s.render, 'filepath', '//../Exports/' + shot + '/')
        s.frame_set(first)
        # Preserve the wet prints on the dispatch monitors. These always
        # need the entire image sequence, including the first file.
        for im in b.data.images:
            if im.source != 'SEQUENCE':
                continue
            src = Path(b.path.abspath(im.filepath))
            folder = WORK/'Originals'/stage/src.parent.name
            assert (folder/src.name).is_file(), src.name
            if src.exists():
                assert sha(src) == sha(folder/src.name)
            sequence = sorted(folder.glob('*.png'))
            assert len(sequence) >= first + length - 1
            for file in sequence:
                copy(file, STUDIO/'Displays'/stage/file.name)
            redirect(im, 'filepath', '//../Displays/' + stage + '/' + src.name)
            s['Display length'] = len(sequence)
        for items in (b.data.images, b.data.fonts, b.data.sounds):
            for item in items:
                if item.packed_file and item.filepath != '<builtin>':
                    filename = Path(item.filepath).name
                    if not filename:
                        # Embedded glTF maps have no path. Keep each map
                        # distinct if an artist later chooses to unpack.
                        extension = {'JPEG':'jpg', 'PNG':'png', 'WEBP':'webp'}[item.file_format]
                        filename = b.path.clean_name(item.name) + '.' + extension
                    dest = '//Packed/' + filename
                    redirect(item, 'filepath_raw' if hasattr(item, 'filepath_raw') else 'filepath', dest)
                    for part in getattr(item, 'packed_files', []):
                        redirect(part, 'filepath', dest)
        # The city receivers are local copies of the head assembly. Their
        # append hints still point to the originating artist's .blend.
        # Clear only the reuse hints. All geometry and rigs stay local.
        assert not b.data.libraries
        for prop in b.data.bl_rna.properties:
            if prop.type != 'COLLECTION':
                continue
            for item in getattr(b.data, prop.identifier):
                if item.library_weak_reference:
                    redirect(item.library_weak_reference, 'filepath', '')
        for txt in b.data.texts:
            if txt.filepath:
                redirect(txt, 'filepath', '')
        for area in b.context.screen.areas:
            if area.type == 'VIEW_3D':
                viewport = area.spaces.active
                viewport.region_3d.view_perspective = 'CAMERA'
                viewport.region_3d.view_camera_zoom = 0
                viewport.overlay.show_overlays = False
                viewport.shading.type = 'SOLID'
                viewport.shading.color_type = 'MATERIAL'
                viewport.clip_end = max(viewport.clip_end, s.camera.data.clip_end)
        save(target)
    b.ops.wm.open_mainfile(filepath=str(target), use_scripts=False, load_ui=False)
    s = b.context.scene
    r = s.render
    assert s['Camera roll'] == shot and s['Afterlight source'] == stage
    assert s.camera and r.engine == 'CYCLES' and r.fps == FPS and r.fps_base == 1
    assert (s.frame_start, s.frame_end) == (first, first + length - 1)
    assert (r.resolution_x, r.resolution_y, r.resolution_percentage) == (2560, 1350, 100)
    assert r.filepath == '//../Exports/' + shot + '/'
    for path in b.utils.blend_paths(absolute=False, packed=False):
        if path:
            checked(path)
    for im in b.data.images:
        if im.source == 'SEQUENCE':
            path = checked(im.filepath)
            assert path.parent == STUDIO/'Displays'/stage
            for i in range(1, s['Display length']+1):
                assert path.with_name(re.sub(r'\d{4}\.png$', f'{i:04}.png', path.name)).is_file()
        elif im.source == 'FILE':
            assert im.packed_file and im.filepath.startswith('//'), im.name
    # Exercise transforms, animation and drivers at both ends of each roll.
    for t in (first, first + length - 1):
        s.frame_set(t)
        assert s.camera and s.camera.data.lens > 0
    if shot in ('two-blocks', 'ten-minutes'):
        window_focus(s, shot)
    if shot == 'waiting':
        window_light(s)
    print('Verified camera', shot, first, length, flush=True)


def captions(film):
    def frame(clock):
        h, m, s, ms = map(int, re.split('[:.]', clock))
        return (h*3600+m*60+s)*FPS+(ms*FPS+500)//1000
    end = 0
    for block in (HERE/(film+'.vtt')).read_text().strip().split('\n\n')[1:]:
        timing, line = block.split('\n', 1)
        a, z = map(frame, timing.split(' --> '))
        assert end <= a < z <= FRAMES
        yield a+1, z+1, line
        end = z


def prepare(film):
    title = TITLES[film]
    edit = STUDIO/(title+'.blend')
    mov = STUDIO/'Picture'/(title+'.mov')
    music = [STUDIO/'Sound'/film/(name+'.flac') for name in STEMS]
    # An editor who restored only the timelines has the print records in
    # Picture. On the grading machine also compare with the original export.
    report = WORK/'Films'/(film+'.json')
    if args.verify and not report.is_file():
        report = STUDIO/'Picture'/(film+'.json')
    record = json.loads(report.read_text())
    assert record['edition'] == film and record['frames'] == FRAMES and record['fps'] == FPS
    if not args.verify:
        copy(WORK/'Films'/mov.name, mov)
        for dst in music:
            copy(WORK/'mix'/film/dst.name, dst)
        for ext in ('.vtt', '.json'):
            copy(WORK/'Films'/(film+ext), STUDIO/'Picture'/(film+ext))
    assert sha(mov) == record['prints'][mov.name]
    assert sha(STUDIO/'Picture'/(film+'.vtt')) == sha(HERE/(film+'.vtt'))
    assert json.loads((STUDIO/'Picture'/(film+'.json')).read_text()) == record
    for f in music:
        data = json.loads(subprocess.check_output([
            'ffprobe','-loglevel','error','-show_streams','-of','json',str(f)]))['streams'][0]
        assert data['channels'] == 2 and data['time_base'] == '1/48000'
        assert data['bits_per_raw_sample'] == '24' and int(data['duration_ts']) == FRAMES*2000
    return title, edit, mov, music, record['prints'][mov.name]


def fit():
    for area in b.context.screen.areas:
        if area.type == 'SEQUENCE_EDITOR':
            view = area.spaces.active
            view.show_region_ui = False
            view.show_seconds = True
            view.proxy_render_size = 'NONE'
            region = next(r for r in area.regions if r.type == 'WINDOW')
            with b.context.temp_override(area=area, region=region):
                if view.view_type == 'SEQUENCER' and b.ops.sequencer.view_all.poll():
                    b.ops.sequencer.view_all()
                if view.view_type == 'PREVIEW' and b.ops.sequencer.view_all_preview.poll():
                    b.ops.sequencer.view_all_preview()


def make_timeline(film, title, edit, mov, music, identity):
    b.ops.wm.read_factory_settings(app_template='Video_Editing')
    s = b.context.scene
    s.name = 'The Last Human  /  '+title
    s.frame_start, s.frame_end = 1, FRAMES
    s.sync_mode, s.use_audio, s.use_audio_scrub = 'AUDIO_SYNC', True, False
    s.audio_volume = 1
    r = s.render
    r.fps, r.fps_base, r.resolution_percentage = FPS, 1, 100
    r.resolution_x, r.resolution_y = 2560, 1350
    r.pixel_aspect_x = r.pixel_aspect_y = 1
    r.use_sequencer, r.use_motion_blur = True, False
    r.filepath = '//Exports/'+film+'-'
    r.ffmpeg.audio_codec = 'AAC'
    r.ffmpeg.audio_mixrate = 48000
    s.sequencer_colorspace_settings.name = 'sRGB'
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.view_settings.exposure, s.view_settings.gamma = 0, 1
    s['Picture SHA-256'] = identity
    seq = s.sequence_editor_create()
    for ch, label in enumerate([*STEMS, 'Picture', 'English CC'], 1):
        seq.channels[ch].name = label
    for ch, path in enumerate(music, 1):
        snd = seq.strips.new_sound(path.stem, local(path), ch, 1)
        snd.show_waveform = True
        snd.volume = 1
        snd.color_tag = ('COLOR_04','COLOR_03','COLOR_06','COLOR_07')[ch-1]
        snd.select = False
        snd['SHA-256'] = sha(path)
    guide = [
        'THE LAST HUMAN   /   ' + title.upper(), '',
        '30 seconds    •    24 fps    •    stereo    •    English CC', '',
        'Press Space to play. Page Up and Page Down visit the cut points.',
        'Channels 1–4 are the four 24-bit stems. Keep them at unity to match the game.',
        'Channel 5 cuts the graded ProRes master. Channel 6 holds optional captions.',
        'Each picture strip lists its Blender camera file and original source range.',
        'Open the corresponding file in Cameras to work on a shot in 3D.',
        'Render settings in these files export to a separate Exports directory.',
        '', 'TIME          CUT                              CAMERA ROLL', '']
    cursor = 0
    for i, (roll, cue) in enumerate(zip(CUT[film], LABELS[film], strict=True), 1):
        shot, stage, first, count = roll
        label = f'{i:02}   ·   {cue}'
        strip = seq.strips.new_movie(label, local(mov), 5, 1)
        strip.left_handle, strip.right_handle = cursor+1, cursor+count+1
        strip.use_proxy, strip.select = False, False
        strip['Camera'] = local(camera_file(shot))
        strip['Stage'] = stage
        strip['Source in'], strip['Source out'] = first, first+count-1
        strip.color_tag = ('COLOR_03' if cursor < 262 else 'COLOR_01' if cursor < 466 else 'COLOR_06') \
            if film == 'first-call' else ('COLOR_06' if cursor < 312 else 'COLOR_04' if film == 'daybreak' else 'COLOR_01')
        s.timeline_markers.new(label, frame=cursor+1)
        sec, fr = divmod(cursor, FPS)
        guide.append(f'00:{sec:02}:{fr:02}      {label:31}  {shot}.blend   {first}–{first+count-1}')
        cursor += count
    assert cursor == FRAMES
    for i, (a, z, line) in enumerate(captions(film), 1):
        sub = seq.strips.new_effect(f'English {i:02}', 'TEXT', 6, a, length=z-a)
        sub.text, sub.font_size, sub.anchor_y, sub.location = line, 40, 'BOTTOM', (.5,.075)
        sub.use_shadow, sub.use_outline = True, True
        sub.color_tag, sub.select = 'COLOR_05', False
    seq.channels[6].mute = True
    b.data.texts.new(title+' • Edit notes').write('\n'.join(guide)+'\n')
    s.frame_set(1)
    fit()
    save(edit)


def timeline(film):
    title, edit, mov, music, identity = prepare(film)
    if not args.verify:
        with chdir(STUDIO):
            make_timeline(film, title, edit, mov, music, identity)
    b.ops.wm.open_mainfile(filepath=str(edit), use_scripts=False, load_ui=True)
    s = b.context.scene
    assert s['Picture SHA-256'] == identity
    assert (s.render.resolution_x, s.render.resolution_y) == (2560,1350)
    assert (s.render.fps, s.frame_start, s.frame_end) == (FPS,1,FRAMES)
    assert s.view_settings.view_transform == 'Standard' and s.render.use_sequencer
    seq = s.sequence_editor
    def media(kind):
        return sorted((p for p in seq.strips if p.type == kind), key=lambda p:(p.left_handle,p.channel))
    assert seq.channels[6].mute and all(not seq.channels[i].mute for i in range(1,6))
    assert len(s.timeline_markers) == len(CUT[film])
    for snd, path in zip(media('SOUND'), music, strict=True):
        assert checked(snd.sound.filepath) == path and sha(path) == snd['SHA-256']
        assert snd.duration == FRAMES and snd.left_handle == 1 and snd.volume == 1 and not snd.mute
    cursor = 0
    for strip, (name, stage, first, count) in zip(media('MOVIE'), CUT[film], strict=True):
        assert checked(strip.filepath) == mov and checked(strip['Camera']) == camera_file(name)
        assert strip['Stage'] == stage and strip['Source in'] == first and strip['Source out'] == first+count-1
        assert strip.content_start == 1 and strip.content_duration == FRAMES and strip.duration == count
        assert strip.left_handle == cursor+1 and strip.fps == FPS and not strip.mute
        assert s.timeline_markers[strip.name].frame == cursor+1
        cursor += count
    assert cursor == FRAMES
    for sub, (a,z,line) in zip(media('TEXT'), captions(film), strict=True):
        assert (sub.left_handle,sub.right_handle,sub.text) == (a,z,line)
    print('Verified edit', title, len(CUT[film]), 'shots,', len(media('TEXT')), 'captions, four 24-bit stems', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=WORK/'Studio')
    parser.add_argument('--film', nargs='+', choices=list(CUT), default=list(CUT))
    parser.add_argument('--verify', action='store_true')
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--editor-only', action='store_true')
    group.add_argument('--cameras', nargs='+', choices=list(ROLLS))
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if not b.app.background:
        raise RuntimeError('Run studio.py with Blender in background mode')
    STUDIO = args.out.resolve()
    if args.cameras:
        for name in args.cameras:
            camera(name)
    else:
        for film in args.film:
            if not args.editor_only:
                for name, *_ in CUT[film]:
                    camera(name)
            timeline(film)
