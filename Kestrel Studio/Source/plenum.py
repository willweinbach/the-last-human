"""Incident 041 • front-service shelves and independent captive mechanisms."""
from finishes import *
from cardcage import mark
import math
glassfill=mat('14  |  Cooling   •   glass reinforced polyamide',(.104,.119,.127),.361,.08,.106,stock='abs',span=.136,bump=.000024,amp=.127,anis=.167)
grab=mat('14  |  Hot swap   •   release catch',(.379,.121,.042),.42,.094,.103,stock='relayPBT',span=.103,bump=.000021,amp=.107)
blued=mat('14  |  Wirework   •   oxidised steel',(.221,.242,.254),.328,.83,.148,stock='machineSatin',span=.111,bump=.000018,amp=.106,anis=.214)
skirt=mat('14  |  Folded galvanneal • rack pans',(.143,.161,.18),.422,.738,.055,stock='machineSatin',span=.588,bump=.000037,amp=.097,anis=.253,variation=.088,fine=True)
def screen(a,x,y,z,w,h,nx,nz,m=iron,thickness=.00176,ratio=.362):
 """Continuous rolled aperture sheet. y is the location of its front surface."""
 nodes={};vx=w/nx;vz=h/nz
 def pt(u,v,d):
  tag=(round(u,10),round(v,10),d)
  if tag not in nodes:nodes[tag]=len(a.V);a.V.append((u,y+d,v))
  return nodes[tag]
 perimeter=[]
 for j in range(16):
  c=cos(j*pi/8);s=sin(j*pi/8);c0=max(abs(c),abs(s))
  perimeter.append((c/c0,s/c0,c,s))
 rad=min(vx,vz)*ratio
 for i in range(nx):
  X=x+(i-(nx-1)*.5)*vx
  for k in range(nz):
   Z=z+(k-(nz-1)*.5)*vz
   rings=[[],[],[],[],[]]
   for u,v,c,s in perimeter:
    q=x+.5*(2*i-(nx-1)+round(u,12))*vx;t=z+.5*(2*k-(nz-1)+round(v,12))*vz
    rings[0].append(pt(q,t,0));rings[-1].append(pt(q,t,thickness))
    for l,val in enumerate([(rad*1.052,0),(rad,.112*thickness),(rad,thickness)],1):
     rr,dp=val;rings[l].append(pt(X+rr*c,Z+rr*s,dp))
   for j in range(16):
    jj=(j+1)%16
    for L,mat1 in enumerate([m,blued,iron,m]):
     u,v=rings[L:L+2];a.face((u[j],u[jj],v[jj],v[j]),mat1,smooth=L==2)
    if (i==0 and 6<=j<10) or (i==nx-1 and (j>=14 or j<2)) or (k==0 and 10<=j<14) or (k==nz-1 and 2<=j<6):
     u,v=rings[0],rings[4];a.face((u[jj],u[j],v[j],v[jj]),m)
def loop(a,x,z,rings,m,n=56,phase=0):
 """Closed revolution. Each section is radial position and forward offset."""
 start=len(a.V);count=len(rings)
 for k,(r,d,*_) in enumerate(rings):
  for i in range(n):
   ang=phase+2*pi*i/n
   radius=r if isinstance(r,(float,int)) else r(ang)
   a.V.append((x+radius*cos(ang),-d,z+radius*sin(ang)))
 for k,(_,__,*mt) in enumerate(rings):
  for i in range(n):
   p=start+k*n;q=start+(k+1)%count*n;j=(i+1)%n
   a.face((p+i,p+j,q+j,q+i),mt[0] if mt else m,smooth=not mt or len(mt)<2 or mt[1])
def ring(a,x,y,z,radius,gauge,m,n=52,n2=6):
 loop(a,x,z,[(radius+gauge*cos(2*pi*j/n2),-y+gauge*sin(2*pi*j/n2)) for j in range(n2)],m,n)
def rotors(a,x,z,offset):
 # Compound-pitch, formed vanes. Smaller pitch at the leading corner.
 for vane in range(7):
  angle=offset+vane*2*pi/7
  nr=6;nt=5;start=len(a.V)
  def tag(u,v,d):return start+(u*(nt+1)+v)*2+d
  for u in range(nr+1):
   s=u/nr
   for v in range(nt+1):
    t=v/nt
    r=.01244+.02562*s-.00082*s**4*abs(2*t-1)**4
    th=angle+.114*s+.319*s*s+(t-.5)*(.692-.222*s+.085*sin(pi*s))
    depth=.01485+(.0084-.00214*s)*(t-.5)+.00167*sin(pi*t)-.00085*s
    half=.00027+.00036*sin(pi*(.056+.896*t))*(1.-s*.511)
    for f in sides:a.V.append((x+r*cos(th),-depth-f*half,z+r*sin(th)))
    if u==nr or v==nt:continue
    face=[(u,v),(u+1,v),(u+1,v+1),(u,v+1)]
    for d in [0,1]:
     ff=tuple(tag(i,j,d) for i,j in face)
     a.face(ff if d else ff[::-1],glassfill,smooth=True)
    for side,cap in enumerate([v==0,u==nr-1,v==nt-1,u==0]):
     if not cap:continue
     i,j=face[side];k,l=face[(side+1)%4]
     a.face((tag(i,j,0),tag(k,l,0),tag(k,l,1),tag(i,j,1)),key,smooth=True)
