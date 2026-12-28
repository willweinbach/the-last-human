"""Small rail- and panel-mounted task lights illuminating the terminal glands.
Each lamp is fastened to its own conduit run. Measure in the local survey coordinates.
"""
from panelshop import *
lens=mat('26  |  Tray   •   milled optic',(.557,.678,.713),.234,.019,.193,3.63,1.481,stock='lampPrism',span=.081,bump=.000034,amp=.123,polish=.063)
@lru_cache(None)
def body(length,mode):
 a=Batch();p=Batch();k=Batch()
 w=length*.5
 # Removable end caps, gasket, rear feed shoe, captive pins.
 a.plate(0,0,-.017,length,.031,.017,skins,.005,.0019,5,'z')
 a.plate(0,0,-.0081,length-.008,.028,.003,pressure,.0047,.00087,5,'z')
 a.plate(0,.0013,-.0259,length-.019,.029,.003,seal,.005,.00076,4,'z')
 a.plate(0,.0031,-.0276,length-.024,.023,.0033,al,.004,.00071,4,'z')
 a.plate(0,.0041,-.0296,length-.033,.018,.0051,lens,.004,.00133,4,'z')
 # Shield the aisle, open to the cable bank on the opposite side.
 a.plate(0,-.0138,-.0283,length-.011,.0027,.016,iron,.00129,.00052,3,'z')
 for side in sides:
  u=(w-.0083)*side
  a.plate(u,0,-.0187,.0147,.0337,.0251,pressure,.00476,.00112,5,'x')
  p.screw(u,-.0169,-.0174,.00323,tin,ink,phase=side*.319,washer=True)
  x=side*(w-.0373)
  if mode=='flange':
   a.plate(x,0,-.0037,.032,.035,.0079,pressure,.004,.00061,5,'z')
   a.plate(x,-.0163,-.0086,.029,.003,.013,pressure,.00146,.00042,4,'z')
   p.screw(x,-.0177,-.0096,.0033,tin,ink,phase=.481*side,washer=True)
  else:
   # Straight outreach lugs return to the end of the vertical drop enclosure.
   a.plate(x,.081,.017,.044,.009,.061,pressure,.006,.00096,5)
   a.plate(x,.039,.0009,.012,.083,.0167,iron,.003,.00068,5,'x')
   p.screw(x,.0763,.034,.0048,tin,ink,washer=True,phase=.38*side)
   p.cyl(x,0,-.0007,.0068,.0201,pressure,'z',20,.001)
 if mode=='flange':
  p.cyl(0,0,-.0036,.0086,.0078,iron,'z',32,.0009)
 else:
  p.cyl(0,.044,-.016,.0046,.067,rub,'y',24,.00042)
  for u in [.0187,.0793]:p.cyl(0,u,-.016,.008,.0126,iron,'y',6,.00072)
 mark(k,'K7   /   24 V   DC',0,-.015534,-.015171,.00519,label)
 return [(q.make('Tray   /   '+title+'   •   '+mode),bevel) for q,title,bevel in [(a,'Light rail',.00029),(p,'Couplings',0),(k,'Index',0)]]
