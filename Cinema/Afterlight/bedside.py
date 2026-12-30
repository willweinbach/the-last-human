"""Bed five. In the same hospital as the blackout, with the lens on the
patient's side of the glass. Distances in metres. No screen compositing."""
from math import pi,cos,sin,atan2
from random import Random
import numpy as np
import bmesh
import bpy
from mathutils import Matrix,Vector as V
from sets import obj,mat,mesh,wire,tube,lathe,oval,box,glow
from photography import light, camera, key, surface
from fabrics import cloth
from cast import human


def hand(anchor):
    # The gardener's anatomical scan, isolated in wrist coordinates for the
    # insert. Keep the skinning attributes and the scan's three texture maps.
    rig=human('woman-in-sweater',(0,0,0),0)
    body=next(o for o in rig.children_recursive if o.type=='MESH' and o.vertex_groups.get('RightHand'))
    data=body.data.copy()
    pos=np.empty((len(data.vertices),3),'f')
    data.attributes['Palm mm'].data.foreach_get('vector',pos.ravel())
    # Palm down, the patient is on the left of the frame. Settle the fingers
    # around the probe and against a slight dip in the pillow.
    pos[:,2]*=-1
    x,y,z=pos.T
    z+=np.interp(x,[-82,0,35,87,121,146,171,195],[4,0,-3,-6,-6,-7,-7,-8])
    z+=np.maximum(0,np.minimum(1,(-y-37)/9))*2.86
    y-=np.maximum(0,np.minimum(1,(x-95)/95))*np.maximum(y-2,0)*.13
    pos*=.000916
    data.vertices.foreach_set('co',pos.ravel())
    for att in list(data.attributes):
        if att.name.startswith('custom_normal'):data.attributes.remove(att)
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x<-.055 or
                             v.co.x>.221 or v.co.y**2+v.co.z**2>.076**2],context='VERTS')
    # Weld the glTF texture seams before subdivision. This preserves the
    # UV islands without opening a crack across a knuckle at close range.
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000032)
    bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
    bm.normal_update()
    bm.to_mesh(data);bm.free()
    data.update()
    # Only this crop is needed. The original rig stays in the library.
    for part in list(rig.children_recursive)+[rig]:
        bpy.data.objects.remove(part,do_unlink=True)
    skin=obj('Bed five   /   hand',data,(0,0,0),anchor)
    for polygon in data.polygons:polygon.use_smooth=True
    sub=skin.modifiers.new('Knuckles   /   relax','SUBSURF')
    sub.levels=sub.render_levels=2
    sub.boundary_smooth='PRESERVE_CORNERS'
    m=skin.data.materials[0]
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Subsurface Weight'].default_value=.22
    bs.inputs['Subsurface Scale'].default_value=.00132
    bs.inputs['Sheen Weight'].default_value=.012
    bs.inputs['Specular IOR Level'].default_value=.291
    return np.array([v.co for v in data.vertices])


def cloth_surface(name,material,parent,fabric,shadow=True):
    verts,faces=[],[]
    rows,cols=fabric.shape[:2]
    for row in range(rows-1):
        for col in range(cols-1):
            a=row*cols+col
            faces.append((a,a+1,a+1+cols,a+cols))
    fabric=mesh(name,fabric.reshape(-1,3).tolist(),faces,material,parent=parent)
    for face in fabric.data.polygons:face.use_smooth=True
    fabric.visible_shadow=shadow
    return fabric


