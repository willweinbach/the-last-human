"""Articulation and replaceable optical assemblies for the Kestrel busts."""
import bpy as b
import numpy as np
from math import sin, cos, sqrt, pi, radians
from mathutils import Vector as V, Matrix as M, Euler

def smooth(x):
    x=max(0.,min(1.,x))
    return x*x*(3-2*x)

def point(t,start,end):
    return smooth((t-start)/(end-start))

def material(name,color,roughness=.28,metal=0,emit=None,level=0):
    m=b.data.materials.new(name)
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=roughness
    p.inputs['Metallic'].default_value=metal
    if emit:
        p.inputs['Emission Color'].default_value=(*emit,1)
        p.inputs['Emission Strength'].default_value=level
        m.cycles.emission_sampling='NONE'
    return m

def intensity(mat,value):
    mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=value

def part(name,data=None,parent=None,loc=(0,0,0)):
    ob=b.data.objects.new(name,data)
    b.context.scene.collection.objects.link(ob)
    ob.parent=parent
    ob.location=loc
    return ob

def mesh(name,verts,faces,m,parent,loc=(0,0,0),fillet=0,smooth=False):
    data=b.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    data.materials.append(m)
    if smooth:
        data.polygons.foreach_set('use_smooth',np.ones(len(data.polygons),dtype=bool))
    ob=part(name,data,parent,loc)
    if fillet:
        mod=ob.modifiers.new('Rolled shoulder','BEVEL')
        mod.width=fillet
        mod.segments=3
        mod.harden_normals=True
    return ob

def annulus(name,m,parent,profile,count=96,loc=(0,0,0),arc=(0,2*pi),smooth=True):
    # Spin a profile around the eye's optical axis (negative Y).
    verts=[]
    faces=[]
    n=len(profile)
    for i in range(count+1):
        theta=arc[0]+(arc[1]-arc[0])*i/count
        verts.extend((cos(theta)*r,-depth,sin(theta)*r) for r,depth in profile)
        for j in range(n-1):
            if i:
                k=i*n+j
                faces.append((k-n,k-n+1,k+1,k))
    return mesh(name,verts,faces,m,parent,loc,smooth=smooth)

def lens(name,parent,r,m):
    return annulus(name,m,parent,[(r*sin(i*pi/48),r*cos(i*pi/48)) for i in range(49)],96)

