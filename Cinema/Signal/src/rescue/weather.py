"""Wet light, distance veil and rain geometry. No flat camera overlays."""
from unit import *

def horizon(garage=False):
    scene=stage.s
    t=scene.world.node_tree
    link=t.links.new;new=t.nodes.new
    source=new('ShaderNodeTexCoord');split=new('ShaderNodeSeparateXYZ')
    link(source.outputs['Normal'],split.inputs[0])
    absval=new('ShaderNodeMath');absval.operation='ABSOLUTE';link(split.outputs['Z'],absval.inputs[0])
    ramp=new('ShaderNodeValToRGB');r=ramp.color_ramp;r.interpolation='EASE'
    def tint(c):
        if garage:return tuple(q*.11 for q in (c[2]*.22,c[2]*.42,c[2]*.741))+(1.,)
        return (*c,1.)
    r.elements[0].color=tint((2.76,1.264,.568));r.elements[1].color=tint((.098,.232,.48))
    r.elements.new(.086).color=tint((1.42,.853,.541))
    r.elements.new(.116).color=tint((1.09,.786,.562))
    r.elements.new(.19).color=tint((.398,.53,.698))
    r.elements.new(.333).color=tint((.161,.249,.472))
    link(absval.outputs[0],ramp.inputs['Fac'])
    bg=t.nodes.get('Background')
    link(ramp.outputs['Color'],bg.inputs[0])
    bg.inputs[1].default_value=.87
    if garage:return
    lamp=bpy.data.lights.new('Sun through the avenue','SUN')
    lamp.color=(1.,.512,.218);lamp.energy=2.239;lamp.angle=.055
    sun=stage.object3('First light',lamp)
    sun.rotation_euler=Vector((-.017,-1.,-.126)).to_track_quat('-Z','Y').to_euler()
    solar=paint('Sun behind rain',(1.,.521,.139),0,.328,0,98.)
    mount=Rig({'light':solar})
    mount.round('light',(4.77,304.,40.811),(4.77,304.1,40.811),2.497,42)
    mount.parent('First light above the river',None)

def lens(garage=False):
    s=stage.s
    s.view_layers[0].use_pass_mist=True
    mist=s.world.mist_settings
    mist.start=9.5 if not garage else 6.
    mist.depth=229 if not garage else 68.
    mist.falloff='LINEAR'
    tree=bpy.data.node_groups.new('Rescue / wet air','CompositorNodeTree')
    s.compositing_node_group=tree
    tree.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    new=tree.nodes.new;link=tree.links.new
    layers=new('CompositorNodeRLayers')
    amt=new('ShaderNodeMath');amt.operation='MULTIPLY';amt.inputs[1].default_value=.538 if not garage else .073
    link(layers.outputs['Mist'],amt.inputs[0])
    fog=new('ShaderNodeMix');fog.data_type='RGBA'
    fog.inputs[7].default_value=(.541,.557,.582,1.) if not garage else (.066,.109,.154,1.)
    link(amt.outputs[0],fog.inputs[0])
    link(layers.outputs['Image'],fog.inputs[6])
    bloom=new('CompositorNodeGlare')
    for k,val in {'Type':'Fog Glow','Quality':'Medium' if s.render.resolution_x>=2048 else 'High','Threshold':1.35 if garage else 2.61,
                  'Smoothness':.336,'Size':.282,'Strength':.426 if garage else .88,
                  'Saturation':1.18,'Clamp':True,'Maximum':138.}.items():
        bloom.inputs[k].default_value=val
    link(fog.outputs[2],bloom.inputs['Image'])
    output=new('NodeGroupOutput')
    glare=new('CompositorNodeGlare')
    for k,val in {'Type':'Streaks','Quality':'Low' if s.render.resolution_x>=2048 else 'High','Threshold':2.15 if garage else 8.75,'Smoothness':.61,'Streaks':2,'Streaks Angle':.001,'Iterations':3,'Fade':.845,'Color Modulation':.039,'Strength':.0019 if garage else .0028,'Saturation':1.1}.items():
        glare.inputs[k].default_value=val
    link(bloom.outputs['Image'],glare.inputs['Image'])
    link(glare.outputs['Image'],output.inputs[0])