def linen(anchor,positions):
    # Long creases under load, shorter gathers near the tucked edges.
    linen=cloth(mat('Hospital cotton   /   kettle blue',(.215,.331,.334),.773),
              'rough_linen',size=.29,shade=(2.54,1.94,1.352),mix=.73,depth=.000945)
    cotton=cloth(mat('Washed damask',(.81,.789,.72),.719),
            'cotton_jersey',size=.249,shade=(1.93,2.28,2.82),mix=.69,depth=.000712)
    x,y=np.meshgrid(np.linspace(-.52,.822,459),np.linspace(-.278,.672,309))
    zz=-.024-.128*np.clip((np.abs(y-.071)-.155)*6,0,1)**2
    zz-=.16*np.clip((x-.218)*2.46,0,1)**1.31
    zz-=.113*np.clip((-x-.075)*4,0,1)**1.37
    length=np.sqrt((x-.11)**2+1.38*y*y)
    boundary=np.clip((length-.086)*8,0,1)
    def fold(u):
        return np.sin(u)+.33*np.sin(2*u+.3)+.13*np.sin(3*u-.19)
    zz+=boundary*(.0127*fold(58*y+.96*np.sin(x*18)-.8*np.cos(x*7))+
          .0114*fold(20*x+3*np.sin(y*6)+.54*np.cos(x*25))+
          .0032*fold(x*103+y*74+3*np.sin(y*26)))
    zz+=.00221*fold(y*187+1.71*np.cos(x*39)+.86*np.sin(x*54))
    zz+=.00141*fold(x*128-y*138+4*np.cos(x*23))
    zz+=.0093*np.exp(-((y-.073+.013*np.sin(45*x))/.014)**2)
    zz+=.0081*np.exp(-((y+.071+.019*np.sin(26*x))/.019)**2)
    # Roll off the cloth around the heel of the hand. The small overlap under
    # each contact lets the sheet move with the patient's breathing.
    weights=np.full_like(zz,10.)
    dx=x[0,1]-x[0,0];dy=y[1,0]-y[0,0]
    for a,b,c in positions[positions[:,2]<-.008]:
        i=int(round((a-x[0,0])/dx));j=int(round((b-y[0,0])/dy))
        p=np.s_[j-9:j+10,i-9:i+10]
        shape=c+47*((x[p]-a)**2+(y[p]-b)**2)
        weights[p]=np.minimum(weights[p],shape)
    zz=np.minimum(zz+.0043,weights+.00148)
    base=cloth_surface('Tucked blanket',linen,anchor,np.stack((x,y,zz),2))
    base.modifiers.new('Fillet folds','SUBSURF').render_levels=1
    # Folded cuff around the wrist covers the junction with the arm.
    u,q=np.meshgrid(np.linspace(-.48,-.028,126),np.linspace(-pi,pi,161))
    gathered=.056+.024*np.minimum(1,-5.9*(u+.016))+.0038*np.cos(q*10+np.sin(36*u))
    gathered+=.00142*np.sin(q*19+154*u)+.0045*np.cos(165*u+np.sin(q*5))
    xx=u+.011*np.sin(q+2.86)+.00267*np.sin(q*5+8*u)
    yy=gathered*np.sin(q)+np.maximum(0,-xx-.05)*.403
    height=.814*gathered*np.cos(q)+.008+.0074*np.cos(xx*33+q)-.083*xx
    sleeve=cloth_surface('Rolled cuff   /   night shift',cotton,anchor,np.stack((xx,yy,height),2))
    sleeve.modifiers.new('Cotton piping','SOLIDIFY').thickness=.0025
    for j in (-1,-3):
        wire('Turned hem',list(zip(xx[:,j],yy[:,j],height[:,j])),.00147 if j==-1 else .00052,cotton,anchor,True)
    return cotton


def bracelet(anchor):
    band=mat('Soft vinyl ID',(.645,.821,.859),.517,wear=(574,.000075,.161))
    ink=mat('Matte thermal print',(.003,.014,.018),.66)
    hi=mat('Admit colour',(.021,.183,.456),.535)
    def pos(x,a):return (x+.0023*sin(a+.5),.0398*sin(a),.029*cos(a)-.001)
    def stripe(x0,x1,a,b,m):
        count=max(4,int(79*(b-a)))
        verts=[pos(x,a+(b-a)*i/count) for i in range(count+1) for x in (x0,x1)]
        strip=mesh('Wrist band',verts,[(i,i+1,i+3,i+2) for i in range(0,count*2,2)],m,parent=anchor)
        for f in strip.data.polygons:f.use_smooth=True
        return strip
    main=stripe(-.008,.0143,-pi,pi,band)
    main.modifiers.new('Vinyl','SOLIDIFY').thickness=.00047
    stripe(-.008,-.0058,-pi,pi,hi).location.z=.00016
    rng=Random(133)
    a=-1.
    while a<.327:
        d=rng.uniform(.007,.043)
        bar=stripe(-.003,.008,a,a+d,ink)
        bar.location.z=.00018;bar.location.y=-.00012
        a+=d+rng.uniform(.006,.031)
    button=oval('ID snap',(.004,-.039,-.003),(.004,.0019,.004),band,anchor)


