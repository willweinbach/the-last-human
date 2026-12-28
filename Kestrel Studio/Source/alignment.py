"""Centre-line staking on the final bend beyond the logging cut. Units are metres."""
import math
from math import cos,sin,sqrt,pi,atan2
from functools import lru_cache
A=.336;C=cos(A);S=sin(A)
dx=cos(.598);dy=sin(.598)
def straight(t):
 r=-.0086*max(0.,t-59)**2+24.7*(1.-cos(.059*max(0.,t-207.)))
 k=-.0172*max(0.,t-59.)+1.4573*sin(.059*max(0.,t-207.))
 return .66+C*r+S*t,-9.37+S*r-C*t,C*k+S,S*k-C
x0,y0,*_=straight(290.)
span=392.;sway=57.
def dist(x,y):return -(x-x0)*dx-(y-y0)*dy
def axis(t):
 x,y,a,b=straight(t);u=dist(x,y)/span
 for start,length,width in ((0.,span,sway),(span,636.,-97.),(1028.,743.,137.),(1771.,761.,-120.)):
  if start<dist(x,y)<start+length:
   u=(dist(x,y)-start)/length;k=sin(pi*u)
   f=width*k**4
   h=4*width*k**3*cos(pi*u)*pi/length*(-dx*a-dy*b)
   x+=dy*f;y-=dx*f;a+=dy*h;b-=dx*h
   break
 return x,y,a,b
def point(t,u):
 x,y,a,b=axis(t)
 q=u/math.hypot(a,b)
 return x-b*q,y+a*q
def projection(x,y):
 # Longitudinal projection is monotone. Solve it first to avoid Newton branch changes at a hairpin.
 d=dist(x,y)
 t=min(681.,max(247.,290.+d*.173))
 for i in range(9):
  xx,yy,a,b=straight(t);e=(dist(xx,yy)-d)/(-dx*a-dy*b)
  t-=e
  if abs(e)<.000001:break
 cx,cy,a,b=axis(t);q=math.hypot(a,b)
 v=(-(x-cx)*b+(y-cy)*a)/q
 if abs(v)>=48.:return t,v
 f=max(0.,min(1.,(48.-abs(v))/29.))
 mix=f*f*(3-2*f)
 # Refine within the grade strip. Projection onto the oblique stake line controls both shoulders.
 t0=t;v0=v
 for j in range(13):
  x1,y1,a,b=axis(t)
  xt=x-x1;yt=y-y1;p=a*a+b*b
  step=(xt*a+yt*b)/p
  t+=max(-2.34,min(2.34,step))
  if abs(step)<.00000021:break
 v=(-xt*b+yt*a)/sqrt(p)
 return t0+mix*(t-t0),v0+mix*(v-v0)
def check():
 e=e2=0.;kmax=0.;s=0.;tprev=0
 for i in range(5251):
  t=266+.062*i
  xx,yy,a,b=axis(t);z=atan2(a,-b)
  if i:kmax=max(kmax,abs(z-z0)/math.hypot(xx-x1,yy-y1))
  x1,y1,z0=xx,yy,z
  for j in range(31):
   v=-14.+.942*j
   x,y=point(t,v);t1,v1=projection(x,y)
   e=max(e,abs(t1-t));e2=max(e2,abs(v1-v))
   s+=1
 print('Checked',s,'stakes','errors',e,e2,'minimum radius',1/kmax)
 assert e<.0006 and e2<.0006 and kmax<.038
if __name__=='__main__':check()
