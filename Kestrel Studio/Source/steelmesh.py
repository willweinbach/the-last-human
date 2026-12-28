"""Punched back grilles. Two registered screens per cabinet, one reusable native mesh."""
from finishes import *
perforated=mat('14  |  Baked screen • rolled grille',(.038,.048,.057),.392,.51,.18,stock='powder',span=.285,bump=.000052,amp=.119,variation=.055,fine=True)
def die():
 nx,nz=12,42;pitchX=.308/nx;pitchZ=1.132/nz
 q=Batch();shares={}
 # Axis ordering is U=width, V=height and depth extends towards -Y.
 def point(a,z,d):
  key=(round(a,7),round(z,7),d)
  if key not in shares:shares[key]=len(q.V);q.V.append((a,-d,z))
  return shares[key]
 for i in range(nx):
  x=(i-.5*(nx-1))*pitchX
  for k in range(nz):
   z=(k-.5*(nz-1))*pitchZ
   # Punched radiused corners with 0.55 mm rollover on the exposed face.
   rings=[[] for _ in range(5)]
   for j in range(28):
    t=pi*2*(j+.5)/28;a=cos(t);b=sin(t);frac=.5/max(abs(a),abs(b))
    xp=x+pitchX*frac*a;zp=z+pitchZ*frac*b
    for row,pt in zip(rings,[(xp,zp,0),(x+a*.0096,z+b*.0096,0),(x+a*.00907,z+b*.00907,-.00051),(x+a*.00907,z+b*.00907,-.0021),(xp,zp,-.0021)]):row.append(point(*pt))
   for j in range(28):
    for r in range(4):
     n=(j+1)%28;p=rings[r];u=rings[r+1]
     q.face((p[j],p[n],u[n],u[j]),[perforated,lap,black,perforated][r],smooth=r==2)
    # Unduplicated 7-segment edge of each border cell only.
    p=rings[0];u=rings[-1]
    if (i==nx-1 and (j>=24 or j<3)) or (k==nz-1 and 3<=j<10) or (i==0 and 10<=j<17) or (k==0 and 17<=j<24):
     q.face((p[n],p[j],u[j],u[n]),lap)
 return q.make('Service grille   /   504 punches • 2.1 mm rolled steel')

def fittings(a):
 # Half-turn maintenance lock fitted to the tall rearmost perforated door.
 x=-.0355;z=1.35
 def cap(x,y,z,r,depth,m,k=36,ch=.0007):a.cyl(x,y,z,r,depth,m,'y',k,ch)
 cap(x,1.153,z,.026,.011,iron,42,.0015)
 cap(x,1.16,z,.022,.014,tin,42,.0014)
 cap(x,1.168,z,.0173,.0067,black)
 cap(x,1.172,z,.0162,.0096,al)
 cap(x,1.1769,z,.0123,.0017,iron)
 cap(x,1.178,z,.0092,.0031,tin,6,.00031)
 a.box(x,1.1797,z,.0035,.00067,.0142,ink,(0,-.217,0))
 a.box(x-.002,1.18,z+.003,.003,.00016,.0028,ink)
 a.plate(x,1.157,1.257,.031,.014,.113,cold,.009,.002)
 a.plate(x,1.167,1.257,.018,.012,.096,tin,.006,.0014)
 for k in sides:
  cap(x,1.171,1.257+k*.041,.004,.005,iron,16)
  cap(x,1.152,1.277+k*.097,.0051,.005,al,16)
  a.box(x,1.155,1.277+k*.097,.006,.0011,.0014,iron)
def rowlight(c,lamps):
 q=Batch()
 for side in sides:
  for k in range(8):
   y=-5.14+k*2.775
   # Offset guard over the warm-air channel, below the wall compression straps.
   x=side*3.37;angle=-side*pi*.5
   a=Batch()
   a.plate(0,.047,2.608,1.345,.226,.082,iron,.016,.003,3,'z')
   a.plate(0,-.012,2.568,1.216,.089,.011,cold,.005,.001,3,'z')
   a.plate(0,-.012,2.556,1.182,.061,.016,live,.005,.001,3,'z')
   for j in sides:
    for z in (2.588,2.627):a.screw(j*.645,-.066,z,.005,tin,black)
    a.box(j*.574,.082,2.572,.034,.152,.098,lap)
    a.box(j*.574,.144,2.512,.061,.036,.097,iron)
   a.emit(c,'Inspection   /   grazing rear strip',(x,y,0),angle,bevel=.00039)
   lamp(lamps,'Service aisle   /   rear louvres',(x,-.0+y,2.538),(side*2.655,y,1.233),8.64+(k%4)*1.541,(.937,.859,.711) if k%3==1 else (.703,.864,.998),1.181,.056,spread=125)
