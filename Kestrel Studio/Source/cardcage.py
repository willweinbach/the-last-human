"""Press work, media fronts, live network adapters. A 16 mm pitch for the service contacts."""
from finishes import *
pin=mat('02  |  Hard gold   •   socket contacts',(.756,.529,.183),.292,.928,.052,stock='machineSatin',span=.12,bump=.000018,amp=.114)
pale=mat('04  |  Matte microprint   •   light alloy',(.513,.565,.579),.361,.656,.108,stock='machineSatin',span=.25,bump=.000021,amp=.062)
@lru_cache(None)
def imprint(txt):
 # Outline the very small part numbers from the same type used by the engraved ID plates.
 d=D.curves.new('Stamp','FONT');d.font=font(1);d.body=txt;d.size=1.;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.005;d.resolution_u=3
 o=link(s.collection,'Microprint',d);m=o.to_mesh()
 verts=np.array([v.co for v in m.vertices]);faces=[tuple(p.vertices) for p in m.polygons]
 assert len(verts),txt
 o.to_mesh_clear();D.objects.remove(o,do_unlink=True);D.curves.remove(d)
 verts,back=np.unique(verts.round(7),axis=0,return_inverse=True)
 back=back.ravel()
 faces=[tuple(int(back[i]) for i in f) for f in faces]
 v=verts-(verts.max(0)+verts.min(0))*.5
 return v/np.ptp(v[:,1]),faces
def mark(a,txt,x,y,z,h,m,sg=-1):
 v,f=imprint(txt);off=len(a.V)
 # Front-facing screen ink, +Z on the type stamp becomes the front of the tray.
 a.V.extend((u*-sg*h+x,w*sg*h+y,t*h+z) for u,t,w in v)
 a.F.extend(tuple(off+i for i in face) for face in f);a.I.extend([a.tag(m)]*len(f));a.S.extend([False]*len(f))
def jack(a,x,y,z,sg=-1,led=None):
 # y is the mounting surface. The eight contact fingers sit behind the folded shields.
 def block(dx,t,dz,w,d,h,m,rot=None):a.box(x+dx,y+sg*t,z+dz,w,d,h,m,rot)
 from microdrive import shield
 shield(a,x,y,z,sg,pale)
 block(0,.00062,0,.01545,.00148,.01428,black)
 for u in sides:
  block(u*.00698,.00421,0,.00118,.00856,.0142,nick)
  block(u*.00457,.00425,.00423,.00352,.00809,.00435,wire)
  block(u*.00463,.00823,.00459,.00313,.00037,.00324,iron)
  a.plate(x+u*.00472,y+sg*.00866,z+.00453,.00259,.00087,.00139,led if led and u==1 else key,.00029,.000179,3)
 block(0,.00421,.00658,.013,.0085,.00106,inox)
 block(0,.00421,-.00649,.013,.0085,.00122,inox)
 block(0,.0035,-.00498,.0122,.0061,.00164,key)
 for k in range(8):block((k-3.5)*.00132,.00417,-.00429,.00052,.0048,.0004,pin,(-sg*.383,0,0))
def media(a,j,activity):
 # Openwork ground and 16 separate 2.5-inch carriers. The individual latch turns on its own axle.
 from plenum import grate
 from trayfit import pawl
 grate(a,.026,-.013,0,.412,.106,68,17,iron)
 for k in range(16):
  xx=-.1655+.02551*k
  a.plate(xx,-.0155,-.009,.0229,.009,.078,cold,.00182,.00045,2)
  a.box(xx,-.0201,-.005,.0186,.0018,.054,black)
  for i in range(6):a.box(xx,-.021,.006+.0038*i,.0186,.0017,.0013,lap,(-.247,0,0))
  pawl(a,xx)
  a.plate(xx,-.02065,-.041,.0177,.0016,.0094,iron,.00101,.000217,3)
  mark(a,'%02d'%(k+1),xx,-.021426,-.041,.00448,ivory)
  a.box(xx,-.0137,.041,.012,.002,.0054,iron)
  a.plate(xx,-.015,.041,.0039,.0021,.0024,activity(),.00053,.00028,3)
