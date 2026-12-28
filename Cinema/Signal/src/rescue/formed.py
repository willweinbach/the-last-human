"""Curved sections shared by the rescue truck, the near traffic and the workshop."""
from unit import *

def loft(g,mat,rows,wrap=False,close=False,flip=False,smooth=True):
    """Skin rings or open ribbons. A separate island preserves the edge of a crease."""
    rows=list(rows)
    m=len(rows);n=len(rows[0])
    vv=[v for row in rows for v in row]
    ff=[]
    for k in range(m if close else m-1):
        a=k*n;b=((k+1)%m)*n
        for j in range(n if wrap else n-1):
            i=(j+1)%n
            f=(a+j,a+i,b+i,b+j)
            ff.append(f[::-1] if flip else f)
    (g.skin if smooth else g.geo)(mat,vv,ff)

def lathe(g,mat,xr,n=72,closed=False):
    """Turn an X-axis profile through a complete revolution."""
    loft(g,mat,[[(x,r*a,r*b) for a,b in circle(n)] for x,r in xr],True,closed)

def panel_loop(x,y,z,w,h,r,n=5):
    r=min(w*.499,h*.499,r)
    pts=[]
    for i,(a,b) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        for j in range(n+1):
            theta=(i+j/n)*pi*.5
            pts.append((x+a*(w*.5-r)+r*cos(theta),y,z+b*(h*.5-r)+r*sin(theta)))
    return pts

def bezel(g,mat,p,w,h,r,lip,depth,n=5):
    """A pressed metal return with an open center. Negative Y is forward."""
    x,y,z=p
    rows=[]
    for l,t in ((.18,0.),(.025,.19),(0.,.49),(.081,.774),(.286,.953),
                (.639,1.),(.872,.931),(.977,.784),(1.,.551),(.966,.114)):
        rows.append(panel_loop(x,y-depth*t,z,w-2*l*lip,h-2*l*lip,max(.001,r-l*lip*.813),n))
    loft(g,mat,rows,True)

def boss(g,p,r=.0055,colour='alloy',drive='torx'):
    x,y,z=p
    g.round('iron',(x,y,z),(x,y-r*.188,z),r*1.223,12)
    g.round(colour,(x,y-r*.142,z),(x,y-r*.451,z),r,12 if drive!='hex' else 6,r*.866)
    if drive=='slot':g.box('shadow',(x,y-r*.465,z),(r*1.159,r*.051,r*.211),rot=(0.,.181,0.))
    else:g.round('graphite',(x,y-r*.448,z),(x,y-r*.496,z),r*.393,6)

def amber_cell(g,x,y,z,w,h,lit=True):
    """The lens curves around two bright ribs and several unlit prisms."""
    bezel(g,'gasket',(x,y,z),w+.013,h+.012,.011,.005,.006,3)
    g.box('reflector',(x,y-.005,z),(w,.014,h),.005)
    for j in range(5):
        g.box('marker' if j in (1,3) and lit else 'gold',
              (x,y-.0124,z+(j-2)*h*.16),(w*.886,.003,h*.091),.001)

def brush(m,scale,amount,relief,stretch=(1,1,1)):
    t=m.node_tree
    new=t.nodes.new;link=t.links.new
    bs=t.nodes.get('Principled BSDF')
    co=new('ShaderNodeTexCoord')
    v=new('ShaderNodeVectorMath');v.operation='MULTIPLY';v.inputs[1].default_value=stretch
    link(co.outputs['Object'],v.inputs[0])
    noise=new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale
    noise.inputs['Detail'].default_value=2.;noise.inputs['Roughness'].default_value=.567
    link(v.outputs[0],noise.inputs[0])
    rg=bs.inputs['Roughness']
    if not rg.is_linked:
        mid=rg.default_value
        mapped(m,noise.outputs[0],.265,.712,max(.041,mid-amount),min(.87,mid+amount),rg)
    bump=new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.28
    bump.inputs['Distance'].default_value=relief
    link(noise.outputs[0],bump.inputs['Height'])
    if bs.inputs['Normal'].is_linked:
        link(bs.inputs['Normal'].links[0].from_socket,bump.inputs['Normal'])
    link(bump.outputs[0],bs.inputs['Normal'])

