"""Build out the empty spaces between equipped panels. Locations follow the site batch frames."""
from guidance import *
from functools import lru_cache
from collections import Counter
def local(v):return Vector((v[0],-v[2],v[1]))
def mount(c,it,name):
 x=local(it['right']).normalized();n=x.cross(local(it['up'])).normalized();z=x.cross(-n)
 assert z.dot(local(it['up']))>.999
 root=pack(c,name,local(it['center']),Matrix([x,-n,z]).transposed().to_euler())
 root['source_batch']=it['batch'];root['plate_width']=it['width'];root['plate_height']=it['height']
 return root
def swap(obj,old,new,width=None,height=None):
 d=obj.data;wanted='Surface   /   '+old
 indices=[i for i,x in enumerate(d.materials) if x and x.name==wanted]
 assert len(indices)==1,(obj.name,wanted)
 if new.name not in d.materials:d.materials.append(new)
 i2=d.materials.find(new.name)
 slot=indices[0];count=0
 for face in d.polygons:
  if face.material_index!=slot:continue
  if width:
   p=np.array([d.vertices[j].co for j in face.vertices])
   box=np.sort(np.ptp(p,0))
   if abs(box[-1]-max(width,height))>.001 or abs(box[-2]-min(width,height))>.001:continue
  count+=1;face.material_index=i2
 d.update()
 return count
def prefab(name,*pairs):
 groups=[]
 for k,(a,r) in enumerate(pairs):
  if not a.V:continue
  d=a.make(name+'   /   '+('Case','Hardware','Connections','Light pipes','Markers','Straps')[k])
  groups.append((d,r))
 return groups
def fit(c,p,components,z=0,x=0,y=0,angle=0):
 for d,r in components:
  o=link(c,d.name,d,(x,y,z),angle,p)
  if r:edge(o,r)
def typeon(c,p,label1,x,y,z,h,w,m=ivory):
 return lettering(c,label1,(x,y,z),h,m,1,parent=p,width=w,thick=.00016)
@lru_cache(None)
def patch_row(low):
 a=Batch();t=Batch();jacks=Batch();v=Batch()
 a.plate(0,-.014,0,.475,.032,.059,cold,.006,.0017)
 a.plate(0,-.03,0,.456,.004,.054,al if low else lap,.004,.0009)
 for i in sides:
  for k in sides:t.screw(i*.23,-.03,k*.018,.0046,nick,black,phase=i*.433)
  a.box(.207*i,-.033,.014,.027,.003,.012,iron)
  t.cyl(i*.214,-.036,.014,.0019,.006,glints[1] if low else glints[2],'y',16,.00071)
  for x in range(4):a.box(i*(.208+x*.004),-.033,-.006,.0025,.0027,.016,black)
 for g in range(6):
  x0=(g-2.5)*.0657
  a.plate(x0,-.034,0,.0648,.007,.039,key,.003,.00064)
  a.plate(x0,-.0378,.014,.0627,.0018,.0089,label,.0018,.00039)
  for k in range(4):
   x=x0+(k-1.5)*.0154
   # Jack, split centre tongue, sprung contact crowns and shield.
   jacks.box(x,-.038,-.003,.01475,.003,.0138,black)
   jacks.box(x,-.039,-.009,.006,.003,.003,black)
   for side in sides:
    jacks.box(x+side*.0068,-.04,-.004,.0011,.0053,.0128,tin)
    jacks.box(x+side*.0048,-.04,-.0105,.0044,.005,.0011,tin)
   jacks.box(x,-.04,.0022,.0132,.0053,.00104,tin)
   for n in range(8):jacks.box(x+(n-3.5)*.00106,-.03971,.000331,.00039,.00052,.00282,brass,(.316,0,0))
   v.box(x+.004,-.03857,-.0152,.0039,.003,.002,glints[(g+2*k)%3+1] if (k+g+low)%3 else rub)
   v.box(x-.0014,-.03857,-.0152,.0029,.003,.002,glints[1] if (k+2*g)%3==0 else ink)
   for j in range(4):v.box(x+(j-1.5)*.00173,-.03877,.014,.00096,.00018,.003-(j%3)*.00054,ink)
 return prefab('24-port   /   '+('distribution' if low else 'access'),(a,.00036),(t,0),(jacks,.000065),(v,0))