def patch(a,j,activity):
 for h in range(2):
  y=.026 if h else -.026
  a.plate(.025,-.0109,y,.409,.009,.048,pale,.0024,.00053,2)
  a.box(.025,-.01556,y+.015,.402,.00062,.0102,label)
  for k in range(12):
   x=-.162+k*.0341
   # Latch-access duplex LC inserts with bronze spring clips in their recesses.
   a.plate(x,-.0179,y,.026,.0052,.0166,cyan if (k//4+j)%3 else cold,.002,.00042,2)
   for sig in sides:
    xx=x+sig*.00578
    a.box(xx,-.0211,y-.0006,.0098,.003,.0118,iron)
    a.box(xx,-.02266,y-.001,.0079,.00045,.0091,black)
    a.box(xx,-.02217,y+.0053,.0054,.0034,.0025,al)
    a.cyl(xx,-.02255,y-.00052,.00291,.0012,lap,'y',10)
    a.cyl(xx,-.02311,y-.00052,.0016,.00031,iron,'y',10)
   a.box(x,-.01612,y-.014,.023,.0018,.002,cyan if h else coral)
   a.box(x+.0136,-.01622,y+.006,.003,.002,.0028,activity())
   mark(a,'%02d'%(k+1+(12 if not h else 0)),x,-.01589,y+.015,.00536,ink)
def routing(a,j,activity):
 from plenum import grate
 grate(a,.026,-.015,0,.411,.103,67,16,lap)
 for z in [-.024,.024]:
  for k in range(6):
   x=-.139+k*.0649
   a.plate(x,-.016,z,.0632,.007,.022,pale,.0014,.0004,2)
   for i in range(4):jack(a,x+(i-1.5)*.01572,-.0194,z,-1,smoke)
   a.box(x,-.0156,z+.018,.057,.003,.0055,cold)
   for kk in range(3):a.box(x-.02+kk*.02,-.018,z+.018,.004,.002,.0023,activity())
 a.plate(.214,-.016,0,.023,.008,.048,wire,.002,.0006,2)
 for k in [-1,1]:jack(a,.214,-.02,k*.011)
def adapter(a,j):
 import microdrive,trayfit
 # Bottom row and first four upper sockets are kept on a shared grid to receive the cable ends.
 for ln,z in enumerate((.031,.004)):
  count=8 if j%3==0 or ln else (4 if j%3==1 else 6)
  centre=-.073+(count-1)*.008
  a.forming=3
  a.plate(centre,.849,z,count*.016+.002,.009,.0238,inox,.002,.00039,8)
  a.forming=0
  for k in range(count):
   x=-.073+k*.016
   jack(a,x,.85336,z,1)
   mark(a,'%02d'%(k+1+8*ln),x,.853515,z+.00952,.00264,ink,1)
   mark(a,'•',x+.00528,.853511,z+.00939,.00079,ink,1)
  if count<8:
   a.plate(.055-.008*(8-count),.849,z,.016*(8-count)-.005,.008,.023,nick,.0016,.000463,7)
   for i in range(3):a.plate(.055-.008*(8-count),.8533,z+(i-1)*.005,.016*(8-count)-.009,.0009,.002,iron,.000673,.000188,5)
 for k in range(3):
  z=.035-k*.015
  from receptacle import port
  port(a,.073,z,k,pin)
 a.plate(.073,.848,-.028,.018,.006,.018,cyan,.00158,.00042,4)
 jack(a,.073,.85093,-.028,1)
 for k in range(3):
  from plenum import screen
  z=-.016-k*.012
  a.plate(-.017,.848,z,.14,.0064,.0105,black,.00114,.00035,6)
  for sign in sides:
   a.plate(-.017+sign*.0644,.851,z,.012,.003,.0102,cold,.0013,.00041,6)
   at=len(a.V)
   microdrive.captive(a,.017-sign*.0644,-.85247,z,.00267,trayfit.satin,.346+sign*k*.642)
   a.V[at:]=[(-x,-y,z) for x,y,z in a.V[at:]]
  start=len(a.V)
  screen(a,.017,-.85273,z,.117,.0097,24,2,lap,.00151,.366)
  a.V[start:]=[(-x,-y,z) for x,y,z in a.V[start:]]
def patchlead(a,b,x,y,z,m):
 # Positive-Y service cable boot. The adjacent indicator only lights on populated ports.
 a.forming=4
 a.plate(x+.00472,y+.000269,z+.00454,.00229,.000473,.00109,glints[3 if m==sand else 1],.00027,.000106,4)
 a.plate(x,y+.00331,z-.00112,.01167,.01114,.00612,lap,.00078,.00017,6)
 a.plate(x,y+.00366,z+.00278,.00504,.01026,.00269,key,.00054,.000088,5)
 a.plate(x,y+.00413,z+.00461,.00431,.00869,.00137,pale,.00046,.000151,5,rot=Euler((.253,0.,0.)).to_matrix())
 a.plate(x,y+.00616,z-.00013,.01249,.00419,.01014,lap,.0012,.00024,5)
 a.plate(x,y+.016,z,.014,.017,.013,m,.0026,.00044,6)
 a.plate(x,y+.00916,z,.014148,.00167,.0131,wire,.00256,.000243,6)
 for sg in sides:
  for n in range(4):
   a.plate(x+sg*.007017,y+.012278+n*.002133,z-.00039,.00046,.00089,.0067,m,.0004,.00016,3,'x')
 a.box(x,y+.013,z+.00638,.0055,.018,.00166,pale,(-.176,0,0))
 # Single injection volume. The bellows narrow continuously around a 6.26 mm cable.
 sections=[(.02369,.0053),(.02385,.00568)]
 for i in range(6):
  centre=.02503+i*.002496;r=.00616-.000359*i
  for t,v in ((-1,.886),(-.823,.937),(-.667,.978),(-.433,1),(.369,1),(.594,.981),(.742,.948),(.845,.887),(.967,.841)):
   sections.append((centre+.001247*t,r*v))
 sections+=[(.038866,.003669),(.039217,.003608),(.039432,.00333)]
 a.profile((x,y,z),[(-t,r) for t,r in reversed(sections)],m,'y',40)
 for i in range(3):a.box(x,y+.012+.00241*i,z+.00738-(.00241*i-.001)*.178,.00444,.00072,.00053,nick,(-.179,0,0))
 a.plate(x,y+.0216,z+.00619,.00614,.0035,.00161,pale,.00091,.00027,3,'z')
 a.forming=0
def shrink(a,p,q,tag,twist):
 # Dual-read heat shrink. Wrap the ink around the jacket with a few degrees of clocking.
 T=(q-p).normalized();rot=T.to_track_quat('Z','Y').to_matrix()
 a.rod(p,q,.003898,ivory,40,.00024)
 pos=(p+q)*.5
 v,f=imprint(tag)
 size=min(.00214,(p-q).length*.731/np.ptp(v[:,0]))
 for sg in sides:
  U=sg*T;N=sg*rot@Vector((sin(twist),cos(twist),0.));V=N.cross(U)
  k=len(a.V)
  for x,y,d in v:
   phi=y*size/.003898
   # Project to the facets of the turned sleeve, including ink depth.
   w=2*pi/40
   radius=.003898*cos(w*.5)/cos(((twist+phi)%w)-w*.5)+.000014+d*.0038
   a.V.append(pos+U*(x*size)+float(radius)*(N*cos(phi)+V*sin(phi)))
  a.F.extend(tuple(k+i for i in face) for face in f);a.I.extend([a.tag(ink)]*len(f));a.S.extend([False]*len(f))
def leads(c,anchor,idx,side,ar):
 # Two internal networks, each bank makes a short run to a full size switch above or below.
 tops=(ar[1],ar[0]);a=Batch();palette=[cyan,wire,sand,cyan,wire];rng=random.Random(22078+idx*71+side*191)
 paths={m:[] for m in [cyan,sand,wire]}
 def U(k):return .238+.1297*k
 for bank,sw in enumerate(tops):
  for k in range(4 if (idx+bank)%4 else 5):
   sign=-1 if bank==0 else 1
   lower=sw+sign*(k+1)
   if lower not in range(1,18):continue
   z1=U(sw)+(.004 if sign<0 else .031)
   z2=U(lower)+(.031 if sign<0 else .004)
   x1=-.073+.016*(k if k<4 else 6);x2=-.073+.016*(k%2)
   # Fifth path is only installed on the standard eight-way I/O bank.
   if k>=4 and bank:continue
   m=palette[(k+idx+bank)%len(palette)]
   for x,z in ((x1,z1),(x2,z2)):patchlead(a,bank,x,.862,z,m)
   y=.974+.017*k+.004*rng.random()
   h=sign*.036;Y=y-.017
   path=bez((x1,.899,z1),(x1,Y,z1),(x1,y,z1+h*.42),(x1,y,z1+h),12)
   if k==0:
    p=Vector(path[-1]);q=Vector((x2,y,z2-h))
    path+=[p.lerp(q,i/14) for i in range(1,15)]
   else:path+=bez(path[-1],(x1,y+.011,z1+h*2),(x2,y+.005,z2-h*2),(x2,y,z2-h),14)[1:]
   path+=bez(path[-1],(x2,y,z2-h*.38),(x2,Y,z2),(x2,.899,z2),12)[1:]
   paths[m].append(path)
   for u in (4,len(path)-6):
    shrink(a,path[u],path[u+2],'%s%02d'%('AB'[bank],k+1),.418*sin(k*5.127+idx*1.417+side*.811))
    a.rod(path[u+2],path[u+3],.00394,amber if bank else cyan,24,.00018)
 for m,curves in paths.items():
  if curves:loom(c,anchor.name[:3]+'   /   management leads',curves,m,.00313,parent=anchor,res=3)
 a.emit(c,anchor.name[:3]+'   /   screened connectors and service IDs',parent=anchor)

def strip(a,p,x,y,z,width,height,side):
 from stockmark import stamp
 stamp(a,p,x,y,z,width,height,ink,'-y' if side<0 else '+y',.000065)
