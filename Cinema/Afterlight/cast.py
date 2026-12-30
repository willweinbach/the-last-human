"""Walking ensemble, the gardener and a community service machine.
Pose in world metres. The camera cuts across one continuous hand-off.
"""
from mathutils import Quaternion
from sets import *


def human(kind,p,heading,walk=0,phase=0,scale=1):
    before=set(bpy.data.actions)
    materials=set(bpy.data.materials)
    bpy.ops.import_scene.gltf(filepath=str(ASSETS/(kind+'.glb')))
    for m in set(bpy.data.materials)-materials:
        m.name=kind+' • textiles and skin'
        if kind=='hiker':
            bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
            sock=bs.inputs['Base Color']
            sat=m.node_tree.nodes.new('ShaderNodeHueSaturation')
            sat.inputs['Saturation'].default_value=.79
            m.node_tree.links.new(sock.links[0].from_socket,sat.inputs['Color'])
            m.node_tree.links.new(sat.outputs[0],sock)
        if kind=='woman-in-sweater':
            surface(m,15.7,.000115,.249,1,.07)
            bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
            bs.inputs['Subsurface Weight'].default_value=.135
            bs.inputs['Subsurface Scale'].default_value=.0017
    actions=set(bpy.data.actions)-before
    scene=bpy.context.scene
    rig=next(o for o in scene.objects if o.type=='ARMATURE' and o.name.startswith('Armature'))
    rig.name='Citizen • '+kind
    rig.scale*=scale
    rig.location=p
    rig.rotation_mode='XYZ'; rig.rotation_euler.z=heading
    if walk:
        cycle=next(a for a in actions if a.name.startswith('walk'))
        rig.animation_data.action=cycle
        rig.animation_data.action_slot=cycle.slots[0]
        for layer in cycle.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for f in bag.fcurves:
                        f.modifiers.new('CYCLES')
                        for k in f.keyframe_points:
                            k.co.x=k.co.x/abs(walk)-phase
                        f.update()
        vel=V((sin(heading),-cos(heading),0))*1.23*scale*abs(walk)
        # The source walk clips carry the footwear above the GLB origin.
        # Offset by measured sole contact, independent of the stride scale.
        sole={'business-woman':.025,'female-mechanic':.028,'man':.023}[kind]
        for f in (-5,250):
            key(rig,'location',f,V(p)+vel*((f-60)/24)-V((0,0,sole*scale)))
        for k in rig.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
            if k.data_path=='location':
                for pt in k.keyframe_points: pt.interpolation='LINEAR'
    else:
        rig.animation_data_clear()
        for b in rig.pose.bones: b.matrix_basis.identity()
        bpy.context.view_layer.update()
    if kind=='woman-in-sweater' and not walk:
        palm(rig)
    return rig

