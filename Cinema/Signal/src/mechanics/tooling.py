"""Small pressings, rolled grips and turned finishes shared by the inserts.

The cross sections below are in the local XY plane and ordered counterclockwise.
Through openings, shoulders and flares are modelled, so they stay in silhouette
when the camera goes past them.
"""
from shop import *


def rounded(width,height,radius,steps=5,dx=0.,dy=0.):
    r=min(radius,.499*width,.499*height)
    u=width*.5-r
    v=height*.5-r
    contour=[]
    for k,(x,y) in enumerate(((u,-v),(u,v),(-u,v),(-u,-v))):
        for i in range(steps+1):
            angle=.5*pi*(k-1+i/steps)
            contour.append((dx+x+r*cos(angle),dy+y+r*sin(angle)))
    return tuple(contour)


def profile(name,loc,rings,material,rot=ZERO,parent=None,closed=False,bevel=0.,smooth=False):
    """Loft equal-length contours into a closed shell or a capped part."""
    rings=tuple((z,tuple(path)) for z,path in rings)
    token=('pressing',rings,material,closed,smooth)
    if token not in CACHE:
        n=len(rings[0][1])
        if any(len(loop)!=n for z,loop in rings):
            raise ValueError(name+' has unequal contour lengths')
        v=[(x,y,z) for z,path in rings for x,y in path]
        faces=[]
        for j in range(len(rings) if closed else len(rings)-1):
            low=j*n
            high=(j+1)%len(rings)*n
            for i in range(n):
                k=(i+1)%n
                faces.append((low+i,low+k,high+k,high+i))
        if not closed:
            faces.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
        CACHE[token]=shape(name,material,v,faces,smooth)
    return instance(CACHE[token],name,loc,rot,parent,bevel=bevel,segments=3)


def pressing(name,loc,path,depth,material,edge=0.,rot=ZERO,parent=None,opening=None):
    h=depth*.5
    rings=[(-h,path),(h,path)]
    if opening:
        rings.extend([(h,opening),(-h,opening)])
    return profile(name,loc,rings,material,rot,parent,closed=bool(opening),bevel=edge)


def bezel(name,loc,size,border,radius,material,edge=0.,rot=ZERO,parent=None,steps=6):
    w,h,d=size
    outer=rounded(w,h,radius,steps)
    inner=rounded(w-2*border,h-2*border,max(.0008,radius-border),steps)
    return pressing(name,loc,outer,d,material,edge,rot,parent,inner)


def knurl(name,loc,radius,length,cut,material,teeth,rows,parent,rot=ZERO):
    """Cross-hatched knurl with a small land at the crest of each diamond."""
    n=8
    around=n*teeth
    along=n*rows
    points=[]
    faces=[]
    for j in range(along+1):
        for i in range(around):
            x=abs(((i+j)%n)*2./n-1.)
            y=abs(((i-j)%n)*2./n-1.)
            peak=min(.828,1.-max(x,y))
            r=radius+cut*(peak*min(1.,j*.5,(along-j)*.5))
            angle=tau*i/around
            points.append((r*cos(angle),r*sin(angle),length*(j/along-.5)))
            if j:
                p=(j-1)*around+i
                q=(j-1)*around+(i+1)%around
                faces.append((p,q,q+around,p+around))
    return instance(shape(name,material,points,faces),name,loc,rot,parent)


def machined(name,color,metal,rough,pitch,wear=.103,polish=.31):
    """Cutting tool marks follow the part's own Z axis and move with it."""
    mat=finish(name,color,metal,rough,wear)
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    bsdf=nodes.get('Principled BSDF')
    if 'Anisotropic' in bsdf.inputs and 'Tangent' in bsdf.inputs:
        tangent=nodes.new('ShaderNodeTangent')
        tangent.direction_type='RADIAL'
        tangent.axis='Z'
        bsdf.inputs['Anisotropic'].default_value=polish
        link(tangent.outputs[0],bsdf.inputs['Tangent'])
    # Compute the radius independently of the vertical profile, including
    # on the slightly curved pressure diaphragm.
    planar=nodes.new('ShaderNodeVectorMath')
    planar.operation='MULTIPLY'
    planar.inputs[1].default_value=(1.,1.,0.)
    link(nodes.get('Texture Coordinate').outputs['Object'],planar.inputs[0])
    dist=nodes.new('ShaderNodeVectorMath')
    dist.operation='LENGTH'
    link(planar.outputs[0],dist.inputs[0])
    rate=nodes.new('ShaderNodeMath')
    rate.operation='MULTIPLY'
    rate.inputs[1].default_value=tau/pitch
    link(dist.outputs['Value'],rate.inputs[0])
    ridge=nodes.new('ShaderNodeMath')
    ridge.operation='SINE'
    link(rate.outputs[0],ridge.inputs[0])
    scrape=nodes.new('ShaderNodeBump')
    scrape.inputs['Distance'].default_value=pitch*.032
    scrape.inputs['Strength'].default_value=.189
    link(ridge.outputs[0],scrape.inputs['Height'])
    link(bsdf.inputs['Normal'].links[0].from_socket,scrape.inputs['Normal'])
    link(scrape.outputs[0],bsdf.inputs['Normal'])
    return mat
