"""Insulator stacks, service taps, cable shoes and weather covers in the original primary yard."""
from weatherkit import *
from parts import locate
from cardcage import mark
import forging
china=mat('14  |  Power   •   feldspar glaze',(.401,.464,.464),.236,.021,.389,stock='frost',span=.452,bump=.000031,amp=.168,polish=.091,ior=1.531,variation=.048)
clay=mat('14  |  Power   •   fired porcelain',(.214,.252,.264),.346,.013,.212,stock='frost',span=.291,bump=.000043,amp=.192,polish=.114,variation=.044)
crown=mat('14  |  Power   •   cast head',(.296,.321,.344),.446,.811,.091,stock='aluminum',span=.524,bump=.000094,amp=.341,polish=.159,variation=.119)
iron1=forging.forge
a0='Primary feed · suspended conductors · '
def sheds(a,x,y,z,steps,spacing,core,aura,mt,wall,n=42,ax='z'):
 # True petticoats with recessed undersides, drip noses and a continuous glazed core.
 rings=[(-.32*spacing,core*.923),(-.271*spacing,core)]
 for i in range(steps):
  r=core+(aura-core)*(1 if i%2==0 else .691)
  for dr,dz in [(0.,-.21),(.062,-.139),(.163,-.142),(.276,-.233),(.36,-.232),(.438,-.137),(.627,-.154),(.761,-.244),(.908,-.281),(.976,-.256),(1,-.191),(.974,-.156),(.716,-.041),(.247,.085),(.121,.142),(.017,.217),(0.,.291)]:
   rings.append(((i+dz)*spacing,core+dr*(r-core),wall if -.143>=dz and dr<.813 else mt))
 rings.extend([((steps-.325)*spacing,core),((steps-.25)*spacing,core*.933)])
 a.profile((x,y,z),rings,mt,ax,n)
def terminal(a,x,y,z,sz,orient=0):
 # Cast cap and two-piece pressure shoe on the cable. Positive Z faces the riser.
 r=sz
 a.profile((x,y,z),[(0,r*.83),(.028*r,r*.95),(.094*r,r),(.18*r,r),(.21*r,.91*r),(.28*r,.936*r),(.82*r,.936*r),(.88*r,.991*r),(.97*r,.991*r),(1.11*r,.764*r),(1.19*r,.578*r),(1.22*r,.483*r)],crown,n=40)
 a.cyl(x,y,z+r*.211,r*.939,r*.054,rub,n=40,ch=.0012)
 a.cyl(x,y,z+1.236*r,r*.59,.122*r,nick,n=36,ch=.0023)
 a.cyl(x,y,z+1.346*r,.578*r,.13*r,crown,n=36,ch=.0019)
 # Compression boss, paired bolt lugs, nuts and lock washers.
 for i in sides:
  a.plate(x,y+.266*r*i,z+1.587*r,1.424*r,.484*r,.427*r,iron1,.105*r,.037*r,4)
  a.cyl(x+.532*r*i,y-.56*r,z+1.584*r,.123*r,.134*r,tin,'y',6,.0012,phase=i*.371+.213*orient)
  a.cyl(x+.532*r*i,y+.562*r,z+1.584*r,.117*r,.133*r,iron,'y',6,.0017,phase=.359*orient)
  a.cyl(x+.532*r*i,y+.651*r,z+1.584*r,.068*r,.107*r,zn,'y',28,.001)
  a.cyl(x+.532*r*i,y-.512*r,z+1.584*r,.158*r,.049*r,nick,'y',28,.001)
