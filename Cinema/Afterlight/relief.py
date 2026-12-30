"""Municipal water point, and the silent vigil on the same terrace at dusk."""
from sets import *
from cast import human, observer, arm, rotate
from city import Batch, texture


def district(s,stage):
    rng=Random(301)
    # Wind-blown corners and raised expansion joints catch the raking light.
    loose=Batch()
    c=[mat('Dust',k,.82) for k in [(.062,.049,.038),(.142,.12,.099),(.226,.194,.175)]]
    for i in range(4260):
        x,y=rng.uniform(-8,8),rng.uniform(-5,11)
        if i%3: y=round(y/.854)*.854+.427+rng.uniform(-.076,.076)
        u=rng.uniform(.004,.032)
        loose.stem(rng.choice(c),V((x,y,-.001)),V((x+u,y+u,rng.uniform(.002,.013))),u*.5,u*.064)
    news=texture(mat('Discarded leaflets',(.447,.416,.363),.71,wear=(354,.00021,.2)),'concrete',.14,.81)
    for i in range(120):
        x,y=rng.uniform(-7,7),rng.uniform(-6,12)
        dx,dy=rng.uniform(.016,.213),rng.uniform(.006,.17)
        loose.add(news,[(x,y,.001),(x+dx,y,.005),(x+dx*.86,y+dy,.002),(x-.031,y+dy,rng.uniform(.002,.011))],[(0,1,2),(0,2,3)])
    loose.done('Sediment')
    if stage=='tap':return
    # Wind advects noise through three columns rising beyond the railway.
    for index,(x,y,r,h) in enumerate([(-10,68,3.7,43),(22,65,6,36),(-34,52,6.7,52)]):
        m=bpy.data.materials.new('Smoke over the river'); m.use_nodes=True
        t=m.node_tree; new=t.nodes.new; link=t.links.new
        out=t.nodes.get('Material Output')
        t.nodes.remove(t.nodes.get('Principled BSDF'))
        vol=new('ShaderNodeVolumeScatter')
        vol.inputs['Color'].default_value=(.13,.14,.138,1)
        vol.inputs['Anisotropy'].default_value=.16
        link(vol.outputs[0],out.inputs['Volume'])
        coords=new('ShaderNodeTexCoord')
        drift=new('ShaderNodeMapping'); drift.inputs['Scale'].default_value=(2,2,6)
        for f in (0,131):key(drift.inputs['Location'],'default_value',f,(6+index*2,8,-.007*f))
        link(coords.outputs['Generated'],drift.inputs[0])
        billows=new('ShaderNodeTexNoise')
        billows.inputs['Scale'].default_value=1.63
        billows.inputs['Detail'].default_value=4.1
        link(drift.outputs[0],billows.inputs[0])
        def operation(a,op,v):
            q=new('ShaderNodeMath');q.operation=op
            link(a,q.inputs[0])
            if isinstance(v,float):q.inputs[1].default_value=v
            else:link(v,q.inputs[1])
            return q.outputs[0]
        centre=new('ShaderNodeVectorMath');centre.operation='DISTANCE'
        centre.inputs[1].default_value=(.5,.5,.5)
        link(coords.outputs['Generated'],centre.inputs[0])
        noise=operation(billows.outputs[0],'SUBTRACT',.25)
        plume=operation(noise,'SUBTRACT',operation(centre.outputs[1],'MULTIPLY',.84))
        link(operation(operation(plume,'MAXIMUM',.0),'MULTIPLY',3.6),vol.inputs['Density'])
        body=box('Column',(x,y,h*.5-7),(1,1,1),m)
        body.scale=(2.6*r,3*r,h);body.rotation_euler.y=-.29
    if stage!='vigil':
        light(s,'Grey bounce',(-1.37,-1.76,2.51),(.16,-.1,.81),34,(.91,.94,1),2,1.41)
        light(s,'Sun through ash',(3.22,1.41,3.23),(0,.2,.9),75,(1,.61,.29),2.73,2.56)


