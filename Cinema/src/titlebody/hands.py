"""Continuous wrist, metacarpals and relaxed phalanges.

Softly blend tapered, jointed volumes, then place a vertex in each cell
crossed by the surface. This keeps the thumb web, metacarpal arch and
fingers part of the same skin without overlapping primitive ends.
"""
from functools import lru_cache
from scipy.ndimage import gaussian_filter
import numpy as np
from .forms import D, unit, geom, grid, g, ramp, points
from .performance import pulse
from .pattern import profile

seq = np.linspace

# Local coordinates are lateral (out from the body), distal, then depth.
# Each row gives x, distance from cuff, anteroposterior position and radius.
BONES = (
    # Thumb, including thenar eminence and the two thumb phalanges.
    [(-19.,25.,11.,21.8),(-27.5,47.,17.,22.),(-32.4,69.,24.,17.6),
     (-36.4,82.,27.7,13.9),(-38.1,104.,33.,12.9),(-38.9,110.,34.,12.44),
     (-41.17,127.,38.4,12.3),(-44.21,137.1,38.,9.84)],
    # The little finger is nearest the lens.
    [(16.,63.,-29.,17.),(22.1,83.,-34.,15.7),(24.54,94.,-33.,15.2),
     (19.,108.,-32.,13.6),(13.,124.,-34.4,12.93),(7.7,137.5,-33.,12.5),
     (-5.4,150.,-32.4,11.01),(-18.4,156.1,-31.4,10.8),
     (-30.,162.,-29.7,9.27),(-40.,168.,-27.53,7.68)],
    # Ring.
    [(7.9,58.,-8.11,18.6),(13.71,88.1,-8.4,16.3),
     (14.4,98.26,-7.96,16.),(9.2,122.16,-8.6,14.41),(1.33,143.,-8.31,13.9),
     (-5.61,151.8,-8.42,12.7),(-21.,166.,-8.4,12.18),
     (-34.48,177.,-8.44,10.3),(-49.41,186.1,-8.48,8.62)],
    # Middle.
    [(-3.,54.,13.,19.61),(.36,83.,15.11,16.23),(4.76,99.,15.43,16.1),
     (1.21,122.2,16.71,14.6),(-4.,143.12,17.,14.25),(-17.11,160.6,17.84,12.86),
     (-30.48,171.28,18.23,12.07),(-42.,180.,18.7,11.2),(-50.43,186.2,19.61,9.87)],
    # Index.
    [(-8.,63.,34.,16.78),(-5.81,82.,38.47,16.26),(-4.32,97.11,40.68,15.),
     (-5.3,113.43,42.93,13.9),(-11.4,132.,46.71,13.82),(-22.18,149.,47.12,12.6),
     (-34.83,159.74,47.41,11.3),(-46.29,167.82,47.28,9.64)]
)

# The ring and little finger spread a few millimetres from the arch as the
# hand relaxes. Beyond the web the digits remain separate, including at the
# first interphalangeal joint.
def spread(chain, shift):
    return [(x,v,z+shift*float(ramp((v-75.)/49.)),r) for x,v,z,r in chain]


BONES=tuple(spread(c,s) for c,s in zip(BONES,[0.,-9.4,-3.36,2.37,5.94]))


def join(a,b,span):
    h = np.maximum(0.,span-np.abs(a-b))
    return np.minimum(a,b)-h*h*(.25/span)


def arc_volume(phi, spine, length, softness):
    """Sweep a variable-radius capsule chain. Update only the local volume."""
    samples = [np.array(bone,float) for bone in spine]
    for j,(p,q) in enumerate(zip(samples,samples[1:])):
        rad = max(p[3],q[3])+softness+6.
        i0 = [np.searchsorted(t, min(pc,qc)-rad) for t,pc,qc in zip(length,p,q)]
        i1 = [np.searchsorted(t, max(pc,qc)+rad) for t,pc,qc in zip(length,p,q)]
        sl = tuple(slice(i,k) for i,k in zip(i0,i1))
        a,b,c = [t[x] for t,x in zip(length,sl)]
        x,y,z = a[:,None,None]-p[0],b[None,:,None]-p[1],c[None,None,:]-p[2]
        edge = q[:3]-p[:3]
        f = np.clip((edge[0]*x+edge[1]*y+edge[2]*z)/(edge@edge),0.,1.)
        d = np.sqrt((x-edge[0]*f)**2+(y-edge[1]*f)**2+(z-edge[2]*f)**2)
        r = p[3]+(q[3]-p[3])*f
        # Slight narrowing where the flexion creases compress tissue.
        if j>=2:
            r = r-.42*g((f-.142)/.112)-.286*g((f-.24)/.067)
        phi[sl] = join(phi[sl], d-r, softness if j<2 else 2.4)