def tank(c,idx):
 a=Batch();q=Batch();p=Batch();k=Batch()
 # Independent flanges. Rain shields and the three mounting lead seals clear the access lid.
 for l,x in enumerate([-.93,0,.93]):
  y=-.595
  a.profile((x,y,0),[(3.14,.139),(3.148,.166),(3.155,.166),(3.158,.157)],rub,n=52)
  a.profile((x,y,0),[(3.157,.158),(3.16,.166),(3.205,.166),(3.209,.16),(3.209,.114),(3.222,.11),(3.238,.103),(3.266,.103),(3.27,.097)],iron1,n=56)
  a.profile((x,y,0),[(3.246,.089),(3.262,.092),(3.281,.091),(3.285,.088),(3.301,.087)],china,n=48)
  for m in range(8):
   ang=.25*pi*m+.125*pi
   xx=x+.139*cos(ang);yy=y+.139*sin(ang)
   a.cyl(xx,yy,3.211,.019,.005,nick,n=28,ch=.0008)
   a.cyl(xx,yy,3.224,.0159,.022,tin,n=6,ch=.0015,phase=m*.63)
   a.cyl(xx,yy,3.237,.0089,.007,zn,n=24,ch=.0012)
  # Three small rain sheds over the test flange, body union, eleven large insulating sheds.
  sheds(p,x,y,3.293,3,.089,.081,.132,china,clay,40)
  a.profile((x,y,0),[(3.525,.087),(3.538,.095),(3.552,.096),(3.559,.086),(3.576,.087),(3.579,.099),(3.602,.099),(3.613,.084),(3.637,.082)],iron1,n=46)
  a.cyl(x,y,3.569,.0899,.017,key,n=40,ch=.002)
  a.cyl(x,y,3.589,.0996,.009,[red,amber,cyan][l],n=42,ch=.0014)
  a.cyl(x,y,3.637,.082,.081,china,n=44,ch=.002)
  sheds(p,x,y,3.698,11,.095,.081,.16,china,clay,64)
  a.cyl(x,y,4.709,.086,.046,nick,n=48,ch=.004)
  terminal(a,x,y,4.716,.112,l+idx)
  # Labelling pad and lightning test tap on the flange face.
  a.cyl(x,y-.105,3.231,.024,.049,crown,'y',36,.0019)
  a.cyl(x,y-.129,3.231,.022,.016,brass,'y',6,.0021)
  a.cyl(x,y-.147,3.231,.017,.026,iron,'y',24,.0019)
  a.cyl(x,y-.164,3.231,.012,.017,zn,'y',16,.0021)
  a.plate(x,y+.158,3.184,.115,.017,.036,iron,.005,.0012,5)
  a.plate(x,y+.169,3.184,.108,.008,.03,tin,.005,.0013,5)
  mark(k,'HV  %d   /   '%(1+idx)+'ABC'[l],x,y+.173043,3.184,.011,ink,sg=1)
 # Pressure relief housing fixed to tank roof with a bolted cover and inspection cap.
 a.profile((0,0,0),[(3.146,.369),(3.15,.395),(3.166,.395),(3.173,.358),(3.179,.358),(3.186,.341),(3.396,.341),(3.401,.355),(3.401,.389),(3.425,.389)],iron1,n=72)
 a.cyl(0,0,3.431,.385,.014,rub,n=68,ch=.002)
 a.profile((0,0,0),[(3.437,.392),(3.441,.398),(3.471,.398),(3.478,.387),(3.478,.338),(3.489,.329),(3.498,.295),(3.499,.22)],crown,n=80)
 for m in range(14):
  phi=pi*m/7;xx=.369*cos(phi);yy=.369*sin(phi)
  for z in (3.173,3.484):
   a.cyl(xx,yy,z,.018,.006,zn,n=24,ch=.001)
   a.cyl(xx,yy,z+.011,.015,.02,iron,n=6,ch=.0014,phase=phi*.538)
   a.cyl(xx,yy,z+.023,.0088,.008,tin,n=24,ch=.001)
 a.cyl(0,0,3.512,.126,.044,iron1,n=48,ch=.006)
 a.profile((0,0,0),[(3.529,.11),(3.545,.116),(3.552,.123),(3.566,.124),(3.577,.116),(3.599,.032)],crown,n=52)
 a.cyl(0,0,3.605,.018,.022,tin,n=6,ch=.0021)
 for i in sides:
  a.cyl(i*.241,0,3.518,.026,.083,crown,n=36,ch=.0034)
  a.cyl(i*.241,0,3.557,.033,.016,tin,n=6,ch=.002,phase=.443*i)
 return a,p,k
