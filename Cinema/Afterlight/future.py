"""Two futures of one neighbourhood. The patient, rabbit, paper, stone
and wood are shared with the first call. Distances are in metres."""
from math import sin,cos,pi
from pathlib import Path
from random import Random
import sys,argparse
sys.path.insert(0,str(Path(__file__).resolve().parent))
import expose
import bpy
from mathutils import Vector as V
from sets import mat,obj,mesh,oval,wire,tube,glow
from photography import camera,light,surface,smooth,key,practical
from fabrics import field,adjust,cloth,pile

TAU=2*pi


def hospital(s):
    import bedside
    bedside.ward(s,None)
    # Carry the front selvage on over the side of the mattress in the
    # wider angle. Preserve the drape over the hand from the first film.
    import bmesh
    blanket=s.objects['Tucked blanket']
    bm=bmesh.new()
    bm.from_mesh(blanket.data)
    for i in range(10):
        edges=[e for e in bm.edges if e.is_boundary and abs(e.verts[0].co.x-e.verts[1].co.x)>.001 and e.verts[0].co.y<-.274-i*.004]
        assert len(edges)>400
        strip=bmesh.ops.extrude_edge_only(bm,edges=edges)['geom']
        for v in strip:
            if isinstance(v,bmesh.types.BMVert):
                v.co.y-=.006+.002*cos(i*.55+v.co.x*47)
                v.co.z-=.024+.003*sin(v.co.x*86+i*.074)
    bm.normal_update()
    bm.to_mesh(blanket.data)
    bm.free()
    # The indicator printed in Signal's original insert reads full. In this
    # take the hospital has already exhausted its reserve. Dress its existing
    # four LCD segments in the local basis of the BED 05 legend.
    unit=s.objects['Monitor   /   enclosure and controls']
    legend=s.objects['Screen   /   bed']
    bpy.context.view_layer.update()
    local=legend.matrix_world.inverted()@unit.matrix_world
    last=mat('Last segment   /   reserve',(.54,.061,.006),.63,shine=2.2)
    glow(last,[(1,1.7),(19,1.6),(23,3.6),(31,1.6),(37,3.1),(43,.54),(46,0)])
    unit.data.materials.append(last)
    cells=[0]*4
    for face in unit.data.polygons:
        x,y,z=local@face.center
        if not (.508<x<.55 and abs(y)<.005 and z>.0013):continue
        if not unit.data.materials[face.material_index].name.startswith('LCD   /   auxiliary'):continue
        i=round((x-.51295)/.0107)
        cells[i]+=1
        face.material_index=unit.data.materials.find('LCD   /   negative') if i else len(unit.data.materials)-1
    assert cells==[6,6,6,6],cells
    # First the ceiling, then the monitor's power supply. The window
    # remains a real source. The last red pulse dies with the screen.
    for lamp,t,floor in [('Window paper',24,.115),
                         ('Across the bed from the reading bulb',24,0),
                         ('From the trace',47,0)]:
        practical(s,lamp,[(t-2,1),(t,.08+floor),(t+1,.18+floor),(t+3,floor)])
    diode=bpy.data.lights['Transmitted light through the finger']
    for f in range(45,121):
        key(diode,'energy',f,(.00078+.0024*max(0,cos((f+8.55)*TAU/20.62))**6)*max(0,(49-f)/4))
    red=bpy.data.materials['Diode   /   red']
    glow(red,[(f,(.59+2.01*max(0,cos((f+8.55)*TAU/20.62))**6)*max(0,(49-f)/4)) for f in range(45,121)])
    cold=bpy.data.lights['Cold light through blinds']
    for f,v in [(1,17.),(29,15.6),(59,14.3),(72,14.1)]:key(cold,'energy',f,v)
    hand=(17.382,39.376,22.214)
    panel=(18.444,39.248,22.328)
    camera(s,[
        (-8,(16.36,37.688,22.49),(17.845,39.323,22.279),hand),
        (6,(16.492,37.743,22.477),(17.958,39.302,22.285),hand),
        (24,(16.911,37.901,22.439),(18.216,39.277,22.31),panel),
        (51,(17.325,37.955,22.391),(18.401,39.245,22.321),panel),
        (83,(17.46,37.99,22.354),(18.448,39.241,22.326),panel)],3.9,48)


