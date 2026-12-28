"""Circumaural operator headsets. Retain all of the cast holders and lead loops in the scan.
Re-use the locators and jack axes of each of the 18 handsets with a new set of linked parts."""
from clerical import *
import bmesh
from site_data import use,doc,ids,material
cover=mat('25  |  Memory foam   /   stretch lambskin',(.036,.034,.036),.509,.013,.062,stock='hide',span=.071,bump=.000152,amp=.19,variation=.09)
velvet=mat('25  |  Open pore foam',(.054,.06,.064),.824,.004,.01,stock='radioFoam',span=.049,bump=.000169,amp=.33,variation=.2)
mesh=mat('25  |  Driver grille   /   spacer fabric',(.075,.087,.092),.703,.023,.023,stock='mesh',span=.038,bump=.000187,amp=.19,variation=.21)
satin=mat('25  |  Pearl black polycarbonate',(.034,.047,.057),.369,.136,.213,stock='abs',span=.184,bump=.000081,amp=.119,fine=True,variation=.087)
thread=mat('25  |  Bonded thread',(.184,.171,.151),.669,.02,.017,stock='foam',span=.047,bump=.000041)
for m,x in ((cover,.123),(velvet,.245),(mesh,.158)):bsdf(m).inputs['Sheen Weight'].default_value=x
def clean(o,k):
 # Source order comes from the archived game asset. Assert the material runs, vertex layout
 # and one-to-one correspondence at the geometry before removing independent headphone shells.
 v,t=use(doc['batches'][k]);f=ids(v);seq=np.flatnonzero(np.r_[True,np.diff(f)!=0,True])
 slots=[j for j,(i,u) in enumerate(zip(seq,seq[1:])) if u-i==170 and material(f[i])=='hide']
 clear=np.zeros(len(v),bool)
 for j in slots:
  start,end=seq[j-1],seq[j+34]
  assert end-start==2176 and material(f[start])=='titan' and material(f[end])=='lead'
  clear[start:end]=True
 assert not np.any(clear[t].any(axis=1)!=clear[t].all(axis=1))
 used=np.unique(t)
 p=v['p'][used][:,[0,2,1]]*np.array([1,-1,1])
 keep=~clear[used]
 d=o.data
 points=np.zeros(3*len(d.vertices),'f')
 d.vertices.foreach_get('co',points)
 assert np.max(np.abs(points.reshape(-1,3)-p))<.000001
 me=bmesh.new();me.from_mesh(d);me.verts.ensure_lookup_table()
 bmesh.ops.delete(me,geom=[me.verts[i] for i in np.flatnonzero(~keep)],context='VERTS')
 me.to_mesh(d);me.free()
 pts=np.zeros(3*len(d.vertices),'f');d.vertices.foreach_get('co',pts)
 assert np.max(np.abs(pts.reshape(-1,3)-p[keep]))<.000001
 n=v['n'][used[keep]][:,[0,2,1]]*np.array([1,-1,1]);n=n/np.maximum(1e-8,np.linalg.norm(n,axis=1)[:,None])
 d.normals_split_custom_set_from_vertices(n);d.update()
 o['replaced_headsets']=len(slots)
 print(o.name,len(slots),'shells, replaced',sum(~keep),'verts',flush=True)
 return len(slots)
def closedpad(a):
 # Rolled cushion with a recessed centre. Gathered rear skirt and an irregular piping bead.
 ring=[(.076,.041),(.0747,.045),(.072,.046),(.07,.0461),(.069,.0478),(.067,.0481),(.0664,.0488),(.0657,.0496),(.0648,.0495),(.0642,.0489),(.062,.0487),(.059,.0484),(.056,.0477),(.053,.0463),(.051,.0447),(.0498,.042),(.0493,.0393),(.0491,.0375),(.04963,.0356),(.0508,.0338),(.0527,.0319),(.055,.0303),(.058,.02915),(.061,.0282),(.069,.0279),(.075,.0286),(.076,.03)]
 # x runs to the exterior and local radial y-z is oriented counterclockwise from +x.
 start=len(a.V);N=92
 for j,(x,r) in enumerate(ring):
  for i in range(N):
   u=2*pi*i/N
   gather=(.00049*sin(u*27+.73)+.000295*sin(u*16+x*226)+.000278*sin(u*39+2.8))*(.19+.81*(abs(r-.041)/.014)**2)
   dx=.00037*sin(6*u+.4)+.00031*cos(11*u+3.41)+.00032*sin(3*u)
   rr=r+gather
   a.V.append((x+dx,rr*cos(u)*.989,rr*sin(u)*1.024))
 for j in range(len(ring)):
  for i in range(N):
   v=start+j*N;w=start+(j+1)%len(ring)*N
   a.face((v+i,w+i,w+(i+1)%N,v+(i+1)%N),wire if j in (5,6) else cover,smooth=True)
 # A short run of recessed saddle stitches at the seam.
 for i in range(58):
  def p(f):
   t=2*pi*(i+f)/58;rr=.04898
   return (.0617+.00031*sin(t*6),rr*cos(t)*.989,rr*sin(t)*1.024)
  a.rod(p(.07),p(.611),.00019,thread,n=6)