def canister(x,y,z,turn,tint):
    root=obj('Water can',None,(x,y,z))
    root.rotation_euler.z=turn
    can=mat('Faded polyethylene',tint,.48,wear=(92,.00042,.44),coat=.09)
    cap=mat('Cap',(.121,.052,.028),.33,.11,wear=(193,.00027,.39))
    box('Handle',(0,0,.333),(.146,.073,.044),can,.019,root)
    for i in (-1,1):
        box('Grip',(i*.067,0,.31),(.045,.073,.076),can,.021,root)
    box('Bottle',(0,0,.148),(.246,.179,.296),can,.034,root)
    for k in range(3):
        box('Rib',(0,0,.054+.039*k),(.251,.184,.018),can,.008,root)
    tube('Fill',(-.088,0,.277),(-.088,0,.318),.036,cap,root,28,.004)
    for i in range(18):
        a=i*TAU/18
        box('Knurl',(-.088+.036*cos(a),.036*sin(a),.308),(.003,.003,.019),cap,.00071,root)
    return root


def queue(s,stage):
    # The line winds to the right of the bench, leaving the walk unobstructed.
    rng=Random(924)
    people=[('hiker',-.32,.1,1.26,1),('female-mechanic',-1.37,.14,1.39,.98),
            ('man',-2.47,.16,1.63,1.04),('business-woman',-3.34,.32,1.74,.99),
            ('hiker',-4.26,.58,1.16,.961),('man',-5.19,1.17,1.01,.95),
            ('woman-in-sweater',-5.42,2.16,.31,.93),('female-mechanic',-6.03,3.15,.68,1.01),
            ('business-woman',-6.44,4.2,.23,1.07)]
    for i,(model,x,y,ang,scale) in enumerate(people[:4] if stage=='line' else people):
        rig=observer(model,(x,y,0),ang,scale,rng.random()*6.28,rng.uniform(.18,.49))
        if i>=4:
            for ob in rig.children_recursive:
                if ob.type!='MESH':continue
                for m in ob.data.materials:
                    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
                    sock=bs.inputs['Base Color']
                    sat=m.node_tree.nodes.new('ShaderNodeHueSaturation')
                    sat.inputs['Saturation'].default_value=.27
                    sat.inputs['Value'].default_value=.78
                    m.node_tree.links.new(sock.links[0].from_socket,sat.inputs['Color'])
                    m.node_tree.links.new(sat.outputs[0],sock)
        canister(x+.26,y-.24,.001,rng.uniform(-.76,.76),rng.choice([(.46,.388,.136),(.226,.373,.401),(.53,.49,.36)]))
    if stage=='garden':
        # Turnstile barriers mark the closed station.
        tape=texture(mat('Barricade',(.96,.49,.059),.62),'wood',.28,.37)
        steel=mat('Portable barrier',(.249,.254,.219),.32,.74,wear=(56,.0011,.37))
        for y in (4.72,8.73):
            for i in range(2):
                x=2.01-i*2.79
                for off in (-1.38,1.38):
                    box('Foot',(x+off,y,.04),(.23,.69,.08),steel,.013)
                    tube('Upright',(x+off,y,.04),(x+off,y,1.02),.034,steel)
                tube('Rail',(x-1.38,y,1),(x+1.38,y,1),.031,steel)
                tube('Rail',(x-1.38,y,.216),(x+1.38,y,.216),.023,steel)
                for k in range(13):
                    a=x-1.22+.21*k
                    tube('Bar',(a,y,.21),(a,y,1.01),.014,steel)
                box('Closed',(x,y-.048,.83),(2.78,.034,.18),tape,.013)
                typeface('Stencilled',(x,y-.067,.831),'NO     SERVICE',.133,steel,spacing=1.19)
    for i in range(4):
        canister(1.66+.28*i,-.56+.143*rng.random(),.002,rng.uniform(-.23,.23),(.276,.304,.223))


