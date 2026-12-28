"""Jacketed flexible connections, service landings and lined flues. Mountings land on the sill."""
from weatherkit import *
from parts import locate
H=9.151
def curv(a,pos,curve,inside,mat,segments=22):
 # A swept, manifold spool tangent to the feed and to its outlet.
 q=[Vector((pos,*pt)) for pt in curve];start=len(a.V)
 for i,point in enumerate(q):
  orient=(q[min(i+1,len(q)-1)]-q[max(0,i-1)]).normalized()
  lft=Vector((1,0,0));up=orient.cross(lft)
  for j in range(segments):
   t=2*pi*j/segments
   a.V.append(tuple(point+(cos(t)*lft+sin(t)*up)*inside))
   if i:
    p=start+(i-1)*segments+j;r=start+(i-1)*segments+(j+1)%segments
    a.face((p,r,r+segments,p+segments),mat,smooth=True)
 a.face(tuple(reversed(range(start,start+segments))),mat)
 a.face(tuple(range(len(a.V)-segments,len(a.V))),mat)
def couple(a,x,y,z,big=False):
 m=.164 if big else .143
 for sign in sides:
  a.cyl(x,y+.026*sign,z,m,.037,metal,'y',32,.003)
  a.cyl(x,y+.055*sign,z,.115,.031,zinc,'y',32,.004)
 a.cyl(x,y,z,m-.007,.018,gasket,'y',32,.003)
 for i in range(8):
  t=2*pi*(i+.5)/8;xx=x+(m-.016)*cos(t);zz=z+(m-.016)*sin(t)
  a.cyl(xx,y,zz,.0084,.129,ironwork,'y',12,.0005)
  for u in sides:
   a.cyl(xx,y+u*.052,zz,.0138,.015,zinc,'y',6,.001)
def run(c,a,m):
 for j,x in enumerate((-17.6,-12,-4.77,1.18,7.13,12.91,18.42)):
  yy=15.3 if j in (0,1,5,6) else 16.34
  cx=5.605 if j==4 else 18.061 if j==6 else x
  m.box(cx,yy+.105,H+.71,1.292,.088,.457,dark)
  m.box(cx,yy+.159,H+.71,1.269,.039,.434,zinc)
  for u in sides:
   for t in [-.171,0,.171]:a.cyl(cx+.598*u,yy+.186,H+.71+t,.013,.024,metal,'y',6,.002)
  for k in sides:
   xx=cx+k*.332
   z=H+(.464 if k<0 else .964);zy=yy+1.246;dz=H+.707
   a.cyl(xx,yy+.236,dz,.108,.147,ironwork,'y',24,.002)
   a.cyl(xx,yy+.198,dz,.197,.041,metal,'y',32,.007)
   couple(a,xx,yy+.265,dz,True)
   # Wire-bound compensator, an offset spool and a high/low valve pair.
   a.cyl(xx,yy+.409,dz,.095,.194,gasket,'y',28,.009)
   for n in range(8):a.cyl(xx,yy+.318+n*.0224,dz,.105,.013,ironwork,'y',28,.005)
   length=19.595+k*.254
   end=length if k<0 else length-.248
   path=[(yy+.481,dz)]+[(yy+.534+u*.502,dz+(z-dz)*(.5-.5*cos(u*pi))) for u in [i/19 for i in range(20)]]+[(yy+1.102,z),(end,z)]
   if k>0:
    path.extend([(end+.248*sin(a1*pi/2),z-.248+.248*cos(a1*pi/2)) for a1 in [i/12 for i in range(1,13)]])
    path.extend([(length,H+.685),(length,H+.462)])
   curv(a,xx,path,.104,zinc,28)
   if k>0:a.cyl(xx,length,H+.634,.134,.059,metal,n=32,ch=.006)
   for at in [zy-.152,zy+.16,18.944]:couple(a,xx,at,z)
   a.cyl(xx,zy,z,.131,.212,ironwork,'y',24,.018)
   a.cyl(xx,zy,z+.121,.068,.3,metal,n=16)
   a.cyl(xx,zy,z+.278,.033,.122,zinc,n=16)
   a.cyl(xx,zy,z+.346,.046,.046,ironwork,n=6)
   ring=W('tripTrim') if k<0 else coat
   tubular(a,xx,zy,[(z+.34+.012*sin(pi*i/9),.169+.012*cos(pi*i/9),ring) for i in range(18)],76)
   for q in range(6):
    t1=q*pi/3
    a.rod((xx,zy,z+.329),(xx+.169*cos(t1),zy+.169*sin(t1),z+.34),.009,metal,16,.002)
   a.cyl(xx,zy,z+.372,.035,.006,zinc,n=28,ch=.0015)
   a.cyl(xx,zy,z+.382,.019,.016,metal,n=6,ch=.0015)
   m.box(xx,18.58,H+(z-H-.109)/2,.126,.167,z-H-.109,dark)
   m.box(xx,18.58,H+.044,.27,.267,.088,zinc)
   a.cyl(xx,18.58,z,.121,.104,metal,'y',28,.005)
   m.box(xx,18.58,z-.112,.154,.116,.024,zinc)
  # Short wall bracket on the folded return above the cooler shutters.
  p=pack(c,'Cooler %02d   /   maintenance light'%(j+1),(x,yy,0),pi)
  if j!=4:
   bulk(c,p,.617 if j==6 else -.81,H+2.847,j==1,82,d=.236,aim=1.49,w=.604)
   warning(c,p,1.503,-.253,H+2.889,'HX   /   %02d'%(j+1),w=.512,h=.148,fs=.106)
  for sign in sides:
   # Collars at the small riser feet are set into the weathering layer.
   px=x+2.645+(sign+1)*.1825
   a.cyl(px,yy-1.13,H+.046,.211,.092,ironwork,n=24,ch=.009)
   a.cyl(px,yy-1.13,H+.094,.16,.053,metal,n=24,ch=.005)