def finish(s,good):
    """Split the sun's reflection over glaze, bare alloy and fired clay."""
    materials=bpy.data.materials
    oak=materials['Cedar']
    cloth(oak,'white_oak_veneer',size=.621,wood=True,
          depth=.00121,shade=(1.021,.744,.45) if good else (.655,.662,.601),mix=.736)
    stone=materials['Limestone']
    cloth(stone,'concrete_floor_01',size=2.427,wood=True,
          depth=.0036,shade=(1.06,1.032,.948) if good else (.623,.592,.503),mix=.642)
    adjust(stone.node_tree,stone.node_tree.nodes['Principled BSDF'].inputs['Roughness'],.69,.283)
    for o in s.objects:
        if o.name.startswith('Rain channels'):
            edge=o.modifiers.new('Arris • 3.3 mm','BEVEL')
            edge.width=.0033
            edge.segments=3
            edge.harden_normals=True
            o.modifiers.new('Face weighted','WEIGHTED_NORMAL')
    for m in list(materials):
        if not m.users or not m.node_tree:continue
        bs=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
        if not bs:continue
        name=m.name.split('.')[0]
        if name.startswith(('Portrait','Porcelain composite')):
            portrait=name.startswith('Portrait')
            field(bs,'Metallic',0)
            field(bs,'Base Color',(.565,.517,.44,1) if portrait else (.626,.605,.539,1))
            field(bs,'Coat Weight',.013)
            field(bs,'Sheen Weight',.052)
            field(bs,'Subsurface Weight',.096 if portrait else .048)
            field(bs,'Subsurface Scale',.00144 if portrait else .00053)
            field(bs,'Specular IOR Level',.238)
            adjust(m.node_tree,bs.inputs['Roughness'],.45,.407)
            surface(m,167 if portrait else 483,.000079,.121,1.34)
        elif name in ('Graphite gaiter','Milled tibia','Rose gold collar','Porcelain train','Stanchions'):
            adjust(m.node_tree,bs.inputs['Roughness'],.88,.192)
            field(bs,'Coat Weight',.034)
            field(bs,'Specular IOR Level',.335)
            field(bs,'Metallic',{'Graphite gaiter':.021,'Porcelain train':.083,'Milled tibia':.49}.get(name,.621))
        elif name in ('Woman','woman-in-sweater • textiles and skin'):
            field(bs,'Specular IOR Level',.264)
            field(bs,'Coat Weight',0)
            adjust(m.node_tree,bs.inputs['Roughness'],.81,.136)
        elif name in ('Underbody','Corroded tank','Shutoff','Spent brass','Oxidation','Chrome','Bare steel'):
            # Stippled verdigris and a desaturated etched surface on the tank.
            size,depth,weight,tint,metal={
                'Underbody':(.37,.000933,.32,(.52,.46,.39),.35),
                'Corroded tank':(.785,.001149,.27,(.72,.73,.797),.275),
                'Shutoff':(.144,.000584,.38,(1.05,.732,.657),.124),
                'Spent brass':(.103,.000312,.56,(.781,.945,.919),.581),
                'Oxidation':(.236,.000832,.77,(.91,.953,.876),.26),
                'Chrome':(.072,.000132,.26,(.94,1.06,1.21),.745),
                'Bare steel':(.127,.000249,.66,(.68,.586,.499),.52)
            }[name]
            cloth(m,'rust_coarse_01',depth=depth,size=size,wood=True,mix=weight,shade=tint)
            field(bs,'Metallic',metal)
            if name in ('Chrome','Spent brass'):
                adjust(m.node_tree,bs.inputs['Roughness'],.68,.031)
        elif name in ('Blue rim','Enamel','Candle tin','Paraffin'):
            field(bs,'Metallic',.01 if name!='Candle tin' else .547)
            field(bs,'Coat Weight',.173 if name in ('Blue rim','Enamel') else .053)
            adjust(m.node_tree,bs.inputs['Roughness'],.77,.162)