def trailer():
    aluminium=texture(mat('Corroded tank',(.283,.316,.319),.48,.54,wear=(27,.0016,.65)),'concrete',1.5,.74)
    steel=mat('Underbody',(.083,.084,.066),.51,.63,wear=(117,.00055,.34))
    rubber=mat('Rubber',(.018,.015,.016),.57,wear=(91,.003,.53))
    amber=mat('Strip',(.724,.276,.024),.34,.43,wear=(34,.00071,.54))
    paint=texture(mat('Alkyd',(.746,.651,.453),.56,.16,wear=(180,.000071,.33)),'concrete',.44,.9)
    ink=mat('Ink',(.016,.022,.021),.53)
    vermilion=mat('First response',(.497,.036,.018),.39,.16)
    lathe('Trailer',(1.07,.32,1.387),[(0,.19),(.025,.421),(.112,.59),(.233,.683),(.352,.699),(2.77,.699),(2.882,.676),(3.056,.524),(3.11,.36),(3.16,.19)],aluminium,80,axis=(1,0,0))
    for x in (1.51,1.67,2.474,3.44,3.694):
        tube('Hoop',(x-.037,.32,1.387),(x+.036,.32,1.387),.714,steel,n=80,bevel=.005)
    box('Chassis',(2.637,.32,.616),(3.16,1.28,.178),steel,.026)
    box('Reflector',(2.637,-.318,.623),(3.1,.018,.063),amber,.005)
    for x in (1.65,3.51):
        for y in (-.26,.89):
            lathe('Tyre',(x,y-.119,.317),[(0,.241),(.036,.301),(.063,.318),(.196,.318),(.22,.294),(.245,.234)],rubber,48,axis=(0,1,0))
            tube('Wheel',(x,y-.13,.317),(x,y+.13,.317),.183,aluminium,n=36,bevel=.017)
            tube('Hub',(x,y-.16,.317),(x,y+.13,.317),.082,steel,n=36,bevel=.013)
            for i in range(6):
                a=i*pi/3
                y0=y-.143
                tube('Stud',(x+.114*cos(a),y0,.317+.114*sin(a)),(x+.114*cos(a),y0+.02,.317+.114*sin(a)),.021,steel,n=6)
    tube('Hatch',(2.05,.32,2.055),(2.05,.32,2.19),.303,steel,bevel=.024)
    box('Service board',(2.723,-.405,1.548),(1.897,.041,.726),paint,.019)
    box('Rule',(2.724,-.428,1.42),(1.751,.012,.018),ink,.003)
    for i in (-1,1):
        for j in (-1,1):
            x=2.723+.908*i; z=1.548+.318*j
            tube('Washer',(x,-.425,z),(x,-.43,z),.017,steel)
            tube('Bolt',(x,-.428,z),(x,-.439,z),.012,aluminium,n=6,bevel=.002)
    typeface('Rations',(2.756,-.429,1.665),'WATER',.419,ink,spacing=1.17)
    typeface('Limit',(2.723,-.429,1.31),'2 L    /    PERSON',.146,vermilion,spacing=1.38)
    wire('Hose',[(3.75,-.041,1.08),(3.97,-.49,.726),(4.46,-.316,.041),(4.82,.396,.035),(4.47,.821,.036),(4.31,.388,.038)],.035,rubber)