def tubular(bat,x,y,rings,n=56):
 base=len(bat.V)
 for z,r,m in rings:
  for i in range(n):
   a=2*pi*i/n
   bat.V.append((x+r*cos(a),y+r*sin(a),z))
 for j,(_,_,m) in enumerate(rings):
  for i in range(n):
   q=base+n*j;v=base+n*((j+1)%len(rings))
   a=q+i;d=v+i;bb=q+(i+1)%n;e=v+(i+1)%n
   bat.face((a,bb,e,d),m,smooth=True)
def duct(c):
 # Inclined caps, rolled lips and flue liners replace the solid cylinders and black plugs.
 taken=0
 for o in list(s.objects):
  if o.type=='MESH' and o.name.startswith(('Mechanical deck · louvers, cooling, radio · black','Mechanical deck · louvers, cooling, radio · iron','Mechanical deck · louvers, cooling, radio · steel')):
   def match(p,d,v):
    return abs(p[1]-18)<.004 and 6.54<p[0]<10.1 and abs(d[1]-d[0])<.014 and .52<d[0]<.76
   taken+=locate(o,match)
 assert taken>=192,taken
 t=Batch();a=Batch()
 for j in range(4):
  x=6.56+j*1.16;z=14.62-(j%2)*.17;y=18.
  t.box(x,y,H+.148,.94,.92,.303,metal)
  a.cyl(x,y,H+.324,.436,.104,zinc,n=48,ch=.013)
  tubular(a,x,y,[(H,.334,ironwork),(z-.063,.334,metal),(z-.037,.348,metal),(z-.017,.35,zinc),(z+.002,.342,zinc),(z+.012,.328,zinc),(z+.012,.295,zinc),(z+.001,.283,ironwork),(z-.066,.284,black),(H,.284,ironwork)])
  for h in (10.72,12.51,13.93,z-.14):
   tubular(a,x,y,[(h,.36,metal),(h+.013,.378,metal),(h+.076,.378,metal),(h+.089,.36,metal),(h+.089,.327,metal),(h,.327,metal)],48)
   for side in sides:
    t.box(x+side*.375,y,h+.044,.047,.143,.074,ironwork)
    a.cyl(x+side*.38,y,h+.042,.017,.179,zinc,'y',6,.002)
  for i in range(-7,8):
   u=i*.036;p=sqrt(.288**2-u*u)
   for k in sides:
    a.cyl(x+(u if k==1 else 0),y+(u if k==-1 else 0),z-.158+k*.0034,.00355,2*p,metal,'x' if k==-1 else 'y',8)
  for i in range(8):
   q=2*pi*i/8
   a.cyl(x+.4*cos(q),y+.4*sin(q),H+.387,.019,.035,ironwork,n=6,ch=.002)
  # Fire collar under the crossing strut.
  a.cyl(x,y,12.248,.39,.077,ironwork,n=32,ch=.005)
  a.cyl(x,y,12.507,.397,.072,metal,n=32,ch=.005)
 # Replace the solid-through brace with two clamping rails to allow the shafts to continue through.
 for o in list(s.objects):
  if o.type=='MESH' and o.name.startswith('Mechanical deck · louvers, cooling, radio · zinc'):
   locate(o,lambda p,d,v:abs(p[2]-12.38)<.002 and abs(p[1]-18)<.002 and d[0]>5.6)
 for sign in sides:
  t.box(8.21,18+sign*.387,12.38,5.635,.097,.213,zinc)
  for z in (12.281,12.477):t.box(8.21,18+sign*.426,z,5.635,.157,.031,metal)
 for j in range(5):
  x=5.98+1.16*j
  t.box(x,18,12.376,.216,.763,.117,metal)
  a.cyl(x,18,12.38,.023,.998,ironwork,'y',16,.004)
  for sign in sides:a.cyl(x,18+sign*.454,12.38,.036,.048,zinc,'y',6,.002)
 plates(c,None,'North flues',[('Stays and restraints',t,.004),('Flue lining and grids',a,0)])
 # Stair landing beacon.
 a=Batch();v=Batch()
 a.box(20.852,22.578,H+.127,.198,.178,.083,metal)
 v.cyl(20.852,22.578,H+1.245,.038,2.378,zinc,n=24)
 v.cyl(20.852,22.578,H+.278,.054,.42,ironwork,n=24,ch=.01)
 v.rod((20.852,22.578,H+2.423),(21.404,22.578,H+2.611),.038,metal,16)
 a.box(21.421,22.578,H+2.559,.538,.259,.115,metal,(0,.219,0))
 a.box(21.406,22.578,H+2.491,.48,.241,.051,W('iceCell'),(0,.219,0))
 practical(c,None,'Stair   /   edge lighting',(21.394,22.578,H+2.44),(22.462,21.682,H),62,(.892,.961,1),.437,.205)
 plates(c,None,'Stair pole',[('Upper landing',a,.004),('Couplings',v,0)])