def droplets(mat,shot,garage=False):
    # A finite volume of fast slant rain. Randomized particle height wraps
    # below the frame. Fall is baked at the shutter duration per shot.
    g=Rig(mat);rng=Random(19531)
    parent=move('Rain / carried by west wind')
    mat['scatter']=paint('Rain flash',(.207,.284,.395),.377,.114,.56,.946)
    mat['scatter-w']=paint('Warm rain',(.424,.276,.164),.277,.147,.383,1.644)
    mat['scatter-n']=paint('Rain shadow',(.094,.129,.164),.11,.215,.165,.398)
    rainCount=16872 if garage else 5180
    for i in range(rainCount):
        if garage:
            x=rng.uniform(-11.91,7.04);y=rng.uniform(-17.9,-8.02);z=rng.uniform(-.4,32.4)
        else:
            x=rng.uniform(-9.,9.5);y=rng.uniform(-142.,-64.) if shot=='run-close' else rng.uniform(-86.,10.);z=rng.uniform(-2.,41.)
        radius=rng.uniform(.0014,.0039) if not garage else rng.uniform(.0014,.00341)
        length=rng.uniform(.082,.161)
        warm=garage and abs(x+z*(1.4/7.24))>2.29
        keymat=rng.choice(['scatter-w' if warm else 'scatter','scatter-n','scatter-w' if warm else 'scatter'])
        g.round(keymat,(x,y,z),(x+.024,y+.01,z-length),radius,3,radius*.4)
    g.parent('Precipitation',parent)
    for f in (-1,N[shot]+2):
        key(parent,'location',f,(1.4*f/FPS,.281*f/FPS,-7.24*f/FPS))


def bow_wave(mat,road,shot):
    """A fast wake of individual drops, with fine scatter below it."""
    rng=Random(750)
    for i in range(4):
        m=mat['spray'+str(i)]=paint('Rim spray '+str(i),(.26,.34,.44),.135,.083,.38,.381+.319*i)
        t=m.node_tree
        shader=t.nodes.get('Principled BSDF');out=t.nodes.get('Material Output')
        shader.inputs['Emission Color'].default_value=(.345,.466,.581,1.)
        transparent=t.nodes.new('ShaderNodeBsdfTransparent')
        mix=t.nodes.new('ShaderNodeMixShader')
        mix.inputs[0].default_value=.174+i*.051
        t.links.new(transparent.outputs[0],mix.inputs[1]);t.links.new(shader.outputs[0],mix.inputs[2])
        t.links.new(mix.outputs[0],out.inputs[0])
    for side in BOTH:
        for y0 in (-2.421,1.986):
            x0=.94 if y0<0 else 1.071
            for cluster in range(13):
                # Mesh coordinates represent initial velocity vectors. A common
                # scale of t and translation of -g·t²/2 integrates every drop.
                g=Rig(mat)
                d=side*(x0+rng.uniform(-.102,.101))
                y=y0+rng.uniform(.037,.168)
                master=move('Thrown road water',road)
                count=54 if shot=='run-wide' or side<0 else 118
                for j in range(count):
                    vx=side*rng.uniform(-.672,2.081)
                    vy=rng.uniform(5.391,11.777)
                    vz=rng.uniform(.369,2.136)
                    radius=rng.uniform(.0045,.025)
                    p=(vx,vy,vz)
                    q=(vx*1.014,vy*1.021,vz*1.009)
                    g.round('spray'+str(rng.randrange(4)),p,q,radius,3,radius*.241)
                g.parent('Thrown droplets',master)
                offset=rng.uniform(.333,.76)
                for f in range(-1,N[shot]+3):
                    age=((absolute_frame(f)+cluster)%13)+offset
                    # All resets occur between shutter intervals below grade.
                    for tick in (-.225,.225):
                        t=(age+tick)/FPS
                        key(master,'location',f+tick,(d,y,.014-4.905*t*t))
                        key(master,'scale',f+tick,(t,t,t))
    aerosol(mat,road,shot)

