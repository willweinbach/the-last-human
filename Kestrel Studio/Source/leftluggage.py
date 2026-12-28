"""Intake and staff cabinetry. Register new parts to the original case frames."""
from devicefit import *
from plenum import ring
tumble=mat('25  |  Key fobs   •   tumbled alloy',(.363,.408,.435),.467,.973,.081,stock='aluminum',span=.115,bump=.000056,amp=.214,fine=True)
def holders(a,f,k,x,y,z,tag):
 a.plate(x,y-.00078,z,.109,.00231,.0475,iron,.004,.00048)
 a.plate(x,y-.0023,z,.094,.0014,.036,label,.0018,.00038)
 for sd in sides:
  a.plate(x,y-.0031,z+sd*.019,.103,.0027,.0047,tumble,.0011,.00037)
  f.screw(x+sd*.051,y-.00203,z,.00251,tin,key,phase=x+sd*.483)
 mark(k,tag,x,y-.003097,z,.0151,ink)
def secure(s,reg,lights,batches,C):
 c=col('01.20   |   Checked baggage and lockers',C['lobby'])
 # Clockwise about the surveyed left hinge, including the one open lower compartment.
 bank=pack(c,'Left luggage   /   10 columns',(10.753,-18.688,0),-pi/2)
 for i in range(10):
  u=(i-4.5)*.493
  for j in range(2):
   p=link(c,'Left luggage   /   %02d'%(1+i+10*j),None,(u-.232,-.023,.503+.783*j),-.876 if i==5 and not j else 0,bank)
   a=Batch();f=Batch();k=Batch()
   holders(a,f,k,.153,-.021, .101,'B %02d'%(1+i+10*j))
   # Retain native barrel lock and lock plate. Add the face hardware and drop seam.
   for sd in sides:
    for sign in sides:f.screw(.373+sd*.044,-.032,.019+sign*.068,.0046,tin,key,phase=.341*i+sign,washer=True)
    if sd<0:
     for dz in [-.006,.002,.01]:a.box(.373,-.068414,.067+dz,.072,.0018,.00138,rub)
    for dz in [-.049,.049]:
     f.cyl(0,-.002,.231*sd+dz,.0111,.0061,inox,n=20,ch=.00131)
    # Moulded elastomer ring around the original lock face
   ring(f,.373,-.05822,-.034,.02089,.0014,brass,44,8)
   plates(c,p,'Baggage   /   %02d'%(1+i+10*j),[('Card rail',a,.00023),('Barrel',f,0),('ID',k,0)])
  if i!=5:continue
  # A single microswitched lamp over the hooks and the folded safety vest.
  a=Batch();f=Batch();k=Batch()
  a.plate(u,.096,.876,.371,.084,.027,cold,.009,.0015,5,'z')
  a.plate(u,.094,.862,.322,.061,.008,tin,.007,.001,5,'z')
  a.plate(u,.09,.857,.287,.039,.007,live,.007,.001,5,'z')
  for sd in sides:
   a.box(u+.163*sd,.094,.882,.031,.025,.017,zn)
   for z in [.147,.276,.346,.767,.847]:
    f.screw(u+sd*.225,-.00051,z,.0041,tin,black,phase=z*3.25,washer=True)
  import vest
  vest.make(c,bank,u,batches[241].data)
  plates(c,bank,'Left luggage   /   open bay',[('Rails and bindings',a,.00033),('Thread and screws',f,0),('Tag',k,0)])
  practical(c,bank,'Luggage   /   open bay',(u,.092,.851),(u,.256,.326),1.237,(1.,.864,.689),.273,.034,114)
 # Stronger definition of the staff latch wells, individual stamped numbers and hard stops.
 for j,it in enumerate(t for t in read() if t['surface']=='lockerSkin' and t['width']>.34):
  a=Batch();f=Batch();k=Batch()
  holders(a,f,k,.002,0,.489,'S %02d'%(11+j))
  for sd in sides:
   f.screw(-.103,-.00984,-.016+sd*.072,.0036,nick,key,phase=j*.171,washer=True)
   for z in [.231,1.03,1.768]:
    f.cyl(.181,-.00074,z-.999+sd*.035,.00992,.007,tin,n=24,ch=.0011)
    f.screw(.164,-.0033,z-.999+sd*.027,.0031,tin,black,phase=.94*sd+j)
  for ii in range(4):a.box(-.103,-.02445,-.0284+ii*.00321,.049,.00138,.00079,iron)
  f.cyl(-.103,-.01988,-.074,.0129,.00196,brass,'y',36,.00053)
  a.box(-.103,-.02093,-.074,.00241,.00032,.0157,black)
  for name,q in [('Index',a),('Hinge and lock',f),('ID',k)]:
   mount_part(C['staff'],it,q.make('Uniforms   /   %02d   /   '%(11+j)+name),reg,bevel=.00025 if q==a else 0.)
 # Visitor's tag on the original travel case, under the clear insert.
 items=json.load(open(home/'Source/peripherals.json'))
 it=next(x for x in items if x['surface']=='baggageSlip')
 a=Batch();k=Batch()
 for txt,z,h in [('KST',.029,.0106),('VISITOR',.015,.0041),('INTAKE    07',-.019,.0038),('041   0081',-.032,.00382)]:
  mark(k,txt,0,-.000083,z,h,ink)
 from stockmark import stamp
 stamp(a,'0410081',0,0.,-.003,.047,.0155,ink)
 for z in [.0401,-.0401]:a.box(0,-.000054,z,.043,.000102,.00102,red)
 # The leather slipcase has a separate stitched hem on each long edge.
 import seam
 seam.restitch(c,it,batches[239],reg)
 for nm,part in [('Margins',a),('Transfer',k)]:mount_part(c,it,part.make('Transit   /   '+nm),reg)
 p=pack(c,'Overnight   /   pull and shell',(-7.91,-20.511,0),pi-.33)
 a=Batch();t=Batch()
 for side in sides:
  x=.084*side
  a.plate(x,.115,.779,.034,.029,.012,key,.004,.0009,3,'z')
  for z in [.91,.939,.961]:a.cyl(x,.10429,z,.00242,.00094,key,'y',20,.00028)
  t.screw(x,.10163,.979,.00313,tin,key,phase=side*.896,washer=True)
  t.screw(x,.09656,1.061,.00331,iron,key,phase=side*.767,washer=True)
  for k in range(3):a.box(x,.09633,1.069+k*.00314,.024,.00236,.00128,key)
  t.screw(.109*side,-.0769,.775,.00414,tin,key,phase=side*.867)
 for i in range(14):a.box((i-6.5)*.0077,.09312,1.071,.0036,.0024,.0159,key)
 plates(c,p,'Trolley   /   pull',[('Sleeves',a,.00032),('Stops',t,0)])
 scanner(c)
