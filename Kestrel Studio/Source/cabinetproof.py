"""Neutral two-sided Cycles studies of separate editable parts. Scratch scene and linked copies only.
Repositioning and size normalization are inspection aids. The source file, production cameras,
lamps, transforms and materials are never written by this script."""
import sys,os,json,time,math,collections,itertools
from pathlib import Path
import bpy as b,numpy as np
from mathutils import Vector,Matrix
home=Path(__file__).resolve().parents[1];sys.path.insert(0,str(home/'Source'))
from optics import gpu
import exposure
D=b.data;orig=b.context.scene;orig.frame_set(orig.frame_current);b.context.view_layer.update()
folder,cols,rows,size,spp,start,stop,*modes=sys.argv[sys.argv.index('--')+1:];out=home/folder;out.mkdir(exist_ok=True,parents=True)
cols,rows,size,spp,start,stop=map(int,[cols,rows,size,spp,start,stop]);count=cols*rows
if not modes:modes=['Front','Back']
pick=os.getenv('K_FOCUS')
if pick:
 pick=set(json.loads((home/pick).read_text()))
def focused(q):
 # Look at one neighbourhood of a widely scattered group. Keep whole welded
 # components, their normals, original material slots, modifiers and UV loops.
 if q.type!='MESH' or not q.data.polygons:return None
 import bmesh,itertools
 bm=bmesh.new();bm.from_mesh(q.data)
 for v in bm.verts:v.tag=False
 pieces=[]
 for v in bm.verts:
  if v.tag:continue
  v.tag=True;cluster=[v]
  for u in cluster:
   for e in u.link_edges:
    w=e.other_vert(u)
    if not w.tag:w.tag=True;cluster.append(w)
  a=np.array([x.co for x in cluster]);mn=a.min(0);mx=a.max(0)
  size=mx-mn
  pieces.append((np.prod(np.sort(size)[-2:]),(mn+mx)*.5,max(size),cluster))
 if not pieces:bm.free();return None
 area,center,radius,element=max(pieces,key=lambda v:v[0])
 remove=[x for _,c,_,p in pieces if abs(c-center).max()>radius*1.2 for x in p]
 if remove:bmesh.ops.delete(bm,geom=remove,context='VERTS')
 remaining=np.array([v.co for v in bm.verts]);q.data=q.data.copy();bm.to_mesh(q.data);bm.free();q.data.update()
 bb=list(itertools.product(*zip(remaining.min(0),remaining.max(0))))
 return np.array(bb,dtype='d'),len(pieces),len(remove)
# Use the source evaluated bounds under the production viewing layer and record model variants.
groups=collections.defaultdict(list);skip=[];sample={};snapshot={}
deps=b.context.evaluated_depsgraph_get()
for o in sorted(orig.objects,key=lambda q:(q.users_collection[0].name if q.users_collection else '',q.type,q.name)):
 if o.type not in ('MESH','CURVE','FONT','SURFACE'):continue
 if pick is not None and (o.name not in pick or o.name.startswith(('Cooling · drift','Marine layer'))):continue
 if not o.data or not ('crown_bounds' in o.data or max(o.dimensions)>1e-7):skip.append(o.name);continue
 mods=[(m.type,m.show_render,*(getattr(m,t,None) for t in ['width','thickness','angle_limit','count','levels','render_levels'])) for m in o.modifiers]
 key=(o.type,o.data.name,tuple(x.material.name if x.material else None for x in o.material_slots),str(mods))
 if os.getenv('K_INDIVIDUAL'):key=(*key,o.name)
 groups[key].append(o.name)
 if len(groups[key])==1:
  shape=Matrix.Diagonal(o.matrix_world.to_scale().to_4d());shape[3][3]=1
  limits=o.bound_box
  if (o.get('bough_count') or o.get('patch_count')) and 'crown_bounds' in o.data:
   q=o.data['crown_bounds']
   limits=list(itertools.product(*zip(q[:3],q[3:])))
  sample[key]=(o,o.matrix_world.to_3x3().to_4x4(),shape,np.array(limits,dtype='d'))
  if pick and o.type=='MESH' and o.data.shape_keys:
   # Retain the deformed shape at the study frame. Cropping the undeformed
   # key mesh would let the original deltas spill into the neighbouring cell.
   snapshot[key]=D.meshes.new_from_object(o.evaluated_get(deps),depsgraph=deps)