def fan(a,x,k,variant):
 z=.003
 def sq(r):return lambda phi:r/max(abs(cos(phi)),abs(sin(phi)))
 # Four sprung steel carriers with rounded intake mouths.
 loop(a,x,z,[(sq(.04465),.0061),(sq(.04465),.0228,cold,False),(sq(.04369),.0239,cold,False),(.0421,.0239,iron),(.0402,.0231),(.03941,.0206),(.03941,.0091),(.041,.0061,iron,False)],lap,72)
 a.plate(x,-.00782,z,.079,.0031,.079,black,.009,.00031)
 rotors(a,x,z,.48*k+.223*variant)
 a.profile((x,-.008,z),[(0,.011),(.002,.01331),(.0107,.01331),(.012,.01219),(.0123,.01091)],glassfill,'y',56,head=blued)
 a.cyl(x,-.02049,z,.0105,.00043,glassfill,'y',48,.000137)
 a.cyl(x,-.020791,z,.0051,.00037,cold,'y',28,.00011)
 a.cyl(x,-.02104,z,.0031,.00026,tin,'y',16,.00011)
 a.cyl(x,-.02122,z,.00179,.00027,key,'y',6,phase=k*.41)
 for h in range(3):a.box(x-.0049+h*.0049,-.02079,z-.007,.0029,.00023,.00068,ivory)
 # Guard basket. Concentric steel wires resistance welded to four cranked spokes.
 for i in range(6):ring(a,x,-.02521,z,.01274+i*.00563,.000648,blued,48,6)
 for j in range(4):
  th=(j+.5)*pi*.5;dx=cos(th);dz=sin(th)
  def p(r,h):return x+r*dx,-h,z+r*dz
  a.rod(p(.01221,.02634),p(.0413,.02634),.000873,tin,9)
  a.rod(p(.0413,.02634),p(.0514,.02445),.000873,tin,9)
  xx,yy,zz=p(.05214,.0239)
  a.cyl(xx,-.02446,zz,.0038,.00117,blued,'y',18,.00031)
  a.screw(xx,-.02477,zz,.00271,tin,key,n=12,phase=th+variant*.17)
 # Rails, release tongue with detent, folded handle, ID, PWM witness.
 for sd in sides:
  a.plate(x+sd*.04613,-.0145,-.0006,.0042,.0185,.102,blued,.0016,.00037,2)
 a.plate(x,-.0151,-.0467,.09,.018,.0101,cold,.0017,.00037)
 for sd in sides:a.cyl(x+sd*.028,-.026,-.0467,.0026,.006,al,'y',12,.00035)
 a.plate(x,-.029,-.0467,.061,.003,.00514,al,.00146,.00037)
 for i in range(8):a.box(x-.013+i*.0036,-.03046,-.0467,.00166,.00094,.0031,blued)
 a.plate(x,-.016,.05068,.089,.016,.006,inox,.00122,.00045,2)
 a.box(x-.022,-.0243,.05068,.031,.001,.00528,iron)
 mark(a,'FAN '+str(k+1),x-.022,-.02483,.05068,.00313,ivory)
 a.box(x+.033,-.02449,.05068,.0073,.00131,.00263,glints[1 if (variant+k)%7 else 4])
