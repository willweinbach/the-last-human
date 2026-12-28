"""Electrical room shell, opposite switchboards, alarm box and real light troughs."""
from finishes import *
def room(parent,lamps,oldlamps):
 x0=240
 c=col('56    Return switchgear  ·  structure',parent)
 f=Batch();r=Batch();p=Batch();kit=Batch()
 # Trimmed wall returns and lining behind the service position.
 f.box(0,-1.146,2.014,8.674,3.317,.157,slab)
 f.box(0,-2.662,.292,8.671,.227,3.356,slab)
 for i in sides:
  if i==1:f.box(i*4.29,-1.127,.294,.137,3.297,3.391,slab)
  else:
   for y,w in [(-2.282, .986),(-.045,1.104)]:f.box(i*4.29,y,.294,.137,w,3.391,slab)
   f.box(i*4.29,-1.194,1.566,.137,1.213,.849,slab)
   f.box(i*4.29,-1.194,-1.352,.137,1.221,.074,slab)
   fire_exit(c,x0)
  f.plate(i*3.985,.079,.224,.454,.15,3.147,wall,.011,.002)
  f.box(i*3.985,-.037,1.43,.359,.111,.749,lap)
  for j in range(13):f.box(i*3.985,-.093,1.101+j*.049,.326,.043,.007,iron,(-.35,0,0))
  for j in range(5):
   y=-.236-.479*j
   if i<0 and j in (1,2,3):
    f.plate(i*4.206,y,1.541,.054,.471,.787,wall,.012,.002,3,'x')
    f.plate(i*4.161,y,1.734,.061,.478,.106,iron,.011,.002,3,'x')
    continue
   f.plate(i*4.206,y,.295,.054,.471,3.278,wall,.012,.002,3,'x')
   for z in (-1.252,-.474,1.734):f.plate(i*4.161,y,z,.061,.478,.106,iron,.011,.002,3,'x')
  for h in ((-.798,1.233) if i>0 else (1.296,)):
   for u in range(3):
    z=h+u*.091
    f.cyl(i*4.118,-1.259,z,.026,2.561,al,'y',26,.002)
    for dy in (-.331,-1.092,-1.812,-2.28):f.cyl(i*4.118,dy,z,.032,.056,iron,'y',20,.003)
   for dy in (-.331,-1.092,-1.812,-2.28):f.box(i*4.155,dy,h+.094,.069,.041,.326,cold)
 for k in range(10):
  x=(k-4.5)*.832
  r.plate(x,-2.441,.239,.828,.241,3.118,iron,.02,.003)
  r.plate(x,-2.313,.239,.807,.048,3.077,lap if k%3 else cold,.015,.003)
  for z in (-.679,1.19):
   r.plate(x,-2.28,z,.663,.027,.507,black,.029,.004,4,front=holes,rot=axis(pi))
   for i in range(8):r.box(x,-2.252,z+(i-3.5)*.057,.626,.044,.006,iron,(.416,0,0))
  for sx in sides:
   for z in (-1.082,.408,1.634):r.cyl(x+.37*sx,-2.282,z,.008,.019,al,'y',16,.002)
  r.plate(x,-2.274,.176,.521,.048,.427,iron,.014,.004)
  r.plate(x,-2.244,.228,.316,.013,.178,black,.009,.002)
  r.plate(x,-2.232,.254,.231,.018,.097,smoke,.005,.001)
  r.plate(x,-2.235,.084,.317,.02,.039,label,.005,.001)
  for i in range(4):r.cyl(x+(i-1.5)*.049,-2.221,.174,.008,.011,glints[(i+k)%5 if i==1 else 4],'y',16,.001)
  if k not in (1,6):
   lettering(c,('%03d'%(398+(k*7)%6))+' V',(x0+x+.042,-2.22284,.262),.037,glints[1 if k%3 else 3],1,rot=(pi/2,0,pi),spacing=1.067)
   lettering(c,'LINE   '+str(k+1),(x0+x+.042,-2.22284,.232),.011,ivory,1,rot=(pi/2,0,pi),spacing=1.067)
   for t in range(7):r.box(x-.092+t*.0073,-2.22275,.248,.0037,.0009,.044-.006*(t%3),glints[1] if t<3+(k*3)%5 else key)
  for i in sides:
   for j in sides:r.cyl(x+i*.234,-2.249,.175+j*.189,.0065,.005,tin,'y',16,.001)
  lettering(c,'SECTION    /    '+str(11+k),(x0+x,-2.22489,.084),.023,ink,1,rot=(pi/2,0,pi),spacing=1.29)
  r.cyl(x+.337,-2.249,.017,.015,.433,al,'z',22,.002)
  for z in (-.154,.188):r.cyl(x+.337,-2.265,z,.012,.049,iron,'y',18,.002)
 for j in range(14):
  x=(j-6.5)*.601
  for k in range(4):p.plate(x,-.345-k*.609,-1.327,.598,.606,.026,sill,.002,.001,2,'z')
 for u in [-2.684,.484,2.944]:
  lamp(lamps,'Interconnect   /   local downlight',(x0+u,-1.824,1.409),(x0+u,-2.288,.414),12.81,(.739,.87,1.),.423,.116,spread=103)
 # Circuit troughs behind both rows.
 for i in range(6):
  y=-1.107+i*.114
  kit.cyl(0,y,1.749,.037,8.362,inox if i<4 else cold,'x',24)
  for k in range(7):kit.cyl((k-3)*1.273,y,1.749,.044,.064,iron,'x',20,.002)
 for k in range(7):
  kit.box((k-3)*1.273,-.829,1.692,.068,.759,.036,zn)
  for offset in [-.341,.341]:kit.cyl((k-3)*1.273,-.829+offset,1.813,.013,.261,zn,'z',14)
 f.emit(c,'Insulated returns   /   walls and overhead',(x0,0,0),bevel=.0012)
 p.emit(c,'Insulating tiles',(x0,0,0))
 r.emit(c,'Interconnects   /   local distribution and utility meters',(x0,0,0),bevel=.00074)
 kit.emit(c,'High runs   /   busway and hangers',(x0,0,0),bevel=.00044)
 for j,x in enumerate([.914,-2.191,3.161]):
  a=Batch()
  a.plate(0,0,0,1.507,.486,.164,iron,.021,.006,4,'z')
  a.plate(0,0,-.081,1.449,.433,.026,al,.014,.006,4,'z')
  a.plate(0,0,-.099,1.393,.39,.022,head,.013,.003,4,'z')
  for z in sides:
   a.cyl(z*.617,0,.279,.017,.42,zn,'z',16)
   a.plate(z*.617,0,.424,.119,.117,.054,cold,.008,.002,3,'z')
   a.box(0,z*.191,-.107,1.423,.014,.03,iron)
  for k in range(9):a.cyl(.166*(k-4),0,-.117,.0028,.382,inox,'y',10)
  a.emit(c,'Fluorescent   /   wire guard and loop brackets',(x0+x,-1.617,1.548),bevel=.00082)
  lamp(lamps,'Interlock   /   overhead '+str(j+1),(x0+x,-1.617,1.424),(x0+x*.76,-.34,.02),60.4 if not j else 23.7,(.813,.894,1.),1.359,.372,oldlamps[1] if j==0 else None,149)
 # Door warning on the facing switchboard. No invisible key light at eye level.
 a=Batch()
 a.plate(0,0,0,.32,.104,.539,iron,.019,.003)
 a.plate(0,.06,0,.279,.059,.487,red,.018,.002)
 a.plate(0,.107,0,.235,.049,.451,alarm,.019,.004)
 for k in range(6):a.cyl(0,.141,(k-2.5)*.076,.004,.279,inox,'x',12)
 for k in sides:a.cyl(k*.134,.141,0,.005,.5,al,'z',14)
 a.box(0,-.059,0,.15,.08,.276,iron)
 a.emit(c,'Alarm repeater   /   protected lens',(x0-1.401,-2.216,.625),bevel=.0006)
 lamp(lamps,'Fault beacon  /  opposing return',(x0-1.401,-2.055,.625),(x0-.52,-.152,.213),53,(1,.058,.027),.225,.436,oldlamps[2],132)

def fire_exit(c,x0):
 import returnway
 returnway.build(c,x0)
