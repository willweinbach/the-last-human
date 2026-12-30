"""From low orbit. Independent globe, cloud deck and atmospheric shells.
Blue and Black Marble are mapped equirectangularly, with Greenwich on -Y.
"""
from sets import *
from array import array
from mathutils import Quaternion


class Shader:
    def __init__(self,name):
        self.m=mat(name,(.1,.1,.1))
        self.t=self.m.node_tree
        self.new=self.t.nodes.new
        self.link=self.t.links.new
        self.out=self.t.nodes.get('Material Output').inputs[0]
        self.bs=self.t.nodes.get('Principled BSDF')
        self.normal=self.new('ShaderNodeNewGeometry').outputs['Normal']

    def op(self,op,u,v=0):
        m=self.new('ShaderNodeMath');m.operation=op
        for a,b in zip([u,v],m.inputs):
            if hasattr(a,'node'):self.link(a,b)
            else:b.default_value=a
        return m.outputs[0]

    def ramp(self,x,lo,hi,a=0,b=1):
        r=self.new('ShaderNodeMapRange');r.clamp=True
        for socket,value in zip(r.inputs[1:5],[lo,hi,a,b]):socket.default_value=value
        self.link(x,r.inputs[0])
        return r.outputs[0]

    def mix(self,a,b,factor,style='MIX'):
        q=self.new('ShaderNodeMixRGB');q.blend_type=style
        for i,v in enumerate([factor,a,b]):
            if hasattr(v,'node'):self.link(v,q.inputs[i])
            elif i==0:q.inputs[i].default_value=v
            else:q.inputs[i].default_value=(*v,1)
        return q.outputs[0]

    def signed(self,v,lights):
        prod=self.new('ShaderNodeVectorMath');prod.operation='DOT_PRODUCT'
        self.link(v,prod.inputs[0])
        for f,p in lights:key(prod.inputs[1],'default_value',f,p)
        return prod.outputs['Value']

    def image(self,name):
        tex=self.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str(ASSETS/name),check_existing=True)
        if name.startswith('nocturne'):tex.image.colorspace_settings.name='Non-Color'
        tex.interpolation='Cubic'
        return tex.outputs[0]

    def veil(self,skin,opacity):
        transparent=self.new('ShaderNodeBsdfTransparent')
        mx=self.new('ShaderNodeMixShader')
        self.link(opacity,mx.inputs[0]);self.link(transparent.outputs[0],mx.inputs[1])
        self.link(skin,mx.inputs[2]); self.link(mx.outputs[0],self.out)


def sphere(name,r,m,segments=512):
    # Duplicate the longitude seam. Cubic texture filtering spans UV=0.
    verts=[];uv=[];faces=[]
    n=segments//2
    for i in range(n+1):
        lat=pi*(i/n-.5)
        for j in range(segments+1):
            lon=TAU*(j/segments-.5)
            verts.append((r*cos(lat)*sin(lon),-r*cos(lat)*cos(lon),r*sin(lat)))
            uv.append((j/segments,i/n))
            if i<n and j<segments:
                a=i*(segments+1)+j
                faces.append((a,a+1,a+segments+2,a+segments+1))
    o=mesh(name,verts,faces,m)
    o.data.polygons.foreach_set('use_smooth',[True]*len(faces))
    uv_layer=o.data.uv_layers.new(name='Latitude and longitude')
    uv_layer.data.foreach_set('uv',array('f',(v for face in faces for j in face for v in uv[j])))
    return o


def ground(lights,good):
    q=Shader('Night radiance and terrain')
    day=q.image('april.jpg')
    dark=q.image('nocturne.jpg')
    night=q.op('POWER',q.ramp(dark,.041,1),1.92)
    sky=q.signed(q.normal,lights)
    night=q.op('MULTIPLY',night,q.ramp(sky,-.096,.149,1,0))
    # One travelling wave front. A little emergency lighting on generators
    # holds out after the power fails across the entire continent.
    if not good:
        split=q.new('ShaderNodeSeparateXYZ')
        q.link(q.normal,split.inputs[0])
        mask=q.new('ShaderNodeMapRange');mask.clamp=True
        q.link(split.outputs[0],mask.inputs[0]);mask.inputs[3].default_value=.005
        for f,k in [(0,-.93),(13,-.49),(56,.403),(72,.7)]:
            key(mask.inputs[1],'default_value',f,k)
            key(mask.inputs[2],'default_value',f,k+.082)
        night=q.op('MULTIPLY',night,mask.outputs[0])
    # Wet oceans and arid ground reflect differently.
    split=q.new('ShaderNodeSeparateColor');q.link(day,split.inputs[0])
    water=q.ramp(q.op('SUBTRACT',split.outputs['Blue'],split.outputs['Green']),.002,.029)
    q.link(q.ramp(water,0,1,.66,.24),q.bs.inputs['Roughness'])
    q.link(q.mix(day,(.029,.063,.124),q.op('MULTIPLY',water,.61)),q.bs.inputs['Base Color'])
    q.link(q.mix((1,.368,.085),(.939,.834,.513),q.ramp(night,.31,.9)),q.bs.inputs['Emission Color'])
    q.link(q.op('MULTIPLY',night,13.1),q.bs.inputs['Emission Strength'])
    q.m.cycles.emission_sampling='NONE'
    sphere('Blue Marble',10,q.m)


