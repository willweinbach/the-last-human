"""Enumerate cord centreline segments per circuit in world coordinates. mm-level contact report."""
import sys,json
from pathlib import Path
base=Path(__file__).resolve().parents[1]
if '--' in sys.argv:
 import bpy as b
 D=b.context.scene;ls={}
 for o in D.objects:
  if o.type!='CURVE' or not o.data.bevel_depth:continue
  if not ('management leads' in o.name or o.name.startswith(('Patch leads','Overhead drop'))):continue
  group=o.parent.name[:3]+(' rear' if 'management' in o.name else ' front') if o.parent else 'Bridge'
  for i,k in enumerate(o.data.splines):
   pts=[list(o.matrix_world@p.co.xyz) for p in k.points]
   ls.setdefault(group,[]).append({'object':o.name,'spline':i,'radius':o.data.bevel_depth,'vertices':pts})
 (base/'Work'/(sys.argv[-1]+' harness.json')).write_text(json.dumps(ls))
else:
 import numpy as np
 from itertools import combinations
 from collections import Counter
 d=json.loads((base/'Work'/(sys.argv[1]+' harness.json')).read_text())
 def gap(x,y):
  # Analytic segment distance. Check all four boundary projections, then the unconstrained solution.
  A=np.asarray(x['vertices']);B=np.asarray(y['vertices']);width=x['radius']+y['radius']
  # Keep the closest actual gap. The Bridge family includes pairs separated by >70 mm.
  delta=A[:-1,None]-B[None,:-1];a0=np.diff(A,axis=0)[:,None];b0=np.diff(B,axis=0)[None]
  dot=lambda x,y:(x*y).sum(-1)
  a,b,c=dot(a0,a0),dot(a0,b0),dot(b0,b0);u,v=dot(a0,delta),dot(b0,delta)
  clip=lambda t:np.clip(t,0.,1.)
  den=np.maximum(a*c-b*b,1e-35)
  T=(b*v-c*u)/den;S=(a*v-b*u)/den
  def test(t,s):
   line=delta+a0*np.asarray(t)[...,None]-b0*np.asarray(s)[...,None]
   return dot(line,line).min()
  return float(min(test(clip(T),clip(S)),test(0,clip(v/c)),test(1,clip((v+b)/c)),test(clip(-u/a),0),test(clip((b-u)/a),1))**.5-width)
 t={};counts=Counter();worst={};total=0
 for name,cs in d.items():
  kind=name.split()[-1]
  for (n,x),(m,y) in combinations(enumerate(cs),2):
   total+=1;free=gap(x,y)
   worst[kind]=min(worst.get(kind,10.),free)
   if free<-.00007:
    counts[kind]+=1;t.setdefault(name,[]).append([x['object'],x['spline'],y['object'],y['spline'],round(free*1000,4)])
 info={'survey':sys.argv[1],'circuits':sum(len(v) for v in d.values()),'pairs':total,'min_mm':{k:round(v*1e3,4) for k,v in worst.items()},'overlaps':dict(counts),'detail':t}
 (base/'01 Audit'/'Mechanisms'/(sys.argv[1]+' harness.json')).write_text(json.dumps(info,indent=1,ensure_ascii=False))
 print(str(info)[:682])
