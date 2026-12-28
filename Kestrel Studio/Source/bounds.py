"""Inspect metalwork in its own carrier's coordinate system."""
import bpy as b, sys, os, numpy as np
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from parts import locate
D=b.data
for o in b.context.scene.objects:
 if o.type not in ('MESH','CURVE') or not any(x.lower() in o.name.lower() for x in sys.argv[sys.argv.index('--')+1:]):continue
 M=o.matrix_world
 if os.getenv('K_CARRIER'):M=D.objects[os.environ['K_CARRIER']].matrix_world.inverted()@M
 M=np.asarray(M)
 a=np.asarray(o.bound_box)@M[:3,:3].T+M[:3,3]
 def vec(a):return ' '.join(('%.4f'%v) for v in a)
 print('BOUNDS',o.name,'/',o.data.name,'/',len(o.data.vertices) if o.type=='MESH' else len(o.data.splines),'/',vec(a.min(0)),vec(a.max(0)),[m.type for m in o.modifiers])
 if not os.getenv('K_WINDOWS') or o.type!='MESH':continue
 lo,hi=np.array([float(v) for v in os.environ['K_WINDOWS'].split(' ')]).reshape((2,3))
 def see(p,d,q):
  a=np.asarray([v.co for v in q])@M[:3,:3].T+M[:3,3]
  p=(a.max(0)+a.min(0))*.5
  if np.all(p>=lo) and np.all(p<=hi):print('PART',o.name.split(' · ')[-1],vec(p),vec(np.ptp(a,0)),len(q))
 locate(o,see,False)
