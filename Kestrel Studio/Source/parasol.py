"""Three well drip stand, 24 mm crossbars, bent end returns and elastomer liner."""
from stormwear import *
from trayfit import satin,chrome
from microdrive import captive

def pan(a,profile,m,n=10):
 # Rim section traced in the XZ plane, then swept around four true radius bends.
 base=len(a.V);count=4*(n+1)
 for i,(half,depth,z,r) in enumerate(profile):
  for j,(u,v) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
   for k in range(n+1):
    t=pi/2*(j+k/n)
    a.V.append(((half-r)*u+r*cos(t),(depth-r)*v+r*sin(t),z))
  if not i:a.face(tuple(reversed(range(base,base+count))),m)
  else:
   p=base+count*(i-1)
   for k in range(count):
    x=p+k;y=p+(k+1)%count
    a.face((x,y,y+count,x+count),m,smooth=True)
 a.face(tuple(range(len(a.V)-count,len(a.V))),m)
def rail(c):
 # dry_iron and dry_alum share the old table and pen. Reassign those parts in register.py.
 assert len(orig('dry_black').data.vertices)==8
 assert locate(orig('dry_rubber.001'),lambda p,d,v:p[0]<-10.157 and 1.424<p[1]<2.19)==8
 base_group=pack(c,'Stand   /   late shifts',base)
 for o in list(c.objects):
  if o.name.startswith('Stand   /   cane'):
   o.location-=base;o.parent=base_group
 frame=Batch();fittings=Batch();crossbar=Batch();divider=Batch();mat1=Batch()
 fittings.forming=3
 inkblack=mat('14  |  Drip pan   •   baked enamel',(.013,.021,.026),.319,.12,.25,stock='enamel',span=.179,bump=.000059,amp=.19,polish=.075,fine=True)
 pad=mat('14  |  Ribbed   •   tray liner',(.016,.018,.019),.684,.004,.027,stock='rubber',span=.087,bump=.000091,amp=.293,polish=.086)
 # Stepped pressed pan. Liner is removable, with a flat seat at 49.5 mm for the tips.
 pan(frame,[(.228,.167,.0078,.026),(.232,.171,.0092,.026),(.234,.173,.0122,.028),(.234,.173,.053,.028),(.2333,.1723,.0555,.0273),(.2321,.1711,.0562,.0261),(.2283,.1673,.0562,.0223),(.2271,.1661,.0552,.0211),(.2268,.1658,.0531,.0208),(.2263,.1653,.0434,.0203),(.224,.163,.0416,.018)],inkblack)
 pan(mat1,[(.1994,.159,.04155,.021),(.2013,.1606,.0427,.0222),(.2013,.1606,.0484,.0222),(.2011,.1605,.0491,.0221),(.2004,.1598,.04950,.0214)],pad)
 # Two small capillary ribs either side of the foot of each divider.
 for j in (-.184,-.079,.079,.184):
  for k in sides:fittings.plate(j+.00271*k,0,.04985,.00238,.256,.00146,pad,.00117,.000615,6,'z')
 returns=[]
 for side in sides:
  x=.214*side;rad=.0167
  bend=[(x,-.144,.032),(x,-.144,.548-rad)]
  bend+=[(x,-.144+rad-rad*cos(i*pi/32),.548-rad+rad*sin(i*pi/32)) for i in range(1,17)]
  bend+=[(x,.144-rad+rad*sin(i*pi/32),.548-rad+rad*cos(i*pi/32)) for i in range(17)]
  bend.append((x,.144,.032));returns.append(bend)
  for sign in sides:
   y=.144*sign
   # Isolators below, then the ferrule insert at the top face.
   fittings.profile((.203*side,.141*sign,0),[(0,.0137),(.001,.0152),(.0054,.0152),(.0078,.0131),(.0083,.0131)],pad,n=44)
   fittings.profile((x,y,.04145),[(0,.01489),(.019,.01489),(.0203,.01427),(.0209,.01373),(.0209,.0116),(.022,.01153)],iron,n=48)
   sleeve(fittings,(x,y,.05953),.01505,.01483,.00165,satin,'z',.000073,44)
   for z in (.174,.537):
    fittings.cyl(x,y,z,.01559,.02842,iron,'z',48,.0023)
    fittings.cyl(.202*side,y,z,.01427,.02478,key,'x',48,.0017)
    fittings.cyl(.191*side,y,z,.0144,.0035,chrome,'x',48,.00051)
    # Turn the blind screw outward along the axis of the tube.
    start=len(fittings.V)
    captive(fittings,0,0,0,.00687,satin,.211*side+3.78*z+sign)
    for j in range(start,len(fittings.V)):
     u,v,w=fittings.V[j];fittings.V[j]=(.22926*side-side*v,y+side*u,z+w)
  for z in (.174,.537):crossbar.cyl(0,.144*side,z,.012,.391,satin,'x',68,.00061)
  divider.cyl(.078*side,0,.537,.011,.276,iron,'y',52,.0008)
  for sign in sides:
   fittings.cyl(.078*side,.144*sign,.537,.01354,.02841,key,'x',48,.00142)
   fittings.cyl(.078*side,.131*sign,.537,.01261,.0131,key,'y',44,.00121)
   fittings.cyl(.078*side,.12543*sign,.537,.01277,.00183,satin,'y',44,.00039)
   fittings.cyl(.078*side,.15738*sign,.537,.00447,.002341,satin,'y',32,.0007)
   fittings.cyl(.078*side,.15856*sign,.537,.00138,.00036,iron,'y',6,.000071)
 frame.emit(c,'Stand   /   tray',parent=base_group,old=orig('dry_black'))
 mat1.emit(c,'Stand   /   rubber wells',parent=base_group)
 loom(c,'Stand   /   mandrel returns',returns,inkblack,.011,parent=base_group,res=9,old=orig('dry_graphite.004'))
 crossbar.emit(c,'Stand   /   rails',parent=base_group,old=orig('dry_alum.002'))
 divider.emit(c,'Stand   /   dividers',parent=base_group,old=orig('dry_iron.001'))
 fittings.emit(c,'Stand   /   flanges',parent=base_group)

