"""Collect the opening edit and editable cameras without running a renderer.

From Cinema, use the project's bpy interpreter with -B. No automatic script
execution, dependency installations or writes to the production files.
"""
import argparse
import hashlib
import json
import os
import shutil
import ctypes
import tempfile
from pathlib import Path

for env in ('OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','VECLIB_MAXIMUM_THREADS','TBB_NUM_THREADS'):
    os.environ[env]='1'
import bpy

TITLE='The Last Human.blend'
MEDIA=Path('Media')
MOVIE=MEDIA/'Opening'/'briefing.mp4'
AUDIO=MEDIA/'Opening'/'print.flac'
C=Path.cwd()
P=C.parent


def ensure(ok,message):
    if not ok:
        raise ValueError(message)


def read_scene(path):
    # Blender's native status stream otherwise contains every absolute path.
    flush=ctypes.CDLL(None).fflush
    old=os.dup(1)
    try:
        flush(None)
        with open(os.devnull,'wb') as mute: os.dup2(mute.fileno(),1)
        bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=True,use_scripts=False)
    finally:
        flush(None)
        os.dup2(old,1)
        os.close(old)


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    prefs=bpy.context.preferences
    prefs.filepaths.use_scripts_auto_execute=False
    prefs.filepaths.use_auto_save_temporary_files=False
    prefs.filepaths.file_preview_type='NONE'
    prefs.filepaths.save_version=0
    prefs.system.use_gpu_subdivision=False
    prefs.system.use_hardware_video_decoding=False
    ensure(path.is_file() and not path.is_symlink(),'Missing original '+path.name)
    read_scene(path)
    ensure(len(bpy.data.scenes)==1 and not bpy.data.libraries,'Unexpected linked scene')
    return bpy.context.scene


def fix(item,key,value):
    # Blender's fixed-length filename fields can retain old bytes after a
    # shorter replacement. Overwrite them before assigning the new reference.
    old=getattr(item,key)
    width=max(len(old),512 if key in ('filepath_raw','directory') or isinstance(item,bpy.types.RenderSettings) else 0)
    if width>len(value):
        setattr(item,key,('x' if isinstance(old,str) else b'x')*width)
    setattr(item,key,value)
    ensure(getattr(item,key)==value,'Truncated field '+key)


def save(path,scene,uncompressed=False):
    for screen in bpy.data.screens:
        for area in screen.areas:
            for sp in area.spaces:
                if sp.type=='FILE_BROWSER' and sp.params:
                    fix(sp.params,'directory',b'//')
    prefix='//../' if scene.camera else '//'
    fix(scene.render,'filepath',prefix+'Renders/'+path.stem+'/')
    path.parent.mkdir(parents=True,exist_ok=True)
    ensure(not path.exists(),'Duplicate file '+path.name)
    rc=bpy.ops.wm.save_as_mainfile(filepath=str(path),relative_remap=False,
                                   copy=True,compress=not uncompressed)
    ensure('FINISHED' in rc,'Unable to save '+path.name)


def stage(shot):
    key=shot.get('actor',shot['name'])
    if shot.get('stage')=='portrait': return Path('work/4k')/(key.capitalize()+'.blend')
    if shot.get('stage')=='exterior': return Path('Kestrel Exterior.blend')
    if shot.get('stage')=='title': key='operator'
    return Path('work/stages')/(key+'.blend')


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def package_name(src):
    # Only the known source libraries and the checked on-set monitor files.
    fr=src.relative_to(P)
    if fr.parent==Path('output/imagegen') and src.suffix=='.png':
        return MEDIA/'Surfaces'/src.name
    if (fr.parent in (Path('.local/reels/assembly21'),Path('.local/reels/assembly23'),
                      Path('.local/reels/assembly27')) and src.name in
            ('type.png','displays-0.png','displays-1.png')) or fr==Path('public/instruments/studio.webp'):
        return MEDIA/'Displays'/src.name
    if (len(fr.parts)==5 and fr.parts[:2]==('Cinema','work') and
            fr.parts[2] in ('live','panels') and fr.name=='0001.png'):
        return MEDIA/'Screens'/Path(*fr.parts[2:])
    raise ValueError('Unknown input '+src.name)