def palm(rig):
    # Rest-space millimetres keep the print on the skin through a wrist roll.
    # The glTF mesh is in centimetres. Preserve volume around the ulna.
    import numpy as np
    hand=rig.data.bones['RightHand']
    body=next(o for o in rig.children_recursive if o.type=='MESH' and o.vertex_groups.get('RightHand'))
    for mod in body.modifiers:
        if mod.type=='ARMATURE':mod.use_deform_preserve_volume=True
    data=body.data
    shot=bpy.context.scene.name
    if shot in ('on-pair','out-line','on-gift','out-tap','on-horizon'):
        import groom
        groom.finish(rig,body,shot)
    z=V((-.22,-.105,-1)).normalized()
    y=z.cross(V((1,0,-.21))).normalized()
    basis=Matrix((y.cross(z),y,z))
    # Convert to x along the hand, z normal to the palm.
    dx=V((1,.03,.083)).normalized()
    dy=V((0,0,1)).cross(dx).normalized()
    rest=Matrix((dx.cross(dy),-dy,dx)).transposed()@basis
    pos=np.empty((len(data.vertices),3),dtype='f')
    data.vertices.foreach_get('co',pos.ravel())
    coords=((pos-np.array(hand.head_local))@np.array(rest).T*10).astype('f')
    att=data.attributes.new('Palm mm','FLOAT_VECTOR','POINT')
    att.data.foreach_set('vector',coords.ravel())
    m=data.materials[0]
    t=m.node_tree; new=t.nodes.new; link=t.links.new
    bs=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED')
    texture=new('ShaderNodeAttribute');texture.attribute_name=att.name
    vector=texture.outputs['Vector']
    sub=new('ShaderNodeVectorMath');sub.operation='SUBTRACT'
    link(vector,sub.inputs[0]);sub.inputs[1].default_value=(129.77,-59.82,12.5)
    scale=new('ShaderNodeVectorMath');scale.operation='MULTIPLY'
    link(sub.outputs[0],scale.inputs[0]);scale.inputs[1].default_value=(1/8,1/6,1/6.74)
    radius=new('ShaderNodeVectorMath');radius.operation='LENGTH'
    link(scale.outputs[0],radius.inputs[0])
    def falloff(source,a,b):
        q=new('ShaderNodeMapRange');q.interpolation_type='SMOOTHSTEP';q.clamp=True
        link(source,q.inputs[0]);q.inputs[1].default_value=a;q.inputs[2].default_value=b
        return q.outputs[0]
    nail=falloff(radius.outputs[1],1.055,.89)
    rim=falloff(radius.outputs[1],1.23,.88)
    xyz=new('ShaderNodeSeparateXYZ');link(scale.outputs[0],xyz.inputs[0])
    edge=falloff(xyz.outputs[0],.667,.83)
    def blend(a,b,amount):
        q=new('ShaderNodeMixRGB'); link(amount,q.inputs[0])
        for i,v in enumerate((a,b)):
            if isinstance(v,tuple):q.inputs[i+1].default_value=(*v,1)
            else:link(v,q.inputs[i+1])
        return q.outputs[0]
    tint=blend((.544,.265,.192),(.649,.433,.326),edge)
    col=bs.inputs['Base Color']
    cuticle=blend(col.links[0].from_socket,(.387,.12,.076),rim)
    link(blend(cuticle,tint,nail),col)
    rough=bs.inputs['Roughness']
    if rough.is_linked:
        link(blend(rough.links[0].from_socket,(.325,)*3,nail),rough)
    noise=new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=2.97;noise.inputs['Detail'].default_value=2.6
    link(vector,noise.inputs['Vector'])
    for src,distance,strength in [(noise.outputs[0],.000091,.257),(nail,.00027,.623)]:
        q=new('ShaderNodeBump');q.inputs['Strength'].default_value=strength
        q.inputs['Distance'].default_value=distance
        link(src,q.inputs['Height'])
        link(bs.inputs['Normal'].links[0].from_socket,q.inputs['Normal'])
        link(q.outputs[0],bs.inputs['Normal'])


def pose(rig,bone,quaternion,t):
    b=rig.pose.bones[bone]
    b.rotation_mode='QUATERNION'
    if b.rotation_quaternion.dot(quaternion)<0: quaternion.negate()
    key(b,'rotation_quaternion',t,quaternion)


def rotate(rig,bone,axis,angle,t):
    basis=rig.data.bones[bone].matrix_local.to_quaternion()
    pose(rig,bone,basis.inverted()@Quaternion(axis,angle)@basis,t)


def arm(rig,side,goal,pole,forward,normal,t):
    # Exact two-link IK using the imported anatomical landmarks rather than
    # the rig's display bone lengths. Wrist roll keeps the open hand level.
    names=[side+k for k in ('Arm','ForeArm','Hand')]
    a,b,c=[rig.data.bones[n] for n in names]
    u=b.head_local-a.head_local; v=c.head_local-b.head_local
    delta=rig.matrix_world.inverted()@V(goal)-a.head_local
    l=min(delta.length,u.length+v.length-.03)
    k=delta.normalized()
    pole=rig.matrix_world.to_quaternion().inverted()@V(pole)
    bend=(pole-k*k.dot(pole)).normalized()
    reach=(u.length**2-v.length**2+l*l)/(2*l)
    upper=k*reach+bend*sqrt(max(0,u.length**2-reach**2))
    lower=k*l-upper
    q=u.rotation_difference(upper)
    q2=(q@v).rotation_difference(lower)@q
    # Establish a right-handed wrist frame from the model's palm and digits.
    inv=rig.matrix_world.to_quaternion().inverted()
    def axes(x,z):
        z=V(z).normalized()
        y=z.cross(V(x)).normalized()
        return Matrix((y.cross(z),y,z)).transposed().to_quaternion()
    hand=inv@axes(normal,forward)@axes((1,0,-.21),(-.22,-.105,-1)).inverted()
    # Supination happens along the forearm. Carry most of the twist on
    # the radius without disturbing the elbow, palm target or fingertips.
    relative=q2.inverted()@hand
    axis=v.normalized()
    twist=Quaternion((relative.w,*(axis*relative.axis.dot(axis)*sin(relative.angle*.5))))
    twist.normalize()
    if twist.w<0:twist.negate()
    q2=q2@Quaternion().slerp(twist,.76)
    last=Quaternion()
    for bone,r in zip((a,b,c),(q,q2,hand)):
        basis=bone.matrix_local.to_quaternion()
        pose(rig,bone.name,basis.inverted()@last.inverted()@r@basis,t)
        last=r


