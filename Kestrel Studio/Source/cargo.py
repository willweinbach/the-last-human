"""Field hose, couplings and the steel storage plate. Centre lines use the original van datum."""
from weatherkit import *
from parts import locate
prefix='Service fleet · rear doors and flashers · '
def cargo(c,base):
 lampbar(c,base)
 get=lambda k:D.objects[prefix+k]
 F=base.matrix_world.inverted()
 # Preserve the body, equipment and case batches. Replace the original end fittings.
 for k in ['zinc','black','iron','steel.002','rubber']:
  o=get(k);M=F@o.matrix_world
  def removed(p,d,v):
   x,y,z=M@Vector(p)
   if k=='rubber':return abs(y+2.605)<.003 and z>2.1
   if k=='steel.002':return abs(x-.275)<.001 and 2.<z<2.101 and -2.616<y<-2.405
   return -.052<x<.331 and -2.812<y<-2.642 and 1.402<z<1.537
  print('Refrigeration',k,locate(o,removed))
 def keep(a,k,tag,w=0):
  o=get(k);o.matrix_parent_inverse=Matrix.Identity(4)
  a.emit(c,'Cargo   /   '+tag,bevel=w,parent=base,old=o)
  o['millwork']=tag
 # Vertical support drops from both deck truss and partition. Lower edges clear the case stack.
 a=Batch();t=Batch();r=Batch()
 a.plate(.363,-2.169,1.89,.812,.034,.842,W('grille'),.024,.0036,6)
 for side in sides:
  x=.363+.391*side
  a.box(x,-2.156,1.888,.038,.085,.851,metal)
  for off in sides:
   z=1.888+.365*off
   a.box(x,-2.026,z,.038,.216,.061,zn)
   a.plate(x,-1.929,z,.101,.019,.107,iron,.012,.002)
   for i in sides:t.screw(x+i*.036,-1.939,z,.0083,inox,ink,phase=z)
  for j in range(6):t.screw(x,-2.199,1.516+j*.147,.0078,al,shadow,phase=.159*j,washer=True)
  a.box(.363,-2.164,1.89+.414*side,.762,.061,.027,metal)
 keep(a,'grille','Retention panel',.0012)
 a=Batch();a.plate(.275,-2.205,2.014,.144,.047,.233,iron,.018,.004)
 a.plate(.275,-2.233,2.014,.125,.011,.218,zn,.012,.0022)
 for sd in sides:
  for z in [1.93,2.099]:t.screw(.275+sd*.043,-2.2383,z,.0089,tin,iron,phase=sd*2.7+z,washer=True)
 keep(a,'black.003','Bracket')
 # A single bent 41 mm hook with a bonded sleeve. Ring tangent follows the neutral axis.
 x=.275;z=2.026;n=48
 t.profile((x,-2.238,z),[(0,.041),(.007,.041),(.012,.039),(.018,.031),(.023,.025),(.029,.023)],inox,'y',44)
 t.profile((x,-2.254,z),[(-.012,.02),(.003,.021),(.027,.021),(.028,.024,rub),(.3,.024,rub),(.302,.022,rub),(.306,.0205)],inox,'y',48)
 start=len(t.V)
 for j in range(25):
  u=j*pi/48
  for m in range(n):
   a=2*pi*m/n;radius=.045+.0205*sin(a)
   t.V.append((x+.0205*cos(a),-2.56-radius*sin(u),2.071-radius*cos(u)))
  if j:
   for m in range(n):
    l=start+(j-1)*n+m;k=start+(j-1)*n+(m+1)%n;t.face((l,l+n,k+n,k),inox,smooth=True)
 t.face(tuple(range(start,start+n)),inox);t.face(tuple(reversed(range(len(t.V)-n,len(t.V)))),inox)
 t.profile((x,-2.605,2.071),[(-.0002,.0205),(.03,.0205),(.033,.022),(.038,.022)],inox,n=48)
 t.profile((x,-2.605,2.096),[(0,.0236),(.002,.025),(.004,.026),(.037,.026),(.043,.024),(.047,.019),(.048,.012)],rub,n=48,head=iron)
 for j in range(4):t.cyl(x,-2.605,2.103+j*.007,.0264,.0022,key,n=44,ch=.0005)
 t.cyl(x,-2.605,2.144,.014,.0018,ink,n=32,ch=.0006)
 # Centre of the upper hose envelope lies 14 mm above the coated hook.
 def wind(u):
  t=u/(2*pi);rr=.214+.0045*sin(.398*t)
  droop=.283+.0032*sin(.524*t)
  return Vector((x+rr*sin(u)+.002*sin(t)*(1-cos(u)), -2.289-.0356*t,2.064-droop*(1-cos(u))))
 theta1,theta2=-1.403,7*2*pi+1.39
 loop=[wind(u) for u in np.linspace(theta1,theta2,884)]
 p=Vector((.014,-2.255,1.654));q=Vector((.544,-2.593,1.649))
 # The tails hang outside the swept cylinder of the bundle, no threading through adjacent turns.
 t0=(loop[1]-loop[0]).normalized();t1=(loop[-1]-loop[-2]).normalized()
 lead=bez(p,p+Vector((0,0,.083)),loop[0]-t0*.117,loop[0],42)[:-1]
 trail=bez(loop[-1],loop[-1]+t1*.119,q+Vector((0,0,.094)),q,42)[1:]
 path=lead+loop+trail
 o=get('hose');o.matrix_parent_inverse=Matrix.Identity(4)
 loom(c,'Cargo   /   charging line',[path],W('hose'),.014,parent=base,res=5,old=o)
 o['turns']=8;o['section_mm']=28;o['support_top']=2.05
 sample=np.asarray(path);dist=np.linalg.norm(sample[:,None,:]-sample[None,:,:],axis=2)
 # Arc-length exclude points less than 75 mm apart along the same run.
 l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(sample,axis=0),axis=1))]
 dist[np.abs(l[:,None]-l[None,:])<.075]=1.e3
 residual=np.hypot(sample[:,0]-x,sample[:,2]-2.026)-.038
 print('Charge line',round(l[-1],5),'m',dist.min()-.028,'jacket separation',residual.min(),'peg clearance',sample[:,2].min()-.014-1.45,'above cases')
 assert dist.min()>.028 and residual.min()>-.0002
 # Rolled end fittings with hex union, seals, removable caps and grip indexing.
 for j,(u,v,h) in enumerate([p,q]):
  cent=(u,v,h)
  r.profile(cent,[(-.122,.009),(-.12,.013),(-.104,.014),(-.103,.015),(-.096,.015),(-.094,.013),(-.086,.013),(-.082,.016),(-.067,.017),(-.047,.017),(-.033,.014)],brass,n=44)
  r.cyl(u,v,h-.065,.022,.034,brass,n=6,ch=.002,phase=.118+.306*j)
  r.cyl(u,v,h-.085,.019,.006,al,n=42,ch=.001)
  for k in range(6):r.cyl(u,v,h-.105-k*.0024,.014,.0011,tin,n=38,ch=.00051)
  r.profile(cent,[(-.047,.017),(-.044,.019),(-.024,.019),(-.021,.016),(-.015,.016),(-.012,.018),(.013,.018),(.016,.016),(.017,.014)],zn,n=42)
  r.cyl(u,v,h-.006,.0184,.008,cyan if not j else red,n=44,ch=.0008)
  for k in range(9):r.cyl(u,v,h+.016+.004*k,.0157-k*.000073,.0021,rub,n=36,ch=.00057)
  for k in range(28):
   a=k*2*pi/28;r.cyl(u+.0192*cos(a),v+.0192*sin(a),h-.034,.00077,.017,tin,n=10,ch=.0004)
  r.cyl(u,v,h-.122,.0144,.014,iron,n=30,ch=.002)
  r.cyl(u,v,h-.129,.012,.0035,black,n=26,ch=.001)
 keep(r,'brass','Service couplings')
 # Return lips and legend on the calibrated equipment cases.
 a=Batch()
 for j,h in enumerate([.704,1.004,1.304]):
  a.plate(.299,-2.6991,h+.098,.259,.007,.041,rub,.006,.00127)
  a.plate(.299,-2.703,h+.098,.236,.002,.033,label,.003,.0004)
  lettering(c,['03   /   MANIFOLD','02   /   FITTINGS','01   /   TEST'][j],(.299,-2.70415,h+.098),.0218,ink,1,parent=base,thick=.00036,width=.203)
  for k in sides:
   x=.299+k*.211
   a.plate(x,-2.725,h+.073,.051,.007,.033,iron,.004,.0014)
   for sd in sides:t.screw(x+.016*sd,-2.7284,h+.073,.005,inox,black,phase=.125*j)
   a.box(x,-2.721,h+.126,.043,.006,.005,tin)
   a.plate(.297+k*.309,-2.706,h-.039,.048,.019,.148,key,.012,.0024)
   for l2 in range(6):a.box(.297+k*.309,-2.717,h-.082+.017*l2,.041,.004,.006,lap)
   for z in [h+.056,h-.108]:t.screw(.297+k*.314,-2.711,z,.0069,tin,black,phase=x)
 plates(c,base,'Cargo',[('Hook, cap screws and wall attachments',t,0),('Shipping boxes',a,.0011)])