@lru_cache(None)
def patch_links(version):
 a=Batch();t=Batch();v=Batch();leads={}
 for g in range(6):
  for d in range(2):
   u=(g-2.5)*.0657+(((g+version)%2+d*2)-1.5)*.0154
   m=[wire,cyan,wire,sand,wire,cyan,amber,wire][(g*3+d+version)%8]
   cable=m if m!=amber else D.materials['EXT · hose']
   for sign in sides:
    h=sign*.132-.003
    a.plate(u,-.051,h,.0113,.0193,.0094,smoke,.0015,.0004,3,'y')
    a.box(u,-.054,h+.0048,.006,.027,.0014,al,(-.098,0,0))
    a.plate(u,-.066,h,.013,.017,.0122,m,.003,.00067)
    t.profile((u,-.071,h),[(0,.0052),(.006,.0051),(.012,.0048),(.018,.0041),(.023,.00344)],m,'y',16)
    for i in range(4):t.cyl(u,-.079-.0039*i,h,.0055-i*.00036,.0016,m,'y',16,.00034)
   length=.165+.011*((d*2+g+version)%5)
   tilt=.0019*sin(2.*g+version+d)
   p=(u,-.093,.129);q=(u,-.093,-.135)
   route=bez(p,(u+tilt,-length-.031,.134),(u+tilt,-length,-.196),q,44)
   leads.setdefault(cable,[]).append(route)
   for sign in sides:a.box(u,-.065,sign*.132+.004,.005,.008,.0018,label)
 groups=prefab('Registration   /   plugs '+str(version),(a,.000245),(t,0))
 return groups,leads
def lines(c,root,version,z,stock={}):
 group,leads=patch_links(version)
 fit(c,root,group,z)
 for m,paths in leads.items():
  k=(m.name,version)
  if k in stock:link(c,'Braided patch   /   '+str(version),stock[k],(0,0,z),0,root)
  else:
   o=loom(c,'Braided patch   /   '+str(version),paths,m,.00342,p=(0,0,z),parent=root,res=3)
   stock[k]=o.data
@lru_cache(None)
def cable_bay():
 a=Batch();t=Batch();v=Batch()
 for sd in sides:
  a.box(sd*.216,-.011,0,.032,.024,.516,metal)
  for j in range(10):
   h=(j-4.5)*.052
   a.box(sd*.216,-.023,h,.011,.0023,.028,black)
   if j in [1,4,7]:t.screw(sd*.216,-.023,h+.013,.0058,zinc,black,phase=j)
 for sign in sides:
  z=.206*sign
  a.plate(0,-.013,z,.476,.026,.081,iron,.006,.00161)
  a.box(0,-.0263,z,.396,.003,.065,gasket)
  for k in range(10):
   a.box(0,-.032,z+(k-4.5)*.0058,.393,.013,.00241,lap,(-.491,0,0))
  for i in sides:
   t.screw(i*.216,-.026,z,.0069,inox,black,phase=1.216*i*sign,washer=True)
   a.box(i*.097,-.041,z,.007,.006,.072,iron)
 a.plate(0,-.012,0,.382,.022,.198,lap,.011,.003)
 for j in range(3):
  h=(j-1)*.062
  a.box(0,-.022,h,.337,.006,.051,cold)
  for i in range(12):v.box((i-5.5)*.026,-.025,h,.019,.003,.039,key)
 return prefab('Side rails   /   12U',(a,.00063),(t,0),(v,.00039))
@lru_cache(None)
def closure():
 a=Batch();t=Batch()
 a.plate(0,-.017,0,.584,.036,.213,iron,.013,.002)
 for k in sides:
  t.screw(k*.28,-.035,0,.0062,tin,black,phase=.713)
  a.box(k*.214,-.036,.012,.118,.006,.163,rub)
  for j in range(22):a.box(k*.214,-.041,.012+(j-10.5)*.0067,.112,.007,.0023,metal,(-.338,0,0))
 a.plate(0,-.037,.011,.257,.009,.083,cold,.005,.001)
 a.plate(0,-.042,.011,.226,.003,.061,ivory,.003,.0011)
 return prefab('Data   /   reset cover',(a,.00067),(t,0))
