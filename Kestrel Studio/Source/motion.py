"""Broad-phase and triangle-level movement review. Tests evaluated geometry. Measurements in metres."""
import bpy as b,sys,os,json,numpy as np
from functools import lru_cache
from math import radians
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
home=Path(__file__).resolve().parents[1]
out=home/'01 Audit/Mechanisms'
s=b.context.scene;g=b.context.evaluated_depsgraph_get()
saved={}
def data(ob):
 if ob in saved:return saved[ob]
 e=ob.evaluated_get(g)
 if 'Punched steel' in ob.name:
  # Treat holes as solid, including rolled edges, for a conservative test.
  v=envelope(ob)
  t=np.array([(0,1,2),(2,3,0),(4,5,6),(6,7,4),(0,1,5),(5,4,0),(3,2,6),(6,7,3),(0,3,7),(7,4,0),(1,2,6),(6,5,1)])
  saved[ob]=(v,t);return saved[ob]
 d=e.to_mesh()
 v=np.empty((len(d.vertices),3),'f');d.vertices.foreach_get('co',v.ravel())
 t=np.empty((len(d.loop_triangles),3),'i');d.loop_triangles.foreach_get('vertices',t.ravel())
 e.to_mesh_clear()
 M=np.asarray(e.matrix_world)
 saved[ob]=(v@M[:3,:3].T+M[:3,3],t)
 return saved[ob]
def tree(v,t):return BVHTree.FromPolygons(v,t,all_triangles=True,epsilon=0.0)
@lru_cache(None)
def envelope(o):
 e=o.evaluated_get(g);M=np.asarray(e.matrix_world)
 return np.asarray(e.bound_box)@M[:3,:3].T+M[:3,3]
def transforms(owner,f):
 m=owner.matrix_world.copy()
 if owner.get('car_slide'):t=Matrix.Translation([owner['car_side']*owner['car_slide']*f,0,0])
 elif owner.get('travel_m'):
  t=Matrix.Translation([owner['side']*owner['travel_m']*f,0,0])
 elif owner.get('ahu'):t=Matrix.Rotation(radians(owner['travel_degrees']*f),4,'Z')
 elif owner.get('drawer'):t=Matrix.Translation((0,-owner['extension']*f,0))
 elif owner.get('rack_swing'):t=Matrix.Rotation(radians(-owner.get('rack_side',1)*owner.get('swing_max',86)*f),4,'Z')
 elif owner.get('hood_span'):t=Matrix.Rotation(radians(-91*f),4,'Y')
 elif owner.get('hinge'):t=Matrix.Rotation(radians(92*f*(-1 if 'Left' in owner.name else 1)),4,'Z')
 else:t=Matrix.Rotation(radians(108*f),4,'X')
 return np.array(m@t@m.inverted())
def colliders(obj):
 return [o for o in [obj,*obj.children_recursive] if o.type in ('MESH','CURVE','FONT') and not o.hide_render]
def measure(name,parts,r0,r1,N,extra=(),skip=()):
 lo=np.array(r0);hi=np.array(r1)
 moving={o:p for p in parts for o in colliders(p)}
 fixed={}
 for o in s.objects:
  if o in moving or o.type not in ('MESH','CURVE','FONT') or o.hide_render or (skip and o.name.startswith(skip)):continue
  v=envelope(o)
  if (v.max(0)<lo).any() or (v.min(0)>hi).any():continue
  v,t=data(o)
  inside=np.all((v>=lo)&(v<=hi),axis=1)
  keep=inside[t].any(1)
  if (~keep).any():
   s1=v[t[~keep]]
   keep[~keep]=np.all((s1.min(1)<=hi) & (s1.max(1)>=lo),1)
  if np.any(keep):
   idx,f=np.unique(t[keep].reshape(-1),return_inverse=True)
   fixed[o]=(tree(v[idx],f.reshape((-1,3))),v[idx],f.reshape((-1,3)))
 res={'samples':N+1,'fixed':[o.name for o in fixed],'moving':[o.name for o in moving],'contacts':{}}
 # Broad-phase limit, with no substitutions for the mechanism itself.
 fbox={o:(v.min(0),v.max(0)) for o,(bv,v,u) in fixed.items()}
 for i in range(N+1):
  active={p:transforms(p,i/N) for p in parts}
  comparing=fixed.copy()
  for o,p in moving.items():
   M=active[p];v,t=data(o);v=v@M[:3,:3].T+M[:3,3]
   if not len(t):continue
   v0=v.min(0);v1=v.max(0);bv=None
   for q,(qb,w,u) in comparing.items():
    if moving.get(q)==p:continue
    if q in fbox:
     start,end=fbox[q]
     if np.any(start>v1) or np.any(end<v0):continue
    if bv is None:bv=tree(v,t)
    if qb is None:
     qb=tree(w,u);comparing[q]=(qb,w,u)
    overlap=bv.overlap(qb)
    if not overlap:continue
    key=o.name+'  /vs/  '+q.name
    record=res['contacts'].setdefault(key,{'samples':[],'peak':0,'center':None})
    record['samples'].append(i)
    if len(overlap)>record['peak']:
     record['peak']=len(overlap)
     tr=np.array(overlap);A=v[t[tr[:,0]]];B=w[u[tr[:,1]]]
     mn=np.maximum(A.min(1),B.min(1));mx=np.minimum(A.max(1),B.max(1))
     record['center']=np.round((mn+mx).mean(0)*.5,5).tolist()
     record['bounds']=[np.round(mn.min(0),5).tolist(),np.round(mx.max(0),5).tolist()]
   comparing[o]=(bv,v,t)
 print(name,'fixed',len(fixed),'moving',len(moving),'unique contacts',len(res['contacts']),flush=True)
 for k,it in res['contacts'].items():print('>',k,len(it['samples']),it['peak'],it['center'],flush=True)
 return res
