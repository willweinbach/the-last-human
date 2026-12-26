"""CPU-only, no-render checks over the full title-shot animation.

Run from Cinema with PYTHONPATH=src and the Blender module environment.
An optional uncropped-at-the-body study PNG can be compared to the painted
source silhouette. This comparison never writes an altered image.
"""
import argparse
import json
from pathlib import Path
import time
import numpy as np
import bpy
from PIL import Image
from . import build, inspect, hands


def outline(label, width):
    source=np.array(Image.open('assets/operator.png').getchannel('A'))
    frame=np.array(Image.open(Path('work/titlebody')/label).getchannel('A'))
    design_width=2400.*1536./918.
    # The study crops only the empty margins of the DCI plate. Recover the
    # marque coordinates with integer border rounding, then restrict the
    # comparison to the protected 2.22:1 field of view.
    height=round(width*2160/4096)
    x0=width*.5-int(.371*width)
    y0=int(.794*height)-height*.5
    x=np.rint((np.arange(source.shape[1])-512.)*(width/design_width)+x0).astype(int)
    y=np.rint((np.arange(1358)-455.12)*(width/design_width)+y0).astype(int)
    if x.min()<0 or y.min()<0 or x.max()>=frame.shape[1] or y.max()>=frame.shape[0]:
        raise ValueError('Use the body-border study at the specified width')
    ref=source[:len(y)]>210
    silhouette=frame[y][:,x]>210
    ratio=float((ref&silhouette).sum()/(ref|silhouette).sum())
    perimeter=np.r_[frame[0],frame[:,0],frame[:,-1]]
    crown=float((np.nonzero(frame>210)[0].min()-y0)/(width*1080./2400.)+.5)
    if int(perimeter.max())>0:
        raise ValueError('Unexpected alpha at the left, top or right border')
    return dict(study=label,width=width,iou=round(ratio,6),
                crown_percent_of_protected_height=round(crown*100.,2),
                alpha_peak_on_three_outer_edges=int(perimeter.max()))


def plate(label):
    with Image.open(Path('work/titlebody')/label) as img:
        alpha=np.array(img.getchannel('A'))
        height,width=alpha.shape
        if img.mode!='RGBA' or abs(width*2160./4096.-height)>.501:
            raise ValueError('Expected a full RGBA study')
        q=np.argwhere(alpha>210)
        ymin,xmin=q.min(axis=0)
        ymax,xmax=q.max(axis=0)
        if alpha[0].any() or alpha[:,0].any() or alpha[:,-1].any() or not alpha[-1].any():
            raise ValueError('An edge cuts the moving figure')
        top=(float(ymin)-height*.5)/(width*1080./2400.)+.5
        if top<.21 or top>.283:
            raise ValueError('Check registration with the title plate')
    return dict(study=label,width=width,height=height,
                crown_percent_of_protected_height=round(top*100.,2),
                bounds_px=[int(u) for u in [xmin,ymin,xmax,ymax]])


def palms():
    v,f=hands.shape()
    all_edges=np.concatenate([f[:,[j,(j+1)%4]] for j in range(4)],axis=0)
    unique,counts=np.unique(np.sort(all_edges,axis=1),axis=0,return_counts=True)
    if not (counts==2).all() or len(v)+len(f)-len(unique)!=2:
        raise ValueError('Wrist-to-fingertip skin must be closed')
    return dict(vertices=len(v),faces=len(f),edges=len(unique),euler=2,open_edges=0)


def lens(scene,graph):
    cam=scene.camera.evaluated_get(graph)
    w,h=scene.render.resolution_x,scene.render.resolution_y
    projection=cam.calc_matrix_camera(graph,x=w,y=h)
    return np.array(projection@cam.matrix_world.inverted(),float)


def screen(transforms,positions,w=4096,h=2160):
    q=positions@transforms.swapaxes(-1,-2)
    pos=q[...,:2]/q[...,3:]
    return (pos+[1.,-1.])*[w*.5,-h*.5]


def sample_point(ob,index,kind):
    if kind=='MESH':
        return np.array(ob.data.vertices[index].co)
    return np.array(ob.data.position_data[index].vector)


def extents(track,frames):
    q=np.asarray(track)
    speeds=np.linalg.norm(np.diff(q,axis=0),axis=1)/np.diff(frames)
    return dict(samples=len(q),
                horizontal_px=round(float(np.ptp(q[:,0])),3),
                vertical_px=round(float(np.ptp(q[:,1])),3),
                fastest_px_frame=round(float(speeds.max()),3))