def pulse(s,anchor):
    # A flexible two-piece photoplethysmograph on the index finger.
    base=obj('Pulse oximeter',None,(.161,-.0157,-.0089),anchor)
    base.rotation_euler=(0,.409,.18)
    pearl=mat('Probe   /   worn polycarbonate',(.773,.779,.734),.475,wear=(390,.000091,.306))
    grip=mat('Blue silicone grip',(.04,.137,.185),.68,wear=(675,.000176,.193))
    sensor=mat('Diode   /   red',(.949,.011,.002),.48,shine=1.81)
    cable=mat('Medical cable',(.537,.603,.62),.53,wear=(884,.000065,.16))
    grey=mat('Fuse label',(.14,.222,.237),.588)
    for h in (-1,1):
        shell=box('Moulded clamp',(.0008,0,h*.013),(.038,.023,.011),pearl,.0047,base)
        lip=box('Soft jaw',(-.002,0,h*.00874),(.0328,.021,.0052),grip,.0024,base)
        oval('Optical element',(.002,0,h*.00685),(.004,.004,.00143),sensor,base)
    tube('Hinge',(.019,-.0106,0),(.019,.0106,0),.00623,grip,base,40,.00087)
    for h in (-1,1):
        tube('Hinge bearing',(.019,h*.0106,0),(.019,h*.011,0),.0031,pearl,base,32,.00041)
        box('Hinge neck',(.018,0,h*.006),(.0097,.017,.0106),pearl,.00284,base)
    for j in range(6):
        box('Grip texture',(-.0146+.00151*j,0,.01857),(.000591,.014,.00047),pearl,.000217,base)
    oval('Optics',(.005,0,.0186),(.0026,.0026,.000281),grip,base)
    oval('Indicator',(.005,0,.01872),(.00125,.00125,.000323),sensor,base)
    glow(sensor,[(f,.59+2.01*max(0,cos((f+8.55)*2*pi/20.62))**6) for f in range(0,121)])
    tube('Moulded boot',(.02,0,.006),(.036,0,.006),.0035,cable,base,n=24,bevel=.00053,r2=.00265)
    for i in range(5):
        t=.024+.002*i
        tube('Cable ferrule',(t,0,.006),(t+.0012,0,.006),.00372-.000139*i,cable,base,n=24,bevel=.0004)
    points=[(.034,0,.006),(.06,-.003,.014),(.099,-.01,.028),(.169,-.047,.041),
            (.206,-.143,.043),(.261,-.185,-.094),(.456,-.076,-.19),(.833,.153,-.243)]
    wire('Pulse lead',points,.00197,cable,base)
    d=bpy.data.lights.new('Transmitted light through the finger','POINT')
    d.color=(1,.018,.003);d.shadow_soft_size=.00411
    obj(d.name,d,(.004,-.009,.003),base)
    for f in range(0,121):
        key(d,'energy',f,.00078+.0024*max(0,cos((f+8.55)*2*pi/20.62))**6)


def ward(s,retime):
    # The room is live throughout. The distant machines and tubing are the
    # same physical equipment seen through the window if the grid trips.
    s.frame_set(1)
    # Roll the IV stand 64 cm towards the headboard to clear the dolly.
    for o in s.objects:
        if o.name.startswith(("City air   /","Rain   /","Rain streaks","Rainfall")):o.hide_render=True
        if o.name.startswith(('Infusion stand','Flexible tubes','Pump   /   delivery','Fluid pouch')):
            o.location.x-=.64
        if o.name.startswith(('Trace   /','Bed five   /','Reading   /','Screen   /   bed',
                              'Telemetry   /','Monitor   /','Telemetry screen','Pin connectors','Gas spring')):
            o.location.z-=.273
        if o.type=='LIGHT' and o.name.startswith(('Soft ceiling panel','Headwall   /','Linear corridor')):
            o.data.energy*=.095
    anchor=obj('Torso   /   respiration',None,(17.245,39.386,22.205))
    positions=hand(anchor)
    linen(anchor,positions)
    bracelet(anchor)
    pulse(s,anchor)
    for f in range(-3,123,2):
        phase=(f+6)*pi*2/93.6
        h=(.5-.5*cos(phase))**.83
        key(anchor,'location',f,(17.245+.001*h,39.386-.0007*h,22.204+.00512*h))
        key(anchor,'rotation_euler',f,(-.01+.012*h,.006-.015*h,0))
    light(s,'Window paper', (17.496,38.821,22.771),(17.269,39.406,22.212),
          1.432,(.451,.693,1),.401,.325)
    light(s,'Across the bed from the reading bulb', (17.593,39.718,22.494),(17.32,39.348,22.239),
          1.49,(1,.682,.468),.344,.131)
    light(s,'From the trace', (17.664,39.472,22.297),(17.376,39.377,22.159),
          .213,(.26,.911,.851),.112,.176)
    near=(17.372,39.37,22.212)
    far=(17.403,39.372,22.198)
    camera(s,[
            (-4,(17.012,39.016,22.355),(17.385,39.377,22.213),near),
            (38,(16.998,39.069,22.336),(17.39,39.377,22.212),near),
            (73,(16.98,39.146,22.308),(17.413,39.369,22.219),far),
            (125,(16.954,39.196,22.287),(17.429,39.345,22.225),far)],4.438,65)
