"""Recessed lobular drives, folded socket mouths, gasketed indicator windows."""
from finishes import *
# Plate contours stay in the original 3U envelope, including the thickness of the fixing.
def captive(a,x,y,z,r,m,phase,washer=True):
 n=48
 if washer:
  a.profile((x,y,z),[(-.038*r,1.247*r),(.046*r,1.318*r),(.132*r,1.318*r),(.187*r,1.277*r),(.211*r,1.174*r),(.211*r,.981*r),(.187*r,.918*r)],m,'y',n,iron)
  y-=.184*r
 # Rolled over turned flange. The dark floor is below the driving profile.
 def lobe(scale):
  return [r*scale*(.397+.0528*cos(pi*j/4)+.0051*cos(pi*j/2)) for j in range(n)]
 shape=[(-.018*r,.826*r),(.042*r,.978*r),(.075*r,r),(.261*r,r),(.347*r,.967*r),(.409*r,.899*r),(.447*r,.802*r),(.466*r,.669*r),(.466*r,.518*r),(.459*r,lobe(1.073)),(.433*r,lobe(1.)),(.136*r,lobe(.972),iron),(.091*r,lobe(.932),iron)]
 a.profile((x,y,z),shape,m,'y',n,key,phase)
def indicators(a,x,y,z,colors):
 # Tiny pressed bezel and discrete translucent light pipes with a gasket shade.
 old=getattr(a,'forming',0);a.forming=3
 a.plate(x,y-.00027,z,.02766,.00104,.00536,iron,.001329,.000174,6)
 for i,m in enumerate(colors):
  v=x+(i-1.5)*.0073
  a.plate(v,y-.000974,z,.00543,.000712,.00396,black,.00093,.000221,5)
  a.plate(v,y-.001274,z,.00417,.000747,.00266,m if m!=black else smoke,.00072,.000349,6)
 a.forming=old
def shield(a,x,y,z,sign,m):
 # One rolled rectangular lip. Back and front connectors share the same draw.
 def loop(dx,dz,r,t):
  res=[]
  for k,(sx,sz) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
   for j in range(4):
    u=pi/2*(k+j/3)
    res.append((x-sign*((dx-r)*sx+cos(u)*r),y+sign*t,z+(dz-r)*sz+sin(u)*r))
  return res
 start=len(a.V)
 for dx,dz,r,d in [(7.614,7.141,.714,8.08),(7.614,7.141,.714,8.657),(7.541,7.068,.651,8.815),(7.396,6.923,.538,8.89),(6.466,6.064,.697,8.89),(6.281,5.883,.546,8.831),(6.214,5.799,.484,8.696),(6.214,5.799,.484,8.08)]:
  a.V.extend(loop(dx*.001,dz*.001,r*.001,d*.001))
 for j in range(8):
  l=start+j*16;k=start+(j+1)%8*16
  for i in range(16):
   u=(i+1)%16
   a.face((l+i,l+u,k+u,k+i),m if j!=6 else nick,smooth=True)