def switches(c,root,id):
 for j,z in enumerate([.311664,-.307887]):
  fit(c,root,cable_bay(),z)
  for k in sides:fit(c,root,patch_row(k==-1),z+.132*k)
  lines(c,root,(id+j)%4,z)
  for k in sides:typeon(c,root,('IN' if k>0 else 'OUT')+'  %02d'%(2*id+j+1),-.187,-.03891,z+.132*k+.014,.007,.052,ink)
 for side in sides:
  z=.785*side;fit(c,root,closure(),z)
  typeon(c,root,('LAN   /   ' if side==1 else 'UPS   /   ')+'%02d'%(id+1),0,-.0435,z+.011,.035,.196,ink)
@lru_cache(None)
def circuit():
 a=Batch();t=Batch();f=Batch();v=Batch()
 for sd in sides:
  a.box(sd*.354,-.021,0,.043,.046,1.489,cold)
  a.box(sd*.354,-.047,0,.046,.01,1.501,zn)
  for i in range(9):t.screw(sd*.354,-.052,(i-4)*.174,.0075,inox,black,phase=i*sd)
 for row,z in enumerate([.622,.49,-.086,-.229,-.469,-.649]):
  a.box(0,-.014,z,.674,.032,.091,cold)
  for sd in sides:a.box(0,-.034,z+sd*.034,.648,.018,.008,al)
  for group in range(4):
   x0=(group-1.5)*.157
   a.box(x0,-.034,z,.143,.048,.103,ink)
   for j in range(5):
    x=x0+(j-2)*.0271
    a.plate(x,-.05,z,.0257,.059,.089,ivory if row!=2 else al,.003,.0007)
    a.box(x,-.076,z,.0256,.022,.042,sand)
    a.plate(x,-.084,z,.021,.014,.019,key,.003,.0004)
    a.plate(x,-.093,z-.0007,.019,.012,.008,cyan if group in [1,2] else black,.002,.00065)
    for sd in sides:
     t.cyl(x,-.0796,z+.032*sd,.0062,.0038,iron,'y',16,.0008)
     t.screw(x,-.081,z+.032*sd,.0046,tin,black,phase=group+j*.418)
     v.rod((x,-.046,z+.044*sd),(x,-.001,z+.064*sd),.00363,wire if sd>0 else cyan,9)
    f.box(x,-.087,z+.015,.011,.0014,.005,coral if j==1 else fern)
    f.box(x,-.087,z-.013,.014,.0014,.002,ink)
 # Fit protective gland channels and a tagged harness behind the original toggle rows.
 for j in range(4):
  x=.806*(.232*j-.386);z=1.545*.071
  for sd in sides:
   for k in range(3):
    u=x+(k-1)*.039
    t.cyl(u,-.037,z+sd*.062,.012,.005,iron,'y',20,.00077)
    t.screw(u,-.039,z+sd*.062,.008,nick,ink,phase=sd*j+.771*k)
    f.box(u,-.0365,z+sd*.038,.028,.002,.007,ivory)
  f.box(x,-.037,z-.08,.063,.002,.012,fern)
 return prefab('Distribution   /   branch equipment',(a,.00059),(t,0),(f,.00033),(v,0))
def build(s,batches,C):
 it=json.load(open(home/'Source/switchboards.json'));seen=set();tags=Counter()
 for j,q in enumerate(it):
  name=q['surface'];i=q['batch'];board=name=='bayLoops';nm=('Data   /   ' if board else 'EL   /   ')+'%02d'%(j+1)
  root=mount(C[q['room']],q,nm)
  o=batches[i]
  if (i,name) not in seen:
   tags[(i,name)]+=swap(o,name,lap)
   seen.add((i,name))
  if board:switches(C[q['room']],root,j)
  else:fit(C[q['room']],root,circuit())
  root['original_plate']=name
 assert len(seen)==9
 assert sum(tags[i] for i in tags if i[1]=='bayLoops')==12
 print('Registered equipment',dict(tags))
