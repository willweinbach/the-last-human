"""The ambulance through the glass of the watch office. Repeat the same
wind direction high over Kestrel, looking down from the operations floor.
Droplets have a contact angle, refract the real street and move in depth."""
from math import pi, sin, cos, exp
from random import Random
from mathutils import Vector as V, Matrix
import bpy
from photography import key, light, camera, practical, smooth
from sets import mesh, mat, obj


def drizzle(s,origin,target,dist,width,close):
    rng=Random(239 if close else 181)
    # The glazed pane is fixed in the room, independent of the lens.
    z=(V(origin)-V(target)).normalized()
    x=V((0,0,1)).cross(z).normalized()
    y=z.cross(x)
    center=V(origin)-z*dist
    pane=obj('Rain on the outside of the glass',None,center)
    pane.rotation_mode='QUATERNION'
    pane.rotation_quaternion=Matrix((x,y,z)).transposed().to_quaternion()
    water=mat('Collected rainwater',(.82,.94,.99),.055)
    t=water.node_tree
    g=t.nodes.new('ShaderNodeBsdfGlass')
    g.inputs['IOR'].default_value=1.333
    g.inputs['Color'].default_value=(.927,.976,.985,1)
    g.inputs['Roughness'].default_value=.052
    t.links.new(g.outputs[0],t.nodes['Material Output'].inputs[0])
    verts=[];faces=[]
    def cap(u,v,r,height,stretch):
        # Small drops have a pinned edge. Large ones form an elongated
        # heel at the bottom and a pinched trail at the top.
        k=len(verts);count=12 if r<.0013 else 24
        wobble=rng.uniform(-.077,.077)
        phase=rng.uniform(0,pi*2)
        for taper,depth in [(1,0),(.942,.237),(.82,.554),(.646,.79),(.33,.94),(.036,1)]:
            for i in range(count):
                angle=2*pi*i/count
                size=r*taper*(1+.063*sin(3*angle+phase)+.036*sin(5*angle-2*phase))
                a,b=cos(angle),sin(angle)
                radius=1-.224*b*taper
                verts.append((u+size*(a*radius+wobble*b),v+size*b*stretch,-depth*height))
        for row in range(5):
            for i in range(count):
                a=k+count*row+i; b=k+count*row+(i+1)%count
                faces.append((b,a,a+count,b+count))
        faces.append(list(range(k,k+count)))
        faces.append(list(range(k+5*count,k+6*count))[::-1])
    def flush(label):
        rain=mesh(label,verts,faces,water,parent=pane)
        for f in rain.data.polygons:f.use_smooth=len(f.vertices)==4
        rain.visible_shadow=False
        verts.clear();faces.clear()
        return rain
    for i in range(2250 if close else 1432):
        u=width*rng.uniform(-.565,.565)
        v=width*rng.uniform(-.321,.321)
        r=.000223+(.00247 if close else .00251)*rng.random()**4.14
        if abs(u)<.182*width and -.13*width<v<.174*width:r*=.88
        cap(u,v,r,r*rng.uniform(.493,.93),rng.uniform(.857,1.53))
    for i in (-.431,-.292,.236,.314,.455,-.082):
        height=rng.uniform(.032,.217)
        for _ in range(95):
            v=rng.uniform(0,height)
            r=rng.uniform(.000032,.00043)
            u=width*i+.0024*sin(v*117)+.0031*sin(v*32)+rng.uniform(-.00089,.00089)
            cap(u,v-.163*width,r,r*.68,rng.uniform(1.1,3.3))
    flush('Running beads   /   meniscus')
    for j in range(12):
        u=width*rng.uniform(-.512,.512)
        v=width*rng.uniform(-.111,.419)
        r=rng.uniform(.00061,.00227)
        cap(0,0,r,r*.89,rng.uniform(1.42,2.47))
        for i in range(12):
            a=rng.uniform(.03,.116)
            cap(.00061*sin(a*384),a*r*.036*1800,r*.256,r*.174,1.6)
        oo=flush('Droplet   /   creeping down')
        delay=rng.uniform(2,97)
        speed=rng.uniform(.0011,.00297)
        for f in range(-1,114,3):
            dz=max(0,f-delay)*speed
            key(oo,'location',f,(u+sin(105*dz)*.0018,v-f*.000124-dz,-.001))
    # Long reflected practicals. Keep energy on the glass, well away from
    # the centre of the street.
    for h,tint in [(-1,(1,.478,.196)),(1,(.317,.628,1))]:
        a=light(s,'Lamp in the wet glass',center+h*x*width*.651+y*.091-z*.033,center,
                .43 if close else .74,tint,.076,.096)
        for f,gain in [(1,.82),(22,.95),(67,1),(88,.6),(109,.96)]:
            key(a,'energy',f,gain*(2.04 if close else .514))


def rain(s,name,retime):
    if name=='two-blocks':
        # The parked ambulance stays cold. Only the small movement of the
        # focus pull and a passing vehicle disturb the station.
        start=(2.796,-11.928,1.23)
        end=(2.479,-11.952,1.219)
        mark=(-.381,-2.65,1.533)
        cam=camera(s,[(0,start,mark,(0,-3.61,1.531)),(92,end,(-.326,-2.711,1.545),(0,-3.61,1.531))],2.9,49)
        mid=V(start).lerp(V(end),.5)
        drizzle(s,mid,mark,.875,.851,True)
        # A lens focuses on dioptres. Interpolate reciprocal distance to
        # keep the change in the circle of confusion smooth.
        dof=cam.data.dof
        for f,d in [(0,.887),(6,.915),(11,1.148),(15,1.59),(19,3.22),(24,6.77),(28,8.849),(44,8.782),(92,8.748)]:
            key(dof,'focus_distance',f,d)
        for n in ('Station fluorescent','Station fluorescent.001','Canopy','Canopy.001'):
            practical(s,n,[(1,.918),(51,.862),(60,.72),(90,.684)])
        bounce=light(s,'Reflected taxi',(-4.848,-10.498,1.095),(-.6,-3.4,.56),40,(1,.577,.244),1.11,.228)
        lamp=s.objects[bounce.name]
        for f,pos,energy in [(1,-5.9,28),(31,-4.5,149),(49,-2.91,344),(73,.142,118),(93,3.31,0)]:
            key(bounce,'energy',f,energy)
            key(lamp,'location',f,(pos,-10.498,1.095))
    else:
        # The original street traffic is photographed in real time.
        retime(1.064,-.36)
        first=(-26.67,-122.712,97.213)
        end=(-26.59,-122.69,97.219)
        aim=(19.3,39.11,35.82)
        cam=camera(s,[(0,first,(19,39.11,31.61),aim),(110,end,(20.104,39.114,41.28),aim)],2.052,44)
        drizzle(s,V(first).lerp(V(end),.5),aim,.427,.571,False)
        s.view_settings.exposure+=.297
        # The lens shares a layered Action with its dolly. Key the full
        # pull, including the two original dolly keys at 0 and 110. A
        # late return to the old infinity mark would cut through the fade.
        # Rack in dioptres so the circles of confusion grow evenly.
        for f in range(113):
            t=smooth((f-44)/42)
            key(cam.data.dof,'focus_distance',f,1/((1-t)/166+t/.428))
    s.render.motion_blur_shutter=.394