def aerosol(mat,road,shot):
    """The fine spray persists a little longer than the thrown water."""
    m=mat['wake']=bpy.data.materials.new('Backlit tire haze')
    t=m.node_tree
    if t is None:m.use_nodes=True;t=m.node_tree
    out=t.nodes.get('Material Output')
    for link in list(out.inputs['Surface'].links):t.links.remove(link)
    link=t.links.new;new=t.nodes.new
    # Integrate the emissive water column analytically inside each tapered
    # droplet envelope. A camera ray sees a shorter path at grazing edges.
    # This avoids rebuilding four moving volume grids for each exposure.
    m.cycles.emission_sampling='NONE'
    tex=new('ShaderNodeTexCoord')
    geom=new('ShaderNodeNewGeometry')
    def vec(op,a,b=None):
        node=new('ShaderNodeVectorMath');node.operation=op
        link(a,node.inputs[0])
        if b is not None:
            socket=node.inputs['Scale'] if op=='SCALE' else node.inputs[1]
            if isinstance(b,tuple):socket.default_value=b
            else:link(b,socket)
        return node.outputs['Value' if op in ('LENGTH','DOT_PRODUCT') else 'Vector']
    def scalar(op,a,b):
        node=new('ShaderNodeMath');node.operation=op
        for j,q in enumerate((a,b)):
            if isinstance(q,float):node.inputs[j].default_value=q
            else:link(q,node.inputs[j])
        return node.outputs[0]
    ray=new('ShaderNodeVectorTransform')
    ray.vector_type='VECTOR';ray.convert_from='WORLD';ray.convert_to='OBJECT'
    link(geom.outputs['Incoming'],ray.inputs['Vector'])
    d=vec('MULTIPLY',ray.outputs[0],(.804,.222,1.371))
    direction=vec('NORMALIZE',d)
    p=vec('SUBTRACT',tex.outputs['Generated'],(.49,.382,.322))
    closest=vec('SUBTRACT',p,vec('SCALE',direction,vec('DOT_PRODUCT',p,direction)))
    distance2=vec('DOT_PRODUCT',closest,closest)
    unit=mapped(m,distance2,.0,.254,.572,0.)
    column=scalar('POWER',unit,1.51)
    width=scalar('DIVIDE',column,vec('LENGTH',d))
    visible=scalar('SUBTRACT',1.,geom.outputs['Backfacing'])
    incidence=vec('DOT_PRODUCT',geom.outputs['Normal'],geom.outputs['Incoming'])
    edge=mapped(m,incidence,.036,.33,.011,.97)
    noise=new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=3.17;noise.inputs['Detail'].default_value=2.
    link(closest,noise.inputs[0])
    density=mapped(m,noise.outputs['Fac'],.28,.698,.206,.706)
    glow=scalar('MULTIPLY',scalar('MULTIPLY',width,visible),scalar('MULTIPLY',density,edge))
    clear=new('ShaderNodeBsdfTransparent')
    scatter=new('ShaderNodeEmission')
    scatter.inputs['Color'].default_value=(.225,.287,.341,1.)
    link(glow,scatter.inputs['Strength'])
    combine=new('ShaderNodeAddShader')
    link(clear.outputs[0],combine.inputs[0]);link(scatter.outputs[0],combine.inputs[1])
    link(combine.outputs[0],out.inputs['Surface'])
    for side in BOTH:
        for y0 in (-2.421,1.986):
            g=Rig(mat)
            b=move('Drifting tire mist',road)
            x0=.94 if y0<0 else 1.071
            rows=[]
            for j in range(15):
                r=j/14
                x=side*.247*r
                ry=.082+.549*r
                rz=.019+.348*sin(r*pi*.765)
                rows.append([(x+ry*a,r*4.51,rz*(z+.884)) for a,z in reversed(circle(14))])
            # Cross-sections are in the XZ plane with Y as travel axis.
            from rescue_vehicle import shell
            shell(g,'wake',rows)
            for mesh in g.parent('Lingering mist',b):
                mesh.visible_shadow=False;mesh.visible_diffuse=False;mesh.visible_glossy=False
            for f in range(-1,N[shot]+3):
                tv=absolute_frame(f)/FPS
                key(b,'location',f,(side*x0+.039*sin(tv*8.14+y0),y0+.137+.049*cos(tv*13.43+x0),.01))
                key(b,'scale',f,(1.,1.+.031*sin(tv*19.63+x0),.968+.151*cos(tv*13.73+y0)))

