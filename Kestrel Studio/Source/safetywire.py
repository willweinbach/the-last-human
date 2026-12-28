"""A cross-drilled clevis pin and a spring retaining key, defined in the pin frame."""
from finishes import *
def drill(a,h,steel):
 # Form an axial cylinder. Leave two symmetric patches open, form a relieved edge
 # around each, then stitch the upper and lower lips together inside the pin.
 n=80;m=8;pitch=2*pi/n;mid=.068;edge=.0054;rad=.0176
 bands=[(-.078,.023),(-.076,.026),(-.065,.026),(-.063,.024),(-.063,rad)]
 k0=len(bands);bands.extend((mid+edge*(2*i/m-1),rad) for i in range(m+1));k1=k0+m
 bands.extend([(.075,.016)])
 start=len(a.V);face0=len(a.F)
 def idx(q,i):return start+n*q+i%n
 def append(x,y,z):a.V.append((x,y,h+z));return len(a.V)-1
 for q,(x,r) in enumerate(bands):
  for i in range(n):append(x,r*cos(i*pitch),r*sin(i*pitch))
 for q in range(len(bands)-1):
  for i in range(n):
   if k0<=q<k1 and 15<=i%40<25:continue
   a.face((idx(q,i),idx(q,i+1),idx(q+1,i+1),idx(q+1,i)),steel,smooth=bands[q+1][0]!=bands[q][0])
 a.face(tuple(idx(0,i) for i in reversed(range(n))),steel)
 a.face(tuple(idx(len(bands)-1,i) for i in range(n)),steel)
 def stitch(p,q):
  assert len(p)==len(q)
  for j in range(len(p)):a.face((p[j-1],p[j],q[j],q[j-1]),steel,smooth=True)
 holes=[]
 for off,sg in [(20,1),(60,-1)]:
  lo=off-5;hi=off+5
  prev=[idx(k0,t) for t in range(lo,hi)]+[idx(q,hi) for q in range(k0,k1)]
  prev.extend(idx(k1,t) for t in range(hi,lo,-1));prev.extend(idx(q,lo) for q in range(k1,k0,-1))
  angles=[atan2(a.V[i][1],a.V[i][0]-mid) for i in prev]
  for radius,relief in ((.00454,0),(.00412,.00048)):
   ring=[]
   for t in angles:
    y=radius*sin(t)
    ring.append(append(mid+radius*cos(t),y,sg*(sqrt(rad**2-y**2)-relief)))
   stitch(prev,ring);prev=ring
  holes.append(prev)
 high,low=holes
 def key(i):return tuple(round(d,7) for d in a.V[i][:2])
 reverse={key(i):i for i in low}
 stitch(high,[reverse[key(i)] for i in high])
 # Remove the lattice points inside the two drill footprints.
 used=sorted(set(i for f in a.F[face0:] for i in f))
 assert len(a.V)-start-len(used)==2*(m-1)*9
 mapping={u:start+j for j,u in enumerate(used)}
 a.V[start:]=[a.V[j] for j in used]
 a.F[face0:]=[tuple(mapping[i] for i in f) for f in a.F[face0:]]
def cotter(a,h):
 # Bent spring key. One loop, two legs. The free ends remain entirely outside the bore.
 def arm(sg):
  def v(x,y,z):return Vector((.068+x,y*sg,h+z))
  path=bez(v(.009,.0121,-.0325+sg*.0029),v(.0041,.011,-.028),v(0,.00193,-.024),v(0,.00193,-.0184),15)
  path+=bez(v(0,.00193,.0179),v(0,.00193,.0217),v(0,.00491,.0224),v(0,.00491,.026),9)
  return path
 path=arm(1)
 path+= [Vector((.068,.00491*cos(j*pi/24),h+.026+.00491*sin(j*pi/24))) for j in range(1,24)]
 path+=list(reversed(arm(-1)))
 n=20;X=Vector((1,0,0));start=len(a.V)
 for j,p in enumerate(path):
  z=(path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized();y=z.cross(X).normalized();x=y.cross(z)
  for i in range(n):
   t=i*2*pi/n;a.V.append(p+.00178*(x*cos(t)+y*sin(t)))
  if j==0:a.face(tuple(reversed(range(start,start+n))),tin)
  else:
   k=start+(j-1)*n
   for i in range(n):
    nxt=k+(i+1)%n;a.face((k+i,nxt,nxt+n,k+i+n),tin,smooth=True)
 a.face(tuple(range(len(a.V)-n,len(a.V))),tin)

