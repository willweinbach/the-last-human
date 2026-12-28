"""Power rectifiers, fan caps, formed cabinet skins, service lights in the compute vault."""
from devicefit import *
from collections import defaultdict
skins=mat('26  |  Cooling   •   panel graphite',(.054,.062,.067),.372,.385,.186,stock='powder',span=.32,bump=.000038,amp=.173,polish=.118,variation=.086)
pressure=mat('26  |  Cooling   •   wet blast',(.228,.253,.271),.416,.758,.066,stock='aluminum',span=.091,bump=.000031,amp=.177,polish=.106,fine=True)
seal=mat('26  |  Cooling   •   light trap',(.0051,.0064,.0081),.772,.034,.0,stock='ventDust',span=.168,bump=.000073,amp=.188,fine=True)
filterring=mat('26  |  Cooling   •   cross brace',(.084,.101,.113),.437,.479,.067,stock='machineSatin',span=.199,bump=.000047,amp=.162,polish=.126,fine=True)
def dies(a,x,y,z,span,height,nx,nz,depth):
 # Shared folded webs around flattened, almost racetrack-shaped cutouts.
 W=span/nx;H=height/nz;store={}
 def at(u,v,d):
  co=(round(u,8),round(d,8),round(v,8))
  if co not in store:store[co]=len(a.V);a.V.append((u,y+d,v))
  return store[co]
 for i in range(nx):
  for j in range(nz):
   X=x+(i-(nx-1)*.5)*W;Z=z+(j-(nz-1)*.5)*H;rings=[[] for _ in range(5)]
   for k in range(20):
    t=(k+.5)*pi/10;A=cos(t);B=sin(t);D=.5/max(abs(A),abs(B))
    sx=math.copysign(1,A)
    edgeX=X+W*A*D;edgeZ=Z+H*B*D
    rings[0].append(at(edgeX,edgeZ,0));rings[-1].append(at(edgeX,edgeZ,depth))
    for l,(f,d) in enumerate([(.366,0),(.308,.00048),(.314,depth)],1):
     rings[l].append(at(X+sx*(W*.455-H*.366)+A*H*f,Z+B*H*f,d))
   for k in range(20):
    nxt=(k+1)%20
    for l,m in enumerate((skins,pressure,iron,iron)):
     g,h=rings[l:l+2];a.face((g[k],g[nxt],h[nxt],h[k]),m,smooth=l in (1,2))
    if (i==nx-1 and (k>=17 or k<2)) or (i==0 and 7<=k<12) or (j==nz-1 and 2<=k<7) or (j==0 and 12<=k<17):
     g,h=rings[0],rings[4];a.face((g[nxt],g[k],h[k],h[nxt]),iron)
def six_lobe(a,x,h,phase):
 # Smooth turned washer and captive head with a formed six-lobed recess.
 a.cyl(x,-.01409,h,.00645,.00106,nick,'y',48,.00024)
 n=48;r=[.001786+.000272*cos(12*pi*j/n) for j in range(n)]
 a.profile((x,0,h),[(.01449,.004651),(.0147,.00484),(.01588,.00482),(.01624,.004643),(.01651,.00431),(.016554,.004061),(.016554,r),(.016353,[v-.00014 for v in r],iron),(.01517,[v-.000206 for v in r],key)],inox,'y',n,black,phase)