def spout():
    bronze=texture(mat('Spent brass',(.339,.173,.052),.365,.861,wear=(317,.00027,.42),coat=.12),'concrete',.069,.89)
    chrome=mat('Chrome',(.41,.45,.436),.217,.894,wear=(277,.000099,.39,4))
    rust=texture(mat('Oxidation',(.174,.064,.026),.53,.36,wear=(187,.00053,.49)),'concrete',.27,.86)
    red=texture(mat('Shutoff',(.609,.037,.012),.35,.56,wear=(99,.00025,.49)),'concrete',.065,.83)
    void=mat('Rubber seal',(.021,.015,.011),.68)
    x,y,z=1.203,-.656,1.18
    tube('Leader',(1.51,.036,.83),(1.51,-.486,.83),.056,rust,bevel=.008)
    tube('Leader',(1.531,-.486,.83),(x,-.486,.83),.055,rust,bevel=.01)
    tube('Riser',(x,-.486,.804),(x,-.486,z),.055,rust,bevel=.008)
    for f in (.83,.98,1.13):tube('Shoulder',(x,-.486,f-.018),(x,-.486,f+.018),.063,bronze,n=10,bevel=.004)
    tube('Valve',(x,-.46,z),(x,-.55,z),.056,bronze,n=8,bevel=.003)
    tube('Body',(x,-.528,z),(x,y,z),.030,bronze,n=48,bevel=.006)
    for off in range(8):
        a=-.538-.0019*off
        tube('Thread',(x,a,z),(x,a-.001,z),.033,chrome,n=48,bevel=.00026)
    oval('Elbow',(x,y,z),(.031,.031,.031),bronze)
    tube('Collar',(x,-.603,z),(x,-.603,z+.054),.026,bronze,n=32,bevel=.003)
    tube('Stem',(x,-.603,z+.042),(x,-.603,z+.097),.009,chrome,bevel=.001)
    torus=[(x+.068*cos(i*TAU/36),-.603+.068*sin(i*TAU/36),z+.095) for i in range(37)]
    wire('Shutoff wheel',torus,.008,red,poly=True)
    for i in range(5):
        a=i*TAU/5
        tube('Spoke',(x,-.603,z+.095),(x+.068*cos(a),-.603+.068*sin(a),z+.095),.0064,red,n=12)
    tube('Nut',(x,-.603,z+.089),(x,-.603,z+.109),.014,chrome,n=6,bevel=.001)
    lathe('Nozzle',(x,y,z),[(0,.029),(-.027,.027),(-.033,.024),(-.038,.021),(-.051,.021),(-.054,.016),(-.054,.014),(-.042,.014)],bronze,64,caps=False)
    for i in range(52):
        a=i*TAU/52
        tube('Fine knurl',(x+.021*cos(a),y+.021*sin(a),z-.038),(x+.021*cos(a),y+.021*sin(a),z-.05),.00076,chrome,n=8)
    tube('Lip',(x,y,z-.053),(x,y,z-.055),.015,void)
    for i in range(8):
        a=i*TAU/8
        tube('Mesh',(x+.008*cos(a),y+.008*sin(a),z-.055),(x+.008*cos(a),y+.008*sin(a),z-.0556),.0018,chrome,n=12)


def enamel(body,bare):
    # The same folded silhouette survives as a worn transfer on the cup.
    # Map every facet onto the tapered vessel, including small losses in
    # the glaze. The decoration moves with the enamel, never the camera.
    paint=[mat('Fired pigment',c,.384,.21,wear=(580,.000056,.42),coat=.23) for c in
           [(.72,.235,.038),(.94,.419,.047),(.471,.083,.016),(.99,.603,.125)]]
    def mark(x,z,d=.0001):
        h=.054+z*.045
        a=-1.21+.91*x
        r=.049+(h-.008)*.025+d
        return V((r*cos(a),r*sin(a),h))
    def facet(a,b,c,i):
        n=15
        batch=Batch()
        x0,z0=a;x1,z1=b;x2,z2=c
        def pt(u,v):
            return mark(x0+(x1-x0)*u/n+(x2-x0)*v/n,z0+(z1-z0)*u/n+(z2-z0)*v/n)
        for u in range(n):
            for v in range(n-u):
                batch.add(paint[i],[pt(u,v),pt(u+1,v),pt(u,v+1)],[(0,1,2)])
                if u+v<n-1:
                    batch.add(paint[i],[pt(u+1,v),pt(u+1,v+1),pt(u,v+1)],[(0,1,2)])
        batch.done('Memorial enamel',body)
    crown=(-.248,.311); front=(-.163,-.113); back=(.167,-.109)
    heel=(-.023,-.235); peak=(.022,.063)
    facet((-.391,.186),crown,(-.206,.243),3)
    facet(crown,(-.251,.187),front,2)
    facet(crown,front,(-.104,-.125),0)
    facet((-.42,-.023),peak,heel,1)
    facet((.196,.169),peak,back,3)
    facet(heel,peak,back,0)
    facet(front,heel,(.082,-.162),2)
    facet((.061,-.152),(.431,.217),back,1)
    rng=Random(916)
    edges=Batch()
    rust=mat('Under glaze',(.163,.048,.012),.64,.15)
    def circle(a,h,r,extent,finish):
        contour=[]
        for j in range(13):
            u=j*TAU/13
            e=rng.uniform(.74,1.19)*extent
            phi=a+e*cos(u)/r
            contour.append((r*cos(phi),r*sin(phi),h+.41*e*sin(u)))
        edges.add(finish,contour,[tuple(range(len(contour)))])
    for i in range(29):
        a=rng.uniform(-2.98,.11)
        e=rng.uniform(.00031,.00238)
        h=rng.choice([.0911,.0919,.0903,rng.uniform(.028,.081)])
        if h>.085:
            r=.0539-((h-.091)*.225 if h>.091 else (.091-h)*.49)
        else:r=.049+(h-.008)*.025
        circle(a,h,r+.000071,e,rust)
        circle(a,h,r+.000112,.69*e,bare)
    edges.done('Chipped glaze',body)