scene=b.data.scenes.new('Temporary   /   Inspection lamps')
b.context.window.scene=scene
scene.frame_set(orig.frame_current);sc=scene.collection
r=scene.render;r.engine='CYCLES';r.use_persistent_data=True;r.use_sequencer=False;r.resolution_x=cols*size;r.resolution_y=rows*size;r.resolution_percentage=100
r.use_simplify=True;scene.cycles.texture_limit_render=os.getenv('K_LIMIT','1024');r.image_settings.file_format='PNG';r.image_settings.color_depth='8';r.image_settings.color_mode='RGB';r.image_settings.compression=12
gpu(scene);cy=scene.cycles;cy.samples=spp;cy.use_denoising=True;cy.denoising_use_gpu=False;cy.max_bounces=5;cy.diffuse_bounces=2;cy.glossy_bounces=3;cy.transmission_bounces=4;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.063;cy.adaptive_min_samples=3
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=0
world=b.data.worlds.new('Light grey cyclorama');scene.world=world
bs=world.node_tree.nodes.get('Background');bs.inputs[0].default_value=(.319,.356,.399,1);bs.inputs[1].default_value=.749
def put(name,d,p,rot=None):
 o=b.data.objects.new(name,d);sc.objects.link(o);o.location=p
 if rot:o.rotation_euler=rot
 return o
cam=b.data.cameras.new('Object view');cam.type='ORTHO';cam.ortho_scale=max(cols,rows);cam.clip_start=.01;cam.clip_end=655
scene.camera=put('Contact camera',cam,(0,0,26))
for i,(pos,w,sx,sy,col) in enumerate([((-3.8,4.9,7.9),1464,6.68,3.11,(1,.928,.811)),((5.3,.482,3.41),594,2.443,6.998,(.78,.91,1)),((.124,6.444,-2.945),1281,7.113,2.146,(.739,.871,1))]):
 d=D.lights.new('Studio strip','AREA');d.energy=w;d.shape='RECTANGLE';d.size=sx;d.size_y=sy;d.color=col
 lamp=put('Strip',d,pos,(-Vector(pos)).to_track_quat('-Z','Y').to_euler())
if 'Under' in modes:
 for o in sc.objects:
  if o.type=='LIGHT':
   o.location.x*=-1.;o.data.energy*=1.146
   o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