def source(raw,base):
    p=Path(bpy.path.abspath(raw,start=str(base))).resolve()
    ensure(p.is_relative_to(P) and p.is_file(),'Unresolved scene input '+p.name)
    return p


def local(raw,base,bundle):
    ensure(raw.startswith('//'),'Unexpected absolute link')
    p=(base/raw[2:]).resolve()
    ensure(p.is_relative_to(bundle) and p.is_file(),'Missing portable input '+p.name)
    return p.relative_to(bundle)


def sequence_lengths(scene):
    frames={}
    for material in bpy.data.materials:
        if material.node_tree:
            for n in material.node_tree.nodes:
                im=getattr(n,'image',None)
                if im and im.source=='SEQUENCE':
                    u=n.image_user
                    ensure((u.frame_start,u.frame_offset,u.use_cyclic,u.use_auto_refresh)==(1,0,False,True)
                           and u.frame_duration==scene.frame_end,'Unexpected monitor timing '+im.name)
                    frames[im.name]=u.frame_duration
    return frames


def images(scene,base,include=None,bundle=None):
    active=sequence_lengths(scene)
    required=set()
    external=set()
    for im in bpy.data.images:
        if not im.filepath: continue
        if im.packed_file:
            ensure(im.source=='FILE' and len(im.packed_files)==1,'Unexpected packed image')
            packed='//Packed/'+Path(im.filepath).name
            if include:
                fix(im,'filepath_raw',packed)
                fix(im.packed_files[0],'filepath',packed)
            ensure(im.filepath==im.packed_files[0].filepath==packed,'Invalid packed path')
            continue
        ensure(im.users and im.source in ('SEQUENCE','FILE'),'Unused or unsupported input '+im.name)
        external.add(im.filepath)
        seq=im.source=='SEQUENCE'
        length=active[im.name] if seq else 1
        if include:
            original=source(im.filepath,base)
            dest=package_name(original)
        else:
            dest=local(im.filepath,base,bundle)
        if seq: ensure(dest.name=='0001.png','Unexpected frame numbering')
        for i in range(1,length+1):
            name=f'{i:04}.png' if seq else dest.name
            target=dest.with_name(name)
            required.add(target.as_posix())
            if include: include(original.with_name(name),target)
        if include: fix(im,'filepath_raw','//../'+dest.as_posix())
    if not include:
        ensure(set(bpy.utils.blend_paths())==external,'Unhandled external input')
    return required,active


def camera_info(scene):
    r=scene.render
    ensure(scene.camera and r.engine=='CYCLES' and
           (r.resolution_x,r.resolution_y,r.resolution_percentage)==(4096,2160,100) and
           (r.fps,r.fps_base)==(24,1) and scene.frame_start==1 and not r.use_motion_blur and
           not scene.camera.data.dof.use_dof,'Unexpected camera or frame settings')
    ensure(scene.cycles.use_adaptive_sampling and 512<=scene.cycles.samples<=2048,
           'Unexpected sampling')
    return dict(frames=scene.frame_end,objects=len(scene.objects),images=len(bpy.data.images),
                vertices=sum(len(m.vertices) for m in bpy.data.meshes),samples=scene.cycles.samples,
                packed=sum(bool(i.packed_file) for i in bpy.data.images),actions=len(bpy.data.actions))