def glass_drops(m,wiped):
    """Reduce the water film on the two swept sectors of the windscreen."""
    t=m.node_tree
    bs=t.nodes.get('Principled BSDF')
    new=t.nodes.new;link=t.links.new
    uv=new('ShaderNodeTexCoord').outputs['Object']
    split=new('ShaderNodeSeparateXYZ');link(uv,split.inputs[0])
    x,z=split.outputs['X'],split.outputs['Z']
    def op(kind,a,b):
        n=new('ShaderNodeMath');n.operation=kind
        for k,q in enumerate((a,b)):
            if isinstance(q,float):n.inputs[k].default_value=q
            else:link(q,n.inputs[k])
        return n.outputs[0]
    wet=1.
    if wiped:
        dz=op('MULTIPLY',op('SUBTRACT',z,1.534),1.304)
        for pivot in (-.732,.062):
            dx=op('SUBTRACT',x,pivot)
            r2=op('ADD',op('MULTIPLY',dx,dx),op('MULTIPLY',dz,dz))
            outer=mapped(m,r2,.656,.676,1.,0.)
            inner=mapped(m,r2,.034,.046,0.,1.)
            az=mapped(m,op('SUBTRACT',dx,op('MULTIPLY',dz,.079)),.004,.019,0.,.919)
            swept=op('MULTIPLY',op('MULTIPLY',outer,inner),az)
            wet=op('MULTIPLY',wet,op('SUBTRACT',1.,swept))
    v=new('ShaderNodeVectorMath');v.operation='MULTIPLY';v.inputs[1].default_value=(1.04,1.,.734)
    link(uv,v.inputs[0])
    drops=new('ShaderNodeTexVoronoi')
    drops.inputs['Scale'].default_value=103.
    link(v.outputs[0],drops.inputs['Vector'])
    profile=mapped(m,drops.outputs['Distance'],.012,.177,1.,0.)
    noise=new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=32.;noise.inputs['Detail'].default_value=2.
    link(uv,noise.inputs['Vector'])
    size=mapped(m,noise.outputs[0],.415,.651,.006,1.)
    beads=op('MULTIPLY',op('MULTIPLY',profile,size),wet)
    normal=new('ShaderNodeBump')
    normal.inputs['Distance'].default_value=.00074
    normal.inputs['Strength'].default_value=.69
    link(beads,normal.inputs['Height'])
    old=bs.inputs['Normal'].links[0].from_socket
    if wiped:link(op('MULTIPLY',wet,.868),old.node.inputs['Strength'])
    link(old,normal.inputs['Normal'])
    link(normal.outputs[0],bs.inputs['Normal']);link(normal.outputs[0],bs.inputs['Coat Normal'])
    mapped(m,beads,.0,.49,.068,.166,bs.inputs['Roughness'])
    # A faint exterior reflection leaves the steering column and headrests visible.
    bs.inputs['Coat Weight'].default_value=.646
    bs.inputs['Coat Roughness'].default_value=.063

def coach_materials(mat,running):
    def add(key,*q):
        m=paint(key,*q);mat[key]=m;return m
    add('gasket',(.006,.008,.009),.012,.386,.14)
    add('frit',(.005,.008,.013),.148,.153,.732)
    add('ceramic',(.008,.014,.018),.231,.243,.697)
    add('polymer',(.038,.041,.042),.093,.456,.163)
    add('prism',(.511,.604,.681),.81,.068,.694)
    add('acetate',(.049,.139,.178),.375,.108,.683)
    add('bulb',(.736,.878,1.),.28,.118,.33,39.5 if running else 0.)
    add('halo',(.653,.854,1.),.44,.171,.48,5.37 if running else 0.)
    add('bronze',(.254,.169,.077),.71,.353,.196)
    add('satin',(.422,.466,.489),.81,.212,.196)
    add('plate',(.094,.101,.106),.72,.292,.178)
    add('grained',(.034,.039,.043),.042,.428,.13)
    add('tyrewall',(.025,.027,.029),.005,.469,.203)
    add('tyreletter',(.041,.044,.047),.02,.392,.108)
    add('wet-tread',(.018,.019,.02),.038,.288,.272)
    add('rotor',(.147,.156,.169),.74,.356,.076)
    add('indigo',(.012,.031,.062),.47,.231,.626)
    add('maker',(.529,.551,.491),.13,.32,.12)
    add('dullorange',(.619,.191,.016),.24,.23,.52)
    for key,f,rough,amp,stretch in [
        ('satin',51.,.088,.000087,(1.,1.,19.)),
        ('chrome',124.,.028,.000024,(1.,1.,7.)),
        ('plate',94.,.047,.000233,(1.,1.,4.)),
        ('grained',519.,.064,.000291,(1.,1.,1.)),
        ('tyrewall',242.,.131,.000266,(1.,1.,1.)),
        ('tyreletter',319.,.074,.000109,(1.,1.,1.)),
        ('wet-tread',263.,.066,.000374,(1.,1.,1.)),
        ('rotor',215.,.10,.000131,(1.,1.,1.)),
        ('gasket',236.,.061,.000096,(1.,1.,1.))]:
        brush(mat[key],f,rough,amp,stretch)
    if running:
        glass_drops(mat['screen'],True)
        glass_drops(mat['sidewindow'],False)

