"""Register dimensional inserts to mechanical bays and panels in the seven-room assembly."""
from panels import *
from cardcage import mark,jack
import plenum
from site_data import doc,use,ids,material
@lru_cache(None)
def read():
 return json.load(open(home/'Work/devices.json'))
@lru_cache(None)
def sampled(i,code):
 v,f=use(doc['batches'][i]);types=ids(v);q=[k for k in set(types.tolist()) if material(k)==code]
 return np.array(v['p'][np.isin(types,q)],dtype='d')
def front(it):
 pts=sampled(it['batch'],it['surface'])-it['center']
 co=pts@np.asarray([it[k] for k in ['right','fwd','up']]).T
 return co[(abs(co[:,0])<it['width']*.5+.00008)&(co[:,1]>-.00018)&(co[:,1]<.11)&(abs(co[:,2])<it['height']*.5+.00008)]
def basis(it):
 x=local(it['right']).normalized();f=local(it['fwd']).normalized();z=local(it['up']).normalized()
 assert x.cross(-f).dot(z)>.998,(it,x.cross(-f).dot(z))
 # Imported face normals are rounded in the vertex stream. The measured edges are more precise.
 n=z.cross(x).normalized()
 return Matrix([x,n,x.cross(n)]).transposed()
def mount_part(c,it,d,reg,offset=(0,0,0),scale=(1,1,1),bevel=0.):
 mat=basis(it);p=local(it['center'])+mat@Vector(offset)
 actor=doc['batches'][it['batch']].get('actor');parent=None
 if actor is not None:
  parent=reg[actor];p-=local(doc['actors'][actor]['p'])
 o=link(c,d.name,d,p,mat.to_euler(),parent);o.scale=scale
 if bevel:edge(o,bevel)
 o['source_batch']=it['batch'];o['register']=it['first'];o['allocation']=it['surface']
 return o
def transform(a,first,x,y,z,w,d,h):
 a.V[first:]=[(i*w+x,j*d+y,k*h+z) for i,j,k in a.V[first:]]
def blower(a,xx,depth,zz,breadth,axial,v,k):
 # Fit the carrier around the original rails. Contact flange starts just behind the datum.
 i=len(a.V)
 plenum.fan(a,0,k,v)
 transform(a,i,xx,depth+.00645*axial,zz,breadth,axial,breadth)
