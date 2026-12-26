"""Metre-scale fabrication helpers. +Y north, X east, Z up, origin at Intake."""
import bpy
import stage
import numpy as np
from math import pi, sin, cos, sqrt
from mathutils import Matrix, Vector, Euler
from contextlib import contextmanager
from collections import defaultdict
from pathlib import Path
from functools import lru_cache

ROOT = Path(__file__).resolve().parents[2]
X=(1,0,0)
Y=(0,1,0)
Z=(0,0,1)
O=(0,0,0)
CORNERS=[(i*.5,j*.5,k*.5) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
FACES=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)]
BOTH=(-1,1)

@lru_cache(None)
def circle(n):
    return [(cos(2*pi*i/n),sin(2*pi*i/n)) for i in range(n)]

class Shop:
    """Batch in world coordinates so a run of cladding shares one texture projection."""
    def __init__(self,palette):
        self.mat=palette
        self.matrix=Matrix.Identity(4)
        self.parts=defaultdict(lambda:[[],[]])
        self.tubes=defaultdict(list)
        self.name='K07'
    def pt(self,xyz):
        return self.matrix @ Vector(xyz)
    @contextmanager
    def at(self,origin=O,yaw=0,rot=None):
        prev=self.matrix
        self.matrix=prev @ Matrix.Translation(origin) @ Euler(rot or (0,0,yaw)).to_matrix().to_4x4()
        try:
            yield self
        finally:
            self.matrix=prev
    def flush(self,name):
        objects=[]
        for (mat,bevel), (v,f) in self.parts.items():
            if not f:continue
            o=stage.mesh(name+' · '+mat, v,f,self.mat[mat])
            if bevel:
                stage.bevel(o,bevel,2)
            objects.append(o)
        for (mat,radius,quality),paths in self.tubes.items():
            if paths:
                o=stage.curve(name+' · '+mat,paths,self.mat[mat],radius,bevel=quality)
                objects.append(o)
        self.parts.clear()
        self.tubes.clear()
        return objects
    def geo(self,mat,verts,faces,bevel=0):
        v,f=self.parts[mat,bevel]
        start=len(v)
        v.extend(tuple(self.pt(p)) for p in verts)
        f.extend(tuple(start+i for i in face) for face in faces)
    def box(self,mat,p,size,bevel=0,rot=None):
        x,y,z=p
        a,b,c=size
        verts=[(x+i*a,y+j*b,z+k*c) for i,j,k in CORNERS]
        if rot:
            r=Euler(rot).to_matrix()
            verts=[Vector(p)+r@Vector((i*a,j*b,k*c)) for i,j,k in CORNERS]
        self.geo(mat,verts,FACES,bevel)
    def round(self,mat,a,b,r,n=12,r2=None,cap=True):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        u=axis.orthogonal().normalized()
        v=axis.cross(u)
        rim=[u*x+v*y for x,y in circle(n)]
        verts=[a+r*h for h in rim]+[b+(r if r2 is None else r2)*h for h in rim]
        faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        if cap:
            faces.extend((tuple(reversed(range(n))),tuple(range(n,2*n))))
        self.geo(mat, verts, faces)
    def post(self,mat,x,y,z0,z1,r,n=12,r2=None):
        self.round(mat,(x,y,z0),(x,y,z1),r,n,r2)
    def wire(self,mat,r,path,q=0):
        self.tubes[mat,r,q].append([tuple(self.pt(p)) for p in path])
    def sag(self,mat,r,p,t,drop,side=0,n=18):
        a,b=Vector(p),Vector(t)
        def point(k):return a.lerp(b,k)+Vector((0,side,-drop))*(4*k*(1-k))
        self.wire(mat,r,[point(i/n) for i in range(n+1)])
    def beam(self,mat,a,b,w,d=None,bevel=0):
        a,b=Vector(a),Vector(b)
        rot=(b-a).to_track_quat('Z','Y').to_euler()
        self.box(mat,(a+b)*.5,(w,d or w,(b-a).length),bevel,rot)
    def lamp(self,name,p,target,rgb,power,w,h=None,spread=pi,gloss=1):
        o=stage.lamp(name,self.pt(p),self.pt(target),rgb,power,w,h)
        o.data.spread=spread
        o.data.specular_factor=gloss
        return o
    def point(self,name,p,rgb,power,r=.1):
        d=bpy.data.lights.new(name,'POINT')
        d.color=rgb
        d.energy=power
        d.shadow_soft_size=r
        return stage.object3(name,d,self.pt(p))

    def fitted(self,mat,p,w,h,uv=(0,0,1,1),corner=.05,sides=4):
        """Rounded insert on a face pointing south. UV origin is image top left."""
        x,y,z=p
        u,v,du,dv=uv
        points=[]
        c=min(.5,corner)
        for i,(cx,cz) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            # For circular inserts the adjacent quadrants share a tangent
            # point. Generate that point once, keeping all edges nonzero.
            for j in range(sides if c==.5 else sides+1):
                a=pi*.5*(i+j/sides)
                points.append(((.5-c)*cx+cos(a)*c,(.5-c)*cz+sin(a)*c))
        face=[tuple(range(len(points)))]
        o=stage.mesh('Insert · '+mat,[tuple(self.pt((x+w*s,y,z+h*t))) for s,t in points],face,self.mat[mat])
        layer=o.data.uv_layers.new(name='Fitted detail')
        for loop in o.data.loops:
            s,t=points[loop.vertex_index]
            layer.data[loop.index].uv=(u+(s+.5)*du,1-(v+(.5-t)*dv))
        return o