board_keys=list(groups);grid=[];part=[]
for i,key in enumerate(board_keys):
 o,base,shape,bounds=sample[key]
 q=o.copy();q.animation_data_clear();q.constraints.clear();q.parent=None;q.name='Proof %05d'%i
 q.matrix_parent_inverse=Matrix.Identity(4);q.hide_viewport=False;q.hide_render=True;q.visible_camera=True
 q.delta_location=(0,0,0);q.delta_rotation_euler=(0,0,0);q.delta_scale=(1,1,1)
 sc.objects.link(q)
 grid.append(q)
 part.append(dict(number=i,page=i//count+1,line=(i%count)//cols+1,column=i%cols+1,type=o.type,master=o.name,proof=q.name,placed=groups[key],mesh=o.data.name,collection=[c.name for c in o.users_collection],hidden=o.hide_render,materials=list(key[2])))
 if pick:
  if key in snapshot:q.data=snapshot[key];q.modifiers.clear()
  detail=focused(q)
  if detail:
   sample[key]=(o,base,shape,detail[0])
   part[-1].update(total_pieces=detail[1],outside_detail=detail[2],vertices_kept=len(q.data.vertices))
def fit(i,mode):
 key=board_keys[i];o,orient,shape,bounds=sample[key]
 # Front-facing type stays legible in the first view; preserve actual scale ratios on each copy.
 if o.type=='FONT':
  eye=(-.114,-.081,1.) if mode=='Face' else (.423,-.481,-1.) if mode=='Under' else (.147,-.222,1.) if mode=='Front' else (.437,-.64,1.) if mode=='Top' else (-.55,.31,-1.) if mode=='End' else (-.66,.63,-1.);M=shape
 elif mode=='Front':eye=(.481,-1.,.532);M=orient
 elif mode=='Back':eye=(-.818,.797,-.391);M=orient
 elif mode=='Top':eye=(-.201,-.486,1.);M=orient
 elif mode=='End':eye=(1.,.233,-.26);M=orient
 elif mode=='Face':eye=(-.253,-1.,.196);M=shape
 elif mode=='Under':eye=(.38,.974,-.438);M=shape
 else:raise ValueError(mode)
 R=(-Vector(eye)).to_track_quat('-Z','Y').to_matrix().inverted().to_4x4()@M
 B=bounds@np.array(R.to_3x3()).T
 center=(B.max(axis=0)+B.min(axis=0))*.5;size=B.max(axis=0)-B.min(axis=0)
 scale=.902/max(size[0],size[1],.42*size[2],.0001)
 pos=Vector((i%cols-(cols-1)*.5,(rows-1)*.5-((i%count)//cols),0))
 grid[i].matrix_world=Matrix.Translation(pos-Vector(center*scale))@Matrix.Scale(scale,4)@R
 return round(float(scale),7)
pages=math.ceil(len(grid)/count)
print('INSPECTION',orig.name,len(grid),'variants',len(skip),'excluded',pages,'pages',cy.device,flush=True)
meta=dict(file=b.data.filepath,columns=cols,rows=rows,pitch_px=size,total=pages,excluded=skip,parts=part)
(out/'Register.json').write_text(json.dumps(meta,indent=1,ensure_ascii=False))
records,writer=exposure.enable(scene,out)
for j in range(max(0,start-1),min(pages,stop if stop else pages)):
 for i in range(j*count,min(len(grid),(j+1)*count)):grid[i].hide_render=False
 for mode in modes:
  name='%03d %s'%(j+1,mode);path=out/(name+'.png')
  if path.exists() and (records/(name+'.json')).exists() and not os.getenv('K_REDRAW'):continue
  t=time.monotonic()
  for i in range(j*count,min(len(grid),(j+1)*count)):fit(i,mode)
  if os.getenv('K_CHECK_SIZE'):
   b.context.view_layer.update()
   for i in range(j*count,min(len(grid),(j+1)*count)):
    obj=grid[i]
    vs=np.asarray([obj.matrix_world@Vector(v) for v in obj.bound_box])
    vtx=np.asarray([obj.matrix_world@v.co for v in obj.data.vertices]) if obj.type=='MESH' else vs
    print('SIZES',part[i]['master'],np.round(np.ptp(vs,0),2),np.round(np.ptp(vtx,0),2),np.around((vtx.min(0)+vtx.max(0))*.5,3),'scale',obj.scale[:],flush=True)
  r.filepath=str(path);print('START',name,flush=True)
  cellmap={}
  for ix in range(j*count,min(len(grid),(j+1)*count)):
   q=grid[ix]
   if q.get('bough_count') or q.get('patch_count'):
    cellmap[q.name]=((ix%count)//cols,ix%cols,size,q.pass_index)
  b.ops.render.render(write_still=True,scene=scene.name);counts=exposure.read(records,name,cellmap)
  print('FINISHED',name,'in',round(time.monotonic()-t,2),flush=True)
 for i in range(j*count,min(len(grid),(j+1)*count)):grid[i].hide_render=True
