"""Lower electrical service passage. Paired service lift banks."""
from finishes import *
def build(c,root,enamel):
 a=Batch();f=Batch();r=Batch()
 # Clear passage beyond the final tread. Recess the jamb in the opening in the stair wall.
 length=8.657
 a.box(0,1.337,-.109,length,2.657,.213,slab)
 a.box(0,1.324,2.868,length,2.668,.169,slab)
 for k in sides:
  a.box(k*2.513,.019,1.432,3.663,.156,2.882,slab)
  a.box(k*2.557,.108,.167,3.558,.031,.335,cold)
  a.box(k*2.563,.127,1.127,3.541,.045,.084,iron)
 a.box(0,.039,2.688,1.443,.138,.346,slab)
 # Pressed utility panels on a slightly offset transfer beam.
 a.box(0,2.647,1.34,length,.171,2.892,slab)
 for j in range(13):
  u=(j-6)*.664
  a.box(u,2.542,1.354,.656,.083,2.743,slab)
  a.box(u,2.489,1.632,.66,.026,.289,enamel)
  a.box(u,2.471,.179,.662,.075,.356,iron)
  for v in [.691,.962]:
   a.box(u,2.44,v,.656,.093,.116,iron)
   a.box(u,2.388,v,.612,.027,.05,zn)
   for k in sides:f.screw(u+.268*k,2.376,v,.011,tin,black,phase=.644+j*.733)
  for k in sides:
   for z in [1.231,1.956,2.417]:
    f.cyl(u+.245*k,2.499,z,.0181,.009,iron,'y',28,.001)
    f.cyl(u+.245*k,2.494,z,.0158,.006,cold,'y',24,.0017)
    f.screw(u+.245*k,2.491,z,.0079,nick,key,phase=.79*j+k)
   for z in (1.521,1.742):f.screw(u+.294*k,2.4759,z,.0044,lap,ink,phase=.744*k+j)
  for i in range(4):
   a.box(u,.357+.607*i,-.006,.66,.601,.022,sill)
 lettering(c,'06',(0,2.4749,1.637),.34,ivory,4,parent=root,thick=.0025)
 lettering(c,'P L A N T',(-.67,2.4749,1.631),.107,ivory,1,parent=root,thick=.0025)
 lettering(c,'S O U T H',(.677,2.4749,1.631),.107,ivory,1,parent=root,thick=.0025)
 for k in sides:
  outline=[(1.212,-.0165),(1.416,-.0165),(1.352,-.076),(1.376,-.101),(1.484,0),(1.376,.101),(1.352,.076),(1.416,.0165),(1.212,.0165)]
  planar_sign(a,0,2.473,1.632,[(k*x,z) for x,z in outline],.00644,ivory)
 # Exposed riser lines, band saddles and a capped junction at either module end.
 for i in range(3):
  y=1.888+.221*i
  for j in [-1,1]:
   x=length*j*.25
   f.cyl(x,y,2.523,.064,length*.5,red if i==1 else zn,'x',32,.004)
  for x in [-4.295,-1.532,0,1.432,4.295]:
   f.cyl(x,y,2.523,.079,.063,iron,'x',32,.0025)
   f.cyl(x,y,2.523,.084,.024,al,'x',32,.002)
   for n in range(6):
    q=n*pi/3;f.cyl(x,y+.072*cos(q),2.523+.072*sin(q),.0078,.072,tin,'x',6,.001)
 for j in range(5):
  u=(j-2)*1.928
  for y in [1.759,2.421]:
   r.cyl(u,y,2.595,.009,.399,zn,n=16)
   r.cyl(u,y,2.384,.013,.036,tin,n=6,ch=.0014)
   r.box(u,y,2.779,.147,.122,.032,iron)
  a.box(u,2.095,2.419,.063,.739,.052,zn)
  a.box(u,2.091,2.45,.071,.754,.009,rub)
  a.box(u,.907,2.732,1.226,.249,.157,iron)
  a.plate(u,.907,2.645,1.133,.22,.049,head,.031,.008,5,'z')
  for k in sides:a.box(u+k*.534,.907,2.622,.021,.238,.027,zn)
  a.box(u,1.24,2.774,1.941,.045,.047,al)
  a.box(u,1.138,2.744,.042,.236,.046,al)
  lampobj=lamp(c,'Station 06   /   passage',(u,.907,2.589),(u,1.418,.451),27.4,(.988,.861,.69),1.081,.193,spread=137)
  lampobj.parent=root
 a.emit(c,'06   /   Passage and crash rail',parent=root,bevel=.002)
 f.emit(c,'06   /   Flanges and headers',parent=root,bevel=.00087)
 r.emit(c,'06   /   Trapeze hangers',parent=root,bevel=.00064)
 import landing_lifts
 for k in sides:landing_lifts.build(c,root,k,enamel)
