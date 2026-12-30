"""Contact details on the hand and the water valve. The ceramic panels,
damage, mineral deposits and embossed markings travel with the object."""
from math import sin, cos, pi
from random import Random
import bpy
from mathutils import Vector as V
from sets import wire,mesh,lathe,tube,mat,box,oval,typeface,TAU
from photography import surface


def stains(m,freq,threshold,tint,amount,relief,stretch=(1,1,1)):
    t=m.node_tree
    new,link=t.nodes.new,t.links.new
    shader=t.nodes['Principled BSDF']
    c=new('ShaderNodeTexCoord')
    c.location=(-2140,1320)
    a=new('ShaderNodeVectorMath')
    a.operation='MULTIPLY'
    a.inputs[1].default_value=stretch
    a.location=(-1775,1320)
    link(c.outputs['Object'],a.inputs[0])
    d=new('ShaderNodeTexNoise')
    d.inputs['Scale'].default_value=freq
    d.inputs['Roughness'].default_value=.668
    d.inputs['Detail'].default_value=6.4
    d.inputs['Distortion'].default_value=.481
    d.location=(-1530,1320)
    link(a.outputs[0],d.inputs[0])
    band=new('ShaderNodeMapRange')
    band.location=(-1120,1320)
    band.interpolation_type='SMOOTHERSTEP'
    link(d.outputs[0],band.inputs['Value'])
    band.inputs[1].default_value=threshold
    band.inputs[2].default_value=threshold+.143
    band.inputs[4].default_value=amount
    mix=new('ShaderNodeMixRGB')
    mix.location=(-668,1130)
    link(band.outputs[0],mix.inputs[0])
    paint=shader.inputs['Base Color']
    if paint.is_linked:link(paint.links[0].from_socket,mix.inputs[1])
    else:mix.inputs[1].default_value=paint.default_value
    mix.inputs[2].default_value=(*tint,1)
    link(mix.outputs[0],paint)
    normal=shader.inputs['Normal']
    bump=new('ShaderNodeBump')
    bump.inputs['Distance'].default_value=relief
    bump.inputs['Strength'].default_value=.52
    bump.location=(-581,1470)
    link(band.outputs[0],bump.inputs['Height'])
    if normal.is_linked:link(normal.links[0].from_socket,bump.inputs['Normal'])
    link(bump.outputs[0],normal)


def mineral(s,stage):
    library=bpy.data.materials
    stains(library['Corroded tank'],4.27,.462,(.097,.088,.073),.69,.0016,(3.91,.739,2.94))
    stains(library['Corroded tank'],28,.587,(.281,.126,.061),.82,.0011)
    stains(library['Alkyd'],8,.471,(.224,.149,.066),.501,.00013,(3.71,1,.73))
    stains(library['Spent brass'],69,.516,(.028,.127,.114),.86,.00029)
    stains(library['Chrome'],332,.459,(.101,.086,.061),.783,.000131)
    stains(library['Enamel'],24,.483,(.205,.161,.112),.166,.00001,(4.51,3.93,.924))
    body=library['Spent brass']
    # Heel of the nozzle. A crust of carbonate collects at the low edge
    # of the knurling, and a pair of broken green rings on the casting.
    scale=mat('Chalk   /   lime scale',(.629,.568,.428),.811,wear=(2768,.000126,.543))
    bronze=mat('Salt blooms on the valve',(.026,.084,.058),.659,wear=(2381,.000164,.318))
    seal=mat('Thread seal',(.029,.024,.016),.73)
    stains(scale,638,.513,(.241,.214,.164),.65,.00017)
    rng=Random(6473)
    x,y,z=1.203,-.656,1.18
    for i in range(2):
        a=.0236+i*.0073
        lathe('Brass return',(x,y,z),[(-a,.0276-i*.0022),(-a-.00022,.0282-i*.0022),
             (-a-.00069,.02818-i*.0022),(-a-.00084,.02751-i*.0022)],body,96,caps=False)
        lathe('Scale in the thread',(x,y,z),[(-a-.00086,.0277-i*.0022),(-a-.00131,.02752-i*.0022)],seal,96,caps=False)
    def crust(name,m,rad,vertical,thick):
        # Joined, uneven cross sections with a handful of bare patches.
        verts=[]; faces=[]
        for j in range(362):
            angle=j*pi/180
            u=V((cos(angle),sin(angle),0))
            k=.37+.14*sin(angle*7+.46)+.24*cos(angle*18)+.46*rng.random()
            k*=max(.02,.73+.49*sin(angle*4.47))
            center=V((x,y,z+vertical+thick*.18*cos(17*angle)))+u*rad
            for h in range(9):
                a=TAU*h/9
                verts.append(center+(u*cos(a)+V((0,0,sin(a)*1.17)))*(thick*k*rng.uniform(.68,1.3)))
                if j:
                    b=len(verts)-1
                    c=b-8 if h==8 else b+1
                    faces.append((b-9,b,c,c-9))
        mesh(name,verts,faces,m)
    crust('At the shoulder',bronze,.02104,-.0379,.000881)
    crust('At the mesh',scale,.0161,-.0537,.000982)
    crust('Under the thread',scale,.02108,-.05052,.000623)
    for i in range(57):
        a=rng.uniform(3.23,6.15)
        r=rng.uniform(.00013,.00046)
        d=rng.uniform(.0495,.0512)
        oval('Accretion',(x+.0211*cos(a),y+.0211*sin(a),z-d),
             (r,r,r*rng.uniform(.76,1.68)),rng.choice([scale,bronze]),n=6)
    if stage=='tap':
        # The water is the only bright moving specular on this side.
        s.objects['Rack highlight'].data.size=.087
        s.objects['Water edge'].data.size=.024