def cup(s,stage):
    x,y,z=1.203,-.656,1.125
    white=texture(mat('Enamel',(.723,.678,.531),.324,.16,wear=(187,.000087,.32),coat=.44),'concrete',.18,.43)
    ink=texture(mat('Blue rim',(.024,.072,.136),.231,.37,wear=(478,.00011,.58),coat=.23),'wood',.093,.81)
    bare=mat('Bare steel',(.122,.105,.095),.34,.82,wear=(214,.00011,.27))
    body=obj('Last cup',None,(x,y,.916))
    lathe('Tin cup',(0,0,0),[(0,.038),(.001,.044),(.003,.047),(.008,.049),(.088,.051),
          (.092,.052),(.093,.049),(.089,.048),(.011,.046),(.007,.042),(.006,.034)],white,96,body)
    lathe('Rolled rim',(0,0,0),[(.085,.051),(.091,.0539),(.094,.053),(.095,.051),
          (.094,.0483),(.093,.0474),(.088,.0476)],ink,96,body,caps=False)
    for zz in (.021,.025):
        lathe('Stripe',(0,0,0),[(zz,.0497),(zz+.0016,.0498)],ink,96,body,caps=False)
    wire('Handle',[(.046,0,.081),(.074,0,.078),(.081,0,.061),(.078,0,.04),(.047,0,.023)],.0053,ink,body)
    enamel(body,bare)
    # An identical right-hand pose in both futures. Anchor the weight on the
    # heel of the palm, directly under the tap, then lower the empty measure.
    rig=human('woman-in-sweater',(.925,-.467,0),1.704)
    for f in range(-3,244,3):
        t=f+{'garden':-120,'line':0,'tap':120}[stage]
        a=smooth((t-53)/72)
        b=smooth((t-189)/54)
        w=sin(t*.078)
        p=V((x-.084*(1-a)-.126*b+.0023*w,y+.034*(1-a)+.008*b+.0019*cos(t*.114),.906+.043*a-.077*b+.0029*w))
        key(body,'location',f,p)
        key(body,'rotation_euler',f,(-.012*sin(t*.062),-.018*w,.026*cos(t*.067)))
        arm(rig,'Right',p+V((-.117,-.013,-.004)),(.16,-.34,-1),(1,0,.063),(0,0,1),f)
        rotate(rig,'LeftArm',(0,1,0),.31+.041*w,f)
        rotate(rig,'LeftForeArm',(1,0,0),-.224+.033*w,f)
        rotate(rig,'Head',(1,0,0),.63+.052*sin(t*.043)+.086*b,f)
        rotate(rig,'neck',(0,0,1),.056+.067*cos(t*.048),f)
    if stage!='tap':return
    # Capillary growth, neck, release at frame 57. Integrate the ensuing
    # 9 cm free fall under gravity in seconds, including subframe shutter.
    water=mat('Water',(.918,.963,.994),.056)
    bs=water.node_tree.nodes.get('Principled BSDF')
    bs.inputs['IOR'].default_value=1.333
    bs.inputs['Transmission Weight'].default_value=.96
    root=obj('Tear',None,(x,y,z))
    lathe('Surface tension',(0,0,0),[(-.0051,.0001),(-.0048,.00164),(-.0035,.00356),
          (-.0017,.00473),(0,.00499),(.00187,.00459),(.0046,.00301),(.0067,.00163),
          (.008,.00082),(.0103,.00011)],water,64,root)
    for frame in [0,8,22,34,43,51,53,55,56,56.7,57,57.25,57.5,57.75,58,58.5,59,59.5,60,60.5,61,62,64,109]:
        g=.19+.81*smooth(frame/56.7)
        air=smooth((frame-56.9)/1.03)
        delta=max(0,(frame-57)/24)
        size=g*(1-smooth((frame-60.83)/.8))
        key(root,'scale',frame,tuple(max(.00001,v) for v in (size,size,size*(1-.26*air))))
        key(root,'location',frame,(x,y-.003,z-.006*g-.004*smooth((frame-50)/7)-4.905*delta*delta))
    light(s,'Water edge',(1.384,-.563,1.23),(x,y,1.094),1.83,(1,.874,.59),.062,.39)
    light(s,'Rack highlight',(.982,-.863,1.15),(x,y,1.081),1.72,(.82,.894,1),.16,.42)
    camera(s,[(0,(1.068,-1.143,1.106),(1.205,y,1.104),(x,y,1.128)),
              (46,(1.16,-1.021,1.11),(x,y,1.112),(x,y,1.117)),
              (59,(1.18,-1.02,1.105),(x,y,1.094),(x,y,1.097)),
              (75,(1.217,-1.079,1.127),(x,y,1.027),(x,y-.051,1.04)),
              (109,(1.384,-1.218,1.099),(x-.116,y,.929),(x-.116,y-.05,.934))],7.1,76)


