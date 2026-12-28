"""Render 24 fps camera-negative PNG sequences. Use --test for disposable frames."""
import sys,os, argparse,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from unit import *
from rescue_edit import cut,png_ok
from rescue_vehicle import ambulance
def test_stage(mat,shot):
    g=Rig(mat)
    g.box('road',(0,-15,-.16),(50,160,.32))
    g.lamp('Overhead',(4,-9,10),(0,-5,1),DAY,1092,26,4)
    g.lamp('Edge',(-4,-3,6),(0,-3,1),WARM,2032,24,3)
    g.lamp('Canvas',(6,-4,5),(0,-2,1),MILK,517,4,4)
    g.parent('Test',None)
    stage.s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.142,.194,.266,1.)
    for f in range(-1,N[shot]+3):
        y=drive_y(f) if shot!='bay' else 0
        k=(f-1)/N[shot]
        a=mix(.37,1.57,k)
        pin_camera(f,(14*sin(a),y-14*cos(a),2.05),(0,y-.5,1.439),49,(0,y-1.7,1.38),4.5)

def run(args):
    started=time.monotonic()
    scene=stagezero(args.shot,args.width,args.samples,args.gpu)
    mat=palette(args.shot!='bay')
    TEST.mkdir(parents=True,exist_ok=True)
    path=TEST if args.test else OUT/args.shot
    path.mkdir(parents=True,exist_ok=True)
    road,body=ambulance(mat,args.shot)
    if args.studio:test_stage(mat,args.shot)
    elif args.shot=='bay':
        from depot import make
        make(mat)
    else:
        from boulevard import make
        make(mat,args.shot,road)
    print('Assembled',args.shot,'in',round(time.monotonic()-started,2),'s',len(scene.objects),'objects',scene.cycles.device,scene.render.resolution_x,scene.cycles.samples,'samples',flush=True)
    if args.check:
        from camera_checks import check_scene
        check_scene(scene,args.shot,road,body)
    if args.save:
        scene.frame_set(1)
        scene.render.filepath=str(TEST/(args.shot+'-manual-'))
        for im in bpy.data.images:
            if im.source=='FILE' and Path(bpy.path.abspath(im.filepath)).parent==SCANS and not im.packed_file:im.pack()
        bpy.ops.wm.save_as_mainfile(filepath=str(TEST/(args.shot+'.blend')),compress=True)
    if args.check:return
    selection=cut()[args.shot] if args.cut else range(1,N[args.shot]+1)
    todo=args.frames or [f for f in selection if args.first<=f<=args.last]
    if not todo or any(f not in selection for f in todo):raise ValueError('Invalid frame selection')
    if not args.test and (args.width!=4096 or args.studio):raise ValueError('Final frames require the full set at 4096x2160')
    for f in todo:
        out=path/((args.shot+args.tag+'-' if args.test else '')+f'{f:04d}.png')
        if not args.test and not args.force and png_ok(out,args.width):continue
        t=time.monotonic()
        scene.frame_set(f)
        staging=TEST/('.'+args.shot+args.tag+'-'+str(os.getpid())+'.png')
        scene.render.filepath=str(staging)
        bpy.ops.render.render(write_still=True)
        if not png_ok(staging,args.width):raise RuntimeError('Incomplete negative at '+str(staging))
        staging.replace(out)
        print('EXPOSED',out,'in',round(time.monotonic()-t,3),'s',flush=True)
    print('COMPLETE',args.shot,round(time.monotonic()-started,2),'s',flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('shot',choices=list(N))
    p.add_argument('--width',type=int,default=4096)
    p.add_argument('--samples',type=int,default=12)
    p.add_argument('--frames',type=int,nargs='+')
    p.add_argument('--first',type=int,default=1)
    p.add_argument('--last',type=int,default=1000)
    p.add_argument('--test',action='store_true')
    p.add_argument('--cut',action='store_true',help='Render just the frames used in Cinema/Signal/edit.json')
    p.add_argument('--tag',default='')
    p.add_argument('--gpu',action='store_true')
    p.add_argument('--studio',action='store_true')
    p.add_argument('--save',action='store_true')
    p.add_argument('--force',action='store_true')
    p.add_argument('--check',action='store_true',help='Check the camera and vehicle animation, then exit without rendering')
    run(p.parse_args(sys.argv[sys.argv.index('--')+1:]))

