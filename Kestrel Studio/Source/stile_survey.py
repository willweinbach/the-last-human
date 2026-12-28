from pathlib import Path
import bpy as b,numpy as np,sys,json,math,collections
sys.path.insert(0,str(Path(__file__).parent))
import parts
S=b.context.scene
target=Path(__file__).resolve().parents[1]/'Work'
for x,y,low,top,k in [(-11.24,-.73,1.56,13.62,'W'),(11.27,-.3,1.29,9.876,'E'),(11.868,-.492,0.,9.926,'R'),(11.567,.214,9.48,9.99,'T'),(-11.183,-.16,13.48,13.72,'P')]:
 out=[]
 def record(p,d,v):
  u,w,h=p
  if abs(u-x)>d[0]/2+.54 or abs(w-y+.33)>d[1]/2+.666 or h-d[2]/2>top+1.51:return None
  out.append((o.name,list(np.round(p,5)),list(np.round(d,5)),len(v)))
 for o in S.objects:
  if o.type not in ['MESH','CURVE'] or o.hide_render or o.get('bough_count') or o.get('patch_count') or o.name.startswith(('Marine','Wind driven','Rain','Watershed','Canyon road','Mountain','Cooling ·','Return air','Storm','Filter media')):continue
  mat=o.matrix_world
  if o.type=='MESH':
   box=np.array([mat@parts.Vector(v) for v in o.bound_box])
   if box[:,0].min()>x+.54 or box[:,0].max()<x-.54 or box[:,1].min()>y+.346 or box[:,1].max()<y-1:continue
   def world(p,d,v):
    q=np.array([mat@u.co for u in v]);mn=q.min(0);mx=q.max(0)
    return record((mx+mn)*.5,mx-mn,v)
   parts.locate(o,world,False)
  if o.type=='CURVE':
   for i,SPL in enumerate(o.data.splines):
    if not SPL.points:continue
    a=np.array([mat@parts.Vector(u.co[:3]) for u in SPL.points]);mn=a.min(0);mx=a.max(0)
    record((mx+mn)*.5,mx-mn,SPL.points)
 (target/('Stiles-'+sys.argv[-1]+k+'.json')).write_text(json.dumps(out,indent=1,ensure_ascii=False,default=float))
 print(k,'pieces',len(out),flush=True)
