"""Small folded sockets on the higher-density backplanes.
Dimensions in metres. Contact mouth and shoulders informed by Molex 67643.
"""
from finishes import *
flash=mat('02  |  Folded shell   •   nickel on brass',(.404,.419,.427),.293,.919,.084,stock='machineSatin',span=.073,amp=.074,bump=.000011,polish=.082,anis=.094,fine=True)
def reserve(a,x,y,z,path,m,steps=4):
 # Closed square tubular pressing, rounded front lip and separate return into the socket.
 start=len(a.V);N=(steps+1)*4
 for w,h,r,v in path:
  for i,(j,k) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
   for u in range(steps+1):
    t=pi/2*(i+u/steps)
    a.V.append((x-j*(w*.5-r)-r*cos(t),y+v,z+k*(h*.5-r)+r*sin(t)))
 for j in range(len(path)):
  u=start+N*j;v=start+N*((j+1)%len(path))
  for k in range(N):
   q=(k+1)%N;a.face((u+k,u+q,v+q,v+k),m,smooth=True)
def port(a,x,z,k,pin):
 y=.847
 reserve(a,x,y,z,[(.02088,.01074,.00135,-.00014),(.02088,.01074,.00135,.00547),(.02058,.01044,.0012,.00574),(.01584,.0079,.00081,.00574),(.01537,.00748,.00071,.00538),(.01537,.00748,.00071,-.00014)],lap)
 reserve(a,x,y,z,[(.015393,.007509,.000739,.00138),(.015393,.007509,.000739,.005747),(.01654,.00846,.00108,.005765),(.01654,.00846,.00108,.00603),(.01619,.00812,.00081,.00643),(.013387,.00664,.00072,.00643),(.01316,.00642,.00054,.00627),(.01316,.00642,.00054,.00138)],key)
 reserve(a,x,y,z,[(.01319,.00651,.00054,.00019),(.01319,.00651,.00054,.00711),(.01388,.00717,.00078,.00784),(.01397,.007258,.00078,.00801),(.01383,.007118,.00068,.008115),(.01347,.00676,.00058,.00798),(.0125,.00583,.00031,.00722),(.0125,.00583,.00031,.00019)],flash,6)
 a.plate(x,y+.00031,z,.01348,.00067,.00661,key,.0006,.00012,3)
 a.plate(x,y+.00371,z+.00129,.01168,.00656,.00179,cyan if not k else iron,.00037,.00014,4)
 for n,dx in enumerate((-.00353,-.00103,.00103,.00353)):
  h=.005876 if n in (0,3) else .00522
  a.plate(x+dx,y+.00052+h/2,z+.000381,.000964,h,.000136,pin,.00026,.000044,3,'z')
  a.box(x+dx,y+h+.00039,z+.000316,.000917,.000497,.000149,pin,(.286,0,0))
 for sign in sides:
  a.plate(x+.00302*sign,y+.00479,z-.00283,.00159,.00365,.00037,flash,.000328,.00012,4,'z',rot=Matrix.Rotation(.131,3,'X'))
  a.plate(x+.00618*sign,y+.00436,z,.000331,.0037,.00124,flash,.00041,.000121,3,'x')