def aftermath(s,stage):
    district(s,stage)
    if stage=='vigil':
        vigil(s)
        return
    trailer()
    spout()
    if stage!='tap':
        queue(s,stage)
    cup(s,stage)
    if stage=='line':
        camera(s,[(36,(-4.39,-2.44,1.19),(-.56,-.11,1.11),(-2.37,.1,1.32)),
                  (78,(-2.57,-2.07,1.44),(.393,-.08,1.26),(-.295,.11,1.42)),
                  (121,(-.39,-1.98,1.396),(1.047,-.46,1.225),(.69,-.42,1.422))],4.1,42)


def candle_light(fire):
    # The blue feet and luminous envelope are one tapered gas column.
    # Facing term reduces density along grazing rays through the envelope.
    t=fire.node_tree; new=t.nodes.new; link=t.links.new
    point=new('ShaderNodeTexCoord')
    split=new('ShaderNodeSeparateXYZ')
    link(point.outputs['Generated'],split.inputs[0])
    gradient=new('ShaderNodeValToRGB')
    elements=gradient.color_ramp.elements
    elements[0].color=(.009,.04,.116,1)
    elements[1].color=(.95,.127,.006,1)
    for v,c in [(.104,(.073,.142,.49)),(.226,(.94,.233,.028)),(.38,(1,.608,.164)),(.75,(1,.438,.065))]:
        elements.new(v).color=(*c,1)
    link(split.outputs['Z'],gradient.inputs['Fac'])
    bs=t.nodes.get('Principled BSDF')
    link(gradient.outputs[0],bs.inputs['Emission Color'])
    layer=new('ShaderNodeLayerWeight')
    falloff=new('ShaderNodeMapRange')
    falloff.inputs[3].default_value=.94;falloff.inputs[4].default_value=.026
    link(layer.outputs['Facing'],falloff.inputs[0])
    mix=new('ShaderNodeMixShader')
    link(falloff.outputs[0],mix.inputs[0])
    link(new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1])
    link(bs.outputs[0],mix.inputs[2])
    link(mix.outputs[0],t.nodes.get('Material Output').inputs[0])
    fire.cycles.emission_sampling='NONE'