def observer(kind,p,azimuth,scale=1,phase=0,slump=.1):
    rig=human(kind,p,azimuth,scale=scale)
    for t in range(-6,241,10):
        ease=sin(t*.041+phase)
        rotate(rig,'Head',(1,0,0),slump+.067*ease,t)
        rotate(rig,'neck',(0,0,1),.14*sin(t*.05+.7+phase),t)
        rotate(rig,'Spine02',(1,0,0),.34*slump+.013*ease,t)
        for i,d in enumerate(('Left','Right')):
            rotate(rig,d+'Arm',(0,1,0),(.34+.03*ease)*[1,-1][i],t)
            rotate(rig,d+'ForeArm',(1,0,0),-.17+.036*ease,t)
    return rig


def exchange(t):
    hand=smooth((t-18)/88)
    present=smooth((t-38)/109)
    lift=smooth((t-165)/53)
    leave=smooth((t-167)/46)
    motion=.004*sin(t*.065)
    person=V((-.367+.174*hand-.077*lift,-.211+.037*hand, .825+.248*hand+.143*lift+motion))
    wing=V((.165-.232*present-.077*lift,-.17,1.165-.079*present+.143*lift+motion))
    # A compliant parallel gripper holds the tail. It releases against the
    # offered palm before the two wrists separate.
    android=V((.165-.232*present+.201*leave,-.17+.052*leave,1.165-.079*present+.056*leave+motion))
    android+=V((.186,-.021,.081))
    return person,android,wing


def joint(name,p,r,cladding,axle,parent):
    oval(name,p,(r,r,r),axle,parent,16)
    a=V(p)
    for side in (-1,1):
        tube(name+' • cap',a+V((0,side*.79*r,0)),a+V((0,side*1.03*r,0)),r*.59,cladding,parent,32,.004)
        tube(name+' • tool socket',a+V((0,side*1.031*r,0)),a+V((0,side*1.05*r,0)),r*.21,axle,parent,6)


def resting_hand(feet,x,i,shell,alloy,ti,core,phase):
    # Follow the far forearm all the way to the cuff. Four fingers at rest,
    # each with three links, soft pads, torsion springs and an opposed thumb.
    shaft=V((0,-.118,-.244)).normalized()
    wrist=V((x,-.086,.69))
    for a,b,r,m in [(-.069,-.043,.044,core),(-.051,-.045,.045,ti),
                    (-.041,-.026,.043,shell),(-.024,-.009,.039,ti),(-.019,-.014,.041,alloy)]:
        tube('Cuff',wrist+shaft*a,wrist+shaft*b,r,m,feet,28,.001)
    oval('Carpal joint',wrist,(.037,.037,.035),core,feet,14)
    palm=obj('Carpus',None,wrist,feet)
    for f in range(-10,250,10):
        key(palm,'rotation_euler',f,(-.264+.046*sin(.046*f+phase),.132*i,-.136*i))
    box('Palm block',(0,0,-.045),(.056,.082,.084),core,.016,palm)
    box('Knuckle guard',(.021*i,.002,-.038),(.029,.087,.072),shell,.011,palm)
    for k in range(3):
        box('Web',(.036*i,-.021+k*.017,-.041),(.001,.005,.022),ti,.00032,palm)
    for j in range(4):
        y=(j-1.5)*.021
        base=V((0,y,-.078))
        length=[.95,1,.942,.813][j]
        for k,(l,bend) in enumerate(((.037,.025),(.028,.48),(.022,1.016))):
            angle=bend+.059*j
            end=base+V((-i*sin(angle),.018*(j-1.5),-cos(angle)))*l*length
            tube('Hinge pin',base+V((0,-.0096,0)),base+V((0,.0096,0)),.0094,ti,palm,16,.0008)
            tube('Brush cap',base+V((0,-.0094,0)),base+V((0,-.0101,0)),.005,alloy,palm,16,.00023)
            tube('Phalange',base,end,.0082,core,palm,14,.0014)
            tube('Finger shell',base.lerp(end,.191),base.lerp(end,.78),.0091,shell,palm,18,.0013)
            base=end
        oval('Finger pad',base,(.008,.0082,.0101),core,palm,7)
    thumb=V((-.006*i,-.036,-.024))
    for point in [V((-.038*i,-.057,-.039)),V((-.047*i,-.063,-.064)),V((-.047*i,-.049,-.084))]:
        oval('Saddle',thumb,(.012,.013,.013),ti,palm,10)
        tube('Thumb',thumb,point,.0127,shell,palm,16,.0016)
        thumb=point
    oval('Thumb grip',thumb,(.011,.012,.013),core,palm,8)