def cups():
 a=Batch();v=Batch()
 closedpad(a)
 a.profile((0,0,0),[(.064,.025),(.0644,.03),(.065,.032),(.071,.033),(.072,.042),(.0735,.043),(.0747,.044),(.076,.0442),(.0776,.0437),(.078,.0447,tin),(.079,.0447,tin),(.0796,.0443),(.0814,.0444),(.082,.0439),(.08245,.0435),(.083,.0439),(.084,.0443),(.0865,.0443),(.092,.043),(.097,.0412),(.101,.0388),(.105,.0361),(.108,.033),(.111,.029),(.113,.0243),(.114,.0213),(.114,.019),(.1136,.0185)],satin,'x',56)
 a.cyl(.064,0,0,.0301,.00158,velvet,'x',48,.00034)
 a.cyl(.0626,0,0,.0288,.0019,mesh,'x',48,.00046)
 a.cyl(.114,0,0,.0196,.0029,nick,'x',44,.00068)
 a.cyl(.1157,0,0,.0179,.00124,iron,'x',44,.00037)
 a.cyl(.11624,0,0,.0167,.00063,black,'x',44,.00021)
 for j in range(-6,7):
  v.box(.11689,.00221*j,0,.00072,.00089,2*sqrt(.0158**2-(.00221*j)**2),lap)
 for sd in sides:
  for j in range(7):
   t=sd*1.57+(j-3)*.11
   v.rod((.098,.03976*cos(t),.03976*sin(t)),(.091,.04294*cos(t),.04294*sin(t)),.000643,iron,9)
  z=sd*.0346
  a.cyl(.103,0,z,.007,.018,cold,'x',28,.00073)
  a.cyl(.1125,0,z,.0051,.0018,al,'x',24,.00061)
  a.screw(.1131,0,z,.00319,iron,ink,'x',phase=sd*.37)
 return a.make('Headphone   /   driver and sewn pad'),v.make('Headphone   /   vents')
def band():
 a=Batch();v=Batch()
 # Flexible head piece with an oval section flat where it sits on the hook.
 n=84;m=20
 for i in range(n+1):
  t=(2*i/n-1)*.991
  for j in range(m):
   phase=2*pi*j/m;r=.106+cos(phase)*.0132*(.92-.046*cos(5*t))+.00029*sin(t*40+.13*j)
   z=r*cos(t)-.106
   if z<-.006 and abs(r*sin(t))<.032:z=max(z-min(.00188,.0019*(1-(r*sin(t)/.032)**2)),-.01349)
   a.V.append((r*sin(t),.0188*sin(phase),z))
 for i in range(n):
  for j in range(m):
   u=i*m+j;k=i*m+(j+1)%m
   a.face((u,u+m,k+m,k),wire if j in (4,15) else cover,smooth=True)
 a.face(tuple(range(m)),wire);a.face(tuple(reversed(range(n*m,(n+1)*m))),wire)
 springs=[]
 for sd in sides:
  springs.append([(.107*sin(a),sd*.0116,.107*cos(a)-.106) for a in np.linspace(-1.66,1.66,65)])
  for j in range(52):
   def p(k):
    z=-.943+1.886*(j+k)/52
    return (.1058*sin(z),sd*.01878,.1058*cos(z)-.106)
   v.rod(p(.03),p(.658),.000242,thread,6)
  x=sd*.106
  a.plate(x,0,-.119,.022,.035,.053,satin,.006,.0015,5,'x')
  a.plate(x,0,-.112,.0224,.0354,.004,inox,.005,.00078,4,'z')
  a.plate(x,0,-.104,.0223,.0356,.0022,iron,.004,.00044,4,'z')
  for yy in sides:
   a.cyl(sd*.117,yy*.009,-.137,.0021,.0017,al,'x',16,.0004)
  a.plate(x,0,-.152,.0116,.019,.027,al,.0031,.00066,4,'x')
  for j in range(4):v.box(.11193*sd,0,-.148-.0042*j,.00041,.011,.0005,iron)
 return a.make('Headband   /   memory bridge and slide'),v.make('Headband   /   seam'),springs
def tip():
 a=Batch();v=Batch()
 a.profile((0,0,0),[(-.024,.0037),(-.023,.0064),(-.019,.0097),(-.015,.0104),(-.013,.0108),(-.009,.0109),(-.002,.011),(.004,.0108),(.009,.0105),(.012,.0101),(.016,.0094),(.019,.0083),(.021,.0069),(.0221,.0049),(.0229,.0019)],velvet,'x',32)
 a.cyl(-.0244,0,0,.006,.0043,iron,'x',20,.00044)
 a.cyl(-.0263,0,0,.0047,.0053,wire,'x',20,.00053)
 return a.make('Microphone   /   open cell sock')
