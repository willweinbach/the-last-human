"""Memorial garden and the rail viaduct. The same block in two futures."""
from sets import *
from cast import partners, observer, human, robot


class Batch:
    """Group the small repeated rigid parts into one mesh per finish."""
    def __init__(self): self.groups={}

    def add(self,m,verts,faces):
        v,f=self.groups.setdefault(m,([],[])); b=len(v)
        v.extend(verts); f.extend(tuple(i+b for i in face) for face in faces)

    def slab(self,m,p,d):
        x,y,z=p; a,b,c=(w*.5 for w in d)
        self.add(m,[(x-a,y-b,z-c),(x+a,y-b,z-c),(x+a,y+b,z-c),(x-a,y+b,z-c),
                    (x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y+b,z+c),(x-a,y+b,z+c)],
                 [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

    def stem(self,m,a,b,r,t):
        direction=(b-a).normalized()
        l=direction.orthogonal().normalized()
        w=l.cross(direction)
        ring=[l*cos(i*TAU/6)+w*sin(i*TAU/6) for i in range(6)]
        self.add(m,[a+r*d for d in ring]+[b+t*d for d in ring],
                 [(i,i+6,(i+1)%6+6,(i+1)%6) for i in range(6)])

    def done(self,name,parent=None):
        for m,(v,f) in self.groups.items(): mesh(name+' • '+m.name,v,f,m,parent=parent)
        self.groups.clear()


def texture(m,kind,size,amount=.53):
    p=Path(__file__).resolve().parents[2]/'public/materials'/(kind+'.color.webp')
    t=m.node_tree; new=t.nodes.new; link=t.links.new
    im=new('ShaderNodeTexImage')
    im.image=bpy.data.images.load(str(p),check_existing=True)
    im.projection='BOX'; im.projection_blend=.16
    coords=new('ShaderNodeTexCoord'); v=new('ShaderNodeVectorMath')
    v.operation='SCALE'; v.inputs['Scale'].default_value=1/size
    link(coords.outputs['Object'],v.inputs[0]); link(v.outputs[0],im.inputs[0])
    bs=t.nodes.get('Principled BSDF')
    mix=new('ShaderNodeMixRGB'); mix.blend_type='OVERLAY'
    mix.inputs[0].default_value=amount; mix.inputs[1].default_value=bs.inputs['Base Color'].default_value
    link(im.outputs[0],mix.inputs[2]); link(mix.outputs[0],bs.inputs['Base Color'])
    return m


def weather(s,good,evening):
    # The same physical sun becomes a cold overcast sky on the dry side.
    studio(s,.44 if good else (.042 if evening else .20),(1,1,1))
    t=s.world.node_tree; new=t.nodes.new; link=t.links.new
    tex=new('ShaderNodeTexEnvironment')
    tex.image=bpy.data.images.load(str(ASSETS/'qwantani_dusk_2_puresky.hdr'))
    uv=new('ShaderNodeTexCoord')
    rot=new('ShaderNodeMapping'); rot.inputs['Rotation'].default_value.z=-2.56
    link(uv.outputs['Generated'],rot.inputs[0])
    link(rot.outputs[0],tex.inputs[0])
    col=new('ShaderNodeMixRGB');col.blend_type='MULTIPLY';col.inputs[0].default_value=1
    col.inputs[2].default_value=(1,.98,.92,1) if good else (.51,.73,.99,1)
    link(tex.outputs[0],col.inputs[1]); link(col.outputs[0],t.nodes.get('Background').inputs[0])
    s.view_settings.exposure=-.34 if good else (.01 if not evening else -.12)
    d=bpy.data.lights.new('April sun' if good else 'Winter light','SUN')
    d.angle=.019 if good else .28
    d.energy=8.1 if good else (.034 if evening else .47)
    d.color=(1,.636,.324) if good else (.88,.85,.78)
    obj('Sun through cloud',d,(-10,25,9)).rotation_euler=V((.048 if good else .42,-1,-.266 if good else -.37)).to_track_quat('-Z','Y').to_euler()


def air(m,dist,good):
    # Aerial perspective in linear radiance at each skyline depth.
    t=m.node_tree; out=t.nodes.get('Material Output').inputs[0]
    a=t.nodes.new('ShaderNodeEmission')
    a.inputs[0].default_value=(.54,.647,.709,1) if good else (.165,.198,.245,1)
    a.inputs[1].default_value=.62 if good else .39
    mix=t.nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value=1-exp(-(dist/415)**1.37) if good else 1-exp(-dist/205)
    t.links.new(out.links[0].from_socket,mix.inputs[1])
    t.links.new(a.outputs[0],mix.inputs[2])
    t.links.new(mix.outputs[0],out)
    return m


def skyline(good,evening,detail):
    rng=Random(6681)
    inset=Random(1644)
    for rank,y in enumerate([90,160,280,435,680]):
        row=Batch()
        def tint(col,rough=.52,met=.22,emit=0):
            return air(mat('District %d'%rank,col,rough,met,emit),y,good)
        steel=tint((.096,.136,.156),.31,.5)
        sun=tint((.51,.473,.375),.34,.39)
        white=tint((.592,.613,.594))
        roof=tint((.128,.132,.129))
        green=tint((.067,.153,.037))
        warm=tint((.9,.526,.17),.42,.19,1.01)
        cloudy=tint((.546,.571,.634),.19,.57)
        shade=tint((.363,.344,.271),.657,.01)
        prism=tint((.258,.314,.346),.085,.85)
        frame=tint((.028,.046,.078),.266,.64)
        blue=[tint(col,.16,.73) for col in [(.104,.154,.178),(.22,.284,.302),(.286,.308,.352),(.095,.105,.134)]]
        for k in range(-5-rank*2,6+rank*2):
            x=(47+rank*7)*k+rng.uniform(-8,8)
            if abs(x)>y*1.42+62: continue
            z=rng.choice([13,23,32,42,65,76,111,137,172])*min(1,.4+.22*rank)+rng.uniform(-9,9)
            if rank<2 and abs(k)<2: z=2+rank*13-abs(k)*8
            b=y+rng.uniform(-16,21)
            if k==0 and rank==2:
                # Keep the sun aisle open behind the horizontal walkway.
                z=min(z,41)
            w=rng.uniform(19,34); d=rng.uniform(20,31)
            accent=rng.choice([steel,white,roof,sun])
            row.slab(rng.choice(blue),(x,b,(z-70)/2),(w,d,z+70))
            row.slab(accent,(x,b,z), (w+.54,d+.47,.81))
            for j in range(rng.randint(3,9)):
                vx=x+w*rng.uniform(-.31,.31); vy=b+d*rng.uniform(-.39,.39)
                h=rng.uniform(.76,4.8)
                row.slab(roof,(vx,vy,z+h/2),(rng.uniform(1,6),3,h))
                if j==0 and rank<3:
                    for v in range(5):
                        row.slab(steel,(vx,vy-1.53,z+.25+h*v/5),(3.1,.096,.133))
                if j<2:
                    row.slab(steel,(vx,vy,z+4),(rng.uniform(.075,.32),.13,8+j*3))
            h=3.46 if rank<2 else 4.06
            levels=int((z+32)/h)
            if not detail or rank>2:levels=min(levels,25)
            for j in range(levels):
                z0=z-j*h
                slab=1.86 if j%7==0 and rank<3 else .24
                row.slab(accent,(x,b,z0-.18),(w+slab,d+slab,.285 if j%7 else .65))
                if good and j%7==0 and rank<3:
                    row.slab(green,(x,b-d*.5-.42,z0+.36),(w,.88,.7))
                if rank<3:
                    for g in range(0,int(w/2.8),2):
                        if rng.random()<.81:
                            row.slab(warm if good and rng.random()<.11 else rng.choice(blue),
                                     (x-w/2+1.55+2.8*g,b-d*.5-.042,z0-1.7),(2.59,.115,2.58))
                if rank<3 and detail:
                    # Exterior blinds and vertical mullions break up the
                    # skyline into floors and rooms at oblique angles.
                    row.slab(frame,(x,b-d*.5-.145,z0-.61),(w,.071,.082))
                    for window in range(1,round(w/1.36)):
                        centre=x-w*.5+window*1.36
                        row.slab(frame,(centre,b-d*.5-.173,z0-1.748),(.072,.11,3.42))
                        if inset.random()<.63:
                            finish=inset.choice([prism,prism,cloudy,shade,*blue])
                            height=inset.uniform(.42,2.89)
                            row.slab(finish,(centre-.68,b-d*.5-.141,z0-.43-height*.5),(1.3,.046,height))
                        if j%7==0 and good and inset.random()<.81:
                            height=inset.uniform(.71,1.88)
                            row.slab(steel,(centre,b-d*.5-.81,z0+height*.5),(.055,.055,height))
                            row.stem(green,V((centre,b-d*.5-.98,z0+height*.45)),V((centre+.14,b-d*.5-1,z0+height)),.57,.29)
            for i in range(-5,6):
                row.slab(accent,(x+i*w/10,b-d/2-.111,(z-35)/2),(.162,.265,z+35))
                row.slab(steel,(x-w/2-.063,b+i*d/10,(z-35)/2),(.194,.15,z+35))
        row.done('City • layer %d'%rank)


def commuter(good,stage):
    bone=mat('Porcelain train',(.52,.582,.596),.245,.45,wear=(8,.001,.26),coat=.32)
    basalt=mat('Rail',( .078,.093,.095),.46,.37)
    car=mat('Window band',(.034,.059,.067),.185,.62,coat=.44)
    accent=mat('Commuter line',(.021,.35,.316) if good else (.196,.121,.056),.31,.33)
    glasslight=mat('Sitting compartment',(.48,.337,.19) if good else (.041,.049,.048),.25,.26,.85 if good else 0)
    bridge=Batch()
    for x in range(-110,121,21):
        bridge.slab(basalt,(x,33,-20),(1.7,2.1,48))
        bridge.slab(basalt,(x,33,3.57),(2.61,3.4,1.85))
        bridge.slab(bone,(x,34.45,7.01),(.103,.11,5.73))
    for z,w,h,m in [(4.09,4.2,.97,basalt),(4.55,4.61,.32,bone),(4.83,2.72,.23,basalt),(9.74,.06,.034,basalt)]:
        bridge.slab(m,(0,33,z),(285,w,h))
    bridge.done('East line')
    root=obj('Eastbound',None,(0,33,0))
    if good:
        for f,x in [(-5,-54),(65,4),(135,62)]:
            key(root,'location',f,(x+{'pair':100,'gift':195,'horizon':279}.get(stage,0),33,0))
    for i in range(-2,3):
        x=i*16.7
        box('Train body',(x,0,6.61),(16.36,3,3.22),bone,.52,root)
        box('Window band',(x,-1.48,6.84),(15.94,.112,1.3),car,.052,root)
        box('Route stripe',(x,-1.51,5.93),(15.91,.051,.21),accent,.019,root)
        for j in range(-6,7):
            box('Window',(x+1.15*j,-1.542,6.84),(.936,.049,.814),glasslight,.02,root)
            if j%4:
                oval('Rider',(x+1.15*j,-1.57,6.56),(.15,.038,.25),car,root,6)
        for j in (-5,5): box('Motor',(x+j,0,5.11),(3.5,2.654,.64),basalt,.11,root)
        box('Bellows',(x-8.3,0,6.6),(.48,2.48,2.77),basalt,.075,root)


def grove(good):
    rng=Random(7004)
    bark=texture(mat('Plane bark',(.134,.08,.046),.72,wear=(13,.008,.4)),'wood',.81)
    foliage=[mat('Translucent leaves',col,.51,.02,.025) for col in [(.058,.135,.018),(.18,.294,.033),(.278,.36,.052),(.068,.213,.052)]]
    for m in foliage:
        t=m.node_tree;out=t.nodes.get('Material Output').inputs[0]
        through=t.nodes.new('ShaderNodeBsdfTranslucent')
        through.inputs[0].default_value=m.diffuse_color
        mix=t.nodes.new('ShaderNodeMixShader');mix.inputs[0].default_value=.37
        t.links.new(through.outputs[0],mix.inputs[2]);t.links.new(out.links[0].from_socket,mix.inputs[1]);t.links.new(mix.outputs[0],out)
    def tree(x,y,h):
        leaves=Batch();wood=Batch()
        def bough(a,d,r,k):
            v=d.normalized()
            b=a+d
            wood.stem(bark,a,b,r,r*.62)
            if k>0:
                for j in range(3):
                    angle=rng.random()*TAU
                    turn=V((cos(angle),sin(angle),rng.uniform(-.26,.55)))
                    branch=(v*.65+turn*(.3 if j==0 else .98)+V((0,0,.13))).normalized()
                    bough(a+d*rng.uniform(.6,.99),branch*d.length*rng.uniform(.52,.84),r*.58,k-1)
            elif good:
                for j in range(32):
                    mid=b+V([rng.uniform(-1,1) for _ in range(3)])*(h*.064)
                    u=V((rng.random()-.5,rng.random()-.5,rng.uniform(-.5,.3))).normalized()*(h*rng.uniform(.01,.026))
                    side=u.cross(V((0,0,1)))*.59
                    leaves.add(rng.choice(foliage),[mid-u,mid+side,mid+u,mid-side,mid+V((0,0,.012))],
                               [(0,1,4),(1,2,4),(2,3,4),(3,0,4)])
        bough(V((x,y,.52)),V((rng.uniform(-.19,.19),0,h*.41)),.025*h,5 if h>3.4 else 4)
        wood.done('Branches')
        if good:
            pivot=obj('Crown',None,(0,0,0))
            leaves.done('Crown',pivot)
            phase=rng.uniform(0,6.28)
            for t in range(-10,250,10):
                key(pivot,'location',t,(.04*sin(.096*t+phase),.013*cos(t*.131+phase),.006*sin(t*.14)))
    for x,y,h in [(-4.1,3.7,4.8),(3.95,3.54,4.2),(-7.82,9.1,6.32),(7.12,8.6,4.4),
                  (2.4,10.5,2.8),(-2,11.24,2.7),(-8,-.32,5.3),(8,-1,6.1)]:
        tree(x,y,h)


def blooms(p,dimension,seed,dry=False,count=230):
    rng=Random(seed)
    stems=Batch()
    green=[mat('Sage',k,.54,0,.05) for k in ([(.161,.101,.046),(.34,.223,.116)] if dry else [(.037,.14,.044),(.19,.31,.042)])]
    petals=[mat('Cosmos',k,.43,0,.085) for k in [(.97,.433,.015),(.97,.749,.51),(.73,.093,.041),(.61,.153,.314)]]
    for i in range(count):
        start=V(p)+V((rng.uniform(-.5,.5)*dimension[0],rng.uniform(-.5,.5)*dimension[1],0))
        d=V((rng.uniform(-.156,.156),rng.uniform(-.146,.146),rng.uniform(.193,.59)))
        if dry:d.z*=.64
        tip=start+d
        stems.stem(green[0],start,tip,.0026,.0012)
        for j in range(7):
            a=2.4*j+rng.random()
            q=start+d*rng.uniform(.1,.81)
            u=V((cos(a),sin(a),rng.uniform(-.1,.75)))*rng.uniform(.081,.18)
            side=V((u.y,-u.x,0))*.15
            stems.add(rng.choice(green),[q,q+.4*u+side,q+u,q+.5*u-side],[(0,1,2),(0,2,3)])
        if i%3 or dry: continue
        col=rng.choice(petals)
        for j in range(9):
            a=j*TAU/9
            u=V((cos(a),sin(a),rng.uniform(.1,.8)))*.033
            w=V((u.y,-u.x,0))*.27
            stems.add(col,[tip,tip+u*.72+w,tip+u,tip+u*.72-w],[(0,1,2),(0,2,3)])
        stems.stem(petals[0],tip,tip+V((0,0,.012)),.01,.006)
    stems.done('Planter • %s'%seed)


def terrace(good,stage):
    stone=texture(mat('Limestone',(.38,.362,.321) if good else (.184,.168,.148),.64,wear=(42,.002,.38)),'concrete',2.5,.86)
    joint=mat('Joint',(.049,.045,.039))
    metal=mat('Stanchions',(.134,.18,.19),.33,.78,wear=(66,.00021,.25))
    soil=mat('Loam',(.051,.032,.011),.89,wear=(11,.017,.4))
    oak=texture(mat('Cedar',(.364,.19,.083),.47,wear=(42,.001,.24,5)),'wood',1.4)
    box('Plinth',(0,0,-.295),(26,31,.48),joint)
    slabs=Batch(); rng=Random(15)
    for i in range(-10,11):
        for j in range(-15,18):
            slabs.slab(stone,(i*1.271+.63*(j%2),j*.854,-.036+rng.uniform(-.001,.001)),(1.265,.849,.071))
    slabs.done('Rain channels')
    for i in range(-12,13,2):
        tube('Railing',(i,13,0),(i,13,1.12),.034,metal)
    for z in (.23,.57,1.1):tube('Barrier',(-12,13,z),(12,13,z),.029,metal)
    for i,(x,y,w,h) in enumerate([(-4.3,3.8,3.1,1.56),(4.31,3.67,3.28,1.65),(-8,9.13,4.1,2.3),
            (7,8.5,4.3,2.4),(0,11.05,7.44,1.89),(-8,0,2,8),(8,0,2,8),
            (-2.3,-1.16,2.26,.88),(2.62,-1.2,2.54,.82)]):
        box('Coping',(x,y,.296),(w,h,.592),stone,.046)
        box('Soil',(x,y,.58),(w-.2,h-.2,.04),soil,.015)
        for j in range(4):
            box('Timber cladding',(x,y-h*.5-.014,.109+j*.121),(w-.059,.052,.108),oak,.005)
        if abs(x)<7 or stage in ('garden','horizon'):
            blooms((x,y,.597),(w-.23,h-.2),i,not good,210 if good else 75)
    for x in (-3.4,3.4):
        box('Bench base',(x,1.81,.211),(2.06,.51,.396),stone,.029)
        for i in range(5):box('Bench slat',(x,1.57+i*.12,.438),(2.22,.112,.052),oak,.007)
    if good:
        # Lightweight bifacial solar shade above the side galleries.
        cell=mat('Solar glass',(.019,.056,.112),.176,.62,coat=.37)
        for side in (-1,1):
            x=side*6.3
            for i in range(5):
                # Interrupted bays let the mature crowns clear the panels.
                if i in (1,3):continue
                y=i*2.9-.64
                tube('Post',(x,y,0),(x,y,3.72),.064,metal)
                tube('Strut',(x,y,2.46),(x-1.26*side,y,3.45),.036,metal)
                for j in range(4):
                    if i in (0,4) and j==(3 if side>0 else 0):continue
                    xx=x+(j-1.5)*.91
                    box('Solar slat',(xx,y,3.76+side*(xx-x)*.23),(.906,2.8,.064),cell,.013,rot=(0,-side*.23,0))
                    for oy in (-1.38,0,1.38):
                        box('Edge rail',(xx,y+oy,3.742+side*(xx-x)*.23),(.92,.036,.067),metal,.003,rot=(0,-side*.23,0))


def garden(s,stage,good):
    evening=stage=='vigil'
    weather(s,good,evening)
    skyline(good,evening,stage in ('garden','horizon'))
    commuter(good,stage)
    terrace(good,stage)
    horizon(s,good,stage)
    grove(good)
    if good:
        sunrise()
        light(s,'Gap between the towers',(-1.36,18.47,5.27),(0,.9,.51),10120,(1,.683,.397),1.48,1.49)
        if stage in ('pair','gift','horizon','garden'):
            # Backlit seed husks cross between the focus planes.
            rng=Random(770)
            seed=mat('Drifting seed',(.87,.746,.562),.82,.07,.4)
            for i in range(89):
                p=V((rng.uniform(-5,1.72),rng.uniform(-1.66,3.31),rng.uniform(.68,3.76)))
                f0={'garden':-120,'pair':0,'gift':0,'horizon':222}[stage]
                r=rng.uniform(.0013,.0031)
                d=oval('Seed',p,(r*.72,r,r*1.67),seed,n=4)
                for f in range(-18,260,15):
                    t=(f+f0)/24
                    key(d,'location',f,p+V((.337*t+.046*cos(2*t+i),.197*sin(t+i),.071*sin(2*t+i)-.084*t)))
                    key(d,'rotation_euler',f,(2.31*t,i+3.91*t,1.2*t))
    if good:
        light(s,'Canvas bounce',(-.45,-1.91,2.12),(0,0,1.2),26,(1,.86,.74),1.27,1.37)
        light(s,'Rim from greenhouse',(-1.61,1.65,2.7),(0,0,1.1),179,(1,.709,.423),1.42,1.17)
        # Use the same performance clock through all four coverage angles.
        partners(s,{'garden':-120,'pair':0,'gift':0,'horizon':222}[stage])
        if stage!='gift':
            # Each performer has a clear lane. Their walk cycles pick up on
            # exactly the same foot on either side of each cut.
            offset={'garden':-120,'pair':0,'horizon':222}[stage]
            if stage!='horizon':human('female-mechanic',(2.961+offset*.039975,5.54,0),pi*.5,.78,5+offset)
            if stage!='horizon':human('man',(-.37-offset*.04459,6.79,0),-pi*.5,.87,12+offset)
            if stage!='horizon':human('business-woman',(-1.32,4.21-offset*.03126,0),0,.61,18+offset)
            if stage=='horizon':
                human('female-mechanic',(5.82,5.54,0),-pi*.5,.67,3)
                human('man',(-5.08,6.41,0),pi*.5,.83,12)
            robot((-2.44,1.06,0),-1,False,.98,2,offset)
            robot((3.84,.57,0),1.86,False,.964,1,offset)
            observer('hiker',(4.806,.834,0),-1.15,slump=.19)
        if stage=='pair':
            camera(s,[(0,(-2.196,-2.2,1.505),(.085,-.016,1.303),(.43,-.041,1.477)),
                      (66,(-1.535,-2.252,1.483),(.051,-.014,1.319),(.4,-.08,1.497)),
                      (121,(-.755,-2.22,1.376),(.008,0,1.346),(0,-.17,1.12))],2.06,49)
        elif stage=='gift':
            camera(s,[(119,(.24,-.978,1.315),(.026,-.16,1.123),(0,-.17,1.135)),
                      (165,(.035,-.94,1.27),(-.055,-.17,1.115),(-.064,-.17,1.12)),
                      (226,(-.171,-.953,1.34),(-.123,-.17,1.261),(-.11,-.18,1.243))],5.6,61)
        elif stage=='horizon':
            # Continue after the transfer as the camera clears the pergola.
            camera(s,[(0,(.2,-3.2,1.27),(0,.3,1.17),(0,0,1.1)),
                      (51,(-.86,-7.01,2.74),(0,2.18,1.94),(0,0,1.33)),
                      (104,(-4.39,-15.3,6.04),(.24,7.83,9.85),(0,35,6.82))],7.2,28)
    else:
        from relief import aftermath
        aftermath(s,stage)
    if stage=='garden':
        camera(s,[(36,(-4.7,-10.1,4.13),(.24,4.25,2.27),(0,2,1.22)),
                  (79,(-2.3,-6.96,3.02),(0,3.42,1.32),(0,.74,1.45)),
                  (122,(-.64,-4.36,1.31),(-.2,1.04,1.45 if good else 1.12),(0,0,1.24))],6.2,32)



def grow(tower,base,radial,tangent,foliage,rng):
    # Living parapet. Branch into small irregular crowns so the edge of a
    # garden highlights against the sky. Vines hang over the drip channel.
    up=V((0,0,1))
    for j in range(rng.randrange(4,8)):
        stem=base+tangent*rng.uniform(-1,1)+radial*rng.uniform(-.48,.19)
        tip=stem+up*rng.uniform(.6,2.21)+tangent*rng.uniform(-.68,.68)
        reach=rng.uniform(.18,.57)
        for k in range(13):
            phi=rng.random()*TAU
            q=(sin(phi)*tangent+cos(phi)*radial)*rng.uniform(.1,1)
            p=tip+q*reach+up*rng.uniform(-.4,.27)
            a=p+q*reach*.48+up*rng.uniform(-.32,.17)
            b=p+V((q.y,-q.x,.07))*.247
            color=rng.choice(foliage)
            tower.add(color,[p,a,b,stem],[(0,1,2),(1,3,2),(0,3,1)])
    for j in range(7):
        x=base+radial*.13+tangent*rng.uniform(-1,1)+up*rng.uniform(.19,.55)
        v=rng.uniform(-1.68,-.17)
        y=x+up*v+radial*rng.uniform(.02,.24)+tangent*rng.uniform(-.19,.19)
        tower.add(rng.choice(foliage),[x,y,x+tangent*rng.uniform(.072,.34)],[(0,1,2)])


def wind_garden(good,stage):
    # Two ridges of coastal turbines stand beyond the low-rise district.
    nacelle=air(mat('Turbine • ivory',(.7,.74,.768),.32,.41),339,good)
    brass=air(mat('Collector',(.31,.346,.381),.26,.71),339,good)
    rng=Random(159)
    offset={'horizon':222,'gift':0,'garden':-120}.get(stage,0)
    for i in range(7):
        x=155+i*40
        h=rng.uniform(58,89)
        base=V((x,349+i*7,h))
        tube('Tower',base-V((0,0,h+12)),base,1.87,nacelle,n=24,r2=.87)
        root=obj('Generator',None,base)
        root.rotation_euler.z=rng.uniform(-.42,.26)
        box('Nacelle',(0,.58,0),(2.35,5.74,1.91),nacelle,.61,root)
        wind=obj('Alternator',None,(0,-2.81,0),root)
        oval('Hub',(0,-.46,0),(1.49,1.84,1.49),brass,wind,16)
        start=rng.uniform(0,TAU)
        rate=rng.uniform(.42,.81) if good else 0
        for t in (-10,234):key(wind,'rotation_euler',t,(0,start+rate*(t+offset)/24,0))
        for j in range(3):
            r=Matrix.Rotation(TAU*j/3,3,'Y')
            verts=[r@V(v) for v in [(-.36,.03,.81),(.42,.03,.81),(.96,-.15,4.7),
                     (.041,-1.05,18.61),(-.17,-1,18.64),(-.68,.03,6.37),(-.19,-.37,5.1)]]
            mesh('Composite blade',verts,[(0,1,6),(1,2,6),(2,3,6),(3,4,6),(4,5,6),(5,0,6)],nacelle,parent=wind)


def horizon(s,good,stage):
    """The same twin apartment towers, seen on the far side of the line.
    Common structure, a different use for every setback.
    """
    rng=Random(7018)
    shade=Random(1157)
    roots=Random(559)
    if stage in ('garden','horizon'):wind_garden(good,stage)
    porcelain=air(mat('Sunshield',(.73,.688,.62),.38,.24),112,good)
    brass=air(mat('Balcony edges',(.43,.28,.138),.36,.67),112,good)
    panel=air(mat('Winter garden',(.093,.17,.184),.105,.86,wear=(.34,.014,.082),coat=.5),112,good)
    deep=air(mat('Recess',(.04,.064,.084),.34,.52),112,good)
    windows=[air(mat('Shutters',col,.22,.38),112,good) for col in
             [(.273,.248,.186),(.12,.151,.16),(.113,.197,.223),(.376,.373,.364)]]
    warm=air(mat('Conservatory',(.84,.44,.173),.34,.21,1.27),112,good)
    green=[air(mat('Terrace',c,.64),112,good) for c in [(.084,.151,.038),(.15,.297,.031),(.043,.085,.024),(.231,.287,.093),(.268,.361,.038)]]
    pearl=air(mat('Curtain',(.529,.456,.348),.78,.02),112,good)
    cooler=air(mat('Pavilion',(.63,.679,.581),.38,.38,1.05 if good else 0),112,good)
    lightglass=air(mat('Sea glass',(.228,.307,.314),.096,.79,wear=(.46,.022,.094),coat=.45),112,good)
    for x,y,height,radius in [(-41,119,26,13.6),(43,138,29,15.3),(-13,225,12,9.7),(12,225,15,10.5)]:
        tower=Batch()
        for level in range(-7,height):
            z=level*3.34
            u=level/height
            r=radius*(1-.28*smooth((u-.52)/.51)+.024*sin(level*.76))
            pos=V((x+sin(u*4.2)*2.6,y,z))
            count=36
            for j in range(count):
                a=TAU*j/count; b=TAU*(j+1)/count
                start=V((cos(a),sin(a),0))
                end=V((cos(b),sin(b),0))
                ledge=.72+(.72+.72*sin(level*.58+2*a))*(1.95 if level%5==1 else .51)
                def fin(lo,hi,r1,r2,m):
                    tower.add(m,[pos+start*r1+V((0,0,lo)),pos+end*r1+V((0,0,lo)),
                                 pos+end*r2+V((0,0,hi)),pos+start*r2+V((0,0,hi))],[(0,1,2,3)])
                # Recessed curtain wall and real mullions. The backlit rooms
                # vary by floor, and sit behind a ribbon of shallow balconies.
                normal=(start+end).normalized()
                tangent=(end-start).normalized()
                home=shade.random()
                glass=shade.choice((panel,panel,lightglass,lightglass,shade.choice(windows)))
                if good and home<.126:glass=warm if home<.058 else cooler
                fin(-.19,3.24,r,r,glass)
                fin(-.16,-.03,r,r+ledge,deep)
                fin(-.03,.236,r+ledge,r+ledge,porcelain)
                fin(.236,.302,r+ledge,r+.13,brass)
                fin(.303,.36,r+.13,r,deep)
                fin(.73,.81,r+.045,r+.045,deep)
                fin(2.69,2.78,r+.071,r+.071,deep)
                if shade.random()<.264:fin(rng.uniform(1.52,2.68),2.74,r+.029,r+.029,pearl)
                for axis in [start,start.lerp(end,.5)]:
                    pt=pos+axis*(r+.095)
                    tower.stem(deep,pt,pt+V((0,0,3.41)),.058,.059)
                pt=pos+start*(r+ledge)
                tower.stem(porcelain,pt,pt+V((0,0,1.18)),.042,.046)
                fin(1.15,1.214,r+ledge,r+ledge,porcelain)
                if level%5==1:
                    fin(.34,1.28,r+ledge-.15,r+ledge-.1,deep)
                    if good and normal.y<.41 and stage in ('garden','horizon'):
                        grow(tower,pos+normal*(r+ledge-.17)+V((0,0,.986)),normal,tangent,green,roots)
                if level%5 in (0,2) and shade.random()<.26:
                    screen=pos+normal*(r+.38)
                    tower.stem(brass,screen,screen+V((0,0,2.81)),.12,.12)
                if j%6==3 and level>height-5:
                    tower.stem(brass,pos+start*(r+.36),pos+start*(r+.08)+V((0,0,4.1)),.186,.163)
        tower.done('Civic towers')
        tube('Water recovery',(x-2.11,y,height*3.34-.44),(x-2.11,y,height*3.34+.02),radius*.79,porcelain,n=72)
    # Cloud walk behind the elevated railway.
    deck=Batch()
    for z,d,m in [(15,.72,porcelain),(16,.22,brass),(17,.06,brass),(14.1,.44,deep)]:
        deck.slab(m,(-2,220,z),(24,4,d))
    for x in range(-15,13):deck.slab(deep,(x,218.1,16),(.08,.18,2.1))
    deck.done('Skyway')
    lightwell=mat('Path lamps',(.98,.69,.39),.36,.2,3.8 if good else 0)
    sleeve=mat('Grey bronze',(.219,.152,.115),.38,.78)
    for x in (-4.7,4.7):
        for y in (-2.6,1.68,6,10.86):
            lathe('Low bollard',(x,y,0),[(0,.108),(.03,.115),(.06,.073),(.672,.067),(.699,.083)],sleeve)
            tube('Lantern',(x,y,.686),(x,y,.796),.072,lightwell)
            tube('Cap',(x,y,.79),(x,y,.818),.085,sleeve,bevel=.005)
    # A slow tide of swifts closes the upward camera move.
    if good and stage=='horizon':
        plume=mat('Swifts',(.062,.051,.039),.58)
        for i in range(23):
            position=V((rng.uniform(-22,5),rng.uniform(29,78),rng.uniform(8,14)))
            speed=rng.uniform(7,12)
            phase=rng.random()*6.28
            bird=obj('Swift',None,(0,0,0))
            bird.scale=(1.4,)*3
            oval('Body',(0,0,0),(.135,.036,.037),plume,bird,6)
            for side in (-1,1):
                wing=mesh('Wing',[(.073,0,0),(.073,.14*side,0),(-.19,.338*side,0),(-.063,.129*side,0),(-.04,0,0)],
                          [(0,1,3,4),(1,2,3)],plume,parent=bird)
                for f in range(-2,134,1):
                    key(wing,'rotation_euler',f,(side*(.26+.65*cos(f*1.51+phase)*smooth(.38+sin(f*.092+phase))),0,0))
            for f in range(-4,142,10):
                key(bird,'location',f,position+V(((f-68)/24*speed,4*sin(f*.019),.9*sin(f*.09+phase)+f*.029)))
                key(bird,'rotation_euler',f,(.26*sin(f*.069+phase),.15*sin(f*.154),.32*cos(f*.026)))


def sunrise():
    # Sun disc subtends 0.53 degrees. Its aureole lives beyond every facade,
    # so towers and leaves actually occult it, even on the long crane up.
    m=bpy.data.materials.new('April • through humidity'); m.use_nodes=True
    t=m.node_tree;make=t.nodes.new;link=t.links.new
    coords=make('ShaderNodeTexCoord')
    length=make('ShaderNodeVectorMath');length.operation='LENGTH'
    link(coords.outputs['Object'],length.inputs[0])
    def glow(distance,power,intensity):
        a=make('ShaderNodeMath');a.operation='DIVIDE';a.inputs[1].default_value=distance
        link(length.outputs[1],a.inputs[0])
        b=make('ShaderNodeMath');b.operation='POWER';b.inputs[1].default_value=power
        link(a.outputs[0],b.inputs[0])
        c=make('ShaderNodeMath');c.operation='ADD';c.inputs[1].default_value=1
        link(b.outputs[0],c.inputs[0])
        d=make('ShaderNodeMath');d.operation='DIVIDE';d.inputs[0].default_value=intensity
        link(c.outputs[0],d.inputs[1])
        return d.outputs[0]
    sun=make('ShaderNodeMath');sun.operation='ADD'
    link(glow(4.66,52,125),sun.inputs[0]);link(glow(44,2.16,9.8),sun.inputs[1])
    disc=make('ShaderNodeEmission');disc.inputs[0].default_value=(1,.62,.271,1)
    link(sun.outputs[0],disc.inputs[1])
    add=make('ShaderNodeAddShader')
    link(disc.outputs[0],add.inputs[0])
    link(make('ShaderNodeBsdfTransparent').outputs[0],add.inputs[1])
    link(add.outputs[0],t.nodes.get('Material Output').inputs[0])
    o=mesh('April sunrise',[(-520,0,-420),(520,0,-420),(520,0,420),(-520,0,420)],[(0,1,2,3)],m,(-48,995,262))
    o.visible_shadow=False;o.visible_diffuse=False;o.visible_glossy=False
    m.cycles.emission_sampling='NONE'
