"""Inspect every saved shader under two repeatable Cycles rigs.
The surface of a 140 mm UV sphere is common to every specimen, including volumes
and registered artwork. Per-asset UV/instancing behaviour needs separate shots.
"""
import bpy as b, numpy as np
from mathutils import Vector
import json,sys,time,math,os,csv
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'Work'/'Materials';out.mkdir(exist_ok=True)
stage=sys.argv[-1].replace('_',' ');src=root/'02 Stages'/(stage+'.blend')
D=b.data;b.ops.wm.read_factory_settings(use_empty=True)
def add(name,d):
 o=D.objects.new(name,d);s.collection.objects.link(o);return o
s=b.context.scene;r=s.render;r.engine='CYCLES';s.cycles.device='CPU'
s.cycles.samples=10;s.cycles.adaptive_min_samples=4;s.cycles.adaptive_threshold=.048
s.cycles.use_denoising=True;s.cycles.denoising_use_gpu=False
s.cycles.max_bounces=5;s.cycles.transmission_bounces=5;s.cycles.volume_bounces=1
s.cycles.sample_clamp_indirect=5.
r.use_simplify=True;s.cycles.texture_limit_render='1024';r.use_persistent_data=False
r.resolution_x=1560;r.resolution_y=1200;r.resolution_percentage=100
r.image_settings.file_format='PNG';r.image_settings.color_mode='RGB';r.image_settings.color_depth='8'
s.world=D.worlds.new('Neutral laboratory');bg=s.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.18,.208,.242,1);bg.inputs[1].default_value=.692
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.camera=c=add('Study',D.cameras.new('Flat field'))
c.location=(0,0,3.2);c.data.type='ORTHO';c.data.ortho_scale=13*.16
lights=[]
for n in range(2):
 o=add('Strip '+str(n),D.lights.new('Strip','AREA'));o.data.shape='RECTANGLE';lights.append(o)
def light(n,p,l,w,h,rgb):
 o=lights[n];o.location=p;o.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
 o.data.energy=l;o.data.size=w;o.data.size_y=h;o.data.color=rgb
b.ops.mesh.primitive_cube_add(size=1,location=(0,0,-.082))
back=b.context.object;back.scale=(3,3,.024)
mat=D.materials.new('Chart grey');mat.diffuse_color=(.162,.175,.197,1)
bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs[0].default_value=mat.diffuse_color
bs.inputs['Roughness'].default_value=.77;back.data.materials.append(mat)
b.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=28,radius=.07)
proto=b.context.object;template=proto.data;s.collection.objects.unlink(proto)
for f in template.polygons:f.use_smooth=True
with D.libraries.load(str(src),link=True,relative=False) as (p,q):q.materials=sorted(p.materials)
mats=list(q.materials);assert len(mats)>100
print('MATERIALS',stage,len(mats),flush=True)
# Sample the original colour signals from the first polygon using each walk material.
colors={}
if stage.startswith('Campus'):
 report=json.loads((root/'01 Audit/Release/Kestrel Studio__02 Stages__Campus v004.blend.json').read_text())
 need={m.name for m in mats if m.node_tree and any(n.type=='VERTEX_COLOR' for n in m.node_tree.nodes)}
 objects={};use=set()
 for o in sorted(report['objects'],key=lambda o:-sum(k in need for k in o.get('slots',[]))):
  if o['kind']=='MESH' and any(k in need-use for k in o.get('slots',[])):
   objects[o['asset']]=o['name'];use.update(o['slots'])
 with D.libraries.load(str(src),link=True,relative=False) as (i,g):g.meshes=sorted(set(i.meshes)&set(objects))
 for mesh in g.meshes:
  if not mesh or not len(mesh.polygons) or not mesh.color_attributes.get('Reflectance') or not mesh.color_attributes.get('Instrument'):continue
  slots=np.empty(len(mesh.polygons),'i');mesh.polygons.foreach_get('material_index',slots)
  for k,idx in zip(*np.unique(slots,return_index=True)):
   material=mesh.materials[int(k)]
   if not material or material.name not in need or material.name in colors:continue
   f=mesh.polygons[int(idx)];v=f.vertices[0]
   colors[material.name]=[list(mesh.color_attributes[key].data[v].color) for key in ('Reflectance','Instrument')]+[objects[mesh.name],int(idx)]
 print('COLOR DATA',len(colors),len(need),flush=True)
N=130;rows=[]
for first in range(0,len(mats),N):
 current=[];page=first//N+1
 for i,m in enumerate(mats[first:first+N]):
  j,k=divmod(i,13);d=template.copy()
  d.materials.append(m)
  o=add('Test   /   '+m.name,d);o.location=((k-6)*.16,(4.5-j)*.16,0)
  attrs=any(n.type=='VERTEX_COLOR' for n in m.node_tree.nodes) if m.node_tree else False
  measured=colors.get(m.name,[(.56,.56,.56,.411),(.15,0.,.0,1.),'standard witness',-1])
  if attrs:
   for key,val in zip(('Reflectance','Instrument'),measured[:2]):
    layer=d.color_attributes.new(name=key,type='FLOAT_COLOR',domain='POINT')
    layer.data.foreach_set('color',np.tile(np.asarray(val,'f'),len(d.vertices)))
  current.append(o)
  rows.append(dict(stage=stage,page=page,row=j+1,column=k+1,name=m.name,attribute_source=measured[2] if attrs else '',face=measured[3] if attrs else '',signals=measured[:2] if attrs else []))
 for lab in ['North','Grazing']:
  if lab=='North':
   light(0,(-2.4,2.8,3.85),545,3.95,2.15,(1,.932,.864));light(1,(2.14,-1.3,1.61),96,.416,2.71,(.715,.866,1))
  else:
   light(0,(4.72,1.307,1.617),1078,.448,4.29,(1,.829,.676));light(1,(-1.77,1.253,3.086),124,2.2,2.7,(.654,.79,1))
  path=out/(stage+' %02d '%page+lab+'.png')
  if path.exists():continue
  print('START',path.name,flush=True);r.filepath=str(path);start=time.monotonic()
  b.ops.render.render(write_still=True)
  print('DONE',path.name,round(time.monotonic()-start,2),flush=True)
 with (out/(stage+'.csv')).open('w',newline='') as h:
  wr=csv.DictWriter(h,fieldnames=list(rows[0]));wr.writeheader();wr.writerows(rows)
 for o in current:
  d=o.data;D.objects.remove(o,do_unlink=True);D.meshes.remove(d)
print('MATERIAL REVIEW',len(rows),flush=True)
