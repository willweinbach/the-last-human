"""Cast aluminium luminaire, tapered columns, independent perimeter optic and fixing saddles."""
from weatherkit import *
from cardcage import mark
die=mat('14  |  Pole   •   stove enamel',(.091,.113,.127),.387,.372,.219,stock='powder',span=.39,bump=.000053,amp=.184,polish=.107,variation=.063)
spun=mat('14  |  Pole   •   passivated sleeve',(.312,.346,.378),.408,.857,.095,stock='agedGalv',span=1.742,bump=.000088,amp=.327,polish=.184)
insul=mat('14  |  Pole   •   photocell',(.201,.352,.429),.218,.137,.251,.084,stock='frost',span=.146,bump=.000013,amp=.179)
# Multiple heads and posts share castings. Each has its own lamp and registration.
@lru_cache(None)
def cast(kind):
 a=Batch();t=Batch();k=Batch();z=7.451
 if kind==0:
  a.cyl(0,0,.241,.265,.859,stoop,n=32,ch=.039)
  a.profile((0,0,.669),[(0,.207),(.003,.213),(.015,.213),(.015,.183),(.021,.183)],slab,n=48)
  a.profile((0,0,.69),[(0,.194),(.003,.198),(.031,.198),(.034,.194),(.034,.109),(.043,.105),(1.723,.096),(1.751,.096),(6.723,.067),(6.791,.067)],die,n=40)
  a.profile((0,0,z+.025),[(0,.069),(.01,.073),(.019,.073),(.023,.071),(.037,.03)],spun,n=44)
  for i in range(6):
   phi=i*pi/3
   x,y=.153*cos(phi),.153*sin(phi)
   a.cyl(x,y,.729,.026,.011,spun,n=36,ch=.001)
   a.cyl(x,y,.748,.0195,.029,zn,n=6,ch=.0013,phase=phi+.283*i)
   a.cyl(x,y,.769,.011,.015,iron,n=28,ch=.0012)
   for j in range(4):a.cyl(x,y,.765+j*.0027,.0117,.0018,nick,n=24,ch=.00073)
   # Radial gussets between bolts.
   phi+=pi/6
   start=len(a.V)
   for yy in [-.005,.005]:
    for xx,zz in [(.102,.722),(.187,.722),(.187,.746),(.112,.883),(.102,.883)]:
     a.V.append((xx*cos(phi)-yy*sin(phi),xx*sin(phi)+yy*cos(phi),zz))
   a.face(tuple(start+j for j in range(5)),die)
   a.face(tuple(start+j for j in reversed(range(5,10))),die)
   for j in range(5):
    jj=(j+1)%5;a.face((start+j,start+j+5,start+5+jj,start+jj),die)
  a.plate(0,-.097,1.381,.097,.015,.379,rub,.036,.002,8)
  a.plate(0,-.106,1.381,.088,.008,.369,die,.033,.002,8)
  for sg in sides:t.screw(0,-.110,1.381+sg*.151,.0084,al,ink,phase=sg*.193,washer=True)
  a.plate(0,-.111,1.403,.072,.002,.108,spun,.006,.00064,3)
  mark(k,'K   /   07',0,-.11204,1.423,.0102,ink)
  mark(k,'240 V',0,-.11204,1.397,.0086,ink)
  for sg in sides:t.screw(0,-.112,1.403+sg*.044,.0035,iron,black)
  from stockmark import stamp
  stamp(k,'K07L24',0,-.112,1.376,.0617,.0096,ink)
  # Mast saddles. Both arms terminate at bosses on the rear of the casting.
  for h,r in [(-.411,.049),(-.062,.033)]:
   a.profile((0,0,z+h),[(-.098,.071),(-.091,.083),(-.075,.083),(-.072,.076),(.079,.076),(.083,.083),(.096,.083),(.101,.074)],spun,n=32)
   for sg in sides:
    a.plate(.068*sg,.023,z+h,.047,.035,.119,spun,.014,.0035,4)
    t.screw(.077*sg,.004,z+h,.0102,al,key,phase=sg*.476,washer=True)
   hi=.161 if h<-.2 else .227
   pa=Vector((0,-.052,z+h));pb=Vector((0,-1.382,z+hi));u=(pb-pa).normalized()
   a.rod(pa,pb,r,spun if h<-.2 else die,32,.0017)
   for l in [0,1]:
    p=pa.lerp(pb,l)
    a.rod(p-u*(.022 if not l else .113),p+u*(.114 if not l else .009),r+.009,die,32,.002)
  a.plate(0,-1.414,z+.197,.163,.239,.169,die,.024,.008,5,'z')
  for sg in sides:
   a.plate(.077*sg,-1.463,z+.199,.023,.219,.177,spun,.017,.004,6,'x')
   for u in [-1,1]:t.screw(.0885*sg,-1.464+u*.062,z+.194,.0127,al,key,'x',phase=sg*.284,washer=False) if sg>0 else a.cyl(.093*sg,-1.464+u*.062,z+.194,.014,.017,zn,'x',6,.001)
 elif kind in (1,2):
  lamp=W('honey' if kind==1 else 'iceCell')
  a.plate(0,-1.797,z+.201,.436,.793,.136,die,.094,.021,10,'z')
  a.plate(0,-1.805,z+.144,.444,.806,.033,spun,.085,.005,8,'z')
  a.plate(0,-1.805,z+.126,.433,.795,.009,rub,.085,.0021,8,'z')
  a.plate(0,-1.805,z+.11,.442,.805,.027,die,.084,.005,8,'z')
  for j in range(14):
   y=-1.633-j*.0384;w=.388-.007*max(j-10,0)**2
   a.plate(0,y,z+.284,w,.013,.059,die,.005,.002,5,'z')
  # Glass micro-prisms seat below the stepped reflector bezel.
  a.plate(0,-1.858,z+.096,.376,.606,.023,al,.057,.007,8,'z')
  a.plate(0,-1.858,z+.081,.343,.573,.019,nick,.041,.004,8,'z')
  for i in range(6):
   for j in range(10):
    x=(i-2.5)*.053;y=-1.858+(j-4.5)*.053
    a.profile((x,y,z+.0719),[(-.014,.014),(-.012,.018),(-.006,.02),(-.002,.02),(-.001,.024),(.002,.024)],lamp,n=20)
  for sg in sides:
   for j in range(4):
    x=sg*.201;y=-1.804+(j-1.5)*.183
    a.cyl(x,y,z+.095,.0095,.006,tin,'z',24,.0009)
    a.cyl(x,y,z+.092,.004,.0014,key,'z',6,.0004)
   a.plate(.216*sg,-1.795,z+.203,.014,.138,.063,spun,.009,.002,5,'x')
  a.cyl(0,-1.538,z+.274,.047,.026,iron,n=36,ch=.0028)
  a.profile((0,-1.538,z+.286),[(0,.037),(.009,.039),(.029,.038),(.034,.033),(.042,.016)],insul,n=36)
  a.plate(0,-2.193,z+.203,.174,.006,.042,spun,.006,.001,3)
  mark(k,'R 48   /   3K' if kind==1 else 'R 48   /   5K',0,-2.19604,z+.203,.011,ink)
 return [(q.make('Roadway   /   '+name),w) for name,q,w in [('Casting '+str(kind),a,.00074),('Fixings',t,0),('Etch',k,0)] if q.F]
def pole(c,x,y,a,z,w,sodium=False):
 p=pack(c,'Approach   /   luminaire',(x,y,z),a)
 p['description']='Roadside column with service hatch and asymmetric projector'
 for group in (0,1 if sodium else 2):
  for q,d in cast(group):
   ob=link(c,q.name,q,parent=p)
   if d:edge(ob,d)
 practical(c,p,'Roadway wash',(0,-1.858,7.399),(0,-4.74,.04),w,(1,.492,.232) if sodium else (.727,.871,1),.339,.528,137)
 return p
def sky(c):
 # Directional component of the high cloud in the lee of the storm.
 d=D.lights.new('Moon   /   broken cloud','SUN');d.energy=.782;d.angle=radians(18.17);d.color=(.597,.748,1)
 o=link(c,'Moon   /   broken cloud',d,(-97,-131,135))
 o.rotation_euler=Vector((.518,.794,-.959)).to_track_quat('-Z','Y').to_euler()