def lampbar(c,base):
 # The pressed rear-door lining is 80 mm behind the hinge datum. A removable
 # rechargeable lamp fits to a pair of lugs at the centre of the dry panel.
 from cardcage import mark
 local=Vector((.996,-2.824,0.))+axis(1.69)@Vector((-.581,.08,1.861))
 carrier=link(c,'Cargo   /   work light cleats',None,local,1.69,base)
 a=Batch();t=Batch()
 a.plate(0,.0054,0,.389,.011,.108,iron,.009,.0019)
 a.plate(0,.0107,0,.281,.009,.095,lap,.011,.002)
 for side in sides:
  x=.1654*side
  a.plate(x,.047,0,.013,.077,.058,key,.017,.0026,4,'x')
  t.cyl(x,.069,0,.0219,.028,metal,'x',34,.0011)
  t.cyl(x+side*.0157,.069,0,.0132,.0127,tin,'x',8,.0017)
  t.cyl(x+side*.0224,.069,0,.0066,.0012,key,'x',6,.00039)
  for j in sides:
   t.cyl(side*.182,.012,.039*j,.0049,.0061,al,'y',18,.00083)
   t.cyl(side*.182,.015,.039*j,.0022,.00076,key,'y',6,.00017)
 plates(c,carrier,'Cleats',[('Anchor',a,.00054),('Index pins',t,0)])
 face=link(c,'Cargo   /   field lamp',None,(0,.069,0),(-.735,0,0),carrier)
 a=Batch();t=Batch();k=Batch()
 a.plate(0,-.003,0,.316,.058,.074,key,.013,.0031,5)
 for side in sides:
  a.plate(side*.136,-.003,0,.039,.059,.078,cold,.012,.0037,5,'x')
  a.plate(side*.142,.026,0,.024,.005,.049,iron,.006,.0014)
  t.cyl(side*.142,.029,.012,.0046,.0034,nick,'y',20,.0006)
  t.cyl(side*.142,.03,.012,.0021,.0031,ink,'y',6,.00032)
  for z in [-.013,-.018,-.023]:a.box(side*.14,.0294,z,.015,.003,.0024,zn)
  for j in range(3):a.box(side*(.124+j*.012),0,.0383,.007,.041,.005,key)
  a.box(0,.03,.028*side,.247,.017,.005,metal)
 for i in range(11):a.box(.02*(i-5),-.011,.0371,.007,.029,.005,iron)
 a.plate(0,.026,0,.259,.015,.051,iron,.008,.0019)
 a.plate(0,.0337,0,.247,.004,.043,al,.0063,.001)
 a.plate(0,.0355,0,.234,.006,.035,head,.006,.0011)
 for u in range(27):a.box((u-13)*.0085,.0385,0,.0008,.00085,.033,live)
 for j in range(4):a.box(-.143+(j-1.5)*.00421,.0294,.001,.00281,.00241,.0047,live if j<3 else lap)
 t.cyl(.142,.03,.0008,.004,.0034,amber,'y',24,.00083)
 mark(k,'24 V',.142,.02861,-.006,.0031,label,sg=1)
 practical(c,face,'Cargo   /   return beam',(0,.0412,0),(0,1.,0),8.28,(.827,.921,1),.216,.027,161)
 plates(c,face,'Cargo light',[('Swivel head',a,.00037),('Fasteners',t,0),('Screen print',k,0)])