def rabbit(s,stages):
    # Bring June's *actual* sewn rabbit to the shelter. The candles are on
    # oak bench slats. Only the footprint compresses into the timber.
    with bpy.data.libraries.load(str(stages/'june-call/june-call-v002.blend'),link=False) as (src,dst):
        dst.objects=list(src.objects)
    root=next(o for o in dst.objects if o.name=='Marmalade')
    pieces={root,*root.children_recursive}
    for o in dst.objects:
        if o in pieces:
            s.collection.objects.link(o)
            o.animation_data_clear()
        else:
            bpy.data.objects.remove(o,do_unlink=True)
    root.location=(-3.081,1.933,.470)
    root.rotation_euler=(.048,-.072,-.253)
    bpy.context.view_layer.update()
    for name in ('Ochre plush','Muslin inset','Mended cloth','Pink corduroy','Garnet kerchief'):
        m=bpy.data.materials.get(name)
        if not m or not m.users or not any(n.type=='BSDF_PRINCIPLED' for n in m.node_tree.nodes):continue
        cloth(m,'rough_linen',size=.215,depth=.000559,mix=.44,shade=(3.12,2.044,1.41))
    pile(s)
    shade=bpy.data.lights['Candlelight on wing']
    for f in range(-2,135,3):
        key(shade,'energy',f,(1+.15*sin(.64*f)+.074*sin(.33*f))*(.338+.503*(1-smooth((f-77)/24))))
    for obj in s.objects:
        if obj.name.startswith('Wick light'):
            obj.data.color=(1,.466,.173)
    # Reframe once the wind reaches the wicks. Let the rabbit resolve,
    # and hold her in the light from the one unextinguished candle.
    x=-3.22
    camera(s,[
        (-4,(-3.019,.882,.605),(x+.041,1.71,.532),(x,1.71,.519)),
        (41,(-3.217,.134,.709),(x+.022,1.719,.595),(x+.139,1.886,.616)),
        (85,(-3.492,-.797,.836),(x-.047,1.763,.606),(x+.046,1.776,.57)),
        (146,(-3.711,-1.429,.911),(x-.093,1.8,.644),(x-.148,1.726,.56))],3.36,64)

    ember=light(s,'Red votive through the bow',(-2.92,1.715,.69),(-3.112,1.839,.61),
                .37,(1,.473,.197),.075,.167)
    for f in range(-2,138,2):
        key(ember,'energy',f,(.071+.008*sin(f*.46)+.009*cos(f*.284))*(1-.85*smooth((f-72)/8)))
    light(s,'Last of the twilight',(-3.174,2.512,.98),(-3.11,1.895,.628),
          .364,(.428,.562,.975),.278,.21)


def high_cloud(s):
    # Frayed high cloud in the HDR skydome. The same patch lights the
    # branches and appears in the curtain walls. The arc around the sun
    # remains in front of it to pick up suspended water.
    t=s.world.node_tree
    n,l=t.nodes.new,t.links.new
    base=t.nodes['Background'].inputs[0]
    coord=n('ShaderNodeTexCoord')
    coord.location=(-2320,610)
    shape=n('ShaderNodeVectorMath')
    shape.operation='MULTIPLY'
    shape.inputs[1].default_value=(4.41,5.33,18.3)
    shape.location=(-1991,683)
    l(coord.outputs['Generated'],shape.inputs[0])
    d=n('ShaderNodeTexNoise')
    d.inputs['Scale'].default_value=1.47
    d.inputs['Detail'].default_value=7.1
    d.inputs['Roughness'].default_value=.595
    d.inputs['Distortion'].default_value=.299
    d.location=(-1632,682)
    l(shape.outputs[0],d.inputs[0])
    band=n('ShaderNodeValToRGB')
    band.location=(-1271,693)
    a,b=band.color_ramp.elements
    a.position=.411
    a.color=(.32,.584,.763,1)
    b.position=.657
    b.color=(1.82,1.476,1.176,1)
    band.color_ramp.elements.new(.546).color=(.751,.781,.898,1)
    l(d.outputs[0],band.inputs[0])
    mix=n('ShaderNodeMixRGB')
    mix.location=(-673,641)
    mix.blend_type='MULTIPLY'
    mix.inputs[0].default_value=.624
    l(base.links[0].from_socket,mix.inputs[1])
    l(band.outputs[0],mix.inputs[2])
    l(mix.outputs[0],base)
    # The flock appears above the roofline before the elevation settles.
    for swift in s.objects:
        if swift.name.startswith('Swift') and swift.type=='EMPTY':
            swift.delta_location.z=3.36
            swift.scale=(1.67,)*3


def garden_shots(s,stage,live):
    # Start among the marigolds. Clear the leaves with a small sideways
    # track as the depth of field crosses to the people in front of us.
    if stage=='garden' and not live:
        # The same move deliberately retreats on the other side of the
        # cut. Reveal all the empty containers before moving to the tap.
        camera(s,[
            (16,(-2.084,-3.921,.851),(.09,.82,1.061),(-1.021,-1.36,.889)),
            (40,(-2.034,-4.352,1.058),(-.091,.801,1.092),(-1.041,-1.297,.878)),
            (65,(-1.894,-5.671,1.783),(-.413,.732,1.076),(.346,-.18,1.08)),
            (96,(-1.563,-6.967,2.599),(-.666,.734,1.082),(.056,.059,.981)),
            (135,(-1.071,-7.632,2.941),(-.677,.774,1.106),(.056,.059,.981))],4.12,25)
    elif stage=='garden':
        near=(-1.482,-1.419,1.098)
        look=(.041,0,1.263)
        camera(s,[
            (27,(-2.283,-2.584,1.028),(-.226,.725,1.224),near),
            (48,(-2.148,-2.768,1.055),(-.17,.644,1.224),near),
            (71,(-1.659,-3.181,1.132),(-.047,.576,1.223),look),
            (109,(-.973,-3.76,1.246),(.025,.525,1.222),look),
            (133,(-.685,-3.93,1.251),(.024,.505,1.228),look)],
            2.85,42)
    elif stage=='horizon':
        # The audience has already seen the handoff. Rise past the train,
        # then give the swifts time to cross the sky before the fade.
        camera(s,[
            (-5,(-.363,-5.94,1.53),(.131,2.117,1.442),(-.112,0,1.371)),
            (22,(-1.206,-7.83,2.816),(.268,2.968,2.632),(0,0,1.411)),
            (42,(-2.33,-10.03,4.97),(.523,5.451,6.102),(0,11,4.43)),
            (69,(-3.771,-13.176,6.794),(.619,7.073,11.84),(0,45,12.63)),
            (88,(-4.281,-14.851,7.322),(.914,8.327,13.652),(0,66,16.17)),
            (116,(-4.608,-15.941,7.646),(.997,8.762,14.423),(0,72,17.23))],6.4,29)