def robot(p=(.478,.008,0),heading=-1.32,hero=True,scale=1,phase=0,offset=0):
    shell=mat('Porcelain composite',(.71,.727,.69),.235,.19,wear=(274,.00010,.22),coat=.36)
    core=mat('Graphite gaiter',(.015,.022,.027),.4,.37,wear=(370,.00014,.28))
    ti=mat('Milled tibia',(.33,.365,.388),.25,.85,wear=(183,.000034,.37,5))
    alloy=mat('Rose gold collar',(.62,.261,.072),.22,.8,wear=(182,.00004,.33))
    lens=mat('Coated optical glass',(.007,.022,.034),.12,.61,coat=.5)
    led=mat('Light guide',(.041,.775,.78),.23,.16,3)
    feet=obj('Service agent',None,p)
    feet.scale=(scale,)*3
    feet.rotation_euler.z=heading
    for i in (-1,1):
        x=.096*i
        # The two contact pads bear on the limestone. The actuator base
        # sits 8 mm higher on the articulated foreground machine.
        sole=-p[2]/scale-.0014
        for y,depth in [(-.116,.118),(.016,.092)]:
            box('Rubber contact',(x,y,sole+.017),(.124,depth,.034),core,.009,feet)
        box('Sole',(x,-.055,.049),(.143,.262,.083),core,.033,feet)
        box('Instep',(x,-.044,.096),(.137,.245,.103),shell,.044,feet)
        for a,b,r,colour in [(.132,.45,.057,shell),(.399,.553,.052,core),(.541,.80,.074,shell)]:
            tube('Leg casing',(x,0,a),(x,0,b),r,colour,feet,36,.014,r*1.19)
        joint('Knee',(x,0,.494),.077,ti,core,feet)
    box('Hip shell',(0,0,.828),(.334,.236,.188),shell,.07,feet)
    for i in range(6):
        z=.874+i*.027
        tube('Vertebra',(0,0,z),(0,0,z+.023),.124-i*.0025,core if i!=4 else alloy,feet,40,.005)
    torso=lathe('Sternum',(0,0,0),[(1,.104),(1.02,.129),(1.16,.19),(1.268,.199),(1.30,.176),(1.335,.077)],shell,64,feet)
    torso.scale.y=.77
    # The joint line and status slit wrap the elliptical breastplate.
    for level,radius in [(1.038,.14),(1.052,.145),(1.268,.201)]:
        lathe('Titanium gasket',(0,0,level),[(0,radius),(.0026,radius+.00071)],ti,72,feet,caps=False).scale.y=.77
    for side in (-1,1):
        for row in range(7):
            phi=(.71+.042*row)*side
            z=1.207
            box('Breather',(.195*sin(phi),-.151*cos(phi),z),(.0024,.0038,.029+row*.0038),core,.00043,feet,rot=(0,0,phi))
        tube('Status',(.064*side,-.143,1.173),(.093*side,-.132,1.173),.00171,led,feet,n=14)
    box('Insignia',(0,-.154,1.207),(.123,.012,.06),core,.005,feet)
    typeface('Cooperative',(0,-.161,1.208),'CIVIC   /   12',.016,shell,feet)
    for j in range(4):
        z=1.335+j*.019
        tube('Neck ring',(0,0,z),(0,0,z+.017),.064,ti if j%3==0 else core,feet,48,.004)
    head=obj('Stereo carriage',None,(0,0,1.408),feet)
    if hero: receiver(head,offset)
    else:
        box('Enamel housing',(0,.015,.111),(.27,.262,.243),shell,.083,head)
        box('Face seal',(0,-.083,.116),(.259,.108,.174),core,.048,head)
        box('Brow',(0,-.102,.113),(.246,.092,.153),lens,.043,head)
        for i in (-1,1):
            for y,r,m in [(-.144,.052,core),(-.148,.046,alloy),(-.15,.041,core),(-.153,.030,led),(-.156,.026,ti),(-.16,.023,lens)]:
                tube('Optical barrel',(i*.062,y+.008,.123),(i*.062,y-.003,.123),r,m,head,48,.0011)
            oval('Front element',(i*.062,-.163,.123),(.020,.006,.020),lens,head,20)
            for x,r,m in [(.136,.07,ti),(.143,.061,core),(.149,.05,shell),(.152,.043,alloy),(.155,.041,shell)]:
                tube('Audio pickup',((x-.008)*i,.014,.099),(x*i,.014,.099),r,m,head,48,.002)
            for j in range(6):
                z=.07+j*.008
                box('Audio grille',(.156*i,.018,z),(.002,.037,.0036),core,.0007,head)
            for j in range(5):
                box('Panel gap',(i*.186,.014,1.161+j*.014),(.004,.051,.0054),core,.0018,feet)
    for f in range(-5,241,5):
        angle=-.042+.348*smooth((f+offset-28)/50)-.231*smooth((f+offset-176)/35)
        if not hero:angle=.089+.081*sin(f*.054+phase)
        key(head,'rotation_euler',f,(angle+.028*sin((f+offset)*.063+phase),.095*sin(.029*(f+offset)+phase),.054+.101*cos((f+offset)*.04+phase)))
    for i in (-1,1):
        if hero and i==1: continue
        x=i*.233
        joint('Shoulder',(x,0,1.246),.082,shell,core,feet)
        tube('Arm',(x,0,1.222),(x,.04,.959),.063,shell,feet,32,.012,.053)
        joint('Elbow',(x,.04,.955),.059,ti,core,feet)
        tube('Vambrace',(x,.032,.934),(x,-.086,.69),.054,shell,feet,32,.009,.036)
        resting_hand(feet,x,i,shell,alloy,ti,core,phase)
    if not hero:return feet
    # Left arm is a two-link chain. Bound the target before solving the elbow.
    root=obj('Linkage',None,(0,0,0))
    shoulder=V(p)+Matrix.Rotation(heading,3,'Z')@V((.23,0,1.246))
    joint('Shoulder',shoulder,.084,shell,core,root)
    # Index and preload the exposed side of each shoulder bearing.
    for i in range(12):
        a=i*TAU/12
        u=shoulder+V((.062*cos(a),-.052,.062*sin(a)))
        tube('Shoulder bolt',u,u+V((0,-.008,0)),.0049,ti,root,12,.00076)
        tube('Slot',u+V((0,-.008,0)),u+V((0,-.0083,0)),.0024,core,root,6)
    for r,d,c in [(.037,.091,ti),(.034,.092,core),(.031,.093,alloy),(.027,.094,ti),(.024,.095,core)]:
        tube('Ring',shoulder+V((0,-.087,0)),shoulder+V((0,-d,0)),r,c,root,48,.00065)
    elbow=obj('Hinge',None,(0,0,0))
    joint('Elbow',(0,0,0),.055,ti,core,elbow)
    upper=obj('Upper arm',None,shoulder);lower=obj('Forearm',None,(0,0,0))
    for body in (upper,lower):
        body.rotation_mode='QUATERNION'
        for a,b,r1,r2,m in [(0,.295,.027,.024,core),(.043,.245,.054,.044,shell),(.046,.054,.056,.056,alloy),
                           (.206,.211,.049,.049,core),(.216,.219,.047,.047,alloy),(.245,.27,.035,.035,ti)]:
            tube('Servo',(0,0,a),(0,0,b),r1,m,body,48,.003,r2)
        for i in (-1,1):
            tube('Piston',(0,i*.036,.022),(0,i*.036,.278),.009,ti,body,16)
    hand=obj('Cradle',None,(0,0,0))
    joint('Wrist',(0,0,0),.036,ti,core,hand)
    box('Wrist housing',(-.043,0,.0),(.08,.064,.053),shell,.012,hand)
    box('Guide rail',(-.083,0,-.007),(.019,.094,.022),ti,.004,hand)
    for i in (-1,1):
        for j in range(4):
            box('Vent',(-.063+j*.005,.032*i,.002),(.0027,.0008,.013),core,.00039,hand)
        for x in (-.072,-.027):
            tube('Torx',(x,.03177*i,-.008),(x,.0324*i,-.008),.0025,ti,hand,16,.00014)
            tube('Recess',(x,.03236*i,-.008),(x,.03245*i,-.008),.0012,core,hand,6)
    tube('Sensor',(-.029,-.03183,.002),(-.029,-.0326,.002),.0036,led,hand,20,.00025)
    fingers=[]
    for i in (-1,1):
        fork=obj('Flexure',None,(0,0,0),hand)
        fingers.append((i,fork))
        box('Slide',(-.081,0,-.007),(.021,.013,.029),core,.0027,fork)
        tube('Phalanx',(-.091,0,-.014),(-.123,0,-.03),.006,ti,fork,18,.0017)
        tube('Joint pin',(-.116,-.008,-.027),(-.116,.008,-.027),.007,alloy,fork,24,.001)
        box('Soft shoe',(-.133,0,-.031),(.029,.009,.013),core,.003,fork)
        box('Retainer',(-.129,i*.005,-.031),(.024,.003,.011),shell,.001,fork)
    for f in range(-4,234,2):
        _,w,_=exchange(f+offset)
        v=w-shoulder
        direction=v.normalized()
        pole=V((0,-.24,-1))
        bend=(pole-direction*pole.dot(direction)).normalized()
        j=shoulder+v*.5+bend*sqrt(max(0,.295**2-v.length_squared/4))
        key(hand,'location',f,w)
        for i,fork in fingers: key(fork,'location',f,(0,i*(.006+.029*smooth((f+offset-150)/14)),0))
        key(elbow,'location',f,j)
        key(lower,'location',f,j)
        for bone,d in [(upper,j-shoulder),(lower,w-j)]:
            q=V((0,0,1)).rotation_difference(d)
            key(bone,'rotation_quaternion',f,q)
    return feet



