"""Small corrections from post-build inspection. All lengths in metres."""
from pathlib import Path
import re,sys
import bpy as b
import numpy as np
from mathutils import Matrix
from collections import Counter,defaultdict
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mill import bsdf
from finish_sets import classify

def metals():
 out={}
 for m in b.data.materials:
  if m.get('surface_class') not in ('Formed metal','Instrument metalwork'):continue
  name=re.sub(r'[.][0-9]{3,}$','',m.name.partition('   /   ')[-1])
  category,lo,hi,coat,value=classify(name,False)
  assert value>0 and category==m.get('surface_class'),(name,m.name,category,m.get('surface_class'))
  bs=bsdf(m)
  inp=next(bs.inputs[k] for k in ('Anisotropic','Anisotropic IOR Level') if k in bs.inputs)
  assert not inp.is_linked and (abs(inp.default_value)<1e-6 or abs(inp.default_value-value)<1e-6)
  inp.default_value=value
  out[m.name]=value
 print('BRUSH',len(out),Counter(out.values()),flush=True)
 assert Counter(out.values())==Counter({.134:17,.34:7,.13:13}),(len(out),out)
 return out

def inlets(scene):
 # Apply the non-uniform scale to each size only once. Preserve mesh sharing,
 # all transforms of the articulated parents and the grain pitch of the rest of the library.
 bymesh=defaultdict(lambda:defaultdict(list))
 for o in scene.objects:
  if o.name.startswith('Air inlet   /   pluggable '):
   assert o.type=='MESH' and not o.modifiers and not o.constraints and not o.animation_data and not o.children
   bymesh[o.data][tuple(o.scale)].append(o)
 assert sum(len(group) for copies in bymesh.values() for group in copies.values())==14
 out={};error=0.
 for d,copies in bymesh.items():
  source=np.empty((len(d.vertices),3),'f');d.vertices.foreach_get('co',source.ravel())
  assert d.users==sum(map(len,copies.values())),(d.name,d.users)
  versions=[(d if k==0 else d.copy(),scale,group) for k,(scale,group) in enumerate(copies.items())]
  for m,scale,items in versions:
   assert min(scale)>.10 and max(scale)<.19,scale
   m.transform(Matrix.Diagonal((*scale,1.0)));m.update()
   read=np.empty_like(source);m.vertices.foreach_get('co',read.ravel())
   error=max(error,float(np.abs(read-source.astype('d')*scale).max()))
   for o in items:
    o.data=m;o.scale=(1.,1.,1.)
    out[o.name]=dict(source=d.name,mesh=m.name,applied_scale=list(scale))
 print('INLETS',len(out),'sizes',len({o['mesh'] for o in out.values()}),'maximum local position error m',error,flush=True)
 assert error<1e-7
 return out

def cup(scene):
 # Resample the fired handle through its nine original stations. A local
 # cubic interpolant keeps the upper and lower roots buried inside the ceramic.
 o,=[o for o in scene.objects if '· ceramicCup' in o.name and o.type=='CURVE']
 d=o.data;s,=d.splines
 assert s.type=='POLY' and len(s.points)==9 and abs(d.bevel_depth-.0072)<.00001
 pts=np.array([p.co[:] for p in s.points])
 v=pts[:,:3]; delta=np.diff(v,axis=0)
 k=np.sqrt(np.linalg.norm(delta,axis=1))
 deriv=delta/k[:,None];middle=(deriv[1:]*k[:-1,None]+deriv[:-1]*k[1:,None])/(k[1:]+k[:-1])[:,None]
 slopes=np.vstack((deriv[0],middle,deriv[-1]))
 path=[]
 for i in range(len(delta)):
  for h in range(9):
   t=h/9;u=1.-t
   path.append((u*u*(1+2*t)*v[i]+t*t*(3-2*t)*v[i+1]+u*t*k[i]*(u*slopes[i]-t*slopes[i+1])))
 path=np.array([*path,v[-1]])
 assert np.allclose(path[::9],v)
 p,q,r=path[:-2],path[1:-1],path[2:]
 rad=(np.linalg.norm(q-p,axis=1)*np.linalg.norm(r-q,axis=1)*np.linalg.norm(r-p,axis=1))/(2*np.linalg.norm(np.cross(q-p,r-q),axis=1).clip(1e-15))
 print('CUP',s.type,len(path),'min radius',rad.min(),flush=True)
 # Check radius of curvature against 7.2 mm outer radius.
 assert rad.min()>.0072
 s.points.add(len(path)-len(v))
 for x,p in zip(s.points,path):x.co=(*p,1.);x.radius=1.
 s.use_smooth=True;d.bevel_resolution=9;d.use_fill_caps=True;d.update_tag()
 return dict(object=o.name,samples=len(path),minimum_bend_radius_mm=float(rad.min()*1000),bevel_resolution=d.bevel_resolution)
if __name__=='__main__':
 scene=b.context.scene
 if scene.get('campus'):
  metals();inlets(scene)
 else:
  cup(scene)
 print('BENCH OK',flush=True)