def resolve_saddles(field):
    """Remove checkerboard crossings at the very thin finger webs.

    A shared grid face with four sign changes makes two patches touch along
    one mesh edge. Open the nearer inside corner by at most the unresolved
    sub-cell thickness before the surface-net pass.
    """
    for _ in range(5):
        changed=False
        for axis in range(3):
            q=np.moveaxis(field,axis,0)
            a,b,c,d=(q[:,:-1,:-1],q[:,1:,:-1],q[:,:-1,1:],q[:,1:,1:])
            bad=((a<0.)==(d<0.))&((b<0.)==(c<0.))&((a<0.)!=(b<0.))
            if not bad.any():
                continue
            changed=True
            i,j,k=np.nonzero(bad)
            sample=np.stack([x[i,j,k] for x in (a,b,c,d)],axis=1)
            near=np.argmax(np.where(sample<0.,sample,-1.e9),axis=1)
            q[i,j+near%2,k+near//2]=.146
        if not changed:
            break
    return field


def net(field, axes):
    inside = field<0.
    n = tuple(k-1 for k in field.shape)
    samples = np.zeros((*n,3),dtype=np.float32)
    count = np.zeros(n,dtype=np.uint8)
    polygons = []
    for i in range(3):
        u = (i+1)%3
        v = (i+2)%3
        lower = [slice(None)]*3
        upper = [slice(None)]*3
        lower[i],upper[i] = slice(None,-1),slice(1,None)
        lo,hi = inside[tuple(lower)], inside[tuple(upper)]
        a,b,c=np.nonzero(lo!=hi)
        # The enclosing grid has sufficient margin around all volumes.
        p = np.stack([a,b,c],-1)
        q = p.copy()
        q[:,i] += 1
        f0 = field[tuple(p.T)]
        f1 = field[tuple(q.T)]
        hit = p.astype(np.float32)
        hit[:,i] += f0/(f0-f1)
        sides=[]
        for da,db in [(1,1),(0,1),(0,0),(1,0)]:
            cell = p.copy()
            cell[:,u]-=da
            cell[:,v]-=db
            ix = tuple(cell.T)
            count[ix]+=1
            samples[ix]+=hit
            sides.append(cell)
        face = np.stack(sides,axis=1)
        reverse = f0>0.
        face[reverse] = face[reverse,::-1,:]
        polygons.append(face)
    used = count>0
    vertices = samples[used] / count[used,None]
    ids = np.empty(n,dtype=np.int32)
    ids[used] = np.arange(len(vertices),dtype=np.int32)
    fs = np.concatenate(polygons,axis=0)
    faces = ids[tuple(np.moveaxis(fs,-1,0))]
    return np.stack([t[0]+v*(t[1]-t[0]) for v,t in zip(vertices.T,axes)],-1),faces


@lru_cache(maxsize=1)
def shape():
    pitch = 1.54
    axes=[np.arange(a,b,pitch,dtype=np.float32) for a,b in
          [(-73.,57.),(-77.,213.),(-63.,73.)]]
    x = axes[0][:,None,None]
    v = axes[1][None,:,None]
    z = axes[2][None,None,:]
    palm = profile([
        [-71.,.5,-18.,1.,1.],[-64.,.5,-18.,24.,27.],
        [-51.,.5,-16.,33.8,42.71],[-18.,1.,-7.,35.9,44.],
        [4.,1.,-3.,36.1,44.3],[26.,2.71,-.31,36.48,46.27],
        [50.,4.4,.9,35.14,48.9],[74.,7.2,3.2,33.94,49.41],
        [88.,9.2,4.46,31.82,48.1],[102.,11.,4.6,27.81,43.],
        [111.,11.,4.93,20.1,32.41],[119.,11.,4.97,.41,1.62]
    ])
    x0,z0,rx,rz = np.moveaxis(palm(np.clip(v,-71.,119.)),-1,0).astype(np.float32)
    # The palm narrows on the inside edge. A thenar and hypothenar return
    # create the shallow concavity between them.
    palmar = -4.3*g((v-64.)/24.)*g((z-8.2)/18.)
    flex = (1.34*g((v-84.+z*.31)/1.7)+.85*g((v-92.+z*.27)/1.62))*g((z+31.)/25.)
    radius = rx+palmar-flex
    phi = (np.sqrt(((x-x0)/(np.maximum(1.,radius)))**2+((z-z0)/rz)**2)-1.)*33.
    phi = np.maximum(phi,np.maximum(v-119.,-71.-v))
    for j,records in enumerate(BONES):
        arc_volume(phi,records,axes,9.27 if j==0 else 6.1)
    verts,faces=net(resolve_saddles(gaussian_filter(phi,.61)),axes)
    if len(verts)-len(faces)!=2:
        raise ValueError("Check hand surface at finger webs")
    return verts,faces


def gesture(ob,original,sign,position,digit=None):
    """Pose the thumb and its web independently of the other four fingers.

    The digit plates use the same rotation as the skin beneath them.
    In the narrow region along the thumb web, distance to the underlying
    bones apportions skin movement between the metacarpal and thumb.
    """
    q=original.reshape(-1,3)
    dist=[]
    for chain in BONES:
        nearest=np.full(len(q),1.e6)
        for left,right in zip(chain,chain[1:]):
            p=np.asarray(left[:3],float)
            d=np.asarray(right[:3],float)-p
            t=np.clip(((q-p)@d)/(d@d),0.,1.)
            radius=left[3]+(right[3]-left[3])*t
            dd=np.linalg.norm(q-p-t[:,None]*d,axis=1)-radius
            nearest=np.minimum(nearest,dd)
        dist.append(nearest)
    web=ramp((np.min(dist[1:],axis=0)-dist[0]+6.1)/12.2)
    x,v,z=q.T
    if digit is not None:
        web=np.full(len(q),float(digit==0))
    thumb=web*ramp((v-28.)/51.)
    fingers=(1.-web)*ramp((v-67.)/45.)
    ob.shape_key_add(name='At rest',from_mix=False)
    def twist(where,pivot,direction,rad):
        direction=unit(direction)
        p=where-pivot
        c,s=np.cos(rad),np.sin(rad)
        return pivot+p*c + np.cross(direction,p)*s + np.outer(p@direction,direction)*(1.-c)
    for grasp in [True,False]:
        if digit is not None and grasp!=(digit==0):
            continue
        if grasp:
            goal=twist(q,[-26.,43.,15.],[-.328,.083,.95],.09 if sign>0 else .071)
            weights=thumb
            label='Thumb   /   loosen'
        else:
            goal=twist(q,[11.,87.,7.],[-.13,.08,.96],.059 if sign>0 else .043)
            distal=ramp((v-116.)/23.)
            bent=twist(goal,[-5.,139.,6.],[.012,.074,.98],.064 if sign>0 else .065)
            goal+=(bent-goal)*distal[:,None]
            weights=fingers
            label='Fingers   /   curl'
        new=q+(goal-q)*weights[:,None]
        values=points(ob,position(new))
        key=ob.shape_key_add(name=label,from_mix=False)
        key.data.foreach_set('co',values.ravel())
        key.slider_min=-.44
        # Release the thumb first. The other fingers start to move as the
        # arm turns, linger then relax separately on the out-breath.
        delay=0. if sign>0 else .31
        if not grasp:
            delay+=.148
        for frame in range(1,145):
            t=(frame-1.)/24.-delay
            if grasp:
                w=.956*pulse(t,.696,1.438,1.549,2.449)
                w-=.374*pulse(t,1.97,2.517,2.648,3.556)
                w+=.127*pulse(t,4.021,4.692,4.866,5.609)
            else:
                w=.85*pulse(t,.67,1.669,1.829,2.982)
                w+=.162*pulse(t,3.572,4.29,4.373,5.662)
            key.value=w*(1. if sign>0 else .679)
            key.keyframe_insert(data_path='value',frame=frame)


def hand(a,r,sign):
    verts,faces = shape()
    ob = r.arms[sign]
    midpoint = np.array((898.8 if sign>0 else 102.98,1317.7 if sign>0 else 1301.2,76.))
    def position(v):
        return midpoint + v*np.array([sign,1.,1.])
    p=verts.copy()
    p[:,0]+=1.17*sign*np.sin((p[:,1]+3.)/34.)*ramp((p[:,1]-36.)/42.)
    skin=geom('Hand   /   wrist and articulated fingers',position(p),
              faces if sign>0 else faces[:,::-1],a.skin,ob)
    gesture(skin,p,sign,position)
    smoothing=skin.modifiers.new('Skin continuity','SMOOTH')
    smoothing.factor=.548
    smoothing.iterations=3
    for i,chain in enumerate(BONES):
        tip=np.array(chain[-1][:3])
        distal=np.array(chain[-2][:3])
        tangent=unit(tip-distal)
        edge=unit(np.cross(D,tangent))
        normal=unit(np.cross(tangent,edge))
        if i==0:
            visible=unit(edge*.32-normal*.947)
        else:
            visible=unit(edge*.846-normal*.53)
        u = unit(np.cross(tangent,visible))
        site=tip-tangent*5.24
        arc,along=np.meshgrid(seq(-.921,.921,16),seq(-1.,1.,13),indexing='ij')
        rad = chain[-1][3]+(chain[-2][3]-chain[-1][3])*(1.-along)*.34
        h=along*7.91*np.sqrt(1.08-.49*arc*arc)
        theta=arc*.78
        nail = (site + tangent*h[...,None]+
                (u*np.sin(theta)[...,None]+visible*np.cos(theta)[...,None])*(rad+.18)[...,None])
        nail[...,0]+=1.17*sign*np.sin((nail[...,1]+3.)/34.)
        plate=grid('Nail   /   keratin',position(nail),a.nail,ob,wall=.65,flip=sign<0)
        gesture(plate,nail,sign,position,i)