def expression(rig,offset):
    """Response to the offered bird. Shape in the imported head's rest pose.
    Eyelids meet below the iris. The cheeks follow the smile a beat later.
    """
    import numpy as np
    body=next(o for o in rig.children_recursive if o.type=='MESH' and o.vertex_groups.get('RightHand'))
    data=body.data
    if not data.shape_keys:body.shape_key_add(name='Rest')
    pos=np.empty((len(data.vertices),3),dtype='f')
    data.vertices.foreach_get('co',pos.ravel())
    x,y,z=pos.T
    def bell(x0,y0,z0,w,d,h):
        return np.exp(-(((x-x0)/w)**2+((y-y0)/d)**2+((z-z0)/h)**2))
    def play(label,target,sequence):
        shape=body.shape_key_add(name=label,from_mix=False)
        shape.data.foreach_set('co',np.ascontiguousarray(target).ravel())
        for f,a in sequence:key(shape,'value',f-offset,a)
    eyelids=pos.copy()
    cheeks=pos.copy()
    for i in (-1,1):
        centre=.405+3.15*i
        mask=np.exp(-(((x-centre)/1.49)**4+((y+6.14)/1.66)**4+((z-144.39)/.918)**4))
        seam=144.16+.067*((x-centre)/1.24)**2
        eyelids[:,2]+=(seam-z)*.87*mask
        eyelids[:,1]-=.079*mask
        tension=bell(.38+i*2.04,-7.971,138.45,1.45,2.11,.877)
        cheek=bell(.42+i*3.24,-6.83,140.82,2.073,1.422,1.749)
        brow=bell(.41+i*3.42,-6.945,146.29,1.672,1.39,.718)
        cheeks[:,2]+=.253*tension+.106*cheek+.063*brow
        cheeks[:,1]-=.089*cheek
        cheeks[:,0]+=i*(.106*tension+.049*cheek)
    play('Lids • glance down',eyelids,[(0,0),(49,.048),(51,.91),(52,1),(54,.483),(57,.144),
                                     (84,.171),(130,.106),(216,.12),(238,0)])
    play('Cheek • recognition',cheeks,[(0,0),(32,0),(65,.26),(96,.89),(122,.83),(193,.91),(227,1),(288,.73)])