@lru_cache(None)
def rear(v):
 a=Batch()
 # The existing cable path and the original copper and fibre connectors project
 # 55 mm from this panel. The new parts stay between the original plug columns.
 a.plate(0,-.0009,0,.51,.0024,.086,lap,.003,.0006)
 for side in sides:
  a.plate(.226*side,-.0025,0,.051,.0048,.078,cold,.003,.00061)
  for i in range(7):a.box(.226*side,-.0052,.009*(i-3),.041,.0027,.00382,iron,(-.415,0,0))
  for k in sides:
   a.screw(.246*side,-.00489,k*.032,.0026,tin,black,phase=.743*k+v)
   a.screw(.096*side,-.00208,k*.031,.00342,inox,key,phase=side*.362+v)
  blower(a,.052*side,-.002,0,.724,.579,v,(1+side)//2)
  # Keep the original status optics at +/-103 mm.
  a.box(.103*side,-.002,-.015,.013,.0012,.0031,label)
  mark(a,'A' if side<0 else 'B',.103*side,-.00262,-.015,.00231,ink)
 # Service console grounded on the original folded case, underneath the wire arches.
 for i in range(3):jack(a,-.125,-.0021,(i-1)*.0225)
 for side in sides:
  for k in sides:
   x=.161 if side>0 else -.16956
   a.plate(x,-.0024,k*.034,.066,.003,.011,label,.002,.0004)
   if k<0:
    from stockmark import stamp
    stamp(a,('A' if side<0 else 'B')+'%02d'%(v+1),x,-.0039,-.034,.058,.0072,ink)
   else:mark(a,'IN 100-240V' if side<0 else 'SFP   /   TX',x,-.003951,.034,.00439,ink)
 return a.make('Backplane   /   dual extraction %d'%(v+1))
@lru_cache(None)
def roof(v):
 a=Batch()
 a.plate(0,-.0023,0,.224,.0059,.224,lap,.008,.0016,5)
 # Square ventilation cassette with screwed intake ring in the lid.
 i=len(a.V)
 plenum.fan(a,0,v,v)
 transform(a,i,0,-.0014,-.0003,1.993,.707,1.972)
 for side in sides:
  for k in sides:
   a.screw(side*.103,-.00519,k*.097,.00469,tin,key,phase=side+.493*k+v,washer=True)
  for j in range(13):
   a.box(side*.101,-.008,(j-6)*.011,.004,.007,.0085,cold,(-.39,0,0))
 return a.make('Air inlet   /   top %d'%(v+1))
@lru_cache(None)
def rackcool(v,case,corners):
 a=Batch()
 # Recess each flange into the gasket. The impeller and ring remain forward
 # of the seat and inside the original door lips.
 a.plate(0,-.0017,0,.995,.0041,.944 if case==202 else .995,lap,.246 if corners else .026,.0014,9 if corners else 5)
 blower(a,0,-.0049,0,8.51 if corners else 8.69 if case==202 else 9.19,2.58,v,0)
 return a.make('Air inlet   /   pluggable %d'%(v+1))
@lru_cache(None)
def accelerator(v):
 a=Batch()
 # Clear the central latch, two release levers and the original indicator.
 for sd in sides:
  x=sd*.1212
  a.plate(x,-.0011,.008,.188,.0028,.105,iron,.004,.0006)
  a.plate(x,-.0036,.007,.177,.004,.096,key,.004,.0007)
  for k in range(29):a.box(x+.00578*(k-14),-.006,.007,.0019,.0036,.089,cold)
  plenum.grate(a,x,-.013,.007,.181,.097,26,14,plenum.blued,.004)
  for sign in sides:
   a.plate(x+sign*.088,-.009,.006,.007,.008,.091,inox,.002,.0004,3)
   for i in sides:a.screw(x+sign*.088,-.013,.006+i*.039,.00264,al,key,phase=v*.463+sign,washer=True)
  a.plate(x,-.01367,.009,.063,.0032,.021,lap,.0024,.00041)
  for k in sides:a.screw(x+k*.0271,-.01527,.009,.00191,tin,key,phase=k*v)
  mark(a,'K%02d   /   %s'%(4+v,'A' if sd<0 else 'B'),x,-.01531,.009,.00581,label)
  for i in range(5):a.box(sd*.1614+(i-2)*.0075,-.0044,-.0535,.0031,.0023,.0078,black)
 a.plate(0,-.0038,-.049,.074,.009,.02,cold,.0034,.00062)
 mark(a,'COMPUTE',0,-.00836,-.049,.00638,ivory)
 return a.make('Accelerator   /   dual intake %d'%(v+1))
@lru_cache(None)
def upright(v):
 # The existing drive carriers are kept at their native extraction depths.
 a=Batch()
 for k in range(19):
  x=0.0214*k
  plug=v and k<4
  a.plate(x,-.00067,0,.01792,.00173,.05421,lap,.0018,.00039,3)
  if plug:
   for i in range(9):a.box(x,-.00236,(i-4)*.00496,.014,.00246,.00173,iron,(-.391,0,0))
   continue
  for i in range(8):a.box(x,-.00261,(i-3.5)*.00322-.0048,.0137,.0027,.00161,cold,(-.47,0,0))
  for sd in sides:
   a.plate(x+sd*.00715,-.00281,.0029,.00286,.0034,.0395,plenum.blued,.00099,.00031,2)
   a.cyl(x+sd*.00558,-.00363,-.01894,.00128,.0023,tin,'x',10)
  a.plate(x,-.00319,.01841,.0127,.00361,.01181,metal,.0017,.00034)
  a.box(x,-.00567,.0191,.0087,.00147,.00441,cyan if k%6 in [0,1] else key)
  a.plate(x,-.00364,-.021,.01448,.0038,.00983,inox,.00189,.00061)
  mark(a,'%02d'%(k+1),x,-.00557,-.021,.0046,ink)
 return a.make('SFF   /   fronts '+str(v))
@lru_cache(None)
def corrected(v):
 # The SFF centres have sub-millimetre variation matching the source register.
 d=upright(v)
 edges=np.asarray([215,269,323,377,431,484,537,590,644,697,750,804,858,911,965,1018,1072,1125,1178,1230])
 x=((edges[1:]+edges[:-1])*.5-640)*(.4826/1280)
 return d,x
def carriers(c,it,reg):
 pts=front(it);d,x=corrected(False)
 depths=[]
 for i,u in enumerate(x):
  strip=pts[(abs(pts[:,0]-u)<.0102)&(pts[:,2]<-.0355)&(pts[:,1]>.00094)]
  assert len(strip)==2,(i,it,len(strip),strip.tolist())
  depths.append(strip[:,1].mean())
 d,_=corrected(depths[0]<.003)
 # Allocate one row for each distinct hand-set depth vector. Body geometry is
 # manufactured in place and does not disturb the source face edits.
 out=d.copy()
 points=np.empty((len(d.vertices),3),'f')
 d.vertices.foreach_get('co',points.ravel())
 row=(points[:,0]/.0214).round().astype(int)
 points[:,0]+=x[row]-.0214*row
 points[:,1]-=np.asarray(depths)[row]
 out.vertices.foreach_set('co',points.ravel());out.update()
 o=mount_part(c,it,out,reg,(0,0,-.0116))
 o['carrier_travel_mm']=[round(float(t)*1000.,2) for t in depths]
def clear_guards(batches):
 # Only the redundant coarse guards at the three measured apertures. Source
 # interlock, identification, perimeter seal and each animated parent survive.
 import bmesh
 # Countersink the old clamp tab behind the motor. The repair-cart handles run
 # all the way back to side rails. Shorten their ends at the carrier, retaining both mounts.
 d=batches[202].data
 for v in d.vertices[9083:9131]:v.co.y+=.00304
 d.update()
 d=batches[212].data
 units=sorted([it for it in read() if it['batch']==212 and it['surface']=='airBank'],key=lambda q:q['center'][0])
 assert len(units)==5
 for i,j,it,direction in [(18734,18782,units[0],-1),(18830,18878,units[-1],1)]:
  axis=local(it['right']);ref=local(it['center'])
  for v in d.vertices[i:j]:
   if (v.co-ref).dot(axis)*direction<.053:v.co+=axis*(direction*.0116)
 d.update()
 for j,lo,hi in [(202,8898,9011),(164,454,1460),(168,454,1460)]:
  d=batches[j].data
  raw,_=use(doc['batches'][j])
  pts=np.asarray([v.co for v in d.vertices[lo:hi]])
  assert np.max(np.abs(pts-raw['p'][lo:hi][:,[0,2,1]]*[1,-1,1]))<.00001
  bm=bmesh.new();bm.from_mesh(d);bm.verts.ensure_lookup_table()
  vs=set(bm.verts[lo:hi]);assert all(u in vs for v in vs for e in v.link_edges for u in e.verts)
  bmesh.ops.delete(bm,geom=list(vs),context='VERTS')
  bm.to_mesh(d);bm.free();d.update()
  print('Replaced guard',j,hi-lo,flush=True)
def build(s,reg,lights,batches,C):
 clear_guards(batches)
 count=Counter()
 for j,it in enumerate(read()):
  c=C[it['room']];surf=it['surface'];w=it['width'];h=it['height']
  if surf=='vaultBack':mount_part(c,it,rear(j%3),reg)
  elif surf=='airBank':
   if w>.2:mount_part(c,it,roof(j%4),reg)
   else:mount_part(c,it,rackcool(j%3,it['batch'],it['batch']==200 and it['first'] in (9074,14643)),reg,scale=(w, min(w,h), h))
  elif surf=='accelerators':mount_part(c,it,accelerator(j%4),reg)
  elif surf=='servers':carriers(c,it,reg)
  else:continue
  count[surf]+=1
 print('Fitted panels',dict(count),flush=True)