class Performer:
    def __init__(self,actor,lab=False):
        scene=b.context.scene
        self.actor=actor
        self.lab=lab
        self.root=scene.objects['Gimbal']
        self.root.animation_data_clear()
        corners=[scene.objects[n] for n in ('Sphere','Sphere.001')]
        left,right=[o.matrix_world.translation for o in corners]
        lateral=(right-left).normalized()
        front=lateral.cross(V((0,0,1))).normalized()
        up=front.cross(lateral)
        pose=M((lateral,-front,up)).transposed().to_4x4()
        pose.translation=(left+right)*.5
        self.base=pose.inverted()@self.root.matrix_world
        self.eye_x=(right-left).length*.5
        self.eye_z={'Ada':-.013,'Atlas':-.035,'Eve':.01}[actor]
        self.offset={'Ada':.01,'Atlas':.019,'Eve':.012}[actor]
        for o in corners:
            o.hide_render=True
        self.rig=part('Cervical bearing')
        self.root.parent=self.rig
        self.root.matrix_basis=self.base
        self.fibre=b.data.materials['Fibre   /   Live']
        p=self.fibre.node_tree.nodes.get('Principled BSDF')
        for link in list(p.inputs['Emission Color'].links):
            self.fibre.node_tree.links.remove(link)
        p.inputs['Emission Color'].default_value=(1,.205,.034,1) if lab else (1,.008,.014,1)
        self.optical=material('Lens mount',(.014,.021,.025),.23,.84)
        self.glass=material('Sapphire',(.003,.009,.011),.09,.68)
        self.copper=material('Beryllium bronze',(.48,.21,.075),.26,.92)
        self.silver=material('Iris blades',(.22,.27,.31),.24,.95)
        self.black=material('Entrance pupil',(.0004,.001,.0013),.21,.27)
        self.light=material('Optic sensor',(.24,.2,.16),.22,.44,
                            (1,.57,.25) if lab else (.61,.85,1))
        self.red=material('Recording diode',(.15,.012,.006),.18,.45,(1,.006,.01))
        self.lustre=material('Optical finish',(.2,.22,.24))
        tree=self.lustre.node_tree
        tree.nodes.clear()
        new=tree.nodes.new
        link=tree.links.new
        shine=new('ShaderNodeBsdfAnisotropic')
        shine.inputs['Color'].default_value=(.88,.95,1,1)
        shine.inputs['Roughness'].default_value=.064
        mix=new('ShaderNodeMixShader')
        mix.inputs[0].default_value=.24
        link(new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1])
        link(shine.outputs[0],mix.inputs[2])
        link(mix.outputs[0],new('ShaderNodeOutputMaterial').inputs[0])
        self.recess()
        self.eyes=[]
        self.pupils=[]
        self.rotors=[]
        for side in (-1,1):
            self.optic(side)
        self.pivot=V((0,.48,-.98))
        self.fragmented=[o for o in self.root.children if o.name.startswith('Dissolution')]
        self.shards=[o.location.copy() for o in self.fragmented]

    def recess(self):
        # Sculpt a continuous mechanical eyelid into the actual portrait mesh.
        # Opening it reveals the lens, shutter and blades rotating underneath.
        ob=next(ob for ob in self.root.children if 'Synthetic shell' in ob.name)
        data=ob.data
        X=self.base@ob.matrix_parent_inverse@ob.matrix_basis
        transform=np.array(X,dtype=np.float32)
        raw=np.empty(len(data.vertices)*3,dtype=np.float32)
        data.vertices.foreach_get('co',raw)
        pts=raw.reshape((-1,3))@transform[:3,:3].T+transform[:3,3]
        x,y,z=pts.T
        dx=np.abs(x)-self.eye_x
        dz=z-self.eye_z+.015*dx
        inverse=np.linalg.inv(transform)
        ob.shape_key_add(name='Sleep')
        self.shapes=[]

        def sculpt(label,new_y):
            final=pts.copy()
            final[:,1]=new_y
            resolved=final@inverse[:3,:3].T+inverse[:3,3]
            state=ob.shape_key_add(name=label)
            state.data.foreach_set('co',np.ascontiguousarray(resolved).ravel())
            self.shapes.append(state)

        if self.actor!='Eve':
            half=.073 if self.actor=='Atlas' else .057
            r=(np.abs(dx/.149)**1.62+np.abs(dz/half)**1.72)**.59
            relevant=(r<1.44)&(y<-.061)
            blend=np.clip((1.44-r[relevant])/.72,0.,1.)
            blend=blend*blend*(3.-2.*blend)
            target=y.copy()
            target[relevant]+=blend*.112
            sculpt('Open',target)
            self.lids=self.shapes[-1]
            return

        # Eve's segmented face needs separate upper and lower leaves. Fold the
        # lid behind the glass progressively, from the top to the lash line.
        def ease(t):
            t=np.clip(t,0.,1.)
            return t*t*(3.-2.*t)
        face=(y<-.047)&(np.abs(dx)<.22)&(np.abs(dz)<.17)
        flat=y.copy()
        # The casting uses black enamel on the inner corners. Match those
        # polygons to the surrounding ceramic for the close focus blink.
        mid=np.empty(len(data.polygons)*3,dtype=np.float32)
        data.polygons.foreach_get('center',mid)
        ax,ay,az=(mid.reshape((-1,3))@transform[:3,:3].T+transform[:3,3]).T
        match=(np.abs(np.abs(ax)-.171)<.025)&(np.abs(az+.014)<.023)&(ay<-.07)
        mat=np.empty(len(data.polygons),dtype=np.int32)
        data.polygons.foreach_get('material_index',mat)
        mat[match&(mat==1)]=0
        data.polygons.foreach_set('material_index',mat)
        # Round the lacrimal joint on the original broken ceramic casting.
        tip=np.sqrt(((dx+.111)/.038)**2+((dz+.024)/.029)**2)
        t=ease((1-tip)/.54)*face
        flat+=.62*t*(-.148-.24*(dx+.11)-.08*dz-y)
        r=np.hypot(dx,dz)
        c=np.sqrt(np.maximum(0.,.178**2-r**2))
        cover=.011*ease((.11-r)/.054)
        area=ease((.181-r)/.025)*face
        for i in range(11):
            q=i*.1
            # The hinge follows the upper curve of the eyeball. The lower
            # lip moves only about half as far as the upper one.
            width=.152*(.78+.22*q)
            axial=np.abs(dx)/width
            half=np.sqrt(np.maximum(0.,1-axial**1.86))
            crease=-.025+.018*q+.12*dx-.31*dx**2
            top=crease+(.075*q)*half
            bottom=crease-(.056*q)*half
            d=np.maximum.reduce([dz-top,bottom-dz,np.abs(dx)-width])
            glass=self.offset+.043*(1-ease(q/.3))-c-cover
            surface=glass-.021+.085*ease((.017-d)/.051)+.29*(y+.185-3.4*dx**2-5*dz**2)
            region=area*ease((.047-d)/.022)
            target=flat.copy()
            target+=region*ease(q/.16)*(surface-target)
            sculpt(f'Lid {i:02d}',target)
        self.lids=self.shapes[-1]

    def aperture(self,opening):
        if len(self.shapes)==1:
            self.lids.value=opening
            return
        for i,shape in enumerate(self.shapes):
            shape.value=max(0.,1.-abs(i-opening*10))

    def optic(self,side):
        eye=part('Ocular gimbal',parent=self.rig,loc=(side*self.eye_x,self.offset,self.eye_z))
        self.eyes.append(eye)
        lens('Graphite cornea',eye,.178,self.optical)
        def curve(r,offset=0):return (r,sqrt(.178**2-r*r)+offset)
        def ring(name,m,inner,outer,h=.0012,parent=eye):
            return annulus(name,m,parent,[curve(inner,h),curve((inner+outer)*.5,h+.0008),curve(outer,h)])
        ring('Sapphire lens',self.glass,.000001,.071)
        ring('Iris seat',self.copper,.063,.066,.002)
        ring('Limbus',self.black,.067,.073,.002)
        ring('Edge etching',self.silver,.074,.0755,.002)
        ring('Photon ring',self.light,.055,.06,.0028)
        ring('Filament',self.light,.047,.048,.0026)
        ring('Blades',self.silver,.018,.045,.0028)
        rotor=part('Rotary stop',parent=eye)
        self.rotors.append(rotor)
        for j in range(24):
            phi=2*pi*j/24
            annulus('Brake',self.black,rotor,[curve(.024,.004),curve(.046,.0045)],3,
                    arc=(phi,phi+.125))
            if j%3==0:
                annulus('Code',self.light,rotor,[curve(.037,.005),curve(.046,.0055)],2,
                        arc=(phi+.165,phi+.214))
        pupil=part('Iris actuator',parent=eye,loc=(0,-.184,0))
        self.pupils.append(pupil)
        annulus('Pupil',self.black,pupil,[(.00001,.0015),(.02,.0007),(.029,-.0003)])
        annulus('Aperture',self.light,pupil,[(.027,.0006),(.029,.0004)])
        annulus('Red register',self.red,pupil,[(0,.00175),(.0035,.00168)])
        ring('Specular',self.glass,.080,.119,.0005)
        annulus('Quartz cover',self.lustre,eye,
            [curve(i*.004,.011-.006*(i/23)**2) for i in range(24)])

    def look(self,yaw,pitch,roll,gaze,look_up,blink,lit,iris,phase):
        turn=Euler((radians(pitch),radians(roll),radians(yaw)),'XYZ').to_matrix().to_4x4()
        self.rig.matrix_basis=M.Translation(self.pivot)@turn@M.Translation(-self.pivot)
        for i,eye in enumerate(self.eyes):
            eye.rotation_euler=(radians(-look_up),0,radians(gaze+(1-2*i)*2.8))
            eye.location.y=self.offset+(.043*(1-smooth((1-blink)/.3)) if self.actor=='Eve' else .047*blink)
            self.rotors[i].rotation_euler.y=phase*1.2+iris*.98
            self.pupils[i].scale=(iris,1,iris)
        self.aperture(1-blink)
        intensity(self.light,lit*.92)
        intensity(self.red,lit*4.2)
        intensity(self.fibre,lit*(.36 if self.lab else .96))
        for o,p in zip(self.fragmented,self.shards):
            o.location=p+V((.012*sin(phase*2),.025*cos(phase*3),.094*sin(phase*2.2)))
            o.rotation_euler.y=.108*sin(phase*2)
        return self.rig.matrix_basis
