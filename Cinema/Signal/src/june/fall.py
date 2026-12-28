"""Compact rigid-body drop solver for the phone.
The solver uses the rounded rail for support and a sliding/sticking impulse
at each corner strike. It solves the landing, then transforms the entire
trajectory rigidly in the floor plane to hit the marked camera position.
"""
from math import pi,radians
from mathutils import Vector as V, Euler, Quaternion, Matrix

X,Y,Z=(V((1,0,0)),V((0,1,0)),V((0,0,1)))
SIZE=(.0741,.1548,.009247)
MID=V((0,0,SIZE[2]*.5))
BASE=V((.042,.001,.00087))
AIM=Euler((radians(.53),0,radians(21.))).to_quaternion()
RATE=24
SUB=96
DT=1/(RATE*SUB)

def support(q):
    vector=q.conjugated()@(-Z)
    r=.01115
    fx,fy,fz=(1 if vector[k]>=0 else -1 for k in range(3))
    a=V((vector.x,vector.y,0)).normalized()
    p=V((fx*(SIZE[0]*.5-r),fy*(SIZE[1]*.5-r),fz*SIZE[2]*.5))+a*r
    return q@p

def integrate(v0=(.26,.39,-.05),w0=(-.65,.98,.82),a0=(33,-12,1),z=.339,mu=.181,bounce=.328):
    body=V((0,0,z))
    v=V(v0)
    w=V(w0)
    q=Euler(tuple(radians(a) for a in a0)).to_quaternion()
    # Unit mass. Multiplication by the real phone mass cancels exactly in
    # the free flight and contact response of this single-body shot.
    inertia=Matrix.Diagonal(V([sum(a*a for i,a in enumerate(SIZE) if i!=k)/12 for k in range(3)]))
    inv=inertia.inverted()
    seq=[];strikes=[]
    L0=q@(inertia@(q.conjugated()@w))
    for step in range(SUB*26+1):
        if not step%8:seq.append((step/SUB,body.copy(),q.copy(),v.copy(),w.copy()))
        r=q.to_matrix()
        iv=r@inv@r.transposed()
        w=iv@L0
        body+=v*DT-Z*(.5*9.81*DT*DT);v.z-=9.81*DT
        q=Quaternion(w,w.length*DT)@q;q.normalize()
        contact=support(q)
        if body.z+contact.z>=0:continue
        body.z=-contact.z
        vel=v+w.cross(contact)
        if vel.z>=0:continue
        if vel.z<-.25:
            strikes.append(((step+1)/SUB,-vel.z))
        restitution=bounce if vel.z<-.22 else .021
        def factor(axis):return 1+axis.dot((iv@contact.cross(axis)).cross(contact))
        normal=(-vel.z)*(1+restitution)/factor(Z)
        J=Z*normal
        slid=vel+J+(iv@contact.cross(J)).cross(contact)
        tangent=V((slid.x,slid.y,0))
        if tangent.length>1.e-6:
            d=tangent.normalized()
            J-=d*min(tangent.length/factor(d),mu*normal)
        v+=J;L0+=contact.cross(J)
        if abs(vel.z)<.044 and abs((q@Z).z)>.999996:
            L0*=.955
        if v.length<.021 and w.length<.27 and (q@Z).z>.999997:break
    return seq,strikes

def trajectory(**opts):
    seq,strikes=integrate(**opts)
    end=seq[-1]
    correction=Quaternion(Z,radians(21)-end[2].to_euler().z)
    out=[]
    pad=V((BASE.x,BASE.y,0))
    for t,body,rot,v,w in seq:
        spin=correction@rot
        xy=correction@(body-end[1])
        pt=pad+V((xy.x,xy.y,body.z+.00085))-(spin@MID)
        # Settle onto the slight rear-camera slope once the rocking stops.
        ft=min(1,max(0,(t-end[0]+1.5)/1.5))
        if ft:
            angular=ft*ft*(3-2*ft)
            pt=pt.lerp(BASE,angular)
            spin=spin.slerp(AIM,angular)
        out.append((t,pt,spin))
    return out,strikes
def show(**kwargs):
    seq,hits=trajectory(**kwargs)
    print('Hits',[(round(t,3),round(v,2)) for t,v in hits])
    for t,pt,rot in seq:
        if t%1==0 or t==seq[-1][0]:
            print('%5.2f'%t,*('%6.1f'%(x*1e3) for x in pt),*('%5.2f'%(x*180/pi) for x in rot.to_euler()))

