"""The optical calibration chair and the blue-room patch bay."""
from math import sin,cos,pi,radians
from mathutils import Vector as V,Quaternion
import bpy as b
from optics import part,material,annulus,mesh,intensity,smooth,point

def box(name,p,center,span,m,edge=0):
    x,y,z=[a/2 for a in span]
    v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    f=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    return mesh(name,v,f,m,p,center,edge)

def shaft(name,p,center,r,depth,m,axis='x',n=48):
    h=depth*.5
    edge=min(.009,.085*r,h*.22)
    obj=annulus(name,m,p,[(0,h),(r-edge,h),(r,h-edge),(r,-h+edge),
                        (r-edge,-h),(0,-h)],n,center,smooth=False)
    if axis=='x':obj.rotation_euler.z=pi/2
    if axis=='z':obj.rotation_euler.x=pi/2
    return obj

def wire(p,points,radius,m):
    d=b.data.curves.new('Umbilical','CURVE')
    d.dimensions='3D'
    d.bevel_depth=radius
    d.bevel_resolution=2
    s=d.splines.new('BEZIER')
    s.bezier_points.add(len(points)-1)
    for v,xyz in zip(s.bezier_points,points):
        v.co=xyz
        v.handle_left_type=v.handle_right_type='AUTO'
    d.materials.append(m)
    return part('Umbilical',d,p)

def lamp(name,xyz,rgb,w,h,power,roll=0,target=(0,0,0)):
    d=b.data.lights.new(name,'AREA')
    d.color=rgb
    d.shape='RECTANGLE'
    d.size=w
    d.size_y=h
    d.energy=power
    o=part(name,d,loc=xyz)
    o.rotation_euler=((V(target)-o.location).to_track_quat('-Z','Y')@Quaternion((0,0,1),radians(roll))).to_euler()
    return o

