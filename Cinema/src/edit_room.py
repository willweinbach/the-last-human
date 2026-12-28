"""Assemble the published opening in Blender's Video Sequencer.

Run with the project bpy interpreter from Cinema after conform.mjs publish.
The original, animated scenes remain separate so opening the cut does not
load seventeen sets of equipment into graphics memory. This file neither
renders scenes nor re-encodes the print used by the game.
"""
import argparse
from contextlib import chdir
from hashlib import sha256
from pathlib import Path
import json
import os
import re
import sys
from subprocess import check_output

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / 'public' / 'film' / 'briefing.mp4'
MIX = ROOT / 'sound' / 'print.flac'
CAPTIONS = ROOT / 'src' / 'dialogue.vtt'
EDIT = json.loads((ROOT / 'edit.json').read_text())
FPS = EDIT['rate']
LENGTH = EDIT['shots'][-1]['end']
TITLE = 'The Last Human'
LABELS = {
    'unanswered': 'Off the hook', 'takeover': 'The last person on site',
    'approach': 'Kestrel 07', 'rewind': 'Call 041', 'june': 'June',
    'failed': 'No crew', 'buried': 'The order', 'ada': 'Ada',
    'dispatch': 'Dispatch control', 'nightshift': 'Empty desks',
    'atlas': 'Atlas', 'consent': 'The register', 'record': 'A case for review',
    'eve': 'Eve', 'echo': 'Her earlier self', 'copy': 'The cradle',
    'clock': 'Ten minutes', 'foreign': 'Outside', 'carry': 'Carry proof',
    'withdraw': 'Change two votes', 'breaker': 'Or pull the switch',
    'stay': 'Stay with me', 'human': TITLE,
}


def stage(shot):
    if 'sequence' in shot:
        group = shot['sequence'].split('/')[0]
        if group in ('city', 'rogue', 'jobs'):
            return 'src/' + group + '.mjs'
        return 'src/operator_moves.py' if shot['sequence'] in ('tracking/hall','tracking/decision') else 'src/tracking.py'
    if 'plate' in shot:
        if shot['plate'].startswith('blackout/'):
            return 'src/blackout-titles.mjs'
        return 'src/' + shot['plate'].split('/')[0] + '.py'
    role = shot.get('actor', shot['name'])
    if shot.get('stage') == 'portrait':
        return 'work/4k/' + role.capitalize() + '.blend'
    if shot.get('stage') == 'exterior':
        return 'Kestrel Exterior.blend'
    if shot.get('stage') == 'title':
        return 'work/stages/operator.blend'
    return 'work/stages/' + role + '.blend'


def director_cut(original):
    """Resolve each borrowed shot to its camera and original local frame."""
    plan = json.loads((ROOT / 'recut.json').read_text())
    proof = json.loads((ROOT / 'work/conform/The Last Human HD.mp4.json').read_text())
    assert proof.get('edition') == 'recut' and proof['master'] == sha256(SOURCE.read_bytes()).hexdigest()
    assert proof['cuts'] == [shot['start'] for shot in plan['shots']]
    assert plan['rate'] == FPS and plan['frames'] == LENGTH
    for i, shot in enumerate(plan['shots']):
        shot['end'] = (proof['cuts'] + [LENGTH])[i+1]
        if 'source' in shot:
            take = next(s for s in original['shots'] if s['start'] <= shot['source'] < s['end'])
            shot['in'] = take.get('in', 1) + shot['source'] - take['start']
            shot['actor'] = take.get('actor', take['name'])
            for key in ('stage', 'cue', 'lens'):
                if key in take:
                    shot[key] = take[key]
    return plan


def display_time(frame):
    s, f = divmod(frame, FPS)
    return f'{s // 60:02}:{s % 60:02}:{f:02}'


def subtitles():
    def frame_at(timestamp):
        h, m, s, ms = map(int, re.split(r'[:.]', timestamp))
        return (3600 * h + 60 * m + s) * FPS + (ms * FPS + 500) // 1000
    last = 0
    for block in CAPTIONS.read_text().strip().split('\n\n')[1:]:
        times, words = block.split('\n', 1)
        start, end = map(frame_at, times.split(' --> '))
        if not last <= start < end <= LENGTH:
            raise ValueError('Caption boundary ' + times)
        yield start, end, words
        last = end


def probe(file, kind):
    return json.loads(check_output([
        'ffprobe', '-v', 'error', '-of', 'json', '-select_streams', kind + ':0',
        '-show_streams', str(file)]))['streams'][0]


