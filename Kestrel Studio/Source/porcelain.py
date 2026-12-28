"""Revolve the cup through a continuous rolled lip and recessed fired foot.
The original foot datum, glazed height, handle ends, gold/clay junction and bore stay in place."""
import bpy as b,bmesh,math,sys
import numpy as np
from math import tau,sin,cos,pi
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mill import bsdf,save,home
def rotate(d,sections,N=156):
 # All profile dimensions in mm from the retained counter face. Winding is
 # positive going out from the bottom centre toward the foot and up to the lip.
 vertices=[];faces=[];flat=set();closed_count=0
 for rings,loop in sections:
  i0=len(vertices);last=len(rings)
  for r,h in rings:
   for i in range(N):
    t=i*tau/N-.42
    vertices.append((1.334+r*.001*cos(t),3.372+r*.001*sin(t),1.136+h*.001))
  if not loop:
   flat.add(len(faces));faces.append(tuple(reversed(range(i0,i0+N))))
  for j in range(last if loop else last-1):
   a=i0+N*j;c=i0+N*((j+1)%last)
   for k in range(N):
    l=(k+1)%N
    faces.append((a+k,a+l,c+l,c+k))
  if not loop:
   flat.add(len(faces));faces.append(tuple(range(i0+(last-1)*N,i0+last*N)))
 assert len(d.materials)==1 and d.users==1
 material=d.materials[0]
 d.clear_geometry()
 d.from_pydata(vertices,[],faces)
 if not d.materials:d.materials.append(material)
 assert d.materials[0]==material
 d.update()
 for f in d.polygons:f.use_smooth=f.index not in flat
 d.set_sharp_from_angle(angle=.97)
 bm=bmesh.new();bm.from_mesh(d);bm.normal_update()
 try:
  assert all(e.is_manifold and e.is_contiguous for e in bm.edges)
  volume=bm.calc_volume(signed=True)
  assert volume>0 and all(x.calc_area()>1e-14 for x in bm.faces),volume
 finally:bm.free()
 return [len(d.vertices),len(d.polygons),round(volume*1e6,3)]
def apply(scene):
 o,=[o for o in scene.objects if '· ceramicCup' in o.name and o.type=='MESH']
 a,=[o for o in scene.objects if o.name.startswith('Intake · suspended ceiling') and '· escutcheon.001' in o.name]
 assert max(abs(k) for k in o.location)<.0001 and max(abs(k) for k in a.location)<.0001
 assert abs(o.dimensions.z-.112)<.00002 and abs(a.dimensions.z-.007)<.00002,(o.name,a.name,o.dimensions.z,a.dimensions.z)
 body=[(20.,1.38),(25.7,1.31),(26.7,1.13),(27.53,.24),(28.06,0.),(31.18,0.),(31.9,.14),(32.53,.69),(32.9,1.62),(33.3,2.97),(34.,3.65),(35.59,4.49),(37.,5.99),(38.19,8.25),(39.09,10.9),(40.23,16.42),(41.,21.),(42.04,34.66),(43.14,51.68),(44.,69.),(44.6,93.),(45.,109.)]
 body += [(42.25+2.75*cos(pi*k/16),109.+3.*sin(pi*k/16)) for k in range(1,17)]
 body += [(39.3,80.),(38.89,62.),(37.99,42.),(36.67,24.),(35.88,18.),(34.38,12.3),(32.57,9.11),(30.78,7.67),(28.31,6.82),(25.88,6.48),(21.,6.4)]
 core=rotate(o.data,[(body,False)])
 bands=[]
 for h in (91.,97.):
  r=44.+(h-69.)/40.
  rings=[(r-.088,h),(r+.088,h),(r+.143,h+.047),(r+.159,h+.103),(r+.179,h+.904),(r+.151,h+.969),(r+.085,h+1.),(r-.07,h+1.)]
  bands.append((rings,True))
 gild=rotate(a.data,bands)
 mat=o.data.materials[0];p=bsdf(mat)
 p.inputs['Coat IOR'].default_value=1.493;p.inputs['Coat Weight'].default_value=.46
 p.inputs['Coat Roughness'].default_value=.169;p.inputs['Metallic'].default_value=0.
 p.inputs['Specular IOR Level'].default_value=.444
 # Compress mottling, retain the registered patina in the pigment and highlight.
 t=mat.node_tree;add=t.links.new
 inp=p.inputs['Base Color'];source=inp.links[0].from_socket
 mix=t.nodes.new('ShaderNodeMixRGB');mix.location=(-98,761);mix.label='Fired slip'
 mix.inputs[1].default_value=(.437,.41,.351,1);mix.inputs[0].default_value=.356
 add(source,mix.inputs[2]);add(mix.outputs[0],inp)
 for n in t.nodes:
  if n.type=='BUMP':
   n.inputs['Distance'].default_value=.000044 if n.inputs['Distance'].default_value>.000319 else .000015
   n.inputs['Strength'].default_value=.15
  if n.type=='TEX_IMAGE':n.interpolation='Cubic'
 print('FIRING',core,gild,flush=True)
 return dict(body=core,gold=gild)
if __name__=='__main__':
 apply(b.context.scene);save(home/'02 Stages'/'Approach v045.blend',orphans=False)
