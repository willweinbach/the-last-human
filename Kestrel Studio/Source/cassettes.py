from finishes import *
import rackback,cardcage,plenum,trayfit,microdrive
# Physical linked rack inserts. 3U nominal. x runs left-right; the open side faces negative y.
styles=['Nearline','Hot swap','Fibre','Spine','GPU','Rectifier','Service','Air handler']
pitch=.1297
def module(kind,j):
 a=Batch()
 run=random.Random(104+kind*31+j*128)
 def activity():return run.choices([glints[4],glints[1],glints[2],glints[0],glints[3],key],weights=[19,24,11,4 if j==2 else 1,7,34])[0]
 # main tray, formed rack ears, recessed fasteners
 a.forming=3
 a.plate(0,.4185,0,.487,.841,.126,plenum.skirt if kind!=6 else cold,.003,.00071,6)
 a.forming=0
 service_skin(a,kind,j)
 a.forming=4
 for side in sides:
  a.plate(.247*side,-.004,0,.023,.017,.122,cold,.003,.0007,9)
  for z in [-.045,.045]:
   microdrive.captive(a,.247*side,-.01255,z,.00585,trayfit.satin,.76*j+9.32*z+.667*kind+side*1.173)
  a.plate(.247*side,-.017,0,.012,.009,.051,iron,.003,.0006,8)
  trayfit.pull(a,.247*side)
 # top and bottom folded flange, receiving slot
 a.box(0,-.004,0,.469,.005,.117,black)
 for z in [-.057,.057]:a.box(0,-.007,z,.471,.005,.0022,lap)
 # Status cage; reset, port label and activity light
 a.plate(-.207,-.009,0,.046,.011,.106,lap,.004,.00061,10)
 trayfit.pilot(a,-.208,-.01449,.031,glints[[1,4,0,2,4,1][j]])
 for sd in sides:cardcage.jack(a,-.207+sd*.008,-.01436,-.002)
 a.plate(-.207,-.01573,-.028,.034,.00254,.011,label,.00067,.000169,4)
 cardcage.strip(a,'F%d%d'%(kind+1,j+1),-.207,-.017,-.028,.034,.00789,-1)
 microdrive.indicators(a,-.207,-.01444,-.043,[glints[(j+2+k)%5] if k<2 else black for k in range(4)])
 a.forming=0
 # Removable assemblies and their separate sliding catches.
 if kind==0:cardcage.media(a,j,activity)
 elif kind==1:
  for k in range(4):
   for l in range(4):
    xx=-.126+k*.102;zz=-.0384+l*.0256
    plenum.hot(a,k,l,xx,zz,j,activity)
 elif kind==2:cardcage.patch(a,j,activity)
 elif kind==3:cardcage.routing(a,j,activity)
 elif kind==4:
  for k in range(4):plenum.fan(a,-.126+k*.102,k,j)
 elif kind==5:
  for k in range(5):plenum.power(a,-.137+k*.0812,k,j,activity)
 elif kind==6:plenum.monitor(a,j)
 else:
  plenum.grate(a,.026,-.0185,0,.406,.104,59,15,lap)
  for k in range(9):a.box(-.166+.048*k,-.021,0,.005,.009,.101,cold)
  a.box(.027,-.021,-.001,.403,.008,.004,iron)
 return a.make('Shelf  /  '+styles[kind]+'   •   '+str(j+1))