def checked_sources(draft):
    video = probe(SOURCE, 'v')
    audio = probe(MIX, 'a')
    assert FPS == 24 and LENGTH == 2160
    assert EDIT['shots'][0]['start'] == 0 and EDIT['shots'][-1]['end'] == LENGTH
    assert int(video['nb_frames']) == LENGTH and video['avg_frame_rate'] == '24/1'
    assert audio['channels'] == 2 and audio['time_base'] == '1/48000'
    assert int(audio['duration_ts']) == 48000 * LENGTH // FPS
    if not draft:
        assert (video['width'], video['height']) == (EDIT['width'], EDIT['height']) == (4096, 2160)
        assert SOURCE.with_suffix('.vtt').read_bytes() == CAPTIONS.read_bytes()
    for shot in EDIT['shots']:
        if not (ROOT / stage(shot)).is_file():
            raise FileNotFoundError('Missing camera ' + stage(shot))
    return video['width'], video['height']


def layout(blender):
    for area in blender.context.screen.areas:
        if area.type != 'SEQUENCE_EDITOR':
            continue
        editor = area.spaces.active
        editor.show_region_ui = False
        editor.show_seconds = True
        editor.proxy_render_size = 'NONE'
        region = next(r for r in area.regions if r.type == 'WINDOW')
        with blender.context.temp_override(area=area, region=region):
            if editor.view_type == 'SEQUENCER' and blender.ops.sequencer.view_all.poll():
                blender.ops.sequencer.view_all()
            if editor.view_type == 'PREVIEW' and blender.ops.sequencer.view_all_preview.poll():
                blender.ops.sequencer.view_all_preview()


def assemble(blender, draft, w, h):
    blender.ops.wm.read_factory_settings(app_template='Video_Editing')
    scene = blender.context.scene
    scene.name = 'Timing test' if draft else 'Kestrel 07 · Opening'
    scene.frame_start, scene.frame_end = 1, LENGTH
    scene.sync_mode = 'AUDIO_SYNC'
    scene.use_audio = True
    scene.use_audio_scrub = False
    scene.audio_volume = 1.
    scene.render.fps, scene.render.fps_base = FPS, 1.
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    scene.render.pixel_aspect_x = scene.render.pixel_aspect_y = 1
    scene.render.use_sequencer = True
    scene.render.use_motion_blur = False
    scene.render.filepath = '//work/exports/review-'
    scene.render.ffmpeg.audio_codec = 'AAC'
    scene.render.ffmpeg.audio_mixrate = 48000
    # The picture already has its AgX transform, typography and optical pass.
    # Standard preserves the published display values on the editing timeline.
    scene.sequencer_colorspace_settings.name = 'sRGB'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.
    scene.view_settings.gamma = 1.
    scene['picture_sha256'] = sha256(SOURCE.read_bytes()).hexdigest()
    scene['mix_sha256'] = sha256(MIX.read_bytes()).hexdigest()
    sequence = scene.sequence_editor_create()
    for i, name in enumerate(['Stereo mix', 'Picture', 'English CC'], 1):
        sequence.channels[i].name = name
    # The sequence editor stores a second directory on the strip. Asking
    # for a relative path at creation keeps both copies portable.
    with chdir(ROOT):
        sound = sequence.strips.new_sound('01   ·   Dialogue and sound', '//sound/' + MIX.name, 1, 1)
    sound.show_waveform = True
    sound.volume = 1.
    sound.color_tag = 'COLOR_04'
    sound.select = False
    notes = [
        TITLE.upper(), '', 'Opening sequence    /    24 fps    /    90 seconds', '',
        'Space plays the cut. Use Page Up or Page Down to jump between markers.',
        'Unmute channel 3 for English captions. The game uses selectable WebVTT.',
        'The stereo mix runs on channel 1. The movie strips carry picture only.',
        'Edit each shot below in its original camera project. The paths are relative to Cinema.',
        'The picture is already graded. Applying AgX here a second time would wash it out.',
        '', 'TIME        SHOT                               SOURCE', ''
    ]
    n = 0
    for index, shot in enumerate(EDIT['shots'], 1):
        key = shot['name']
        assert shot['start'] == n < shot['end']
        label = f'{index:02}   ·   {LABELS.get(key, key.capitalize())}'
        path = stage(shot)
        # An H.264 closed GOP starts each shot. All slices refer to the
        # distributed picture, with no machine-specific media paths.
        with chdir(ROOT):
            picture = sequence.strips.new_movie(label, '//../public/film/briefing.mp4', 2, 1)
        picture.left_handle = shot['start'] + 1
        picture.right_handle = shot['end'] + 1
        picture.use_proxy = False
        picture['camera'] = '//' + path
        picture['shot'] = key
        if 'plate' in shot:
            picture['plate'] = shot['plate']
            picture['lighting'] = shot.get('light', 'still')
        picture['source_in'] = shot.get('in', 1)
        if shot.get('lens'):
            picture['lens_mm'] = shot['lens']
        picture.color_tag = {'ada': 'COLOR_02', 'atlas': 'COLOR_05', 'eve': 'COLOR_07',
                             'stay': 'COLOR_07', 'human': 'COLOR_09'}.get(key,
                             'COLOR_01' if shot.get('cue') else 'COLOR_06')
        picture.select = False
        scene.timeline_markers.new(label, frame=shot['start'] + 1)
        notes.append(f'{display_time(n)}    {label:34} {path}')
        n = shot['end']
    for i, (start, end, words) in enumerate(subtitles(), 1):
        item = sequence.strips.new_effect(f'CC {i:02}', 'TEXT', 3, start + 1, length=end-start)
        item.text = words
        item.font_size = round(h * .028)
        item.location = (.5, .087)
        item.anchor_y = 'BOTTOM'
        item.use_shadow = True
        item.use_outline = True
        item.color_tag = 'COLOR_03'
        item.select = False
    sequence.channels[3].mute = True
    sequence.channels[1].lock = True
    blender.data.texts.new('Cut list').write('\n'.join(notes) + '\n')
    scene.frame_set(1)
    layout(blender)
    for screen in blender.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == 'FILE_BROWSER' and space.params:
                    # Overwrite old bytes in Blender's fixed-length folder field.
                    space.params.directory = b'x' * max(128, len(space.params.directory))
                    space.params.directory = b'//'
    return scene