def motion(s,step=1):
    records=[]
    for ob in s.objects:
        if ob.type in ('MESH','CURVES') and not ob.hide_render:
            records.append(ob)
    names=[ob.name for ob in records]
    anchors={
        'Crown':('Crown   /   flyaways',29),
        'Knot':('Knot   /   flyaways',52),
        'Ear':('Receiver   /   shell',7),
        'Blink':('Upper eyelashes.001',20*9+6),
        'Collar':('Collar stand   /   rolled out',90*53),
        'Shirt':('Windbreaker   /   joined body',196*317+93),
        'Radio':('Radio   /   grille carrier',4),
        'Elbow':('Jacket sleeve   /   radio',186*527+244),
        'Thumb':('Nail   /   keratin.005',88),
        'Finger':('Nail   /   keratin.006',88),
        'Pouch':('Utility pouch   /   shell',60*132+78),
    }
    indices={name:(names.index(label),i) for name,(label,i) in anchors.items()}
    tracks={tag:[] for tag in indices}
    local={tag:[] for tag in indices}
    minima=[]
    prep=time.monotonic()
    frames=sorted(set([*range(1,145,step),144]))
    for frame in frames:
        s.frame_set(frame)
        graph=bpy.context.evaluated_depsgraph_get()
        projection=lens(s,graph)
        evaluated=[obj.evaluated_get(graph) for obj in records]
        mats=projection@np.array([np.array(o.matrix_world) for o in evaluated],float)
        bounds=np.ones((len(records),8,4))
        bounds[:,:,:3]=np.array([np.array(o.bound_box) for o in evaluated])
        film=screen(mats,bounds)
        if not np.isfinite(film).all():
            raise ValueError('Invalid projection')
        minima.append([float(film[...,0].min()),float(film[...,1].min()),float(film[...,0].max())])
        for tag,(obj,i) in indices.items():
            o=evaluated[obj]
            p=sample_point(o,i,o.type)
            tracks[tag].append(screen(mats[obj],np.r_[p,1.]))
            local[tag].append(p)
        if frame%36==0:
            print('Validated',frame,round(time.monotonic()-prep,2),flush=True)
    xmin,ymin=np.min(minima,axis=0)[:2]
    xmax=np.max(minima,axis=0)[2]
    r=s.render
    pad=np.array([xmin-r.border_min_x*4096.,ymin-(1.-r.border_max_y)*2160.,
                  r.border_max_x*4096.-xmax])
    if r.use_border and (pad<0.).any():
        raise ValueError('An operator bound crossed the render border '+str(pad))
    data={}
    for tag,track in tracks.items():
        data[tag]=extents(track,frames)
        change=np.linalg.norm(np.ptp(np.array(local[tag]),axis=0))
        data[tag]['local_range_mm']=round(float(change*1000.),4)
        if data[tag]['fastest_px_frame']>(9.7 if tag=='Blink' else 6.1):
            raise ValueError('Check discontinuity in '+tag)
    for key in ['Thumb','Finger','Knot']+(['Blink'] if step==1 else []):
        if data[key]['local_range_mm']<.025:
            raise ValueError('No secondary movement on '+key)
    return dict(frames=len(frames),elapsed_s=round(time.monotonic()-prep,3),
                conservative_bounds_px=[round(float(x),2) for x in (xmin,ymin,xmax)],
                minimum_empty_border_px=[round(float(k),2) for k in pad],tracks=data)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--tag',default='motion')
    parser.add_argument('--step',type=int,default=1)
    parser.add_argument('--silhouette',nargs=2,action='append',default=[])
    parser.add_argument('--plate',action='append',default=[])
    opt=parser.parse_args()
    if not opt.tag.replace('-','').replace('_','').isalnum() or not 1<=opt.step<=24:
        raise ValueError('Use an alphanumeric tag and check every 1–24 frames')
    scene=build(threads=3)
    report=inspect(scene)
    result={'scene':report,'palms':palms(),'motion':motion(scene,step=opt.step)}
    if opt.silhouette:
        result['outline']=[outline(name,int(w)) for name,w in opt.silhouette]
    if opt.plate:
        result['plates']=[plate(name) for name in opt.plate]
    path=Path('work/titlebody')/(opt.tag+'.json')
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='scene'},indent=2))


if __name__=='__main__':
    main()
