"""Service hardware for the common 3U pan, in metres."""
from finishes import *
satin=mat('02  |  Bead and satin   •   drawer pulls',(.378,.398,.417),.352,.94,.112,stock='machineSatin',span=.109,bump=.000026,amp=.088,polish=.069,anis=.286,variation=.046,fine=True)
chrome=mat('02  |  Blasted stainless   •   pawls',(.302,.336,.354),.398,.891,.067,stock='aluminum',span=.118,bump=.000018,amp=.119,polish=.071,anis=.177,variation=.082,fine=True)
powder=mat('03  |  Powder   •   light traps',(.04,.052,.062),.387,.416,.065,stock='powder',span=.078,bump=.000028,amp=.126,polish=.092,variation=.038)
def pull(a,x):
 # One-piece return bend. Planar tangent solution avoids an abrupt rotation of a ring at the bends.
 for side in sides:
  z=side*.019
  a.profile((x,-.02132,z),[(0,.00521),(.00076,.00521),(.00112,.00494),(.00132,.00441),(.00174,.00441),(.00189,.00408)],chrome,'y',32)
 trace=[(-.02267,-.019,0.)]
 r=.0072;t=.0118;back=-.0238
 for i in range(11):
  phi=i*pi/20
  trace.append((back-r*sin(phi),-t-r*cos(phi),phi))
 for i in range(11):
  phi=pi*.5+i*pi/20
  trace.append((back-r*sin(phi),t-r*cos(phi),phi))
 trace.append((-.02267,.019,pi))
 n=28;idx=len(a.V);g=.00352
 for h,(y,z,t) in enumerate(trace):
  for j in range(n):
   u=2*pi*j/n
   a.V.append((x+g*cos(u),y+g*sin(u)*sin(t),z+g*sin(u)*cos(t)))
  if h:
   p=idx+(h-1)*n
   for j in range(n):
    i=p+j;l=p+(j+1)%n
    a.face((i,l,l+n,i+n),satin,smooth=True)
 a.face(tuple(reversed(range(idx,idx+n))),satin);a.face(tuple(range(len(a.V)-n,len(a.V))),satin)
def pilot(a,x,y,z,m):
 # Shallow crown, spun escutcheon, light seal and individual tinted lens.
 a.profile((x,y,z),[(0,.00891),(.00033,.00945),(.00114,.00945),(.00166,.00919),(.00194,.00866),(.00194,.00779),(.00157,.0072)],satin,'y',40,head=ink)
 a.profile((x,y,z),[(.00153,.00789),(.00241,.00789),(.00268,.00736),(.00275,.00671),(.00275,.00534),(.00253,.0049)],powder,'y',40,head=black)
 a.profile((x,y,z),[(.00246,.00461),(.00341,.00461),(.00371,.00452),(.00398,.00431),(.00419,.00394),(.00441,.0034),(.00459,.00221),(.00464,.00111)],m,'y',40)
def pawl(a,x):
 # Pressed release key inside the thumb lever. Recessed index and two ribs for grip.
 a.plate(x,-.02191,-.0146,.01551,.00462,.03806,powder,.00153,.00046,3)
 a.plate(x,-.02457,-.02621,.01419,.00158,.01031,black,.00152,.00019,3)
 a.plate(x,-.02561,-.02606,.01259,.002013,.00872,chrome,.00101,.000417,3)
 for i in (-1,0,1):a.plate(x,-.026656,-.02603+.00168*i,.00869,.00051,.000786,powder,.000328,.000116,2)
 for side in sides:a.cyl(x+side*.00844,-.02253,-.001,.00219,.00166,chrome,'x',24,.00032)
def harness(a,x,j,k,flank,m):
 # Two guides establish a fixed pitch. Leave a little play in the clipped run
 # between them. Each boot is seated in the lower or upper frame return.
 p=.87*j+.57*k+.411*flank
 def centre(t):
  return x+.00019*sin(8.246*t+p),-.02765-.00144*sin(8.33*t+p)-.00121*(1.-cos(5.812*t+.37*p))
 g=.00471;n=28;b=len(a.V);length=2.382;start=.168
 for i in range(42):
  t=i/41.;x1,y1=centre(t)
  for l in range(n):
   q=l*2*pi/n
   a.V.append((x1+g*cos(q),y1+g*sin(q),start+t*length))
  if i:
   u=b+n*(i-1)
   for j1 in range(n):
    i1=u+j1;i2=u+(j1+1)%n
    a.face((i1,i2,i2+n,i1+n),m,smooth=True)
 a.face(tuple(reversed(range(b,b+n))),m);a.face(tuple(range(len(a.V)-n,len(a.V))),m)
 # Paired collars identify the run where it emerges from each plenum.
 for tag in [.018,.95]:
  x1,y1=centre(tag)
  a.cyl(x1,y1,start+length*tag,.005079,.01451,rub,'z',28,.00038)
  a.cyl(x1,y1,start+length*tag+.00234,.005189,.00356,[label,sand,iron,coral,amber][j],'z',28,.00018)