results={'file':b.data.filepath,'frame':s.frame_current}
D=list(s.objects)
controls=[i for i in D if i.get('hinge') and 'Opening out' in i['hinge']]
if controls and not os.getenv('K_AHU_ONLY'):
 for n,p in [('Both',controls),('Left',[q for q in controls if 'Left' in q.name]),('Right',[q for q in controls if 'Right' in q.name])]:
  results[n]=measure(n,p,(-1.482,-1.521,.163),(1.482,.187,2.845),92,skip=('Rain','Marine layer','Wind driven','High ceiling','Mist','Storm ','Rainfall','Slant ','Grass','Droplets','Weather '))
for case in [o for o in D if o.get('pedestal') and not os.getenv('K_AHU_ONLY')]:
 x,y,z=case.matrix_world.translation
 for q in case.children:
  if not q.get('drawer'):continue
  z=q.matrix_world.translation.z
  results['Drawer '+q['drawer']]=measure('Drawer '+q['drawer'],[q],(x-.39,1.703,z-.119),(x+.39,3.149,z+.119),113,skip=('Rain','Marine layer','Wind driven','High ceiling','Mist','Storm ','Rainfall','Slant ','Grass','Droplets','Weather '))
if any(o.get('hood_span') for o in D) and not os.getenv('K_AHU_ONLY'):
 for p in [o for o in D if o.get('hatch')]:
  x,y,z=p.matrix_world.translation
  lids=[o for o in p.children if o.get('hood_span')]
  name='Roof-%02d'%p['hatch']
  results[name]=measure(name,lids,(x-1.346,y-1.173,z+.013),(x+1.346,y+1.173,z+1.78),91,skip=('Rain','Marine layer','Wind driven','High ceiling','Mist','Storm ','Rainfall','Slant ','Grass','Droplets','Weather '))
if any(o.get('ahu') for o in D):
 for main in [o for o in D if o.type=='EMPTY' and o.name.startswith('Make-up air   /   ')]:
  for side in ['E','W']:
   parts=[q for q in main.children_recursive if q.get('ahu') and (' '+side) in q['ahu']]
   if not parts or (os.getenv('K_SHORT') and parts[0]['ahu'][:4] not in ['01 E','01 W']):continue
   n='AHU '+parts[0]['ahu'][:4]
   x,y,z=main.matrix_world.translation
   px=parts[0].matrix_world.translation.x
   a=x+(1 if px>x else -1)*1.411
   b0=x+(1 if px>x else -1)*2.893
   results[n]=measure(n,parts,(min(a,b0),y-2.069,z+.303),(max(a,b0),y+2.037,z+2.751),88,skip=('Rain','Marine layer','Wind driven','High ceiling','Mist','Storm ','Rainfall','Slant ','Grass','Droplets','Weather '))
for q in [o for o in D if o.get('lift')]:
 parts=[o for o in q.children if o.get('car_slide')]
 bb=np.array([q.matrix_world@Vector((x,y,z)) for x in [-1.152,1.152] for y in [-.006,.27] for z in [-.016,2.306]])
 n='Lift '+q['lift'];results[n]=measure(n,parts,bb.min(0),bb.max(0),110)
if os.getenv('K_CAR_ONLY'):
 (out/(sys.argv[-1]+' lifts.json')).write_text(json.dumps(results,indent=1));quit()
if any(o.get('rack_swing') for o in D):
 for pivot in [o for o in D if o.get('rack_swing')]:
  code=pivot['rack_swing']
  if code in results or (os.getenv('K_SHORT') and code not in ('E13','W04')):continue
  pair=[o for o in D if o.get('rack_swing')==code]
  x,y,z=pivot.parent.matrix_world.translation;side=1 if x>0 else -1
  a=side*2.533;c=side*3.523
  results[code]=measure(code,pair,(min(a,c),y-.492,.091),(max(a,c),y+.484,2.589),int(pivot.get('swing_max',86)))
 for s1 in ['E','W']:
  q=[o for o in D if o.get('rack_swing') in [s1+'08',s1+'09']]
  x,y,z=q[0].parent.matrix_world.translation;side=1 if x>0 else -1
  a=side*2.533;c=side*3.523
  ys=[o.parent.matrix_world.translation.y for o in q]
  results[s1+'08 + 09']=measure(s1+'08 + 09',q,(min(a,c),min(ys)-.492,.091),(max(a,c),max(ys)+.484,2.589),90)
  for one in [o for o in D if o.get('rack_swing')==s1+'08']:
   n=s1+'08 single '+str(one['rack_side'])
   results[n]=measure(n,[one],(min(a,c),min(ys)-.492,.091),(max(a,c),min(ys)+.484,2.589),90)
if any(o.get('travel_m') for o in D):
 for sign in [-1,1]:
  parts=[o for o in D if o.get('travel_m') and (o.parent.location.y*sign>0)]
  y=parts[0].parent.location.y
  n='South' if sign<0 else 'North'
  results[n]=measure(n,parts,(-2.451,y-.75,-.02),(2.451,y+.75,2.65),97)
if any(q.name.startswith('PULL    |') for q in D):
 results['Lever']=measure('Lever',[q for q in D if q.name.startswith('PULL    |')],(239.728,-.663,-.341),(240.272,-.155,.34),108)
(out/(sys.argv[-1]+'.json')).write_text(json.dumps(results,indent=1))
