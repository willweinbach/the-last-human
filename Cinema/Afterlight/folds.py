"""Folded washi. Panels share a crease, then bow a little with the grain.
Keep the same pivot, contact points and fanned wings on the three sets.
"""
from math import cos,sin,pi
from random import Random
import bpy, bmesh
from mathutils import Vector
from sets import mesh, wire, mat


def stock(m,index):
    t=m.node_tree
    new,link=t.nodes.new,t.links.new
    shader=t.nodes['Principled BSDF']
    shader.inputs['Specular IOR Level'].default_value=.145
    shader.inputs['Roughness'].default_value=.87
    shader.inputs['Sheen Weight'].default_value=.21
    base=[(.803,.352,.058),(.98,.542,.115),(.99,.703,.331),(.756,.267,.04)][index]
    uv=new('ShaderNodeTexCoord');uv.location=-1620,-330
    vec=new('ShaderNodeVectorMath');vec.operation='MULTIPLY'
    vec.inputs[1].default_value=(.73,3.9,2.96)
    vec.location=-1420,-330
    link(uv.outputs['Object'],vec.inputs[0])
    pulp=new('ShaderNodeTexNoise');pulp.location=-1210,-330
    pulp.inputs['Scale'].default_value=136
    pulp.inputs['Detail'].default_value=3
    pulp.inputs['Roughness'].default_value=.68
    link(vec.outputs[0],pulp.inputs[0])
    fibers=new('ShaderNodeValToRGB');fibers.location=-926,-330
    ramp=fibers.color_ramp
    ramp.elements[0].position=.283
    ramp.elements[0].color=(*(v*.63 for v in base),1)
    ramp.elements[1].position=.724
    ramp.elements[1].color=(1,base[1]*1.09+.097,base[2]+.152,1)
    link(pulp.outputs[0],fibers.inputs[0])
    link(fibers.outputs[0],shader.inputs['Base Color'])
    high=new('ShaderNodeBump');high.location=-615,-504
    high.inputs['Distance'].default_value=.000074
    high.inputs['Strength'].default_value=.51
    link(pulp.outputs[0],high.inputs['Height'])
    norm=shader.inputs['Normal']
    if norm.is_linked:link(norm.links[0].from_socket,high.inputs['Normal'])
    link(high.outputs['Normal'],norm)
    trans=new('ShaderNodeBsdfTranslucent');trans.location=-195,-622
    link(fibers.outputs[0],trans.inputs[0])
    mix=new('ShaderNodeMixShader');mix.location=394,154
    mix.inputs[0].default_value=.134 if index!=2 else .191
    link(shader.outputs[0],mix.inputs[1]);link(trans.outputs[0],mix.inputs[2])
    link(mix.outputs[0],t.nodes['Material Output'].inputs[0])


def dress(o,span):
    bm=bmesh.new();bm.from_mesh(o.data)
    bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=15,use_grid_fill=True)
    bm.normal_update()
    for v in bm.verts:
        x,y,z=v.co
        # Slight dish between the pleats. Keep the bottom of the keel
        # resting on the page in every shot.
        tip=max(0,abs(y)-.048)
        press=max(0,1-abs(x*6))**2
        flutter=.0021*sin(x*22+y*47+.3)+.00135*sin(85*x+y*18)*cos(31*y)
        deck=min(1,max(0,z*30))
        v.co.z+=deck*(tip*(.098*sin(7.32*y+1.16)+press*.039)+flutter)
        v.co.y+=deck*(.008*max(0,abs(x)-.088)*sin(x*44.6+2.62)+.00162*sin(31*z+y*18))
        v.co.x+=deck*(.027*tip*sin(y*9.14)+.002*sin(y*23+17*z))
    bm.normal_update()
    bm.to_mesh(o.data);bm.free()
    for e in o.data.edges:
        if not e.is_loose:e.use_edge_sharp=False
    o.data.set_sharp_from_angle(angle=.34)
    for p in o.data.polygons:p.use_smooth=True
    for m in o.modifiers:
        if m.type=='SOLIDIFY':m.thickness=.000157/span
        if m.type=='BEVEL':
            m.width=.000074/span
            m.segments=3


def paper(pivot):
    children=list(pivot.children)
    colors=list(children[0].data.materials)
    for i,m in enumerate(colors):stock(m,i)
    span=pivot.scale.x
    for o in children:
        if o.name.startswith('Beak'):
            # Reverse the end of the neck. The beak is attached on both sides.
            o.data.clear_geometry()
            o.data.from_pydata([(-.308,0,.412),(-.267,-.004,.350),(-.267,.004,.350),
                               (-.394,.002,.289),(-.319,.001,.374),(-.308,-.006,.372),
                               (-.308,.006,.372)],[],
                               [(0,5,1),(0,2,6),(0,3,5),(0,6,3),(5,3,4),(3,6,4)])
            for f,i in zip(o.data.polygons,[0,1,1,0,2,2]):f.material_index=i
        dress(o,span)
    for h in [-1,1]:
        leaf=mesh('Backfold   /   pressed seam',
            [(-.148,0,.096),(-.014,h*.087,.088),(.156,0,.092),
             (.092,h*.048,.146),(.011,h*.017,.182),(-.059,h*.054,.114)],
            [(0,1,5),(5,1,4),(4,1,3),(3,1,2)],None,parent=pivot)
        for m in colors:leaf.data.materials.append(m)
        for f,i in zip(leaf.data.polygons,[0,1,2,3]):f.material_index=i
        leaf.modifiers.new('Hand crease','SOLIDIFY')
        dress(leaf,span)
    # The paper wears pale on the pressed ridges. Individual deckle fibres
    # are modelled at their actual size, so only the close camera resolves them.
    if span<.201:
        rng=Random(71)
        cotton=mat('Raw cut   /   unbleached',(.89,.571,.284),.86)
        for o in children:
            if not o.name.startswith('Wing'):continue
            bm=bmesh.new();bm.from_mesh(o.data)
            boundary=[(e.verts[0].co.copy(),e.verts[1].co.copy()) for e in bm.edges if e.is_boundary]
            bm.free()
            for a,b in boundary:
                if (a+b).z<.234:continue
                for _ in range(rng.randint(1,3)):
                    start=a.lerp(b,rng.random())
                    end=start+Vector((rng.uniform(-.002,.002),rng.uniform(-.002,.002),rng.uniform(-.001,.0036)))
                    wire('Frayed tips',[start,start.lerp(end,.55)+Vector((0,.001,.0004)),end],
                         rng.uniform(.00005,.00015),cotton,o,poly=True)