def partners(s,offset=0):
    rig=human('woman-in-sweater',(-.487,.012,0),1.27)
    expression(rig,offset)
    bird=crane(s,(0,0,0),-.39,.223,flutter=.022)
    robot(offset=offset)
    for f in range(-4,233,3):
        t=f+offset
        wrist,_,paper=exchange(t)
        key(bird,'location',f,paper)
        key(bird,'rotation_euler',f,(.019*sin(t*.031),.021*sin(t*.049),-.39+.29*smooth((t-169)/52)))
        arm(rig,'Right',wrist,(0,-.39,-1),(1,.03,.083),(0,0,1),f)
        rotate(rig,'LeftArm',(0,1,0),.38+.039*sin(t*.044),f)
        rotate(rig,'LeftForeArm',(1,0,0),-.28+.037*sin(t*.055),f)
        rotate(rig,'Head',(1,0,0),.046+.518*smooth((t-31)/57)-.209*smooth((t-168)/55)+.022*sin(t*.065),f)
        rotate(rig,'neck',(0,0,1),.12+.07*sin(.048*t),f)


def receiver(head,offset):
    # Assemble a later generation of the same face mechanism. Never reuse
    # an agent's performance or the break-up animation of the shutoff shot.
    import os
    stages=Path(os.getenv('SRC',str(ASSETS.parents[1]/'Signal-v002/Stages')))
    file=stages/'ada-plan/ada-plan-v006.blend'
    with bpy.data.libraries.load(str(file),link=False) as (src,dst):
        dst.objects=list(src.objects)
    pivot=next(o for o in dst.objects if o.name=='Cervical bearing')
    parts={pivot,*pivot.children_recursive}
    s=bpy.context.scene
    for o in parts:
        s.collection.objects.link(o)
    s.frame_set(19)
    for o in parts:
        o.animation_data_clear()
        if o.type=='MESH' and o.data.shape_keys:
            o.data.shape_keys.animation_data_clear()
        if o.name.startswith('Optical carriage'):
            for f in range(-3,241,4):
                u=f+offset
                lower=smooth((u-22)/41)-smooth((u-166)/51)
                key(o,'rotation_euler',f,(.012+.192*lower,0,.076*sin(.047*u)))
    # Remove unlinked pieces of the former soundstage before saving this
    # set, retaining dependencies used by the receiver itself.
    for o in dst.objects:
        if o not in parts:bpy.data.objects.remove(o,do_unlink=True)
    pivot.parent=head
    pivot.matrix_parent_inverse=Matrix.Identity(4)
    pivot.location=(0,-.061,.119)
    pivot.rotation_euler=(.157,0,0)
    pivot.scale=(.11,)*3
    for m in {i.material for o in parts for i in o.material_slots if i.material}:
        if not m.node_tree:continue
        t=m.node_tree
        t.animation_data_clear()
        b=t.nodes.get('Principled BSDF')
        if not b:continue
        def set_value(socket,value):
            slot=b.inputs[socket]
            for l in list(slot.links):t.links.remove(l)
            slot.default_value=value
        if m.name.startswith('Portrait'):
            set_value('Base Color',(.524,.531,.518,1))
            set_value('Metallic',.36)
            set_value('Roughness',.315)
            surface(m,219,.000073,.18,2)
        if m.name.startswith(('Recording diode','Fibre   /   Live','Sensor   /   IR cut')):
            set_value('Emission Color',(.014,.61,.56,1))
            set_value('Emission Strength',1.8)
        if m.name.startswith('Heated voice'):
            set_value('Emission Strength',0)
    return pivot
