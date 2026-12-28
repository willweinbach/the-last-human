"""Re-route adjacent-U jumps about the common tangent; terminals and ID boots remain anchored."""
import sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mill import *
def radii(P):
 delta=np.diff(P,axis=0);d=np.linalg.norm(delta,axis=1)
 assert d.min()>.0001
 t=delta/d[:,None]
 ang=np.arccos(np.clip((t[:-1]*t[1:]).sum(1),-1.,1.))
 chord=np.linalg.norm(P[2:]-P[:-2],axis=-1)
 rad=chord/(2*np.sin(ang).clip(1e-10))
 return round(float(rad.min()*1e3),5),round(float(ang.max()*180/np.pi),4)
def active(pts):return np.array([q.co[:3] for q in pts],dtype=float)
seen=set();results=[];allcurves=[]
for o in s.objects:
 if o.type!='CURVE' or 'management leads' not in o.name or o.data in seen:continue
 seen.add(o.data)
 for ix,line in enumerate(o.data.splines):
  a=line.points;P=active(a)
  assert len(a)==39
  if abs(abs(P[0,2]-P[-1,2])-.1027)<.00016:
   r0=radii(P)
   A=a[12].co.copy();B=a[26].co.copy()
   assert (A.xy-B.xy).length<.00001
   for j in range(1,14):a[12+j].co=A.lerp(B,j/14)
   new=active(a);r1=radii(new)
   assert r1[0]>20 and r1[1]<18,(o.name,r1)
   assert np.array_equal(new[:13],P[:13]) and np.array_equal(new[26:],P[26:])
   results.append((o.name,ix,r0,r1))
  allcurves.append((o.name,ix,*radii(active(a))))
print('STRAIN',len(results),len(allcurves),results[:1],min(allcurves,key=lambda v:v[2]),flush=True)
assert len(results)==96
(home/'01 Audit'/'Mechanisms'/'Short jumps.json').write_text(json.dumps(dict(corrected=results,measurement=allcurves),indent=1))
b.context.view_layer.update()
s['edition']='v039'
save(home/'02 Stages'/'Incident v039.blend',orphans=False)