def replace(c,p,line,masters):
 cup,vent,banding,seam,springs,sock=masters
 link(c,'Slider   /   range lines',seam,parent=p)
 link(c,'Headset   /   sprung bridge',banding,parent=p)
 loom(c,'Bridge   /   lacquered wires',springs,iron,.0043,parent=p,res=3)
 y=-.187-.0035*(line%5)
 for sd in sides:
  for title,part in [('Ear pad   /   turned shell',cup),('Ear pad   /   return slots',vent)]:link(c,title,part,(0,0,y),0 if sd>0 else pi,p)
  bends=[]
  for j in sides:
   bends.append(bez((sd*.106,0,-.157),(sd*.108,0,-.16),(sd*.109,j*.0346,y+.042),(sd*.109,j*.0346,y),21))
  loom(c,'Pivot   /   listening fork',bends,tin,.00267,parent=p,res=3)
  lettering(c,'L' if sd<0 else 'R',(sd*.106,-.01757,-.125),.0089,label,1,parent=p,thick=.00015)
 boot=Batch()
 boot.profile((.093,-.009,y),[(-.055,.00376),(-.051,.00467),(-.05,.00438),(-.048,.00474),(-.047,.00448),(-.045,.00473),(-.044,.0044),(-.043,.00562),(-.041,.0067),(-.034,.00671),(-.032,.0055)],wire,'z',20)
 boot.profile((0,0,y),[(-.126,.009),(-.125,.011),(-.124,.014),(-.121,.016),(-.118,.017),(-.117,.017,tin),(-.116,.017,tin),(-.114,.016)],satin,'x',34)
 boot.cyl(-.125,0,y,.009,.002,iron,'x',24,.0004)
 boot.cyl(-.126,0,y,.005,.00125,nick,'x',20,.00043)
 boot.emit(c,'Trunnion   /   cord ferrule',parent=p)
 boom=link(c,'Rotary microphone',None,(-.115,0,y),(-.94 if line%5==0 else .31*sin(line*1.763),0,0),p)
 draw=bez((-.004,-.011,0),(-.009,-.108,-.036),(.019,-.164,-.061),(.057,-.171,-.055),28)
 loom(c,'Microphone   /   boom',[draw],key,.00344,parent=boom,res=3)
 link(c,'Microphone   /   wind screen',sock,(.081,-.171,-.055),0,boom)
def build(s,reg,lights,batches,C):
 masters=(*cups(),*band(),tip())
 tags=['S','A','W','E'];rows=[(515,(-3,-10.63,0),-pi/2,8,2,[1,5,6]),(517,(-5.945,0,0),0,7,14,[2,4]),(298,(-3.616,13.2,0),pi,6,4,[0,1]),(299,(3.616,13.2,0),pi,6,8,[1,4])]
 for h,(ix,point,ang,n,start,spares) in enumerate(rows):
  k=clean(batches[ix],ix)
  assert k==n-len(spares)
  c=col('Service set   /   '+tags[h],C['ops' if h>1 else 'staff'])
  group=pack(c,'Reissue   /   '+tags[h],point,ang)
  # Rolled return over the steel pin, plus a sunk cap screw on occupied and spare stations.
  saddle=Batch()
  for j in range(n):
   x=(j-(n-1)/2)*.321
   saddle.profile((x,-.47,1.75),[(-.011,.0261),(-.009,.0269),(.0019,.0269),(.0035,.0267),(.0049,.0259),(.0056,.0249),(.0059,.0234),(.0059,.0151),(.0055,.0143),(.0049,.0142)],satin,'y',44)
   saddle.profile((x,-.4749,1.75),[(0.,.0138),(.0006,.01355),(.00114,.0124),(.00114,.0078),(.00148,.0074)],iron,'y',32)
   saddle.screw(x,-.47641,1.75,.00575,tin,ink,n=12,phase=.53+.17*j)
   if j in spares:
    u=x+.086
    saddle.cyl(u,-.3375,1.445,.0089,.0021,tin,'y',32,.00055)
    saddle.cyl(u,-.3386,1.445,.0067,.001,iron,'y',28,.0003)
    saddle.cyl(u,-.3392,1.445,.0044,.00081,brass,'y',28,.00029)
    saddle.cyl(u,-.33961,1.445,.00377,.00041,black,'y',24,.00013)
    continue
   line=j+start
   p=link(c,'Headset   /   '+tags[h]+' %02d'%line,None,((j-(n-1)/2)*.321,-.428,1.782),.151*sin(line*3.694),group)
   replace(c,p,line,masters)
  # A small patterned reflector on the overhang throws a proportion of the task light back into the dock.
  saddle.emit(c,'Dock   /   retainers and spare sockets',parent=group)
  hold=Batch()
  hold.plate(0,-.498,2.195,n*.321-.058,.018,.023,al,.004,.0009,3,'z')
  hold.plate(0,-.489,2.185,n*.321-.064,.021,.004,head,.001,.00028,3,'z',rot=Euler((.48,0,0)).to_matrix())
  hold.emit(c,'Trough   /   kick reflector',parent=group)
  practical(c,group,'Dock   /   auxiliary light',(0,-.494,2.172),(0,-.338,1.511),5.89,(1.,.931,.819),n*.321-.083,.025,92)