jacket=mat('26  |  Number sleeves   •   printed polyolefin',(.534,.467,.333),.503,.014,.09,stock='vinyl',span=.042,bump=.000024,amp=.064,variation=.064)
def tags(c,pos,rot,n,count=11,lean=0):
 from servicebay import sleeve
 band=chr(65+n-1)
 root=pack(c,'Drop   /   identification  '+band,pos,rot)
 a=Batch();k=Batch()
 # Use measured centres between adjacent rings, ease the 14 mm collars onto the curved drops.
 r=.01476 if lean else .01402
 for j in range(count):
  x=(j-(count-1)*.5)*(.039 if lean else .037)
  y=0.;z=.00158*sin(n*7+j*11.)
  start=len(a.V);stamp=first=len(k.V)
  sleeve(a,(0,0,0),r,r-.00096,.0208,jacket,ch=.00019,n=48)
  # Apply separate tiny moulded characters to the front arc of each sleeve.
  for tube in [-1,1]:
   mark(k,band+'%02d'%(j+1),0.,0.,0.,.00611,ink)
   for h in range(stamp,len(k.V)):
    X,Y,Z=k.V[h];q=X/r+tube*pi*.5+.061*sin(3.1*n+j*7.3)
    k.V[h]=((r-Y*1.91+.000037)*cos(q),(r-Y*1.91+.000037)*sin(q),Z)
   stamp=len(k.V)
  for b,m in [(a,start),(k,first)]:
   for h in range(m,len(b.V)):
    u,v,w=b.V[h];b.V[h]=(x+u*cos(lean)+w*sin(lean),y+v,z+w*cos(lean)-u*sin(lean))
 a.emit(c,'Marker sleeves   /   bank '+band,parent=root)
 k.emit(c,'Transfer   /   bank '+band,parent=root)
def reliefs(c,batches):
 from servicebay import sleeve
 a=Batch();touched=0
 for batch in range(201,209):
  d=batches[batch].data
  v=np.empty(len(d.vertices)*3,'f');d.vertices.foreach_get('co',v);q=v.reshape(-1,3).astype('d')
  off=np.flatnonzero((abs(q[:,2]-3.209)<.000002) | (abs(q[:,2]-3.218)<.000002))
  for n,x in enumerate([10.098+.801*j for j in range(7)]+[u-.801*j for u in (7.6635,13.7595) for j in range(4)],1):
   # The first run ends in a single bank in 204. The run facing it starts at 205.
   if batch!=(201+(n-1)//2 if n<=7 else 205+(n-8)//2):continue
   y=9.592 if n<=7 else 3.507
   for j in range(11):
    u=x+(j-5)*.037;r=np.hypot(q[off,0]-u,q[off,1]-y)
    for rad,dest in [(.0128,.01459),(.0156,.01521)]:
     p=off[abs(r-rad)<.000013]
     assert len(p)==11,(batch,n,j,rad,len(p))
     q[p,:2]=[u,y]+(q[p,:2]-[u,y])*(dest/rad)
    sleeve(a,(u,y,3.2077),.014317,.013088,.00304,seal,ch=.000406,n=40)
    sleeve(a,(u,y,3.21566),.015702,.01424,.002371,filterring,ch=.000251,n=40)
    touched+=1
  d.vertices.foreach_set('co',q.astype('f').ravel());d.update()
 assert touched==165
 a.emit(c,'Cable gland   /   seal lips and retainers')
 print('Seating reliefs',touched,flush=True)
def build(c,batches):
 reliefs(c,batches)
 def pair(pos,rot,length,mode,n,watts,aim=0):
  root=pack(c,'Trunk   /   service lamp %02d'%n,pos,rot)
  for d,w in body(length,mode):
   o=link(c,d.name,d,parent=root)
   if w:edge(o,w)
  practical(c,root,'Tray   /   terminal',(0,.0077,-.034),(aim,.208 if mode=='flange' else .163,-.19 if mode=='flange' else -.32),watts,(.793,.904,1),length-.039,.012,105)
 for n,x in enumerate([10.098+.801*j for j in range(7)]+[u-.801*j for u in (7.6635,13.7595) for j in range(4)],1):
  # Two crossings with threaded supports below the tray. Shift the shoe and turn its beam back.
  shift={9:-.118,14:.112}.get(n,0.)
  rot=0 if n<=7 else pi
  pair((x+shift,9.3805 if n<=7 else 3.8195,3.3265),rot,.471,'flange',n,.939 if n<=7 else 1.326,shift)
  tags(c,(x,9.592 if n<=7 else 3.507,3.144),rot,n)
 for j,y in enumerate([7.036,6.164]):
  pair((14.0784,y,3.654),.5*pi,.235,'panel',16+j,.819)
  tags(c,(13.92,(7.1213095 if j==0 else 6.0786905),3.39763263),.5*pi,16+j,6,-.5193 if not j else .5193)