def wisp(p,death,phase):
    # Tapered closed volumes follow the displaced hot air in 3D. Most of
    # the smoke is visible only in the backlight of a surviving neighbour.
    haze=bpy.data.materials.new('Wick smoke');haze.use_nodes=True
    t=haze.node_tree; new=t.nodes.new; link=t.links.new
    t.nodes.remove(t.nodes.get('Principled BSDF'))
    vol=new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value=(.76,.792,.83,1)
    vol.inputs['Anisotropy'].default_value=.126
    vol.inputs['Emission Color'].default_value=(.46,.481,.61,1)
    for a,d in [(0,0),(3,0),(8,5.6),(14,4.9),(31,2.42),(54,.13),(72,0)]:
        key(vol.inputs['Density'],'default_value',death+a,d)
        key(vol.inputs['Emission Strength'],'default_value',death+a,d*.241)
    link(vol.outputs[0],t.nodes.get('Material Output').inputs['Volume'])
    w=wire('Plume',[p+V((0,0,j*.012)) for j in range(13)],.0065,haze)
    w.data.use_fill_caps=True; w.visible_shadow=False
    for i,b in enumerate(w.data.splines[0].bezier_points):
        u=i/12
        for df in range(0,76,4):
            t=df/24
            height=(.039+.129*smooth(t/.94))*u
            curl=.028*u*sin(9.4*u-3.73*t+phase)+.003*cos(t*9+phase)
            px=-.079*height-.13*u*u*t+curl
            py=.035*u*cos(10.7*u-4.8*t+phase)
            key(b,'co',death+df,p+V((px,py,height)))
            radius=(.18+u*1.2+.13*sin(9*u+phase+3*t))*(1-smooth((u-.64)/.36))
            key(b,'radius',death+df,max(.01,radius))


