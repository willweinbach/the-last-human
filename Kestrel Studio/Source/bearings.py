"""Production motions stay on their recorded axes. Fit the fixed pieces to the travel."""
from relief import *
import bmesh
from mathutils.geometry import delaunay_2d_cdt
def liners(batches):
 for it in json.load(open(home/'Source/isolators.json'))[:2]:
  n=np.asarray(local(it['fwd']));v0=np.asarray(local(it['center']))
  d=batches[it['batch']].data;v=points(d);q=v-v0
  ix=(abs(q[:,2]+.002)<.265)&(abs(q[:,1])<.291)
  proj=q@n
  # Front pan plus bevel. Keep a bearing face for the added fixed baseplate.
  mask=ix&which(d,'iron')&((abs(proj+.001)<.00001)|(abs(proj+.012)<.00001))
  assert mask.sum()==82
  v[mask]-=n*.04646
  # Draw the existing side flanges to the new depth.
  mask=ix&which(d,'enamel')&((abs(proj+.011)<.00001)|(abs(proj+.007)<.00001)|(abs(proj+.006)<.00001))
  assert mask.sum()==75
  v[mask]-=n*.04185
  store(d,v)
def trolleys(batches):
 for j in range(0,48,4):
  batch=next(i for i,q in enumerate(doc['batches']) if q.get('actor')==j and q['mode']=='surface')-1
  d=batches[batch].data;v=points(d)
  z=doc['actors'][j]['p'][1]*2+.057
  ix=(abs(v[:,2]-z)<.000005)&which(d,'zinc');assert ix.sum()==28
  v[ix,2]+=.00064
  store(d,v)
def chairs(batches,C):
 for j,fixed,bottom,top,rad in [(66,506,.296,.345,.027),(70,286,.332,.381,.027),(86,235,.325,.351,.032),(87,237,.325,.351,.032)]:
  spec=doc['actors'][j];p=local(spec['p']);d=batches[fixed].data;v=points(d)
  close=np.linalg.norm(v[:,:2]-np.asarray(p[:2]),axis=1)<.033
  ix=which(d,'chrome')&close&(v[:,2]>.39)&(v[:,2]<.5)
  assert ix.sum() in [30,34],(j,ix.sum())
  v[ix,2]=top-.0127;store(d,v)
  # Fixed hydraulic ram ends in a ribbed thrust bearing under the rotating carriage.
  a=Batch();a.profile((p.x,p.y,bottom-.00064),[(0,rad+.013),(.002,rad+.013),(.004,rad+.009),(.005,rad+.005)],iron,'z',36)
  a.profile((p.x,p.y,top-.013),[(0,rad+.003),(.001,rad+.0065),(.003,rad+.0065),(.004,rad+.005),(.004,rad+.003,rub),(.0064,rad+.003,rub),(.0064,.041),(.0074,.042),(.0118,.042),(.012963,.0407)],nick,'z',40)
  a.emit(C[spec['room']],'Chair   /   Thrust races %03d'%j)
def reels(batches,C):
 # Transfer the short hub to the rotating reel. Leave the collar and its stationary race on the deck.
 for j in [64,65]:
  pos=local(doc['actors'][j]['p'])
  d=batches[502].data;v=points(d);q=v-np.asarray(pos)
  mask=which(d,'steel')&(np.linalg.norm(q[:,1:],axis=1)<.0211)&(abs(q[:,0]-.033)<.000005)
  assert mask.sum()==130,mask.sum()
  v[mask,0]=pos.x+.01131;store(d,v)
 for j,batch in [(91,139),(92,140)]:
  pos=local(doc['actors'][j]['p'])
  d=batches[batch].data;v=points(d);q=v-np.asarray(pos)
  ix=(np.linalg.norm(q[:,1:],axis=1)<.0641)&(abs(q[:,0]+.042)<.000005)&which(d,'casting')
  assert ix.sum()>50
  v[ix,0]+=.000142;store(d,v)
