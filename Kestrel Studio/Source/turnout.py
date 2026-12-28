"""Cast drainage kerbs and anchored twin-sided retroreflectors."""
from weatherkit import *
from landscape import place,grade,axis_at,smooth,exit_at,gradient
@lru_cache(None)
def post(sign):
 g=Batch();g.forming=3
 film=band if sign<0 else W('white')
 # EPDM bed, zinc base casting and four seated nuts.
 g.plate(0,0,.117,.174,.192,.021,rub,.026,.0017,5,'z')
 g.plate(0,0,.134,.166,.183,.017,zn,.019,.0019,5,'z')
 g.plate(0,0,.161,.103,.132,.046,iron,.021,.004,5,'z')
 for i in sides:
  for j in sides:
   p=(i*.061,j*.071)
   g.cyl(*p,.147,.014,.009,satin,'z',20,.0013)
   g.cyl(*p,.156,.0115,.013,iron,'z',6,.0012)
   g.cyl(*p,.164,.00661,.006,metal,'z',16,.00074)
 # Sleeve, crimp rings and moulded cap.
 g.plate(0,0,.562,.079,.102,.793,zn,.019,.0027,5,'z')
 g.plate(0,0,.815,.098,.121,.251,key,.021,.0028,6,'z')
 for z in (.179,.663,.943):
  g.plate(0,0,z,.101,.124,.019,iron,.021,.0026,6,'z')
 g.plate(0,0,.958,.107,.126,.017,rub,.022,.0023,4,'z')
 g.plate(0,0,.976,.109,.134,.033,metal,.022,.0056,5,'z')
 g.plate(0,0,.993,.084,.102,.0098,zn,.023,.0038,5,'z')
 for j in sides:
  for z in (.701,.914):
   g.cyl(0,j*.0623,z,.0083,.00611,inox,'y',20,.00153)
   g.cyl(0,j*.0655,z,.00363,.00088,iron,'y',6)
  g.plate(0,.061*j,.809,.078,.0092,.142,rub,.0087,.0012,6)
  g.plate(0,.06567*j,.809,.068,.0054,.122,film,.0064,.0015,5)
  # Raised ribs in the reflector, in two strips on either side of the carrier seam.
  for k in range(21):
   g.cyl(0,.06813*j,.809+(k-10)*.0051,.00074,.05968,film,'x',8)
  for z in (.777,.841):
   g.plate(.04631*j,0,z,.0087,.085,.0582,film,.0051,.00182,4,'x')
 return g.make('Delineator   /   '+('amber' if sign<0 else 'moonstone'))
def delineate(c,sign,t):
 theta=axis_at(t);x,y=place(t,sign*5.982)
 obj=link(c,'Canyon road   /   marker post',post(sign),(x,y,grade(t)+.046*(1.-smooth((t-42.)/6.61))),theta)
 obj['stake_m']=t;obj['side']=sign
@lru_cache(None)
def eyes():
 a=Batch()
 a.plate(0,0,.00241,.154,.119,.00973,black,.014,.0017,6,'z')
 a.plate(0,0,.0089,.148,.112,.0147,W('gateArm'),.016,.0057,6,'z')
 for j in sides:
  a.plate(0,j*.0487,.0133,.126,.0154,.016,pale,.0059,.00231,5,'z')
  for i in sides:
   rot=Euler((.707*j,0.,0.)).to_matrix()
   a.plate(.0296*i,j*.054227,.016,.051,.0056,.011,band if j>0 else white,.003,.00153,4,rot=rot)
 for j in range(5):a.plate(0,(j-2)*.0137,.0161,.11,.005,.00191,iron,.0023,.000617,3,'z')
 return a.make('Road stud   /   twin facets')
def stud(c,t):
 x,y=place(t)
 link(c,'Canyon road   /   raised centre reflector',eyes(),(x,y,grade(t)),axis_at(t))
def gutter(c,sign):
 # One sealed casting with a continuous, recessed line of expansion joints.
 # Each section is staked by arc length, accounting for the outside of the bend.
 a=Batch()
 dt=37.252;end=exit_at(sign*5.982)
 t=np.arange(dt,end,.061);t=np.append(t,end)
 xy=np.array([place(u,sign*5.982) for u in t])
 length=np.r_[0.,np.linalg.norm(np.diff(xy,axis=0),axis=1).cumsum()]
 steps=round(length[-1]/2.717)
 q=np.linspace(0.,length[-1],steps+1)
 positions=[(0.,.002)]
 for v,w in zip(q,q[1:]):
  positions.extend((v+(w-v)*k/6,.0) for k in range(1,6))
  if w!=q[-1]:positions.extend((w+offset,depth) for offset,depth in [(-.009,.0),(-.003,.0072),(.003,.0072),(.009,.0)])
  else:positions.append((w,.002))
 u=np.interp([p[0] for p in positions],length,t)
 for i,(distance,depth) in enumerate(positions):
  ti=u[i];hd=.121-depth+(.046*(1.-smooth((ti-42.)/6.61)))
  contours=[(-.109,-.168),(.109,-.168),(.109,hd-.023),(.107,hd-.011),(.095,hd),(-.092,hd),(-.107,hd-.012),(-.109,hd-.027)]
  l=len(contours)
  for v,h in contours:
   pos=sign*5.982+v
   at=ti+(exit_at(pos)-end)*smooth((ti-572.)/(end-572.))
   a.V.append((*place(at,pos),grade(at)+h))
  if i:
   base=(i-1)*l
   for j in range(l):
    k=base+j;next1=base+(j+1)%l
    a.face((k,next1,next1+l,k+l),ironwork if depth>.005 and positions[i-1][1]>.005 and 1<j<7 else stoop,smooth=1<j<7)
 a.face(tuple(reversed(range(l))),stoop);a.face(tuple(range(len(a.V)-l,len(a.V))),stoop)
 return a.emit(c,'Canyon road   /   jointed drain')
from trayfit import satin