@lru_cache(None)
def converter(w,h):
 a=Batch();k=Batch()
 def ux(u):return w*(u-640)/1280
 def vz(v):return h*(.5-v/353.)
 for j,u in enumerate((194,400,604,802,998,1147)):
  x=ux(u);z=vz(110);width=w*(.1364 if j<5 else .0687);height=h*197.2/353.
  y=.00635 if j<5 else .0031
  a.plate(x,-y-.001343,z,width+.002,.00269,height+.003,seal,.0022,.00066,4)
  dies(a,x,-y-.00617,z,width,height,2 if j<5 else 1,9,.00206)
  for sign in sides:
   a.plate(x+sign*(width*.5+.00085),-y-.00379,z,.0022,.00504,height+.00071,pressure,.00073,.00028,3)
   a.plate(x,-y-.00371,z+sign*(height*.5+.00061),width,.00493,.00142,filterring,.00055,.00024,3)
  if j<5:
   r=vz(249)
   a.plate(x,-.0118,r,.025,.0038,.0139,iron,.002,.00061,3)
   six_lobe(a,x,r,j*1.27)
   for sign in sides:
    xv=x+.0183*sign
    a.plate(xv,-.00923,r,.00461,.00661,.0162,nick,.0016,.0004,3)
    a.box(xv,-.01293,r,.00298,.00088,.0111,iron)
   a.plate(x+.02656,-.00823,r,.01032,.00386,.00814,lap,.00111,.00043,4)
   mark(k,'P%d'%(j+1),x+.02656,-.010216,r,.00292,ivory)
  else:
   a.plate(x,-.004398,vz(246),.021,.0026,.0126,lap,.002,.00043)
   mark(k,'AUX',x,-.005738,vz(246),.00363,ivory)
 z=vz(316)
 jack(a,ux(348),-.00442,z,led=live)
 for s1 in sides:
  a.box(ux(280),-.0061,z+.004*s1,.015,.0041,.00141,al)
  a.box(ux(280)+s1*.007,-.0061,z,.0011,.0041,.0079,tin)
 a.box(ux(280),-.00547,z,.0124,.0023,.00687,seal)
 a.box(ux(280),-.00693,z+.0018,.0114,.00315,.00132,key)
 for j in range(4):a.box(ux(280)+.00257*(j-1.5),-.00798,z+.00113,.00059,.00133,.00018,brass)
 x=ux(468)
 a.plate(x,-.00479,z,.042,.00182,.019,seal,.0021,.0005)
 plenum.screen(a,x,-.00772,z,.041,.018,10,4,filterring,.00138,.339)
 for sg in sides:
  a.plate(x+sg*.0211,-.00611,z,.0017,.00314,.0187,pressure,.00046,.00019)
 a.cyl(ux(231),-.00497,z,.0048,.00239,iron,'y',32,.00039)
 a.cyl(ux(231),-.00628,z,.0036,.00111,key,'y',28,.00031)
 a.cyl(ux(231),-.00694,z,.0022,.00067,black,'y',24,.00022)
 x=ux(1081)
 a.plate(x,-.005048,z,.064,.0023,.0156,cold,.00171,.00039)
 mark(k,'48 V    /    DC',x,-.006226,z,.0041,ivory)
 return a.make('Rectifier   /   Fitted air and control %.3f'%w),k.make('Rectifier   /   Silkscreen %.3f'%w)
@lru_cache(None)
def spindle():
 a=Batch()
 a.profile((0,0,0),[(-.00014,.01634),(.0001,.01742),(.00043,.01751),(.00068,.01741),(.00088,.01699),(.00088,.01574),(.00067,.01551)],filterring,'y',36)
 a.cyl(0,-.00083,0,.01541,.00044,skins,'y',40,.00013)
 plenum.ring(a,0,-.00111,0,.00971,.00024,iron,48,6)
 a.profile((0,0,0),[(.0009,.00691),(.00123,.00691),(.00168,.00627),(.00177,.00597)],nick,'y',32)
 a.cyl(0,-.001811,0,.00481,.00018,iron,'y',8,.000034,phase=.471)
 a.screw(0,-.001933,0,.00302,tin,key,phase=.941)
 for j in (-1,0,1):
  a.box(.00118*j,-.00109,-.01219,.00056,.0001,.00162,ivory if j else red)
 return a.make('Stator   /   Bearing cover')
def spindlefit(c,it,reg):
 end=it['uv'][0][1]>50100
 px=((222,545),(501,545),(781,546),(1058,545)) if end else ((220,185),(500,185),(778,184),(1054,187))
 p=front(it)
 for n,(u,v) in enumerate(px):
  x=it['width']*(u-640)/1280;z=it['height']*(.5-(v-(369 if end else 4))/345)
  q=p[(p[:,0]-x)**2+(p[:,2]-z)**2<.01931**2]
  h=float(q[:,1].max())
  assert .00515<h<.00643,(it,n,h)
  mount_part(c,it,spindle(),reg,(x,-h,z))
@lru_cache(None)
def screen(w,h,nx,nz,d,finish):
 a=Batch()
 plenum.screen(a,0,-d,0,w,h,nx,nz,finish,d*.721,.363)
 return a.make('Cabinet   /   air slots %d by %d'%(nx,nz))
@lru_cache(None)
def folding_frame(w,h,d,m):
 a=Batch()
 for i in sides:
  a.box(i*(w*.5+.00113),-.441*d,0,.00294,d*1.164,h+.00342,m)
  a.box(0,-.441*d,i*(h*.5+.00118),w+.0022,d*1.164,.00292,m)
 return a.make('Cabinet   /   return edges')