def build(c):
 get=lambda k:D.objects[a0+k]
 # Preserve the porcelain dial backs in the same source mesh. Replace only the angular insulators.
 rm=locate(get('porcelain'),lambda p,d,v:p[2]>3.62)
 assert rm>2000,rm
 locate(get('iron'),lambda p,d,v:abs(p[1]-2.225)<.0004 and 5.112<p[2]<5.39 or abs(p[1]-2.82)<.0007 and 3.391<p[2]<3.964 and .813<d[0]<.94)
 locate(get('steel'),lambda p,d,v:p[2]>10.5 and d[2]>.49 and d[2]<.537)
 a=Batch();p=Batch();b1=Batch()
 for j in range(3):
  pivot=pack(c,'Utility   /   T%02d   /   HV'%(j+1),(23.9+j*4.2,2.82,.37))
  shape,por,i=tank(c,j)
  for typ,q in [('Castings',shape),('Weather sheds',por),('Labels',i)]:q.emit(c,'Bushing   /   '+typ,parent=pivot,old=get('alum') if j==0 and typ=='Castings' else get('black') if j==0 and typ=='Weather sheds' else None)
 for j,(px,py,top) in enumerate([(23.84,7.69,13.871),(29.55,-14.05,14.42),(36.58,-37.43,14.903)]):
  for h in (top-.89,top-2.365):
   for l,v in enumerate((-1.96,-.84,.84,1.96)):
    x=px+.963*v;y=py+.271*v
    a.profile((x,y,h),[(.078,.042),(.099,.061),(.106,.069),(.118,.069),(.126,.057),(.145,.049)],crown,n=36)
    a.cyl(x,y,h-.117,.051,.026,nick,n=6,ch=.0033)
    a.cyl(x,y,h-.139,.029,.025,iron1,n=28,ch=.0028)
    sheds(p,x,y,h+.163,4,.079,.053,.119,china,clay,40)
    a.cyl(x,y,h+.456,.062,.04,crown,n=34,ch=.0025)
    a.cyl(x,y,h+.487,.048,.043,zn,n=32,ch=.0016)
    # Broad clamp pads on top of the cross arm, cap bolts either side of the neutral.
    for sg in sides:
     z=h+.522+.024*sg
     a.plate(x,y,z,.136,.106,.028,nick if sg<0 else crown,.018,.004,7,'z',rot=axis(.274))
     b1.cyl(x+.046*sg,y+.0129*sg,h+.521,.00785,.101,inox,n=18,ch=.00064)
     b1.cyl(x+.046*sg,y+.0129*sg,h+.477,.0138,.014,iron,n=6,ch=.0013)
     b1.cyl(x+.046*sg,y+.0129*sg,h+.5603,.0152,.0026,tin,n=18,ch=.00046)
     b1.cyl(x+.046*sg,y+.0129*sg,h+.567,.014,.019,iron,n=6,ch=.0014)
     b1.cyl(x+.046*sg,y+.0129*sg,h+.577,.008,.009,zn,n=18,ch=.0011)
  a.cyl(px,py,top+.018,.148,.055,crown,n=36,ch=.009)
  for k in (1.139,top-1.071,top-2.541):
   a.cyl(px,py,k,.313 if k<2. else .177,.079,nick,n=36,ch=.007)
 # Smooth the round electrical bus and keep the assigned spline radii.
 for o in list(s.objects):
  if o.type=='CURVE' and o.name.startswith(a0):o.data.bevel_resolution=max(o.data.bevel_resolution,4)
 plates(c,None,'Line side',[('Hot-dip fittings',a,0),('Porcelain',p,0),('Jamb nuts',b1,0)])

