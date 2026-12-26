"""Closed folded and moulded sections, with actual changes of profile at parting lines."""
from .fabricate import *

def loft(g,mat,sections,cap=True):
    """Sections are clockwise from behind. Order them from back to front."""
    count=len(sections)
    n=len(sections[0])
    assert count>=2 and n>=3 and all(len(s)==n for s in sections)
    v=[p for ring in sections for p in ring]
    f=[]
    for j in range(count-1):
        for i in range(n):
            a=j*n+i
            b=j*n+(i+1)%n
            f.append((a,b,b+n,a+n))
    if cap:
        f.append(tuple(reversed(range(n))))
        f.append(tuple(range(len(v)-n,len(v))))
    g.geo(mat,v,f)

def draw(g,mat,shape,segments=6,cap=True):
    """A series of (depth, width, height, corner radius) stations towards -Y."""
    section=[]
    for d,w,h,r in shape:
        r=min(r,w*.4999,h*.4999)
        rim=[]
        for j,(x,z) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            for i in range(segments+1):
                a=.5*pi*(j+i/segments)
                rim.append(((.5*w-r)*x+r*cos(a),-d,(.5*h-r)*z+r*sin(a)))
        section.append(rim)
    loft(g,mat,section,cap)

def turn(g,mat,shape,n=40,cap=True):
    """Turn a (depth,radius) section about the optical axis."""
    loft(g,mat,[[(r*u,-d,r*w) for u,w in circle(n)] for d,r in shape],cap)

def gasket(g,mat,w,h,r,thickness,depth):
    """Hollow slightly compressed seal with a rounded outer and inner return."""
    dw,dh=w-2*thickness,h-2*thickness
    e=min(.00094,thickness*.26,depth*.276)
    inner=max(e,r-thickness)
    draw(g,mat,[(0,w-e,h-e,r-e*.5),(e,w,h,r),(depth-e,w,h,r),(depth,w-2*e,h-2*e,r-e),
                (depth,dw+e,dh+e,inner+e*.5),(depth-e,dw,dh,inner),(0,dw,dh,inner),
                (0,w-e,h-e,r-e*.5)],cap=False)

def tamper(g,p,r=.007,rotation=.28):
    """Six-lobed drive with a recessed annulus and raised centre pin."""
    with g.at(p,rot=(0,rotation,0)):
        turn(g,'iron',[(-r*.09,r*1.31),(r*.08,r*1.32),(r*.14,r*1.25)],20)
        turn(g,'steel',[(r*.12,r),(r*.22,r),(r*.46,r*.87),(r*.588,r*.631),(r*.603,r*.48)],24)
        v=[]
        for i in range(36):
            a=i*pi/18
            w=r*(.343+.096*cos(6*a))
            v.append((w*cos(a),-r*.616,w*sin(a)))
        g.geo('black',v,[tuple(range(len(v)))])
        turn(g,'chrome',[(.606*r,.092*r),(.65*r,.079*r)],10)

def gland(g,p,r=.018,rot=O):
    with g.at(p,rot=rot):
        turn(g,'rubber',[(0,r*1.12),(.24*r,r*1.11)],18)
        turn(g,'graphite',[(r*.18,1.24*r),(r*.54,1.24*r)],6)
        turn(g,'black',[(r*.5,r),(r*.81,.983*r),(r*1.31,.993*r),(r*1.44,.82*r),(r*1.47,.641*r)],20)
        turn(g,'rubber',[(r*1.35,.695*r),(r*1.67,.576*r)],16)
        for u,v in circle(12):
            g.round('rubber',(.969*r*u,-r*.721,.969*r*v),(.969*r*u,-r*1.32,.969*r*v),.081*r,5)

def cord(g,mat,r,path,steps=5):
    """Cubic centreline between measured clamping and sag points."""
    knots=list(map(Vector,path))
    pts=[]
    for j in range(len(knots)-1):
        a,b=knots[j:j+2]
        da=(b-knots[max(0,j-1)])*.5
        db=(knots[min(len(knots)-1,j+2)]-a)*.5
        for i in range(steps):
            t=i/steps
            pts.append(a*(1-3*t*t+2*t**3)+b*(3*t*t-2*t**3)+da*t*(1-t)**2+db*t*t*(t-1))
    g.wire(mat,r,pts+[knots[-1]],1)