def pierced(c,it,reg,ref):
 w=it['width'];spec=0 if w<.8 else 1 if w<1.012 else 2
 panel=it['batch']
 if panel not in converted:
  swap(ref,'bayPerforated',seal);converted.add(panel)
 if spec==0:
  sections=[(0,sg*.588,.544,.535,32,31,.00318,skins) for sg in sides]+[(-.038,0,.468,.522,28,31,.00318,skins)]
 elif spec==1:
  # Original rubber pads run down to the old skin. Seat the returns on the new 2.89 mm grille.
  from relief import points,store,which
  p=points(ref.data);R=np.array(basis(it));v=(p-local(it['center'])[:])@R
  if ref.data.materials.find('Surface   /   lead')>=0:
   use=(abs(v[:,0])<.452)&(abs(v[:,2])<.746)&(v[:,1]>-.00279)&(v[:,1]<.00301)
   use&=which(ref.data,'lead')
   p[use]+=(-.002899-v[use,1])[:,None]*R[:,1];store(ref.data,p)
  sections=[(0,sg*.411-.016,.926,.601,51,34,.00289,filterring) for sg in sides]
 else:
  sections=[(0,sg*.218-.013,.931,.411,56,25,.000785,skins) for sg in sides]
 for x,z,sw,sh,nx,nz,d,m in sections:
  mount_part(c,it,screen(sw,sh,nx,nz,d,m),reg,(x,0,z))
  mount_part(c,it,folding_frame(sw,sh,d,m),reg,(x,0,z),bevel=min(d*.197,.00039))
converted=set()
@lru_cache(None)
def canopy():
 a=Batch();q=Batch();k=Batch()
 for sg in sides:
  u=sg*.286
  a.plate(u,.091,.0031,.022,.044,.008,iron,.005,.0016,4,'z')
  q.cyl(u,.091,.092,.00741,.171,zn,'z',24,.0013)
  for sign in sides:q.screw(u,.091+sign*.014,.0071,.0034,tin,ink,'z',washer=True)
  a.plate(u,.087,.162,.022,.026,.034,skins,.005,.0013,4)
  a.plate(u,.072,.171,.023,.025,.017,skins,.003,.00077)
  q.screw(u,.061,.17,.0044,tin,key,phase=sg*.43,washer=True)
 a.plate(0,.063,.171,.552,.051,.024,skins,.007,.0021,4,'z')
 a.plate(0,.06,.183,.554,.053,.005,pressure,.006,.001,5,'z')
 for j in range(3):a.box(0,.047+.008*j,.1863,.507,.004,.006,iron)
 # Return optic on the cable side of the same inspection fitting.
 a.plate(0,.0791,.1866,.488,.0163,.0039,seal,.0038,.00057,4,'z')
 a.plate(0,.0791,.1888,.478,.0113,.003,head,.003,.00061,5,'z')
 for j in sides:
  q.screw(j*.248,.0791,.1854,.0032,tin,seal,'z',washer=True)
 a.plate(0,.058,.158,.528,.033,.004,al,.006,.001,5,'z')
 a.plate(0,.058,.155,.517,.022,.004,head,.003,.0009,4,'z')
 a.box(0,.073,.154,.51,.0034,.0134,iron)
 mark(k,'K07   /   FAN',.19,.03741,.171,.00516,label)
 return [(a.make('Air inlet   /   task rail'),.00034),(q.make('Air inlet   /   sockets'),0),(k.make('Air inlet   /   circuit'),0)]
def luminaires(c):
 pairs=[it for it in read() if it['surface']=='airBank' and it['width']>.2]
 for j,(a,q) in enumerate(zip(pairs[::2],pairs[1::2])):
  center=(local(a['center'])+local(q['center']))*.5
  assert abs(abs(q['center'][0]-a['center'][0])-.32)<.00003
  p=pack(c,'Fan service   /   %02d'%(j+1),center,0 if a['right'][0]>0 else pi)
  for d,h in canopy():
   o=link(c,d.name,d,parent=p)
   if h:edge(o,h)
  practical(c,p,'Inspection   /   inlet',(0,.057,.149),(0,-.04,0),.817,(.667,.814,1),.516,.017,126)
  practical(c,p,'Inspection   /   terminal',(0,.079,.192),(0,.168,.521),.428,(.651,.82,1),.469,.0091,134)
def build(s,reg,lights,batches,C):
 count=Counter()
 for it in read():
  v=it['surface'];c=C[it['room']]
  if v=='powerModule' and it['width']>.436:
   for d in converter(round(it['width'],5),round(it['height'],5)):mount_part(c,it,d,reg)
  elif v=='bladeMesh':spindlefit(c,it,reg)
  elif v=='bayPerforated':pierced(c,it,reg,batches[it['batch']])
  else:continue
  count[v]+=1
 luminaires(C['compute'])
 import traylamp
 traylamp.build(C['compute'],batches)
 print('Fabricated power, blowers and panels',dict(count),flush=True)
