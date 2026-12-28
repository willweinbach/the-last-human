"""Correct running dimensions on the six sliding interlocks. All coordinates are metres."""
from panels import *
from site_data import doc
def points(d):
 xyz=np.empty((len(d.vertices),3),'f')
 d.vertices.foreach_get('co',xyz.ravel())
 return xyz.astype(float)
def which(d,name):
 idx=d.materials.find('Surface   /   '+name)
 assert idx>=0,(d.name,name)
 sel=np.zeros(len(d.vertices),bool)
 for f in d.polygons:
  if f.material_index==idx:sel[list(f.vertices)]=True
 return sel
def store(d,xyz):
 d.vertices.foreach_set('co',xyz.astype('f').ravel());d.update()
def shunts(batches,C):
 for j,it in enumerate(json.load(open(home/'Source/isolators.json'))[:2]):
  c=C[it['room']];d=batches[it['batch']].data;p=D.objects['Break panel   /   %02d'%(j+1)]
  direction=local(it['fwd']);v=points(d);absolute=np.abs(v-np.asarray(local(it['center'])))
  corners=np.all(abs(absolute-[0,.271,.242])<.00002,axis=1)
  print('Well',p.name,corners.sum(),flush=True)
  assert corners.sum()==4
  shift=direction*(-.039)
  v[corners]+=np.asarray(shift)
  store(d,v);p.location+=shift
  a=Batch();f=Batch()
  a.plate(0,.00439,0,.485,.008,.471,iron,.009,.00164)
  for side in sides:
   a.box(side*.223,-.0155,0,.003,.035,.463,cold)
   a.box(0,-.015,side*.232,.444,.035,.003,cold)
   for sense in sides:
    a.plate(side*.205,-.0015,sense*.209,.027,.004,.031,al,.002,.00079)
    f.screw(side*.205,-.0034,sense*.209,.0063,inox,key,phase=side*sense*1.86,washer=True)
  for name,q,bev in [('   /   Pressed recess',a,.00066),('   /   Anchors',f,0)]:q.emit(c,p.name+name,bevel=bev,parent=p)
def bridges(batches):
 fixed=batches[406].data;v=points(fixed)
 stator=which(fixed,'latchBakelite')
 for j,batch in enumerate([407,408,409],49):
  p=np.asarray(local(doc['actors'][j]['p']))
  d=batches[batch].data;q=points(d);off=q-p
  # Recess the two jaw backings behind the silver buttons.
  y=np.abs(v[:,1]-p[1]);z=v[:,2]-p[2];x=v[:,0]-p[0]
  sel=stator&(y<.084)&(z>.172)&(z<.246)&(x>.069)&(x<.096)
  assert sel.sum()==96,sel.sum()
  v[sel,0]+=.0088*(.0955-x[sel])/.025
  # Rear of the casting clears the wipers. Roller stub clears the lip.
  sel=which(d,'casting')
  q[sel,0]-=.00324*(off[sel,0]-.109)/.024
  sel=which(d,'zinc')
  q[sel,0]-=.00172*(off[sel,0]-.103)/.032
  # Hold the pair of ferrules just inside the blade envelope.
  sel=which(d,'swirls')&(off[:,2]>.181)&(off[:,0]>.066)
  q[sel,1]-=(off[sel,1]-np.sign(off[sel,1])*.052)*.056
  print('ferrule',j,sel.sum(),flush=True)
  assert sel.sum()==96
  store(d,q)
 store(fixed,v)
 # Dispatch semaphore with a 0.11 mm running gap across the faceplate.
 d=batches[284].data;q=points(d);p=np.asarray(local(doc['actors'][69]['p']))
 axis=np.array([-sin(.338),-cos(.338),0])
 sel=which(d,'charcoal');h=(q[sel]-p)@axis
 assert abs(h.min()+.01126)<.00001,h
 q[sel]+=np.outer((.002-h)*.00037/.01326,axis)
 store(d,q)
def build(s,batches,C):
 shunts(batches,C)
 bridges(batches)