def hot(a,k,l,xx,zz,j,activity):
 # Carrier handle, spring catch, embossed number, repeatable air openings and drive state.
 a.plate(xx,-.0117,zz,.099,.012,.023,lap,.0021,.00046,2)
 a.plate(xx-.0127,-.0195,zz,.067,.006,.021,cold,.00161,.00041,2)
 a.box(xx-.0182,-.02261,zz,.048,.001,.0166,black)
 for sd in sides:a.box(xx-.0182,-.0233,zz+sd*.00773,.049,.0015,.00128,iron)
 for i in range(11):
  a.box(xx-.0391+i*.00418,-.02351,zz,.00114,.0027,.0154,lap)
 a.cyl(xx+.016,-.0233,zz,.00333,.018,blued,'z',28,.00041)
 a.plate(xx+.0291,-.0213,zz,.0148,.009,.0162,grab if (j+k+l)%6==2 else key,.00181,.00059,3)
 for sd in sides:a.plate(xx+.0291,-.02587,zz+sd*.002,.009,.0009,.00084,blued,.00033,.000129,2)
 for sd in sides:a.plate(xx+.0434,-.0188,zz+sd*.0036,.004,.0024,.0028,activity() if sd==1 else rub,.00111,.00028,2)
 a.box(xx+.0092,-.023,zz,.007,.00168,.0167,iron)
 mark(a,'%02d'%(4*k+l+1),xx+.0092,-.02389,zz,.00313,label)
def power(a,x,k,j,activity):
 # Bolted rectifier with slotted hood, current sense and pull.
 a.plate(x,-.0127,0,.079,.013,.104,iron,.0032,.00068,3)
 a.plate(x,-.0192,.014,.073,.003,.061,blued,.0023,.00051)
 a.box(x,-.021,.014,.066,.0009,.053,black)
 for u in range(13):
  xx=x+.0052*(u-6);a.box(xx,-.02237,.014,.00154,.0033,.054,cold)
 for u in range(7):a.box(x,-.02286,.014+(u-3)*.00741,.065,.0041,.00148,blued,(.52,0,0))
 for sd in sides:
  a.plate(x+sd*.0352,-.024,0,.0027,.011,.076,inox,.00075,.0003,2)
  a.cyl(x+sd*.02542,-.023,-.0403,.00247,.009,al,'y',12,.00042)
  a.screw(x+sd*.02791,-.01931,.048,.00246,al,key,n=12,phase=k*.58)
 a.plate(x,-.0286,-.0403,.054,.004,.0054,inox,.00167,.00041)
 a.plate(x-.013,-.01986,-.0234,.038,.0024,.0132,label,.00134,.00042)
 mark(a,'DC / '+str(k+1),x-.013,-.02114,-.0234,.00434,ink)
 a.cyl(x+.0134,-.0204,-.0234,.0041,.0033,nick,'y',16,.00053)
 a.cyl(x+.0134,-.02214,-.0234,.00243,.00057,activity(),'y',12,.00013)
 a.cyl(x+.026,-.0208,-.0234,.0066,.00454,tin,'y',18,.00055)
 a.box(x+.026,-.02316,-.0234,.009,.00061,.00141,black,(0,.17+j*.481,0))
def monitor(a,j):
 a.plate(-.092,-.011,0,.166,.014,.098,lap,.0027,.00058,3)
 a.plate(-.091,-.01841,.008,.153,.0033,.064,cold,.0025,.00071,3)
 a.plate(-.091,-.0201,.008,.143,.0016,.055,smoke,.0021,.00053,3)
 for i in range(11):
  n=((i*7+21*j)%11)
  a.box(-.116+.007*i,-.02112,-.001+n*.00096,.0047,.00081,.007+n*.00192,glints[2 if i!=9 else 3])
 mark(a,'%.1f'%(22.7+j*.62),-.145,-.02117,.011,.0098,live)
 mark(a,'MAX   /   INLET',-.119,-.02118,.028,.00391,label)
 for i in range(4):
  a.cyl(-.146+i*.0228,-.02013,-.033,.0061,.0045,key,'y',20,.00063)
  if i<3:mark(a,['<','>','+'][i],-.146+i*.0228,-.02246,-.033,.0041,ivory)
  else:a.plate(-.146+i*.0228,-.02246,-.033,.00392,.00014,.00067,ivory,.00021,.000039,2)
 a.plate(-.039,-.019,-.033,.041,.0024,.012,iron,.002,.0004)
 for i in range(3):a.cyl(-.05+.011*i,-.0205,-.033,.00131,.0019,glints[(2+i+j)%5],'y',14)
 for k in sides:a.screw(-.014,-.01815,k*.04,.00361,al,black,phase=j*.361)
 grate(a,.114,-.015,0,.226,.101,33,14,cold)
 for k in range(7):a.box(.112,-.021,-.041+k*.013,.214,.018,.003,lap,(-.29,0,0))
def grate(a,x,y,z,w,h,nx,nz,m,rear=.00638):
 depth=-y-rear
 for sd in sides:
  a.box(x+sd*(w-.003)*.5,y+depth*.5,z,.003,depth,h,m)
  a.box(x,y+depth*.5,z+sd*(h-.003)*.5,w-.006,depth,.003,m)
 screen(a,x,y,z,w-.006,h-.006,nx,nz,m)