def carcass():
 a=Batch()
 rackback.frame(a)
 # shell base shoes and levelling collars
 a.plate(0,.519,.092,.858,1.111,.109,iron,.007,.0025)
 a.plate(0,.512,2.635,.87,1.128,.127,cold,.014,.003)
 a.plate(0,.539,2.707,.866,1.10,.021,iron,.009,.002)
 for xx in [-.349,.349]:
  for yy in [.077,1.004]:
   a.cyl(xx,yy,.006,.044,.012,rub,'z',28,.0015)
   a.cyl(xx,yy,.025,.026,.0275,al,'z',24,.002)
   a.cyl(xx,yy,.019,.029,.013,tin,'z',6,.001)
 for side in sides:
  # side skins and stamped edge folds, kick pad
  a.plate(.433*side,.562,1.412,.011,1.045,2.518,cold,.012,.002,3,'x')
  a.plate(.410*side,.02,1.416,.055,.12,2.524,cold,.009,.002)
  a.plate(.425*side,-.043,1.394,.008,.009,2.443,trayfit.satin,.00106,.00081,3)
  trayfit.upright(a,side,pitch)
  trayfit.side_vent(a,side)
  a.cyl(.383*side,-.005,1.362,.008,2.437,trayfit.satin,'z',32)
  for j in range(18):
   z=.238+j*pitch
   a.plate(.338*side,-.00831,z,.075,.0197,.004,cold,.00094,.00061,3)
  for h in [.2,.955,1.744,2.441]:
   microdrive.captive(a,.412*side,-.04,h,.007,trayfit.satin,2*h+side*3.761)
   a.cyl(.411*side,-.046,h+.068,.009,.07,iron,'z',18,.0009)
  # Captive C sections around the small loom
  for j in range(5):
   h=.376+j*.461
   a.plate(.329*side,-.061,h,.091,.016,.022,iron,.004,.001,2)
   a.plate(.368*side,-.034,h,.012,.046,.023,iron,.00247,.00066,3,'x')
   a.plate(.29*side,-.031,h,.012,.046,.022,iron,.00247,.00066,3,'x')
   a.screw(.341*side,-.069,h,.0043,tin,black)
 for z in [.141,2.519]:a.plate(0,.009,z,.781,.093,.061,cold,.005,.002)
 trayfit.toe(a)
 a.plate(0,-.039,2.604,.785,.052,.135,cold,.008,.002)
 a.plate(0,-.07,2.606,.192,.014,.098,iron,.005,.0015)
 a.plate(0,-.078,2.606,.157,.006,.088,black,.004,.001)
 for side in sides:
  a.screw(.088*side,-.077,2.609,.005,tin,black)
  for xx in [-.34,.34]:
   a.screw(xx,-.066,2.649,.0063,tin,black,phase=.87)
   a.screw(xx,-.066,2.56,.0063,tin,black,phase=.133)
 plenum.grate(a,.202,-.074,2.601,.179,.043,35,8,iron,.0649)
 a.plate(-.209,-.069,2.601,.172,.017,.044,black,.003,.001)
 a.plate(-.219,-.079,2.602,.123,.007,.019,smoke,.004,.001)
 return a.make('Cabinet  /  full carcass, levellers, 54U rails and dual vertical bus')
def cables(idx,side,c,anchor,original,sockets,palette,arr):
 # Patch panel terminations target the bottom bank of each fitted pair.
 row1,row2=arr
 count=3+int(idx%7==0)
 curves=[];p=Batch();rng=random.Random(170*side+idx);tint=palette
 def terminator(x,z,i):
  p.forming=4
  # Duplex moulding includes a sprung bail over two keyed ferrule housings.
  for n in sides:
   p.plate(x+n*.005776,-.0266,z-.00052,.00924,.00852,.01083,lap,.0013,.000429,6)
   p.plate(x+n*.005776,-.0294,z+.00558,.00554,.01046,.00152,trayfit.satin,.000513,.00034,5,rot=Euler((-.123,0.,0.)).to_matrix())
  p.plate(x,-.033,z,.021,.0096,.014,iron,.002,.00055,6)
  p.plate(x,-.041,z,.016,.017,.012,trayfit.chrome,.002,.00042,6)
  p.plate(x,-.057,z,.015,.031,.014,tint,.003,.0007,8)
  p.plate(x,-.055,z+.007,.009,.021,.004,lap,.00142,.000618,4)
  for k in range(5):
   p.plate(x,-.0501-.00261*k,z+.00901,.0081,.00126,.00079,trayfit.powder,.00039,.000246,4)
   for sd in sides:p.plate(x+.00751*sd,-.05324-.00261*k,z,.00051,.00112,.00872,tint,.000449,.00017,4,'x')
  ring=[(.0717,.00619)]
  for j in range(4):
   for t,f in [(-.461,.844),(-.351,.934),(-.227,.993),(-.111,1.),(.173,1.),(.241,.984),(.318,.911),(.391,.854)]:
    ring.append((.0736+(j+t)*.0037,(.007-.00061*j)*f))
  ring+=[(.08644,.00451),(.08678,.00442),(.08867,.00442),(.0894,.00407)]
  p.profile((x,0,z),ring,tint,'y',36)
  p.cyl(x,-.08917,z,.00416,.00387,wire if i%4==3 else tint,'y',36,.00022)
  p.forming=0
 for j in range(count):
  x1=-.162+.0341*(j+(idx%3));x2=-.162+.0341*(j+(6+idx%2))
  z1=.238+pitch*row1-.026;z2=.238+pitch*row2+.026
  terminator(x1,z1,j);terminator(x2,z2,j)
  low=z2-.071-.015*j-rng.uniform(.004,.032);h=.182+rng.uniform(.009,.023)+j*.018
  mid=(x2-.063-j*.005,-h+.011,low)
  path=bez((x1,-.088,z1),(x1,-h*1.53,z1),(x1+.004,-h*1.39,low),mid,26)
  path+=bez(mid,(x2+.039-j*.005,-.136,low),(x2,-.176,z2),(x2,-.089,z2),21)[1:]
  curves.append(path)
  for t in [2,3]:
   a=path[t];b=path[t+1];p.rod(a,b,.00489,ivory if t==2 else ink,28)
 loom(c,'Patch leads',curves,tint,.0039,parent=anchor,old=original,res=4)
 p.emit(c,'Screened boots and bend limiters  /  '+anchor.name,parent=anchor)