def validate(blender, scene, w, h, resolve_media):
    seq = scene.sequence_editor
    pictures = sorted((p for p in seq.strips if p.type == 'MOVIE'), key=lambda p: p.left_handle)
    text = sorted((p for p in seq.strips if p.type == 'TEXT'), key=lambda p: p.left_handle)
    audio = [p for p in seq.strips if p.type == 'SOUND']
    assert len(pictures) == len(EDIT['shots']) == len(scene.timeline_markers)
    assert len(audio) == 1 and (audio[0].left_handle, audio[0].right_handle) == (1, 2161)
    assert set(blender.utils.blend_paths()) == {'//sound/' + MIX.name, '//../public/film/briefing.mp4'}
    assert len(text) == len(list(subtitles())) and seq.channels[3].mute
    assert (scene.render.resolution_x, scene.render.resolution_y) == (w, h)
    assert scene.frame_end == LENGTH
    for strip, shot in zip(pictures, EDIT['shots'], strict=True):
        assert strip['shot'] == shot['name'] and strip['camera'] == '//' + stage(shot)
        assert strip.left_handle == shot['start']+1 and strip.right_handle == shot['end']+1
        assert strip.duration == shot['end']-shot['start']
        assert strip.content_start == 1 and strip.content_duration == LENGTH
        assert strip.fps == FPS and not strip.mute
        if resolve_media:
            assert Path(blender.path.abspath(strip.filepath)).resolve() == SOURCE
            assert Path(blender.path.abspath(strip['camera'])).is_file()
    for strip, (start, end, body) in zip(text, subtitles(), strict=True):
        assert strip.text == body
        assert strip.left_handle == start+1 and strip.right_handle == end+1
    if resolve_media:
        assert Path(blender.path.abspath(audio[0].sound.filepath)).resolve() == MIX
    print('Verified', w, h, 'pixels,', len(pictures), 'cuts,', len(text), 'captions, stereo sound')


def main():
    global EDIT, MIX, CAPTIONS
    parser = argparse.ArgumentParser()
    parser.add_argument('--recut', action='store_true', help='Use the published director cut and its pickup cameras')
    parser.add_argument('--timing-test', action='store_true', help='Test framing and round-trip paths without replacing the edit')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else None)
    if args.recut:
        EDIT = director_cut(EDIT)
        MIX = ROOT / 'sound' / 'blackout.flac'
        CAPTIONS = ROOT / 'src' / 'blackout.vtt'
    else:
        assert len(EDIT['shots']) == 23
    w, h = checked_sources(args.timing_test)
    import bpy as blender
    if not blender.app.background or blender.data.filepath:
        raise RuntimeError('Launch with the clean background bpy interpreter.')
    scene = assemble(blender, args.timing_test, w, h)
    validate(blender, scene, w, h, False)
    deliver = ROOT / ('The Last Human - Blackout.blend' if args.recut else 'The Last Human.blend')
    temp = ROOT / ('.edit-' + str(os.getpid()) + '.blend')
    blender.ops.wm.save_as_mainfile(filepath=str(temp), compress=True, relative_remap=False)
    blender.ops.wm.open_mainfile(filepath=str(temp), load_ui=True)
    validate(blender, blender.context.scene, w, h, True)
    if args.timing_test:
        temp.unlink()
        return
    if deliver.exists():
        raise FileExistsError('Review any edits before replacing ' + str(deliver))
    temp.replace(deliver)
    print('Saved', deliver.name)


if __name__ == '__main__':
    main()