def vigil(s):
    """Blown candles die in sequence along the prevailing wind, except one."""
    rng=Random(77)
    waxes=[]
    for rgb in [(.681,.597,.431),(.79,.692,.518),(.424,.031,.012)]:
        m=mat('Paraffin',rgb,.43,wear=(411,.000106,.32),coat=.15)
        b=m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Subsurface Weight'].default_value=.28
        b.inputs['Subsurface Scale'].default_value=.007
        waxes.append(m)
    wick=mat('Burnt cotton',(.019,.012,.009),.94,wear=(360,.00019,.31))
    blue=mat('Reflected flame',(.312,.124,.09),.34,.52)
    carbon=mat('Coal',(.24,.049,.014),.35,shine=2.7)
    glass=mat('Candle tin',(.328,.292,.256),.239,.78,wear=(178,.00016,.34,5))
    def candle(x,y,z,r,h,death=None):
        wax=rng.choice(waxes[:2] if rng.random()<.68 else waxes)
        lathe('Wax',(x,y,z),[(0,r*.93),(.002,r),(h-.009,r),(h-.002,r*.99),(h,r*.95),(h-.001,r*.81),
              (h-.009,r*.61),(h-.012,r*.34)],wax,44)
        if rng.random()<.46:
            lathe('Tin',(x,y,z+.0001),[(0,r*1.02),(.002,r*1.06),(.022,r*1.05),(.023,r*1.02),(.023,r*.97)],glass,48)
        for i in range(rng.randint(2,6)):
            a=rng.random()*TAU
            radius=r*rng.uniform(.064,.126)
            depth=h*rng.uniform(.12,.92)
            xx,yy=x+cos(a)*r,y+sin(a)*r
            wire('Wax drip',[(x+cos(a)*r*.8,y+sin(a)*r*.8,z+h-.001),(xx,yy,z+h-.003),(xx,yy,z+h-depth)],radius,wax)
            oval('Wax',(xx,yy,z+h-depth),(radius*1.14,radius*1.14,radius*1.81),wax,n=8)
        z+=h
        wire('Wick',[(x,y,z-.012),(x,y,z+.003),(x+.0017,y,z+.005)],.00081,wick)
        oval('Coal',(x+.0017,y,z+.005),(.0011,.0011,.00164),carbon,n=8)
        fire=mat('Flame',(1,.404,.066),.76,0,9)
        candle_light(fire)
        root=obj('Wavering flame',None,(x,y,z-.002))
        flame=lathe('Corona',(0,0,0),[(0,.0012),(.003,.0034),(.009,.0068),(.015,.0053),(.026,.00271),(.038,.000061)],fire,32,root)
        flame.visible_shadow=False
        flame.visible_diffuse=False
        source=bpy.data.lights.new('Flame bounce','POINT')
        source.color=(1,.38,.091);source.shadow_soft_size=.016
        obj('Wick light',source,(x,y,z+.025))
        phase=rng.random()*6
        curve=[]
        for f in range(-1,137,2):
            wind=sin(f*.083+.14*x)+.56*sin(.317*f+phase)
            wave=sin(f*.548+phase)
            q=1-smooth((f-death)/4) if death else 1
            k=.89+.11*wave+.11*wind
            key(source,'energy',f,.409*k*q)
            curve.append((f,k*q*17))
            key(root,'scale',f,(max(.0001,q),max(.0001,q),max(.0001,k*q)))
            key(root,'rotation_euler',f,(.061*wave,-.24-.138*wind-.78*(1-q),0))
        glow(fire,curve)
        if death and y<1.81 and abs(x+3.22)<.711:
            wisp(V((x+.0017,y,z+.004)),death,phase)
    x,y,z=-3.22,1.703,.464
    crane(s,(x,y,z),-.18,.248,flutter=.092)
    for j in range(3):
        for i in range(-7,7):
            if abs(i)<2 and j<2:continue
            u=x+i*.141+rng.uniform(-.018,.016)
            v=1.575+j*.18+rng.uniform(-.024,.027)
            if j==2 and abs(i)<2:continue
            # Only the pillar sheltering the little wing stays lit.
            end=None if i==-2 and j==1 else round(81-i*2.8+rng.uniform(-4.6,7.2))
            candle(u,v,z,rng.uniform(.024,.045),rng.uniform(.064,.179),end)
    flowers=Batch()
    stem=mat('Cut greenery',(.064,.132,.034),.56)
    petals=[mat('Chrysanthemum',k,.54) for k in [(.741,.545,.341),(.69,.451,.066),(.338,.033,.019)]]
    for i in range(12):
        tip=V((x+rng.uniform(-.46,.56),y-.41+rng.uniform(-.21,.16),.051))
        tail=V((x+rng.uniform(-.31,.31),y-.923,.015))
        flowers.stem(stem,tail,tip,.0031,.0027)
        tint=rng.choice(petals)
        for j in range(40):
            a=j*2.399
            w=V((sin(a),-cos(a),0))*rng.uniform(.0026,.0067)
            d=V((cos(a),sin(a),rng.uniform(-.21,.69)))*rng.uniform(.014,.041)
            flowers.add(tint,[tip,tip+d*.8+w,tip+d,tip+d*.8-w,tip+d*.73+V((0,0,.004))],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)])
    flowers.done('Bouquet')
    bounce=light(s,'Candlelight on wing',(x-.21,y-.22,z+.21),(x,y,z+.04),.73,(1,.49,.23),.129,.081)
    for f in range(-2,135,3):
        key(bounce,'energy',f,(1+.18*sin(.64*f)+.08*sin(.33*f))*(.23+1.43*(1-smooth((f-77)/24))))
    camera(s,[(0,(-3.083,.91,.613),(x+.026,y,.531),(x,y,.517)),
              (59,(-3.38,-.025,.729),(x-.029,1.73,.55),(x,1.73,.531)),
              (134,(-3.74,-1.485,.972),(-3.35,1.74,.679),(x,1.72,.52))],2.67,62)