def scanner(c):
 p=pack(c,'X ray   /   cabinet',(7.302,-18.627,0),-pi/2)
 for sg in sides:
  pivot=link(c,'X ray   /   service face',None,(0,-.433*sg,0),0 if sg>0 else pi,p)
  a=Batch();t=Batch();k=Batch()
  for h in [.238,.525,1.117]:
   a.plate(0,-.00111,h,.913,.00314,.244 if h<1 else .157,cold,.0043,.00054)
   for sd in sides:
    for sign in sides:t.screw(sd*.438,-.00268,h+sign*(.096 if h<1 else .063),.00421,nick,key,phase=h+sd*sign,washer=True)
  for sd in sides:
   for j in range(9):
    z=.211+.014*j
    a.plate(.283*sd,-.0041,z,.191,.0052,.009,key,.003,.0008,4)
    a.plate(.283*sd,-.0073,z+.00311,.192,.0041,.006,cold,.002,.00074,4,rot=Euler((-.391,0,0)).to_matrix())
   a.plate(.269*sd,-.0053,.53,.022,.006,.191,nick,.007,.0016)
   a.plate(.269*sd,-.00794,.53,.012,.003,.171,lap,.005,.0006)
  for x in [-.404,.404]:
   t.cyl(x,-.00486,.53,.013,.0053,al,'y',24,.0012)
   a.box(x,-.0078,.53,.013,.0013,.0031,ink,(0,.816,0))
  a.plate(-.249,-.0035,1.12,.307,.0021,.083,lap,.006,.0006)
  mark(k,'INSPECTION',-.249,-.004776,1.124,.0231,paint)
  a.plate(.287,-.00371,1.12,.179,.00261,.087,label,.003,.0007)
  mark(k,'KS7  /  XR-02',.287,-.00512,1.138,.0147,ink)
  from stockmark import stamp
  stamp(k,'KS7XR02',.287,-.005015,1.102,.139,.019,ink)
  for sd in sides:t.screw(.287+sd*.081,-.00505,1.121,.00347,inox,key,phase=sd)
  if sg>0:
   # A concealed strip in the top return lights the original instrument keyboard.
   a.plate(0,.0074,.952,.438,.031,.014,metal,.005,.0017,3,'z')
   a.plate(0,.009,.944,.401,.022,.009,live,.005,.0017,3,'z')
   practical(c,pivot,'Inspection   /   console',(0,.009,.937),(0,-.074,.76),1.212,(.731,.869,1),.378,.017,116)
  plates(c,pivot,'Identification   /   enclosure',[('Faces',a,.00047),('Quarter turn',t,0),('Imprint',k,0)])