def line(s,stage):
    """Keep the small performances in sync when the camera changes sides."""
    from cast import rotate,arm
    bpy.context.view_layer.update()
    for rig in [o for o in s.objects if o.type=='ARMATURE']:
        x=rig.location.x
        if x>0:continue
        clock=-84 if stage=='garden' else 0
        world=rig.matrix_world
        heading=world.to_quaternion()
        def reach(side,point,elbow,tips,inner,time):
            target=world@(100*V(point))
            arm(rig,side,target,heading@V(elbow),heading@V(tips),heading@V(inner),time)
        for f in range(-6,241,5):
            t=f+clock
            breath=.0062*sin(t*.087-x*2.2)
            if abs(x+.32)<.01:
                # The hiker shoulders his pack. His grip slides down the
                # webbing as he understands there is no water left.
                v=smooth((t+51)/46)-.64*smooth((t-47)/42)
                reach('Right',(-.152,-.215+.029*v,1.092+.109*v+breath),
                      (-.19,-.18,-1),(.118,.114,1),(.218,1,-.09),f)
                rotate(rig,'LeftForeArm',(1,0,0),-.37+.073*sin(.061*t),f)
                rotate(rig,'Spine02',(1,0,0),.113-.084*v+.73*breath,f)
                rotate(rig,'Head',(1,0,0),.243+.139*smooth((t-4)/38)+3*breath,f)
            elif abs(x+1.37)<.01:
                # Forearms crossed at different depths and heights.
                reach('Left',(-.029,-.153,1.092+breath),(.69,0,-1),(-1,.06,.078),(0,1,.092),f)
                reach('Right',(.011,-.152,1.181+breath),(-.46,-.11,-1),(1,.182,.18),(0,1,.09),f)
                rotate(rig,'Head',(1,0,0),.442-.281*smooth((t+29)/39)+2*breath,f)
            elif abs(x+2.47)<.01:
                reach('Right',(-.18,-.056,.947+breath),(-.74,.654,-.09),(.23,-.21,-1),(1,0,.12),f)
                rotate(rig,'Head',(1,0,0),.26+.227*sin(.037*t+.19),f)
            else:
                rotate(rig,'LeftForeArm',(1,0,0),-.66-.41*cos(.026*t+x),f)
                rotate(rig,'RightForeArm',(1,0,0),-.435+.26*sin(.041*t+x),f)


def terrace(s,opts,stage,good):
    import folds
    finish(s,good)
    if good or stage=='vigil':
        folds.paper(s.objects['June • paper crane'])
    import patina
    if good:
        patina.feather(s)
        high_cloud(s)
    elif stage!='vigil':patina.mineral(s,stage)
    from petals import memorial,beds
    if stage=='vigil':
        rabbit(s,opts.stages)
        memorial()
    elif stage not in ('gift','tap'):
        beds(s,stage,good)
    if not good and stage in ('garden','line'):line(s,stage)
    garden_shots(s,stage,good)


original=expose.prepare
def dress(opts,name,stage,start,length):
    s,source=original(opts,name,stage,start,length)
    if name=='out-bed':hospital(s)
    else:terrace(s,opts,stage,name.startswith('on-'))
    s.frame_set(start)
    return s,source
if __name__=='__main__':
    expose.prepare=dress
    p=argparse.ArgumentParser()
    p.add_argument('roll',nargs='+',choices=list(expose.ROLLS))
    p.add_argument('--out',type=Path,default=expose.ROOT/'negative')
    p.add_argument('--stages',type=Path,default=expose.ROOT/'Originals')
    p.add_argument('--width',type=int,default=2560)
    p.add_argument('--samples',type=int,default=40)
    p.add_argument('--frames',type=int,nargs='+')
    p.add_argument('--proofs',action='store_true')
    p.add_argument('--save',action='store_true')
    p.add_argument('--cpu',action='store_true')
    opts=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    for name in opts.roll:expose.expose(opts,name)