def feather(s):
    # Draw the profile of the gripper as a series of oval stations like
    # the slip-cast shell of a hearing aid. The outer panel is removable.
    hand=s.objects['Cradle']
    for o in hand.children:
        if o.name.startswith(('Wrist housing','Vent','Recess','Torx','Sensor')):o.hide_render=True
    mats=bpy.data.materials
    shell=mats['Porcelain composite']
    alloy=mats['Rose gold collar']
    rubber=mats['Graphite gaiter']
    metal=mats['Milled tibia']
    led=mats['Light guide']
    stains(shell,117,.454,(.273,.218,.176),.207,.000236,(1,1.36,1))
    stains(shell,1816,.593,(.178,.138,.107),.404,.000089)
    stains(metal,352,.512,(.161,.157,.139),.28,.00004,(1.11,1,6.92))
    ink=mat('Tampon print   /   warm graphite',(.064,.06,.053),.691)
    gold=mat('Contact pins',(.839,.427,.137),.403,.644,wear=(1368,.000042,.25))
    def shell_section(title,profile,finish):
        m=80
        ring=[]
        faces=[]
        for i,(x,r,h,offset) in enumerate(profile):
            for j in range(m):
                angle=j*TAU/m
                def signed(v):return (1 if v>=0 else -1)*abs(v)**.52
                ring.append((x,r*signed(cos(angle)),offset+h*signed(sin(angle))))
                if i:
                    u=i*m+j; v=i*m+(j+1)%m
                    faces.append((u-m,v-m,v,u))
        faces.extend([list(range(m))[::-1],list(range(len(ring)-m,len(ring)))])
        cover=mesh(title,ring,faces,finish,parent=hand)
        for f in list(cover.data.polygons)[:-2]:f.use_smooth=True
    shell_section('Cast guard',[
        (-.084,.029,.016,-.004),(-.082,.032,.018,-.003),
        (-.078,.033,.022,-.002),(-.072,.033,.024,-.001),
        (-.064,.033,.025,0),(-.048,.033,.027,.0003),
        (-.032,.033,.03,.001),(-.017,.032,.031,.0015),
        (-.008,.031,.031,.0018),(-.003,.016,.02,.002)],shell)
    shell_section('Palm   /   compressed seal',[
        (-.0747,.03301,.023344,-.00143),(-.07452,.03335,.02367,-.00144),
        (-.0738,.03332,.02386,-.00134),(-.0736,.033,.02387,-.00131)],rubber)
    for h in (-1,1):
        for j in range(9):
            count=4 if j%2 else 5
            for k in range(count):
                x=-.06815+.00204*j
                z=.0022+(k-(count-1)*.5)*.00242
                tube('Perforated acoustic return',(x,h*.03278,z),(x,h*.03308,z),.000796,rubber,hand,12,.00008)
        for x in (-.0707,-.02728):
            q=(x,.0325*h,-.0081)
            tube('Countersink',q,(x,h*.03327,-.0081),.00219,metal,hand,28,.000193)
            tube('Spline',(x,h*.03323,-.0081),(x,h*.03331,-.0081),.00111,rubber,hand,6)
        x=-.03176
        for end,r,m in [(.03344,.00421,rubber),(.03361,.00382,metal),
                        (.03376,.00337,rubber),(.03391,.00277,led)]:
            tube('Receiver lamp',(x,h*.0328,.00317),(x,h*end,.00317),r,m,hand,36,.000113)
    for i in range(3):
        x=-.0446+i*.00316
        tube('Diagnostic contact',(x,-.03283,-.00838),(x,-.03319,-.00838),.000731,gold,hand,16,.000152)
    typeface('Maker stamp',(-.06033,-.033034,-.00756),'C I V I C',.00343,ink,hand,spacing=1.22)
    # The old shell has been repaired through the porcelain.
    points=[(-.046,.014),(-.04526,.012),(-.04634,.01041),(-.04678,.00864),
            (-.044,.00677),(-.0446,.00559),(-.046,.0048),(-.045,.00231),
            (-.04517,.0013),(-.042,-.00174),(-.04116,-.0031)]
    def contact(x,z):
        return (x,-.03307*(1-abs((z-.0004)/.0277)**3.846)**.26,z)
    wire('Fine repair',[contact(x,z) for x,z in points],.000198,alloy,hand,poly=True)
    # Split end pins, washers, the flash of a compression spring.
    for fork in [o for o in hand.children if o.name.startswith('Flexure')]:
        for i in (-1,1):
            for hh,r,m in [(.0084,.00536,metal),(.0088,.00487,alloy),(.0091,.00341,metal),(.00936,.00196,rubber)]:
                tube('Wrist   /   cap',(-.116,.00767*i,-.027),(-.116,hh*i,-.027),r,m,fork,24 if m!=rubber else 6,.00017)
            for x in (-.136,-.124):
                tube('Pressure bolt',(x,.0051*i,-.031),(x,.00678*i,-.031),.00126,metal,fork,12,.00023)
        wire('Return spring',[(-.093-.022*i/96,.0064*cos(i*TAU/8),-.014-.012*i/96+.0064*sin(i*TAU/8))
                          for i in range(97)],.000516,metal,fork,poly=True)
