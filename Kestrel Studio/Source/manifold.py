"""Topological shell audit on real Blender mesh data. Mesh boundaries are kept separate
from winding, signed volumes are only interpreted for closed orientable components."""
import numpy as np
import bpy as b,os,json,time,sys
from pathlib import Path
home=Path(__file__).resolve().parents[1]
def attr(data,name,k=1,typ=np.int32):
 a=np.empty(len(data)*k,dtype=typ);data.foreach_get(name,a)
 return a.reshape(-1,k) if k>1 else a
def islands(n,edges):
 labels=np.arange(n,dtype=np.int32)
 a=edges[:,0];c=edges[:,1]
 for j in range(96):
  l=labels[a];r=labels[c];step=l!=r
  if not step.any():break
  if j>0:
   l=l[step];r=r[step];a=a[step];c=c[step]
  np.minimum.at(labels,np.maximum(l,r),np.minimum(l,r))
  for _ in range(5):labels=labels[labels]
 else:raise RuntimeError('Component convergence')
 while (labels!=labels[labels]).any():labels=labels[labels]
 return labels
def shape(d):
 n=len(d.vertices);e=attr(d.edges,'vertices',2)
 if not n or not len(e) or not len(d.polygons):return {},None
 v=attr(d.vertices,'co',3,np.float32)
 ind=attr(d.loops,'vertex_index');ee=attr(d.loops,'edge_index')
 base=attr(d.polygons,'loop_start')
 # Adjacent faces on a coherent piece must traverse their common edge in opposite directions.
 ways=np.bincount(ee,np.where(e[ee,0]==ind,1,-1),minlength=len(e));deg=np.bincount(ee,minlength=len(e))
 bad=(deg==2)&(ways!=0);opened=deg!=2
 lab=islands(n,e)
 lumps=np.flatnonzero(lab==np.arange(n))
 epart=lab[e[:,0]];fpart=lab[ind[base]]
 free=np.zeros(n,bool);free[epart[opened]]=True
 wrong=np.zeros(n,bool);wrong[epart[bad]]=True
 area=attr(d.polygons,'area',1,np.float32).astype('d')
 vec=attr(d.polygons,'normal',3,np.float32)
 center=attr(d.polygons,'center',3,np.float32)
 signed=np.einsum('ij,ij->i',vec.astype('d'),center.astype('d')-v[fpart])*area/3
 vol=np.bincount(fpart,signed,minlength=n)
 reversed_closed=(~free)&(~wrong)&(vol< -1e-14)
 props=dict(islands=len(lumps),open_shells=int(free.sum()),winding_shells=int(wrong.sum()),backwards_edges=int(bad.sum()),inward_closed=int(reversed_closed.sum()),inward_m3=round(float(-vol[reversed_closed].sum()),9),zero_volume=int(np.sum((~free[lumps])&(~wrong[lumps])&(np.abs(vol[lumps])<=1e-14))),custom=d.has_custom_normals)
 fail=np.flatnonzero(wrong|reversed_closed)
 if len(fail):props['examples']=[(int(j),'inward' if reversed_closed[j] else 'winding',v[j].round(4).tolist(),round(float(vol[j]),9)) for j in fail[:4]]
 return props,(fpart,lab,epart,bad,wrong,free,reversed_closed,vol)
def run(name,src):
 t=time.monotonic();r={}
 for i,d in enumerate(sorted(b.data.meshes,key=lambda d:len(d.polygons),reverse=True)):
  meta,_=shape(d);r[d.name]=meta
  if i%201==0:print('MEASURE',i,len(r),round(time.monotonic()-t,2),flush=True)
 path=home/'01 Audit'/'Surface reports';path.mkdir(exist_ok=True)
 (path/(name+'.json')).write_text(json.dumps(dict(source=str(src),meshes=r),indent=1,ensure_ascii=False))
 print(name,'tallies',{k:sum(m.get(k,0) for m in r.values()) for k in ('islands','open_shells','winding_shells','backwards_edges','inward_closed','zero_volume')},flush=True)
if __name__=='__main__':
 argv=sys.argv[sys.argv.index('--')+1:];tag=argv.pop(0)
 for f in argv:
  path=home/'02 Stages'/(f+'.blend')
  b.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
  run(tag+' '+f.split()[0],path)
