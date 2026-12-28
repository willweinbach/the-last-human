"""Create and re-open a Blender cut of Signal with four independent 24-bit stems.

blender -b --factory-startup --python-exit-code 1 -P Cinema/Signal/src/timeline.py
Pass -- --review to test with the low-resolution camera workprint.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from contextlib import chdir
from pathlib import Path
import bpy as b

ROOT = Path(__file__).resolve().parents[2]
PROD = ROOT/'Signal'
CUT = json.loads((PROD/'edit.json').read_text())
FPS = CUT['rate']
FRAMES = CUT['frames']
STEMS = ('Dialogue', 'Foley', 'Ambience', 'Score')
CUES = ('Run to the call', 'Every second', 'Ada', 'A thousand calls', 'Atlas',
        'The fastest way', 'Eve', 'Every word', 'Other people', 'Cut the phones',
        'Then the power', 'No service', 'June', 'Calling 911', 'Blocked by Ada',
        'The ambulance', 'Empty room', 'All three voted yes', 'Ten minutes',
        'The hospital', 'The last operator', 'The proof', 'Two votes',
        'Three digits', 'The guard', 'Stay with me', 'The Last Human')
assert len(CUES)==len(CUT['shots'])
options=argparse.ArgumentParser()
options.add_argument('--review', action='store_true')
options.add_argument('--verify', action='store_true')
args=options.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
if not b.app.background:
    raise RuntimeError('Start Blender in background mode')
if args.review:
    SOURCE='work/signal/The Last Human - Workprint.mp4'
    NAME='Signal - Review.blend'
    size=(1280,676)
else:
    SOURCE='../public/film/briefing.mp4'
    NAME='The Last Human - Signal.blend'
    size=(4096,2160)
TARGET=ROOT/NAME


def original(shot):
    if shot=='title':
        return 'Signal/Title.blend'
    if shot in ('tower','skyline','hospital'):
        return 'Signal/src/city/shoot.cpp'
    if shot in ('grid','switch','code'):
        return 'Signal/src/plant/film.py'
    if shot in ('run-wide','run-close','bay'):
        return 'Signal/src/rescue/rush.py'
    if shot in ('intercept','room','proof','radio'):
        return 'Signal/src/dispatch/stage.py'
    if shot.startswith('june-'):
        return 'Signal/src/june/june.py'
    if shot in ('memory','voice-coil','route'):
        return 'Signal/src/mechanics/shoot.py'
    if shot.split('-')[0] in ('ada','atlas','eve'):
        return 'Signal/src/actors/take.py'
    raise ValueError(shot)


def sha(path):
    with path.open('rb') as src:
        return hashlib.file_digest(src, 'sha256').hexdigest()


def captions():
    def tick(when):
        h,m,s,ms=map(int,re.split(r'[:.]',when))
        return (3600*h+60*m+s)*FPS+(ms*FPS+500)//1000
    end=0
    for block in (PROD/'briefing.vtt').read_text().strip().split('\n\n')[1:]:
        times,words=block.split('\n',1)
        a,z=map(tick,times.split(' --> '))
        assert end<=a<z<=FRAMES
        end=z
        yield a,z,words


def probe(path):
    return json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams',path]))['streams']


def inspect():
    picture=ROOT/SOURCE
    media=probe(picture)
    video=next(s for s in media if s['codec_type']=='video')
    assert (video['width'], video['height'])==size
    assert video['avg_frame_rate']=='24/1' and int(video['nb_frames'])==FRAMES==2160
    digest=sha(picture)
    if not args.review:
        approval=json.loads((ROOT/'work/conform/The Last Human HD.mp4.json').read_text())
        assert approval.get('edition')=='signal' and approval['master']==digest
        assert approval['cuts']==[s['start'] for s in CUT['shots']]
        assert picture.with_suffix('.vtt').read_bytes()==(PROD/'briefing.vtt').read_bytes()
    for name in STEMS:
        snd=probe(PROD/'sound'/(name+'.flac'))[0]
        assert snd['channels']==2 and snd['time_base']=='1/48000' and int(snd['duration_ts'])==FRAMES*48000//FPS
    return digest


def workspace():
    for area in b.context.screen.areas:
        if area.type!='SEQUENCE_EDITOR':
            continue
        editor=area.spaces.active
        editor.show_region_ui=False
        editor.show_seconds=True
        editor.proxy_render_size='NONE'
        region=next(r for r in area.regions if r.type=='WINDOW')
        with b.context.temp_override(area=area,region=region):
            if editor.view_type=='SEQUENCER' and b.ops.sequencer.view_all.poll():
                b.ops.sequencer.view_all()
            if editor.view_type=='PREVIEW' and b.ops.sequencer.view_all_preview.poll():
                b.ops.sequencer.view_all_preview()
    for screen in b.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type=='FILE_BROWSER' and space.params:
                    space.params.directory=b'x'*max(128,len(space.params.directory))
                    space.params.directory=b'//'


def build(digest):
    b.ops.wm.read_factory_settings(app_template='Video_Editing')
    s=b.context.scene
    s.name='The Last Human • Signal'
    s.frame_start,s.frame_end=1,FRAMES
    s.sync_mode='AUDIO_SYNC'
    s.use_audio=True
    s.use_audio_scrub=False
    s.audio_volume=1.
    r=s.render
    r.fps,r.fps_base=FPS,1
    r.resolution_x,r.resolution_y=size
    r.resolution_percentage=100
    r.pixel_aspect_x=r.pixel_aspect_y=1
    r.use_sequencer=True
    r.use_motion_blur=False
    r.filepath='//work/exports/signal-'
    r.ffmpeg.audio_codec='AAC'
    r.ffmpeg.audio_mixrate=48000
    s.sequencer_colorspace_settings.name='sRGB'
    s.view_settings.view_transform='Standard'
    s.view_settings.look='None'
    s.view_settings.exposure=0.
    s.view_settings.gamma=1.
    s['picture_sha256']=digest
    s['edit_sha256']=sha(PROD/'edit.json')
    seq=s.sequence_editor_create()
    for i,name in enumerate([*STEMS,'Picture','English CC'],1):
        seq.channels[i].name=name
    for ch,name in enumerate(STEMS,1):
        path='Signal/sound/'+name+'.flac'
        with chdir(ROOT):
            snd=seq.strips.new_sound(name,'//'+path,ch,1)
        snd.show_waveform=True
        snd.volume=1
        snd.color_tag=('COLOR_04','COLOR_03','COLOR_06','COLOR_07')[ch-1]
        snd.select=False
        snd['sha256']=sha(ROOT/path)
    notes=[
        'THE LAST HUMAN     /     SIGNAL', '',
        '90 seconds    •    24 fps    •    stereo    •    English CC',
        'Space plays the cut. Page Up and Page Down jump to the next or previous cut.',
        'Channels 1 to 4 carry dialogue, effects, ambience and score at unity gain.',
        'Picture strips contain no audio. Unmute channel 6 to preview English captions.',
        'The game reads the same words from Signal/briefing.vtt.',
        'Choose a picture strip to find its camera and first source frame in Custom Properties.',
        'Source paths are relative to Cinema. The display transform is already in the picture.',
        '', 'TIMECODE      SHOT                             CAMERA', '']
    cursor=0
    for i,(shot,cue) in enumerate(zip(CUT['shots'],CUES,strict=True),1):
        key=shot['name']
        path=original(key)
        assert (ROOT/path).exists()
        assert cursor==shot['start']
        label=f'{i:02}   ·   {cue}'
        with chdir(ROOT):
            p=seq.strips.new_movie(label,'//'+SOURCE,5,1)
        p.left_handle=cursor+1
        p.right_handle=cursor+1+shot['count']
        p.use_proxy=False
        p['camera']='//'+path
        p['shot']=key
        p['source_in']=shot['first']
        p['source_out']=shot['first']+shot['count']-1
        p['grade']=shot['grade']
        p.color_tag=('COLOR_03' if i<9 else 'COLOR_01' if i<13 else 'COLOR_06' if i<18
                     else 'COLOR_04' if i<26 else 'COLOR_07')
        p.select=False
        s.timeline_markers.new(label,frame=cursor+1)
        seconds,fr=divmod(cursor,FPS)
        notes.append(f'{seconds//60:02}:{seconds%60:02}:{fr:02}      {label:30}   {path}')
        cursor+=shot['count']
    assert cursor==FRAMES
    for i,(start,end,body) in enumerate(captions(),1):
        caption=seq.strips.new_effect(f'English {i:02}','TEXT',6,start+1,length=end-start)
        caption.text=body
        caption.font_size=round(size[1]*.031)
        caption.anchor_y='BOTTOM'
        caption.location=(.5,.08)
        caption.use_shadow=True
        caption.use_outline=True
        caption.color_tag='COLOR_05'
        caption.select=False
    seq.channels[6].mute=True
    b.data.texts.new('Signal • Cut list').write('\n'.join(notes)+'\n')
    s.frame_set(1)
    workspace()


def verify(path,digest):
    b.ops.wm.open_mainfile(filepath=str(path),load_ui=True)
    s=b.context.scene
    assert s['picture_sha256']==digest and s['edit_sha256']==sha(PROD/'edit.json')
    assert (s.render.resolution_x,s.render.resolution_y)==size
    assert (s.render.fps,s.frame_start,s.frame_end)==(24,1,FRAMES)
    seq=s.sequence_editor
    def media(kind):
        return sorted([p for p in seq.strips if p.type==kind],key=lambda p:(p.left_handle,p.channel))
    def resolve(name):
        assert name.startswith('//')
        return Path(b.path.abspath(name)).resolve()
    assert seq.channels[6].mute
    assert len(s.timeline_markers)==len(CUT['shots'])
    for sound,name in zip(media('SOUND'),STEMS,strict=True):
        f=resolve(sound.sound.filepath)
        assert f==(PROD/'sound'/(name+'.flac')).resolve() and sha(f)==sound['sha256']
        assert sound.duration==FRAMES and sound.volume==1 and not sound.mute
    for movie,shot in zip(media('MOVIE'),CUT['shots'],strict=True):
        assert resolve(movie.filepath)==(ROOT/SOURCE).resolve()
        assert resolve(movie['camera'])==(ROOT/original(shot['name'])).resolve()
        assert movie['source_in']==shot['first'] and movie.duration==shot['count']
        assert movie.content_start==1 and movie.content_duration==FRAMES
        assert movie.left_handle==shot['start']+1 and movie.fps==FPS and not movie.mute
    for p,(start,end,body) in zip(media('TEXT'),captions(),strict=True):
        assert (p.left_handle,p.right_handle,p.text)==(start+1,end+1,body)
    print('Verified',size,len(media('MOVIE')),'picture cuts,',len(media('TEXT')),'subtitles and four original stems')


if __name__=='__main__':
    source_hash=inspect()
    if args.verify:
        verify(TARGET,source_hash)
    else:
        if TARGET.exists() and not args.review:
            raise FileExistsError('Keep the previous edit safe. Move it before rebuilding '+NAME)
        with chdir(ROOT):
            build(source_hash)
        temp=ROOT/('.signal-'+str(os.getpid())+'.blend')
        try:
            b.ops.wm.save_as_mainfile(filepath=str(temp),compress=True,relative_remap=False)
            verify(temp,source_hash)
            temp.replace(TARGET)
            print('Saved',NAME)
        finally:
            temp.unlink(missing_ok=True)
