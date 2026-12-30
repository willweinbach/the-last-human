"""Render complete camera rolls from original stages or the new sets.
Each plan row is a take name, stage, first Blender frame and duration.
The production .blend files are never changed.
"""
import argparse, sys, os, time, json, hashlib, shutil, struct
from pathlib import Path
import bpy

HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE.parent/'Signal/src/native')]
import take
import photography as photo
EDIT=json.loads((HERE/'cut.json').read_text())
ROLLS={row[0]: row for film in EDIT.values() for row in film}
ROOT=HERE.parent/'work/afterlight'


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def prepare(opts,name,stage,start,length):
    if stage in take.PLANS:
        plan=take.PLANS[stage]
        src=opts.stages/stage/(stage+'-'+plan['stage']+'.blend')
        base=digest(src)
        bpy.ops.wm.open_mainfile(filepath=str(src),use_scripts=False,load_ui=False)
        missing=[i.name for i in bpy.data.images if i.source in ('FILE','SEQUENCE')
                 and not i.packed_file and not Path(bpy.path.abspath(i.filepath)).is_file()]
        if missing: raise RuntimeError(missing)
        s=bpy.context.scene
        take.configure(s,None,plan,opts.cpu)
        s.frame_set(start)
        s.render.motion_blur_shutter=max(.12,plan['shutter']*1.33)
        s.camera.data.dof.aperture_fstop=plan['stop']*.84
        photo.relight(s,name)
        if stage.startswith('june-'): photo.june(s,name)
        if name=='standby':
            for n in ('Station fluorescent','Station fluorescent.001','Canopy','Canopy.001'):
                photo.practical(s,n,[(15,1),(40,.88),(50,.23),(70,.21)])
        if name.startswith(('out-','on-')):
            import futures
            futures.dress(s,name,start,length)
    else:
        import sets
        s=sets.build(name,stage,start,length)
        base='original'
        take.configure(s,None,dict(samples=opts.samples),opts.cpu)
    r,c=s.render,s.cycles
    r.resolution_x=opts.width
    r.resolution_y=round(opts.width*135/256)
    r.resolution_percentage=100
    r.fps=24
    r.image_settings.compression=12
    r.use_persistent_data=True
    c.samples=opts.samples
    c.max_bounces=max(c.max_bounces,5)
    c.diffuse_bounces=max(2,c.diffuse_bounces)
    c.glossy_bounces=max(3,c.glossy_bounces)
    c.adaptive_threshold=.041 if opts.samples>=24 else .08
    c.adaptive_min_samples=min(opts.samples,8)
    r.use_motion_blur=True
    s.frame_start=start
    s.frame_end=start+length-1
    s.frame_set(start)
    s['Afterlight source']=stage
    s['Camera roll']=name
    s['Print area']='Central 2.22:1 within DCI'
    return s,base


def expose(opts,name):
    _,stage,start,length=ROLLS[name]
    out=opts.out/name
    out.mkdir(parents=True,exist_ok=True)
    frames=([start,start+length//2,start+length-1] if opts.proofs else
            opts.frames or range(start,start+length))
    assert min(frames)>=start and max(frames)<start+length
    s,base=prepare(opts,name,stage,start,length)
    r=s.render
    if opts.save:
        folder=opts.out/'Stages'
        folder.mkdir(exist_ok=True)
        # Keep sequence files adjacent to their originating stage.
        bpy.ops.file.make_paths_absolute()
        bpy.ops.file.pack_all()
        r.filepath='//../'+name+'/'
        bpy.ops.wm.save_as_mainfile(filepath=str(folder/(name+'.blend')),compress=True,relative_remap=False)
    sources=['expose.py','photography.py']
    if stage.startswith('june-') or stage not in take.PLANS: sources+=['crane.py']
    if name.startswith(('out-','on-')): sources+=['futures.py'] if stage in take.PLANS else ['sets.py','city.py','cast.py']
    spec=dict(shot=name,source=base,width=opts.width,samples=opts.samples,
              scripts={f:digest(HERE/f) for f in sources if (HERE/f).exists()})
    if (out/'camera.json').is_file():
        assert json.loads((out/'camera.json').read_text())==spec, 'Settings changed. Use another output directory.'
    else: (out/'camera.json').write_text(json.dumps(spec,indent=2))
    for n in frames:
        if (opts.out/'hold').exists(): raise SystemExit('On hold')
        dst=out/f'{n:04}.png'
        side=dst.with_suffix('.sha256')
        if dst.exists() and side.exists():
            assert side.read_text()==digest(dst)
            continue
        if shutil.disk_usage(out).free < 35*1024**3: raise RuntimeError('Low disk space')
        t=time.monotonic()
        s.frame_set(n)
        tmp=out/f'.work-{os.getpid()}.png'
        r.filepath=str(tmp)
        bpy.ops.render.render(write_still=True)
        with tmp.open('rb') as stream: head=stream.read(26)
        assert struct.unpack('>IIBB',head[16:26])==(r.resolution_x,r.resolution_y,16,2)
        tmp.replace(dst)
        side.write_text(digest(dst))
        print('EXPOSED',name,n,round(time.monotonic()-t,2),'s',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('roll',nargs='+',choices=list(ROLLS))
    parser.add_argument('--out',type=Path,default=ROOT/'negative')
    parser.add_argument('--stages',type=Path,default=Path(os.getenv('SRC',str(take.STUDIO/'Stages'))))
    parser.add_argument('--width',type=int,default=2560)
    parser.add_argument('--samples',type=int,default=40)
    parser.add_argument('--frames',type=int,nargs='+')
    parser.add_argument('--proofs',action='store_true')
    parser.add_argument('--save',action='store_true')
    parser.add_argument('--cpu',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    for roll in args.roll: expose(args,roll)