def keyboard(batches,C,index,start,N,material,sign):
 """Bore the rectangular portion of the original cap. Preserve the old bevel rings, material attributes, UVs and corner normals."""
 pos=[local(doc['actors'][i]['p']) for i in range(start,start+N)]
 for j,p in enumerate(pos):
  d=batches[(142 if sign==1 else 194)+j].data;v=points(d);q=(v[:,0]-p.x)*sign
  # Shorten the lower skirt. The 38 mm stud slides inside the bushed opening.
  ids=(abs(q-.001)<.00001)&which(d,'abs')
  assert ids.sum()>=20,ids.sum()
  v[ids,0]=p.x+sign*.00631;store(d,v)
 d=batches[index].data;v=points(d);face_x=pos[0].x-sign*.0005
 sel=which(d,material)&(abs(v[:,0]-face_x)<.000005)&(abs(v[:,1]-pos[N//2].y)<.484)&(abs(v[:,2]-pos[0].z)<.148)
 cells=np.flatnonzero(sel);vv=set(map(int,cells));faces=[f for f in d.polygons if f.area>.073 and all(i in vv for i in f.vertices)]
 assert len(faces)==2,[f.area for f in faces]
 verts=sorted(set(v for f in faces for v in f.vertices));assert len(verts)==4
 bm=bmesh.new();bm.from_mesh(d);bm.verts.ensure_lookup_table();bm.faces.ensure_lookup_table()
 cap=[bm.faces[face.index] for face in faces];old=[bm.verts[k] for k in verts]
 # Metric stock coordinates and original ink carry through onto the drilled face.
 center=sum((v.co for v in old),Vector())*.25
 old.sort(key=lambda v:atan2(v.co.z-center.z,v.co.y-center.y))
 corners=[Vector((v.co.y-center.y,v.co.z-center.z)) for v in old];uv=bm.loops.layers.uv.active
 uvfit=np.array([next(lp for f in cap for lp in f.loops if lp.vert==v)[uv].uv[:] for v in old])
 fit=np.linalg.lstsq(np.c_[np.asarray(corners),np.ones(4)],uvfit,rcond=None)[0]
 xy=corners.copy();loops=[[0,1,2,3]];n=36;hole_radius=.01962
 for p in pos:
  off=len(xy)
  xy.extend([Vector((p.y-center.y+hole_radius*cos(i*2*pi/n),p.z-center.z+hole_radius*sin(i*2*pi/n))) for i in range(n)])
  loops.append(list(reversed(range(off,off+n))))
 nodes,_,tri,*extra=delaunay_2d_cdt(xy,[],loops,3,.000000015)
 area=sum(abs((nodes[j]-nodes[i]).cross(nodes[k]-nodes[i]))*.5 for i,j,k in tri)
 target=.689*.242-N*n*.5*hole_radius**2*sin(2*pi/n)
 assert abs(area-target)<.000001,(area,target,len(nodes),len(tri))
 coord=[]
 for p in nodes:
  q=min(range(len(xy)),key=lambda j:(xy[j]-p).length_squared)
  assert (xy[q]-p).length<.000001
  if q<4:vert=old[q]
  else:vert=bm.verts.new((face_x,center.y+p.x,center.z+p.y),old[0])
  coord.append(vert)

 for i,j,k in tri:
  if (nodes[j]-nodes[i]).cross(nodes[k]-nodes[i])*sign<0:j,k=k,j
  face=bm.faces.new([coord[i],coord[j],coord[k]],cap[0]);face.smooth=False
  for lp in face.loops:
   pt=lp.vert.co-center
   lp[uv].uv=np.array([pt.y,pt.z,1.])@fit
 diag=next(e for e in cap[0].edges if cap[1] in e.link_faces)
 for f in cap:bm.faces.remove(f)
 bm.edges.remove(diag)
 # A machined blind socket under each cap, with a lead-in at the opening.
 if cold.name not in d.materials:d.materials.append(cold)
 socket=d.materials.find(cold.name)
 for loop in loops[1:]:
  outer=[coord[next(j for j,p in enumerate(nodes) if (xy[u]-p).length<.000001)] for u in reversed(loop)]
  if sign==-1:outer.reverse()
  for h,r in [(.00065,.01933),(.0106,.01933),(.0111,.01894)]:
   inside=[bm.verts.new((face_x-sign*h,p.y,p.z)) for p in [v.co for v in outer]]
   centroid=sum((v.co for v in inside),Vector())/len(inside)
   for v2 in inside:v2.co=centroid+(v2.co-centroid).normalized()*r
   for i in range(len(outer)):
    k=(i+1)%len(outer)
    q=bm.faces.new([outer[i],outer[k],inside[k],inside[i]]);q.material_index=socket;q.smooth=True
   outer=inside
  cap0=bm.faces.new(outer);cap0.material_index=socket;cap0.smooth=False
 bm.normal_update();bm.to_mesh(d);bm.free();d.update()
 print('Bored',index,len(tri),'faces, area',area,flush=True)
def build(s,batches,C):
 from dispersion import tune
 tune('Window   /   glass')
 liners(batches);trolleys(batches);chairs(batches,C);reels(batches,C)
 keyboard(batches,C,138,94,5,'enamel',1)
 keyboard(batches,C,190,111,4,'machineSatin',-1)