def edit_links(s,plan,base,include=None,bundle=None,*,draft=False):
    e=s.sequence_editor
    pieces=sorted((p for p in e.strips if p.type=='MOVIE'),key=lambda p:p.left_handle)
    audio=[p for p in e.strips if p.type=='SOUND']
    words=[p for p in e.strips if p.type=='TEXT']
    ensure(len({stage(shot) for shot in plan})==22,'Unexpected number of distinct cameras')
    ensure((len(pieces),len(words),len(audio),len(s.timeline_markers))==(23,26,1,23)
           and e.channels[3].mute and (s.frame_start,s.frame_end,s.render.fps)==(1,2160,24),
           'Invalid edit')
    ensure(draft or (s.render.resolution_x,s.render.resolution_y)==(4096,2160),'Preview is not final')
    ensure((audio[0].left_handle,audio[0].right_handle,audio[0].channel)==(1,2161,1)
           and not audio[0].mute and audio[0].volume==1 and e.channels[1].lock,'Incorrect sound track')
    mix=audio[0].sound
    if include:
        ensure(source(mix.filepath,base)==C/'sound/print.flac','Unexpected audio')
        include(C/'sound/print.flac',AUDIO)
        include(P/'public/film/briefing.mp4',MOVIE)
        fix(mix,'filepath','//'+AUDIO.as_posix())
        note=bpy.data.texts['Cut list']
        body=note.as_string().replace('relative to Cinema','relative to this file')
    else:
        ensure(local(mix.filepath,base,bundle)==AUDIO,'Audio missing')
        ensure(s['picture_sha256']==digest(base/MOVIE) and s['mix_sha256']==digest(base/AUDIO),
               'Edit references a different release')
        ensure(set(bpy.utils.blend_paths())=={'//'+MOVIE.as_posix(),'//'+AUDIO.as_posix()},'Unexpected edit input')
    for clip,shot in zip(pieces,plan,strict=True):
        begin,end=shot['start']+1,shot['end']+1
        camera=Path('Scenes')/stage(shot).name
        ensure(clip['shot']==shot['name'] and clip['source_in']==shot.get('in',1)
               and (clip.left_handle,clip.right_handle)==(begin,end) and clip.content_duration==2160
               and clip.fps==24 and not clip.mute,'VSE mismatch at '+shot['name'])
        if include:
            ensure(source(clip.filepath,base)==P/'public/film/briefing.mp4','Unexpected movie')
            ensure(clip['camera']=='//'+stage(shot).as_posix(),'Unexpected camera link')
            # Movie strips store the directory separately from the filename.
            clip.filepath='//'+'x'*220+'/briefing.mp4'
            fix(clip,'filepath','//'+MOVIE.as_posix())
            clip['camera']='//'+camera.as_posix()
            body=body.replace(stage(shot).as_posix(),camera.as_posix())
        else:
            ensure(local(clip.filepath,base,bundle)==MOVIE and
                   local(clip['camera'],base,bundle)==camera,'VSE media mismatch')
    if include:
        note.clear()
        note.write(body)



def save_edit(scene,dest,plain=False):
    # Sound strips keep a second directory independent of Sound.filepath.
    # Create the strip against the relocated mix so that neither keeps the
    # original machine's directory. This preserves the locked track layout.
    tmp=dest/'Placement.blend'
    save(tmp,scene)
    scene=load(tmp)
    seq=scene.sequence_editor
    old=next(x for x in seq.strips if x.type=='SOUND')
    ensure((old.left_handle,old.right_handle,old.channel)==(1,2161,1),'Unexpected sound edit')
    fields={k:getattr(old,k) for k in ('name','volume','pan','show_waveform','color_tag','select','mute','lock')}
    seq.strips.remove(old)
    for item in list(bpy.data.sounds):
        if not item.users: bpy.data.sounds.remove(item)
    new=seq.strips.new_sound(fields['name'],'//'+AUDIO.as_posix(),1,1)
    for k,v in fields.items(): setattr(new,k,v)
    save(dest/TITLE,scene,plain)
    tmp.unlink()


