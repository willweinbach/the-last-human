"""Evaluated joins at the reading table and by the luggage. Coordinates in millimetres for contact logs."""
import sys,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
os.environ['K_REVISIT']='1'
from traytest import *
from stormwear import orig

def checked():
 b.context.view_layer.update();deps=b.context.evaluated_depsgraph_get()
 bag=D.objects['Overnight   /   pomegranate']
 mark=D.objects['Overnight   /   041 0081']
 table=D.objects['Review   /   sign-in forms']
 pen=D.objects['Table   /   mechanical pen']
 paper=D.objects['Table   /   top copy']
 print('Rib and tag seat',mark.get('clearance_mm'),tuple(mark.location))
 memo={}
 def get(o):
  if type(o)==str:o=D.objects[o]
  if o not in memo:memo[o]=solid(o,deps)
  return memo[o]
 def contacts(o,arr):
  v,f,t=get(o)
  print('Meeting',o.name,flush=True)
  for ob in sorted(arr,key=lambda q:q.name):
   if ob==o or ob.type not in ('MESH','CURVE'):continue
   A,F,T=get(ob);H=t.overlap(T)
   if H:
    y=np.array([v[list(f[i])].mean(axis=0) for i,j in H])
    print(ob.name,len(H),((y.min(0)-bag.location[:])*1000).round(2),((y.max(0)-bag.location[:])*1000).round(2))
 contacts(D.objects['Overnight   /   waxed cord'],list(bag.children_recursive))
 contacts(orig('claret'),list(bag.children_recursive))
 wp=get(orig('dry_graphite.001'))[0]
 print('Tyre nadir mm',(wp[:,2].min()-bag.location.z)*1000,'vertices touching',int(np.sum(wp[:,2]<bag.location.z)))
 vp=get(orig('paper'))[0]
 top=vp[:,2].max();step=(vp[:,2].min()-get(orig('stone'))[0][:,2].max())*1000
 print('Paper to stone',step,'band to paper mm',min(get(o)[0][:,2].min()-top for o in pen.children)*1000)
 h=get(orig('paper'))[2]
 for o in pen.children:
  vv,ff,tt=get(o)
  hits=h.overlap(tt)
  if hits:print('Bearing',o.name,len(hits),'minima',((vv[:,2].min()-top)*1e3))
  for q in paper.children:
   u,f,surf=get(q)
   if tt.overlap(surf):print('Type contact',q.name,flush=True)
def main():
 assert not evaluate()
 checked()
if __name__=='__main__':main()

