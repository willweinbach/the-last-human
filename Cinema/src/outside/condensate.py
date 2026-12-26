"""Condensate from induced-draft cells. A spatial density field advects within each fan wake."""
from .fabricate import *
from .surfaces import load

def material(density):
    m=bpy.data.materials.new('EXT · Saturated exhaust')
    m['physical_source']='clouds'
    m['wear_source']='grime'
    tree=m.node_tree
    tree.nodes.remove(tree.nodes.get('Principled BSDF'))
    link=tree.links.new
    def make(name,x,y):
        n=tree.nodes.new('ShaderNode'+name)
        n.location=(x,y)
        return n
    def setin(inp,v):
        if isinstance(v,(int,float,tuple)):inp.default_value=v
        else: link(v,inp)
    def scalar(operation,a,b,x,y):
        n=make('Math',x,y)
        n.operation=operation
        setin(n.inputs[0],a)
        setin(n.inputs[1],b)
        return n.outputs[0]
    def remap(v,lo,hi,first,last,x,y):
        node=make('MapRange',x,y)
        node.interpolation_type='SMOOTHERSTEP'
        for i,k in enumerate((v,lo,hi,first,last)):
            setin(node.inputs[i],k)
        return node.outputs[0]
    def vector(x,y,z,px,py):
        n=make('CombineXYZ',px,py)
        for i,k in enumerate((x,y,z)):setin(n.inputs[i],k)
        return n.outputs[0]
    co=make('TexCoord',-3380,230)
    c=make('SeparateXYZ',-3160,230)
    link(co.outputs['Object'],c.inputs[0])
    x,y,z=c.outputs
    z2=scalar('MULTIPLY',z,z,-2960,400)
    bend=scalar('MULTIPLY',z2,.224,-2760,400)
    ahead=scalar('SUBTRACT',x,bend,-2560,400)
    spread=scalar('MULTIPLY',z,.493,-2960,140)
    width=scalar('ADD',spread,.793,-2760,140)
    norm=make('VectorMath',-2120,280)
    norm.operation='LENGTH'
    link(vector(ahead,y,0,-2340,280),norm.inputs[0])
    radius=scalar('DIVIDE',norm.outputs['Value'],width,-1920,280)
    fade=remap(radius,.13,1.,1.,0,-1720,280)
    fall=remap(z,.59,5.16,1.,0,-1720,-54)
    envelope=scalar('MULTIPLY',fade,fall,-1470,260)
    # Two different measured images intersect in orthogonal planes. Air rises
    # through the fan and bends to the east. Offsets are keyed in world seconds.
    def texture(base,coord,phase,rise,px,py):
        uv=make('VectorMath',px,py)
        uv.operation='ADD'
        link(coord,uv.inputs[0])
        for f in range(-4,128,4):
            t=(f-1)/24
            stage.key(uv.inputs[1],'default_value',f,(-phase*t,-rise*t,0.))
        n=make('TexImage',px+225,py)
        n.image=load(base,base=='clouds')
        n.extension='MIRROR'
        link(uv.outputs[0],n.inputs[0])
        luma=make('RGBToBW',px+516,py)
        link(n.outputs[0],luma.inputs[0])
        return luma.outputs[0]
    world=make('SeparateXYZ',-3140,-682)
    xyz=make('NewGeometry',-3360,-1150)
    link(xyz.outputs['Position'],world.inputs[0])
    wx,wy,wz=world.outputs
    ax=scalar('MULTIPLY',wx,.211,-2900,-515)
    ay=scalar('MULTIPLY',wy,.481,-2900,-863)
    az=scalar('MULTIPLY',wz,.317,-2900,-677)
    bz=scalar('MULTIPLY',wz,.454,-2900,-1052)
    primary=texture('clouds',vector(ax,az,0,-2640,-514),.412,.649,-2410,-510)
    detail=texture('grime',vector(ay,bz,0,-2640,-982),.063,.856,-2410,-979)
    plume=remap(primary,.008,.101,.14,1.13,-1610,-476)
    eddy=remap(detail,.067,.162,.31,1.57,-1610,-843)
    grain=scalar('MULTIPLY',plume,eddy,-1230,-414)
    field=scalar('MULTIPLY',grain,envelope,-960,-156)
    sigma=scalar('MULTIPLY',field,density,-702,-160)
    n=make('VolumeScatter',-409,-61)
    n.inputs['Color'].default_value=(.905,.947,1,1)
    n.inputs['Anisotropy'].default_value=.33
    link(sigma,n.inputs['Density'])
    link(n.outputs[0],tree.nodes.get('Material Output').inputs['Volume'])
    return m

def build(g,density):
    if density<=0:return
    m=material(density)
    n=12
    v=[];f=[]
    for j in range(9):
        z=j*.658
        center=.224*z*z
        r=.885+.55*z
        for i,(u,w) in enumerate(circle(n)):
            v.append((u*r+center,w*r,z))
            if j:
                a=(j-1)*n+i
                b=(j-1)*n+(i+1)%n
                f.append((a,b,b+n,a+n))
    f.extend((tuple(reversed(range(n))),tuple(range(8*n,9*n))))
    first=None
    for i,(x,y) in enumerate([(-17.6,14.16),(-11.06,12.14),(1.18,15.26),(6.14,13.16),(12.91,12.12),(18.42,14.18)]):
        name='Cooling · drift %02d'%i
        pos=(x,y,12.732)
        if first is None:
            first=stage.mesh(name,v,f,m,pos)
            o=first
        else:
            o=stage.object3(name,first.data,pos)
        o.scale=(1.032+.14*(i%3),.845,.777+.189*(i%4))
        for frame in range(-5,126,5):
            t=frame/24.
            stage.key(o,'rotation_euler',frame,(0.,0.,.082+.114*sin(t*1.72+i*.57)))