def check(root):
    report=json.loads((root/'Media.json').read_text())
    files={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
    required=set()
    for name,original in report['cameras'].items():
        file=root/'Scenes'/name
        ensure(file.parent==root/'Scenes' and name==file.name,'Bad scene name')
        scene=load(file)
        needs,seq=images(scene,file.parent,bundle=root)
        ensure(original==dict(camera_info(scene),sequences=seq),'Edited camera '+name)
        required.update(needs)
    if report['timeline']:
        edit_links(load(root/TITLE),report['cuts'],root,bundle=root)
        required.update([AUDIO.as_posix(),MOVIE.as_posix()])
    ensure(set(report['cameras'])=={stage(s).name for s in report['cuts']},'Camera list mismatch')
    ensure(required==set(report['media']),'Extra or missing media')
    ensure(files=={'Media.json'}|required|{'Scenes/'+s for s in report['cameras']}|
           ({TITLE} if report['timeline'] else set()),'Extra or missing package file')
    for name,expected in report['media'].items():
        p=root/name
        ensure(p.resolve().is_relative_to(root) and not p.is_symlink() and digest(p)==expected,
               'Missing or modified '+p.name)
    print('Verified',len(report['cameras']),'cameras,',len(required),'external files,',
          len(report['cuts']),'cuts, timeline',report['timeline'],flush=True)


def collect(dest,shots=None):
    plan=json.loads((C/'edit.json').read_text())['shots']
    if shots:
        plan=[s for s in plan if s['name'] in shots]
        ensure(len(plan)==len(set(shots)),'Unknown shot')
    final=dest and not shots
    if final: ensure((C/TITLE).is_file(),'Publish the final Blender timeline first')
    sources,scenes,hashes={},{},{}
    def include(path,rel):
        ensure(path.is_file() and not path.is_symlink(),'Missing '+path.name)
        if rel in sources:
            # Two cuts may use independently frozen copies of the same
            # lettering or display plate. Only identical media can share.
            if sources[rel]!=path:
                ensure(sources[rel].stat().st_size==path.stat().st_size and
                       digest(sources[rel])==digest(path),'Path collision '+path.name)
            return
        sources[rel]=path
        if dest:
            target=dest/rel
            target.parent.mkdir(parents=True,exist_ok=True)
            hashes[rel.as_posix()]=digest(path)
            shutil.copyfile(path,target)
    for shot in plan:
        expected=C/stage(shot)
        actual=expected
        if not dest and not expected.is_file():
            actual=C/'work/proofs/assembly21/stages'/expected.name
        if expected.name not in scenes:
            scene=load(actual)
            meta=camera_info(scene)
            _,seq=images(scene,expected.parent,include=include)
            scenes[expected.name]=dict(meta,sequences=seq)
            if dest:
                if 'negative' in scene: del scene['negative']
                save(dest/'Scenes'/expected.name,scene)
            print(expected.name,meta['images'],'images',list(seq.values()),
                  'archived' if actual!=expected else '',flush=True)
        used=shot.get('in',1)+shot['end']-shot['start']-1
        ensure(used<=scenes[expected.name]['frames'],'Short camera '+expected.name)
    if final:
        scene=load(C/TITLE)
        edit_links(scene,plan,C,include)
        save_edit(scene,dest)
    print(len(scenes),'cameras,',len(sources),'inputs,',
          round(sum(x.stat().st_size for x in sources.values())/1e9,3),'GB external',flush=True)
    if dest:
        doc=dict(cameras=scenes,media=hashes,cuts=plan,timeline=bool(final))
        (dest/'Media.json').write_text(json.dumps(doc,indent=2,ensure_ascii=False)+'\n')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    g=p.add_mutually_exclusive_group(required=True)
    g.add_argument('--inventory',action='store_true')
    g.add_argument('--check',type=Path)
    g.add_argument('--make',type=Path)
    p.add_argument('--shots',nargs='+',help='Camera study only. Omit to collect the final edit.')
    a=p.parse_args()
    ensure(bpy.app.background and not bpy.data.filepath,'Use background bpy')
    if a.check: return check(a.check.resolve())
    if a.inventory: return collect(None,a.shots)
    out=a.make.resolve()
    ensure(not out.exists() and not a.make.is_symlink(),'Choose a new destination')
    with tempfile.TemporaryDirectory(prefix='Studio-',dir=out.parent) as d:
        tmp=Path(d)/'Stage'
        collect(tmp,a.shots)
        moved=tmp.rename(Path(d)/'Relocated copy')
        check(moved)
        ensure(not out.exists(),'Destination already present')
        moved.rename(out)
    print('Saved',out.name)


if __name__=='__main__':
    try:
        main()
    except Exception as exc:
        message=str(exc).replace(str(P),'[studio]').replace(str(Path.home()),'[home]')
        raise SystemExit(type(exc).__name__+': '+message) from None