class Room:
    def __init__(self,actor,kind):
        self.actor=actor
        self.kind=kind
        self.back=part('Stage')
        self.gun=material('Brushed nickel',(.21,.25,.29),.23,.88)
        self.tungsten=material('Brass tooling',(.47,.21,.086),.26,.9)
        self.black=material('Titanium',(.028,.039,.045),.32,.68)
        self.satin=material('Ceramic',(.52,.49,.44),.24,.33)
        self.pipe=material('Rubber',(.009,.012,.015),.47,.28)
        self.honey=material('Sodium',(.38,.27,.16),.36,.4,(1,.51,.21),2.5)
        self.cyan=material('Polarised',(.18,.21,.32),.3,.41,(.35,.71,1),1.5)
        self.panel=material('Diffuser',(.42,.39,.36),.3,.2,(1,.86,.69),2.35)
        self.hot=material('Status',(.3,.021,.012),.23,.25,(1,.008,.014),4.3)
        self.clamps=[]
        self.rotors=[]
        self.bay()
        if kind=='birth':
            self.cradle()
            self.worklights()
        else:
            self.console()
        self.coupler()

    def bay(self):
        p=self.back
        warm=self.kind=='birth'
        wall=self.satin if warm else self.black
        box('Perimeter',p,(0,6,0),(26,.15,8),wall)
        for i in range(-6,7):
            x=i*1.67
            box('Joint',p,(x,5.5,0),(.23,.52,8),self.gun,.032)
            if warm:
                box('Inspection glass',p,(x+.78,5.66,.92),(1.38,.18,3.3),self.panel if i%3==1 else self.satin,.035)
                box('Filament',p,(x-.09,5.2,.66),(.037,.04,3.12),self.honey)
                box('Running rail',p,(x+.53,5.12,-.33),(1.66,.2,.16),self.gun)
            else:
                for k in range(4):
                    box('Optical patch',p,(x+.76,5.28,.32-k*.25),(1.3,.22,.21),self.black,.018)
                    for j in range(7):
                        if (i*j+k*3+7)%5<2:
                            box('Readout',p,(x+.22+j*.074,5.164,.32-k*.25),(.033,.02,.017),self.cyan)
            for side in (-1,1):
                if x<.0:continue
                q=box('Collar',p,(side*5.6,x,0),(.15,.23,6),self.gun)
                if warm:
                    box('Return',p,(side*5.73,x+.81,0),(.1,1.2,5),self.satin)
                    box('Keyway',p,(side*5.47,x+.6,0),(.045,.115,3.2),self.panel)
        if warm:
            for i in (-1,1):
                box('Gantry',p,(i*2.39,1.3,0),(.15,1.15,5.3),self.gun,.025)
                box('Work light',p,(i*2.39,.71,.35),(.108,.08,2.4),self.panel,.013)
                box('Black posts',p,(i*3.26,1.2,0),(.32,.24,6),self.black,.024)

    def coupler(self):
        p=self.back
        for i,(radius,height,m) in enumerate([(.65,.18,self.black),(.39,.13,self.tungsten),(.59,.15,self.gun)]):
            shaft('Seat',p,(0,.48,-1.58-.15*i),radius,height,m,'z')
        for i in range(16):
            angle=2*pi*i/16
            shaft('Return spring',p,(.41*sin(angle),.48+.41*cos(angle),-1.52),.016,.54,self.gun,'z',12)
        shaft('Drive shaft',p,(0,.48,-2.42),.39,1.14,self.black,'z')

    def cradle(self):
        p=self.back
        gimbal=part('Rotating carousel',parent=p,loc=(0,1.24,-.126))
        self.carousel=gimbal
        annulus('Sterile field',self.gun,gimbal,[(1.365,.082),(1.375,.12),(1.516,.121),
                (1.518,-.12),(1.365,-.12),(1.365,.082)],160,smooth=False)
        annulus('Annealed rim',self.tungsten,gimbal,[(1.378,.124),(1.393,.124)],160)
        for i in range(20):
            a=i*2*pi/20
            arc=(a+.018,a+.296)
            annulus('Reflector',self.satin if i%5 else self.black,gimbal,
                    [(1.397,.121),(1.41,.139),(1.498,.139),(1.509,.121)],12,arc=arc,smooth=False)
            annulus('Index',self.honey if i%4==0 else self.gun,gimbal,
                    [(1.414,.14),(1.433,.14)],12,arc=(a+.027,a+.26))
            for angle in (a+.042,a+.273):
                shaft('Hex stud',gimbal,(1.471*cos(angle),-.141,1.471*sin(angle)),.012,.015,self.black,'y',6)

        for side in (-1,1):
            q=part('Clamp',parent=p)
            self.clamps.append((q,side))
            box('White cover',q,(side*.56,.05,0),(.28,.49,.57),self.satin,.04)
            box('Ram',q,(side*.51,.05,0),(.41,.44,.42),self.black,.023)
            box('Collar',q,(side*.48,-.187,0),(.22,.03,.25),self.gun,.016)
            for k in range(5):
                box('Slot',q,(side*.472,-.206,-.07+.035*k),(.133,.016,.018),self.pipe,.004)
            box("Press",p,(side*3.24,.55,-.16),(.36,.8,2.74),self.black,.04)
            for zz in (-.12,.12):
                shaft('Slide',q,(side*.9,-.012,zz),.045,.55,self.gun)
                shaft('Ram',q,(side*2.42,-.012,zz),.071,2.90,self.black)
            for j,(offset,radius,length,m) in enumerate([(.026,.115,.053,self.pipe),
                    (.068,.149,.04,self.tungsten),(.105,.131,.04,self.gun),(.225,.108,.25,self.black)]):
                shaft('Cup',q,(side*offset,0,0),radius,length,m)
            rotor=part('Focus screw',parent=q,loc=(side*.165,0,0))
            self.rotors.append((rotor,side))
            for angle in [k*2*pi/14 for k in range(14)]:
                ob=box('Spline',rotor,(0,.104*cos(angle),.104*sin(angle)),(.105,.018,.021),self.gun,.004)
                ob.rotation_euler.x=angle
            shaft('Amber trail',q,(side*.265,0,0),.112,.026,self.honey)
            for j in range(3):
                wire(q,[(side*.55,.17,-.15),(side*.6,.3,-.47),
                        (side*(.89+j*.091),.25,-.99),(side*(1.2+j*.14),.21,-1.27), (side*(1.35+j*.14),.22,-3.1)],
                        .019 if j==1 else .026,self.pipe if j!=1 else self.tungsten)
            near=part('Carriage',parent=p,loc=(side*2.02,-.61,0))
            shaft('Vertical guide',near,(0,0,0),.059,5.2,self.gun,'z')
            box('Arm',near,(side*.2,-.1,0),(.23,.16,5.4),self.black,.022)
            for i in range(3):
                shaft('Pitch collar',near,(0,0,-.35+.35*i),.104,.13,self.black,'z')
                shaft('Edge',near,(0,0,-.41+.35*i),.107,.018,self.tungsten,'z')

    def worklights(self):
        self.top=lamp('Surgical light',(-.53,.12,3.19),(1,.7,.45),2.3,.65,93)
        self.key=lamp('Diffusion',(-2.72,-2.4,1.32),(.74,.87,1),.85,2.3,148,-11)
        self.edge=lamp('Inspection',(1.59,.37,1.27),(1,.6,.31),.34,2.42,112,9)
        self.strip=lamp('Calibration line',(1.15,-2.21,.12),(1,.75,.48),2.12,.072,0)
        self.wall=lamp('Scrim',(0,2.4,1.33),(1,.71,.51),4.8,1.26,340,target=(0,5.4,.4))
        self.catch=lamp('Return',(.22,-3.8,.09),(.68,.82,1),1.56,.45,24)

    def console(self):
        self.sign=-1 if self.actor=='Ada' else 1
        d=self.sign
        self.key=lamp('Isolation',(-1.84*d,-1.04,2.67),(.57,.77,1),.78,1.9,108,-13)
        self.edge=lamp('Wire',(.98*d,1.6,.94),(.69,.91,1),.29,2.4,115)
        self.red=lamp('Call light',(1.4*d,-.19,-1.14),(1,.008,.01),1.29,.36,17)
        self.reflect=lamp('Monitor',(-.7*d,-2.24,-.6),(.48,.65,.84),.91,.39,15)
        self.catch=lamp('Level',(1.51*d,-2.44,.88),(.56,.77,1),.097,1.28,19)
        self.strip=lamp('Return',(-2.11*d,.85,-.3),(.29,.64,1),.25,2.17,61)
        if self.kind=='plan':
            for i in (-1,1):
                box('Uplink',self.back,(i*1.64,.72,-.33),(.41,.44,4.8),self.black,.031)
                box('Lamp',self.back,(i*1.529,.495,.64),(.028,.04,.93),self.cyan,.011)
                for j in range(6):
                    box('Splitter',self.back,(i*1.64,.47,-.2-j*.084),(.28,.08,.03),self.gun,.007)

    def expose(self,t,level,beat):
        if self.kind=='birth':
            for p,side in self.clamps:
                d=point(t,.19+.05*side,.68+.05*side)
                p.location=(side*(.815+.75*d),.56,-.246+.16*d)
            for rotor,side in self.rotors:
                rotor.rotation_euler.x=side*point(t,.035,.54)*2.15
            self.carousel.rotation_euler.y=-.19+1.47*(.37*t+.63*point(t,.05,.96))
            self.strip.location.z=1.12-2.46*t
            self.strip.data.energy=6+46*sin(pi*t)**2
            self.top.data.energy=64+71*point(t,.04,.41)
            self.key.data.energy=65+83*point(t,.11,.8)
            self.edge.data.energy=88+37*level
            if self.actor=="Atlas":
                self.catch.data.energy=50+level*18
            intensity(self.honey,1.+level*3)
        else:
            self.key.data.energy=(110+16*sin(t*4.3))*level
            self.edge.data.energy=(91+53*t)*level
            self.red.data.energy=(8.+18*beat)*level
            self.reflect.data.energy=(14+16*beat)*level
            self.catch.location.x=self.sign*(1.62-.64*t)
            self.catch.data.energy=20*level
            self.strip.data.energy=50*level
            intensity(self.cyan,.68*level)