def build(c,old,lamps):
 import steelmesh
 steelmesh.rowlight(col("18    Inspection light   /   return side",c),lamps)
 grille=steelmesh.die();door=rackback.gate();banks=[rackback.feed(i) for i in range(6)]
 frame=carcass();rackcache={};routecache={};rng=random.Random(232)
 for side in sides:
  bank=col('12    West row' if side<0 else '13    East row',c)
  chassisname='Racks   /   '+('West' if side<0 else 'East')
  row=old[chassisname];move(bank,row);w=Batch()
  # Ducted side channels behind all insert trays
  for index in range(24):
   code=('W' if side<0 else 'E')+'%02d'%(index+1)
   y=-5.119+index*.882;p=(side*1.486,y,0)
   ang=-side*pi*.5
   c2=col('Cabinet  |  '+code,bank)
   anchor=link(c2,code+'  /  pedestal',frame,p,ang);anchor['serial']='K07-'+code;anchor['module_count']=18
   rackback.bind(c2,code,anchor,grille,door)
   num=old['%02d'%(index+1)+('.001' if side>0 else '')];move(c2,num);num.parent=anchor;num.location=(0,-.0812,2.606);num.rotation_euler=(pi/2,0,0)
   d=num.data;d.font=font(0);d.size=.092;d.extrude=.0001;d.materials.clear();d.materials.append(ivory)
   lettering(c2,code[0]+'   /   N07',(-.213,-.0781,2.631),.014,ivory,1,parent=anchor,spacing=1.2)
   lettering(c2,'KS-0'+str((index+2)%4+1)+'    '+str(rng.randint(46002,99874)),(.201,-.0673,2.641),.0128,ivory,1,parent=anchor)
   alarmed=index%5==1
   ar=(12+(index//3)%3,9-(index//2)%3)
   for k in range(18):
    z=.238+pitch*k
    kind=(2 if k in ar else 5 if k==0 or (k==1 and index%4==1) else 4 if k==17 else 6 if k==14 and k not in ar else 3 if k==15 else 7 if (k+index)%8==0 else rng.choice([0,0,0,1,1,3,4]) if index%3==1 else (index+k//3)%2)
    j=rng.randrange(6)
    if (kind,j) not in rackcache:rackcache[kind,j]=module(kind,j)
    module_root=link(c2,code+'   /   U%02d   ·   '%(1+3*k)+styles[kind],rackcache[kind,j],(0,0,z),0,anchor)
    link(c2,code+'   /   A + B     U%02d'%(1+3*k),banks[j],parent=module_root)
   cardcage.leads(c2,anchor,index,side,ar)
   v=Batch();v.forming=4
   v.plate(-.219,-.084,2.602,.104,.003,.008,alarm if alarmed else glints[2 if index%4 else 1],.002,.0004,2)
   # Slim etched tag, zebra and thin warning colour
   for rail in [.303,.373]:v.plate(rail,-.02017,2.397,.00577,.0401,.039,iron,.002,.00063,3,'x')
   v.plate( .339,-.04773,2.397,.077,.016,.052,cold,.006,.0009,12)
   v.plate(.339,-.057528,2.397,.0695,.00418,.0444,trayfit.powder,.00329,.000731,10)
   v.plate(.339,-.059899,2.397,.068,.000662,.043,label,.003,.000161,12)
   # Keep the previous cable colour sequence across all 48 bays.
   for _ in range(22):rng.randrange(3)
   cardcage.strip(v,'K07'+code,.339,-.06023,2.3906,.066,.016,-1)
   cardcage.mark(v,'K07   /   '+code,.338,-.060264,2.40427,.00574,ink)
   v.plate(.339,-.060245,2.41191,.058,.000058,.00332,amber,.0006,.000014,7)
   v.forming=0
   for flank in sides:
    for j in range(5):
     x=.312+.011*j
     trayfit.harness(v,flank*x,j,index,flank,rng.choice([wire,wire,wire,cyan,coral,sand]) if index%4!=3 else wire)
    if flank>0:continue
    if alarmed:
     v.plate(-.402,-.047,1.356,.024,.019,2.255,iron,.006,.001)
     for j in range(9):v.plate(-.402,-.058,.368+.247*j,.011,.006,.244,alarm,.003,.0006,2)
     # Original 10 rack-side lamps move onto the ten integrated diffusers.
     ry=y+side*.402
     lamp(lamps,code+'    /    error bar',(side*1.413,ry,1.356),(side*1.02,ry,1.356),8.8+(index%4)*.43,(1,.033,.013),.019,2.195,old['Practical.%03d'%(5+(0 if side<0 else 5)+(index//5))],151)
   v.emit(c2,code+'   /   Loom, inspection seal and annunciator',parent=anchor)
   if index%2==0:
    q=index//2+(0 if side<0 else 12)
    source=old['Patch leads'+('.%03d'%q if q else '')]
    cables(index,side,c2,anchor,source,None,([coral,cyan,sand,coral,wire,cyan] if side==1 else [sand,coral,cyan,wire,coral])[index//2%(6 if side>0 else 5)],ar)
   for j in range(18):
    x=side*(1.486+.431)
    for rail in sides:w.box(x,y+rail*.247,.238+(j-.5)*pitch,.743,.038,.0022,zn)
  row.data=w.make(chassisname+'  /  slide supports')

def service_skin(a,kind,j):
 # The folded cover clips onto the bottom channel with a relief over the return rail.
 # Profile stays below the 3.7 mm inter-tray clearance even at the pan head.
 film=plenum.skirt
 a.plate(0,.417,.06331,.478,.806,.00089,film,.00376,.000316,3,'z')
 for sign in sides:
  a.plate(sign*.2384,.422,.06389,.005,.771,.00069,lap,.0015,.00021,3,'z')
  a.plate(sign*.24379,.417,0,.00121,.772,.025,al,.003,.00039,3,'x')
  for side in sides:
   a.plate(sign*.24383,.409,.0153*side,.00127,.762,.0037,lap,.0014,.00037,3,'x')
   a.plate(sign*.2438,.431,.051*side,.0011,.743,.0082,film,.002,.00037,3,'x')
  for i in range(5):
   yy=.0463+i*.1779
   a.screw(sign*.225,yy,.06371,.00351,nick,key,'z',18,(j+i)*.576)
   a.cyl(sign*.2438,yy,-.031,.0046,.00216,plenum.blued,'x',20,.00057)
   a.box(sign*.24491,yy,-.031,.00037,.00538,.0013,ink,(.932*yy+sign*.323,0,0))
  for h in (.128,.354,.56):
   a.plate(sign*.139,h,.06408,.087,.045,.00088,iron,.011,.00034,3,'z')
   a.plate(sign*.139,h,.06451,.081,.039,.000667,film,.009,.00027,3,'z')
 for n in range(5):
  xx=(n-2)*.083
  a.plate(xx,.693,.06396,.0131,.154,.00079,lap,.005,.00039,3,'z')
  a.plate(xx,.693,.06449,.0101,.148,.00084,film,.005,.00037,3,'z')
 # Peel label, family and hardware revision. The code fields remain editable geometry.
 a.plate(0,.213,.0638,.119,.084,.000226,label,.003,.000082,3,'z')
 start=len(a.V)
 for s1,y,h in [('KS-07   /   '+styles[kind].upper(),.237,.00584),('FRU   %02d00-%02d     REV %02d'%(kind+4,23+3*j,j+1),.19,.00417)]:
  cardcage.mark(a,s1,0,-.063932,y,h,ink)
 a.V[start:]=[(x,z,-y) for x,y,z in a.V[start:]]
 gen=random.Random(947+j*183+kind*133)
 pos=-.049
 while pos<.046:
  w=gen.choice([.00067,.00143,.00196,.00251,.0011])
  a.box(pos+.5*w,.212,.06396,w,.019,.000117,ink)
  pos+=w+gen.choice([.0007,.00152,.0011])