def upright(a,side,pitch):
 # True punched auxiliary rail with a square 9.5 mm throat and burnished edge.
 # The original 18-slot bank pitch controls centres. Three holes per nominal U.
 from cardcage import mark
 pos={};unit=pitch/3
 def pt(x,y,z):
  k=tuple(round(v,9) for v in (x,y,z))
  if k not in pos:pos[k]=len(a.V);a.V.append(k)
  return pos[k]
 x=.279*side;center=x-.00343*side
 stems=[.238+pitch*i+du*unit+dh*unit*.35714286 for i in range(18) for du in (-1,0,1) for dh in (-1,0,1)]
 for i,z in enumerate(stems):
  bottom=(stems[i-1]+z)*.5 if i else .166
  top=(stems[i+1]+z)*.5 if i+1<len(stems) else 2.535
  rings=[[] for j in range(6)]
  for u,v in ((-1,-1),(-.756,-1),(.756,-1),(1,-1),(1,-.756),(1,.756),(1,1),(.756,1),(-.756,1),(-1,1),(-1,.756),(-1,-.756)):
   X=x+u*.0175;Y=(top+bottom)*.5+v*(top-bottom)*.5
   rings[0].append(pt(X,-.00950,Y))
   rings[5].append(pt(X,-.00679,Y))
   for j,(r,d) in enumerate([(.00507,-.0095),(.00475,-.00918),(.00475,-.00708),(.00504,-.00679)],1):
    c=r*(.943 if abs(u*v)>.83 else 1.)
    rings[j].append(pt(center+c*u,d,z+c*v))
  for j in range(12):
   k=(j+1)%12
   for l,m in enumerate((iron,powder,lap,powder,iron)):
    u,v=rings[l:l+2]
    a.face((u[j],u[k],v[k],v[j]),m)
   if j in (3,4,5,9,10,11) or i==0 and j<3 or i==len(stems)-1 and 6<=j<9:
    u,v=rings[0],rings[5];a.face((u[k],u[j],v[j],v[k]),iron)
  if i%3==1:
   tag=x+.01016*side
   a.plate(tag,-.009597,z,.01089,.00023,.00784,powder,.00073,.000039,2)
   mark(a,'%02d'%(i//3+1),tag,-.009728,z,.003741,label)
   if i%9==4:a.box(tag,-.009583,z-.00627,.00981,.000176,.000683,label)
 # The channel back is set away from the holes. Integrated webs meet the
 # bearer at y=32.5 mm and return towards the tray screws behind the rack ears.
 for sg in sides:
  a.plate(x+sg*.0162,-.00679+.019671,1.3505,.0026,.0394,2.369,iron,.000885,.00029,2,'x')
 a.plate(x,.03155,1.3505,.0347,.00211,2.366,black,.00094,.00032,2)
 for z in (.181,2.505):a.plate(x,.0097,z,.0311,.0339,.0024,iron,.0012,.00039,3,'z')
 for j in range(18):
  for sg in sides:
   z=.238+j*pitch+.045*sg
   a.plate(.2531*side,.00854,z,.0202,.00824,.02033,iron,.00224,.00058,3)
   a.cyl(.247*side,.01374,z,.0059,.0034,satin,'y',6,.00052,phase=.436*j)
def side_vent(a,side):
 from plenum import screen
 x=.34*side
 # Separate light trap behind a punched folded return.
 a.plate(x,.0371,1.362,.0793,.031,2.371,black,.007,.0016,3)
 for sg in sides:
  a.plate(x+sg*.0393,.01174,1.362,.0042,.0261,2.371,powder,.00123,.00069,2,'x')
 screen(a,x,-.00146,1.362,.07494,2.368,7,222,iron,thickness=.00226,ratio=.367)
def toe(a):
 from plenum import screen
 a.plate(0,-.0167,.0935,.603,.033,.033,black,.005,.001,3)
 for sg in sides:
  a.plate(sg*.299,-.0394,.0935,.004,.0182,.034,iron,.00088,.00048,3,'x')
  a.plate(0,-.0394,.0935+sg*.01491,.598,.0181,.0047,iron,.00133,.00042,3,'z')
 screen(a,0,-.04837,.0935,.595,.026,91,4,iron,thickness=.0018,ratio=.371)