def cloud():
    q=Shader('Cloud bands')
    coords=q.new('ShaderNodeTexCoord').outputs['Object']
    deform=q.new('ShaderNodeTexNoise');deform.inputs['Scale'].default_value=.57
    deform.inputs['Distortion'].default_value=.41;deform.inputs['Detail'].default_value=4
    q.link(coords,deform.inputs[0])
    vector=q.new('ShaderNodeVectorMath');vector.operation='ADD'
    q.link(deform.outputs[1],vector.inputs[0]);q.link(coords,vector.inputs[1])
    deck=q.new('ShaderNodeTexNoise')
    deck.inputs['Scale'].default_value=1.32;deck.inputs['Detail'].default_value=10
    deck.inputs['Roughness'].default_value=.628;deck.inputs['Distortion'].default_value=.42
    q.link(vector.outputs[0],deck.inputs[0])
    density=q.ramp(deck.outputs[0],.529,.703,0,.91)
    bump=q.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.341
    bump.inputs['Distance'].default_value=.037
    q.link(deck.outputs[0],bump.inputs['Height'])
    q.link(bump.outputs[0],q.bs.inputs['Normal'])
    q.bs.inputs['Base Color'].default_value=(.74,.787,.936,1)
    q.bs.inputs['Roughness'].default_value=.837
    q.veil(q.bs.outputs[0],density)
    shell=sphere('Upper air',10.036,q.m,384)
    for f in [0,74]:key(shell,'rotation_euler',f,(0,.032+f*.00012,.081+f*.00027))


def atmosphere(lights):
    # Integrate the limb as a continuous function of the optical path.
    # The impact parameter of the camera ray is R * sin(theta). For the
    # outer limb approximate the column density with an exponential.
    q=Shader('Rayleigh and forward scattering')
    geo=q.new('ShaderNodeNewGeometry')
    view=q.new('ShaderNodeVectorMath')
    view.operation='DOT_PRODUCT'
    q.link(q.normal,view.inputs[0]);q.link(geo.outputs['Incoming'],view.inputs[1])
    cos_theta=view.outputs['Value']
    b=q.op('MULTIPLY',10.3,q.op('SQRT',q.op('SUBTRACT',1,q.op('MULTIPLY',cos_theta,cos_theta))))
    outer=q.op('MAXIMUM',0,q.op('SUBTRACT',b,10))
    inner=q.ramp(b,6.34,10)
    horizon=q.op('POWER',inner,5.68)
    falloff=q.op('EXPONENT',q.op('MULTIPLY',outer,-16.1))
    column=q.op('MULTIPLY',horizon,falloff)
    optical=q.op('MULTIPLY',column,q.ramp(cos_theta,0,.09))
    sun=q.signed(q.normal,lights)
    daylight=q.ramp(sun,-.54,.07,.096,1)
    dusk=q.ramp(q.op('ABSOLUTE',q.op('SUBTRACT',sun,.017)),.00,.128,.85,0)
    color=q.mix((.049,.211,.636),(.354,.642,1),q.op('POWER',column,1.6))
    rayleigh=q.mix(color,(1,.576,.243),dusk)
    emission=q.new('ShaderNodeEmission')
    q.link(rayleigh,emission.inputs['Color'])
    q.link(q.op('MULTIPLY',daylight,3.44),emission.inputs['Strength'])
    q.veil(emission.outputs[0],q.op('MULTIPLY',optical,.579))
    q.m.cycles.emission_sampling='NONE'
    layer=sphere('Thin air',10.3,q.m,512)
    layer.visible_shadow=False;layer.visible_diffuse=False;layer.visible_glossy=False


def orbit(s,good):
    studio(s,.081 if good else .057,(.17,.316,.592))
    t=s.world.node_tree
    # Keep the faint blue fill on the unlit side off the background.
    sky=t.nodes.get('Background')
    path=t.nodes.new('ShaderNodeLightPath')
    strength=t.nodes.new('ShaderNodeMath');strength.operation='MULTIPLY_ADD'
    value=sky.inputs[1].default_value
    strength.inputs[1].default_value=-value+.005;strength.inputs[2].default_value=value
    t.links.new(path.outputs['Is Camera Ray'],strength.inputs[0])
    t.links.new(strength.outputs[0],sky.inputs[1])
    s.view_settings.exposure=-.46
    s.cycles.transparent_max_bounces=18
    d=bpy.data.lights.new('Terminator','SUN')
    d.energy=10.34 if good else 5.49;d.angle=.011
    d.color=(1,.84,.672)
    sun=obj('Dawn at the limb',d,(0,0,0))
    lights=[]
    for f,y in [(0,.57 if good else .659),(65,-.122 if good else .619)]:
        v=V((1,y,.087)).normalized()
        lights.append((f,v))
        key(sun,'rotation_euler',f,(-v).to_track_quat('-Z','Y').to_euler())
    ground(lights,good)
    cloud()
    atmosphere(lights)
    rng=Random(717)
    cold=mat('Stars',(.64,.747,1),.83,0,2.68)
    from city import Batch
    stars=Batch()
    for i in range(1051):
        x,y,z=rng.uniform(-139,139),178,rng.uniform(29,170)
        size=rng.uniform(.024,.103)
        stars.add(cold,[(x-size,y,z),(x,y,z+size),(x+size,y,z),(x,y,z-size)],[(0,1,2,3)])
    stars.done('Stars')
    lens=[]
    for f,lon,lat,r,phi in [(0,-.136,.218,17.86,.458),(75,.203,.258,20.85,.402)]:
        straight=V((cos(lat)*sin(lon),-cos(lat)*cos(lon),sin(lat)))
        up=V((-sin(lat)*sin(lon),sin(lat)*cos(lon),cos(lat)))
        aim=-straight*cos(phi)+up*sin(phi)
        p=r*straight
        lens.append((f,p,p+aim*12,p+aim*12))
    c=camera(s,lens,12,35)
    c.data.dof.use_dof=False
    for f,deg in [(0,-.21),(75,-.174)]:
        s.frame_set(f)
        rot=c.rotation_quaternion@Quaternion((0,0,1),deg)
        key(c,'rotation_quaternion',f,rot)
