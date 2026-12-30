"""Ada. A charcoal-fired ceramic shell, behind the optics of a dispatch desk."""
import bpy
from photography import camera, key, light, practical


def face():
    m=bpy.data.materials['Portrait   /   ada']
    t=m.node_tree
    new,link=t.nodes.new,t.links.new
    skin=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED')
    for label,v in [('Metallic',0),('Coat Weight',.004),('Sheen Weight',.048),
                    ('Subsurface Weight',.137),('Subsurface Scale',.00076),
                    ('Specular IOR Level',.24)]:
        slot=skin.inputs[label]
        for wire in list(slot.links):t.links.remove(wire)
        slot.default_value=v
    # Retain all the existing lettering, tooling marks and normal maps.
    # The new slip has a very slight speckle and a warm body under the ash.
    mix=new('ShaderNodeMixRGB')
    mix.location=-330,480
    mix.blend_type='ADD'
    mix.inputs[0].default_value=.93
    link(skin.inputs['Base Color'].links[0].from_socket,mix.inputs[1])
    obj=new('ShaderNodeTexCoord');obj.location=-1990,560
    pits=new('ShaderNodeTexNoise');pits.location=-1790,560
    pits.inputs['Scale'].default_value=138
    pits.inputs['Detail'].default_value=2.1
    pits.inputs['Roughness'].default_value=.56
    link(obj.outputs['Object'],pits.inputs[0])
    tint=new('ShaderNodeValToRGB');tint.location=-1250,560
    a,b=tint.color_ramp.elements
    a.position=.238; a.color=(.052,.035,.028,1)
    b.position=.759; b.color=(.194,.155,.121,1)
    link(pits.outputs[0],tint.inputs[0]);link(tint.outputs[0],mix.inputs[2])
    link(mix.outputs[0],skin.inputs['Base Color'])
    wear=new('ShaderNodeMath')
    wear.operation='MULTIPLY_ADD';wear.location=-510,178
    link(skin.inputs['Roughness'].links[0].from_socket,wear.inputs[0])
    wear.inputs[1].default_value=.33;wear.inputs[2].default_value=.416
    link(wear.outputs[0],skin.inputs['Roughness'])
    bump=new('ShaderNodeBump');bump.location=-560,-377
    bump.inputs['Strength'].default_value=.26
    bump.inputs['Distance'].default_value=.000086
    link(pits.outputs[0],bump.inputs['Height'])
    normal=skin.inputs['Normal']
    if normal.is_linked:link(normal.links[0].from_socket,bump.inputs['Normal'])
    link(bump.outputs[0],normal)
    for material in bpy.data.materials:
        for n in material.node_tree.nodes if material.node_tree else ():
            if n.type!='BSDF_PRINCIPLED':continue
            if material.name in ('Fibre   /   Live','Recording diode','Optic sensor','Polarised'):
                n.inputs['Emission Strength'].default_value*=.42
            if material.name in ('Black chrome','Titanium','Medical copper','Brushed nickel','Gunmetal'):
                rough=n.inputs['Roughness']
                if rough.is_linked:
                    matte=new_in(material,rough)
                    matte.inputs[1].default_value=.74;matte.inputs[2].default_value=.23
                else:rough.default_value=max(.495,rough.default_value)
                n.inputs['Coat Weight'].default_value=0


def new_in(m,slot):
    tree=m.node_tree
    node=tree.nodes.new('ShaderNodeMath')
    node.operation='MULTIPLY_ADD'
    tree.links.new(slot.links[0].from_socket,node.inputs[0])
    tree.links.new(node.outputs[0],slot)
    return node


def speak(s):
    # Full-face visemes for "I cut the phones to stop an attack".
    # Local 65 is the beginning of Ada's take. The first half is listening.
    kis=s.objects['ADA   /   Synthetic shell'].data.shape_keys
    kis.animation_data_clear()
    gate=s.objects['Acoustic gate']
    gate.animation_data_clear()
    jaws=[s.objects[v] for v in ('Jaw return','Jaw return.001')]
    for j in jaws:j.animation_data_clear()
    voice=bpy.data.materials['Heated voice ribbons'].node_tree
    voice.animation_data_clear()
    heat=voice.nodes['Principled BSDF'].inputs['Emission Strength']
    parts=kis.key_blocks
    for t,jaw,rounding,wide,seal,lip in [
        (1,.041,0,0,0,0),(27,.012,0,0,.31,0),(46,.008,0,0,.43,0),(62,.016,.039,0,0,0),
        (66,.16,0,.14,0,0),(68,.56,.09,.21,0,0),(70,.14,.02,.04,0,0),
        (72,.55,.14,0,0,0),(74,.084,0,.11,0,0),(76,.31,.03,.23,0,0),
        (78,.058,0,.01,.08,.92),(79,.09,.35,0,.01,.53),(82,.445,.79,0,0,0),
        (85,.131,.18,.24,0,0),(87,.23,.52,0,0,0),(89,.095,0,.28,0,0),
        (91,.13,.07,0,0,0),(93,.642,.27,0,0,0),(96,.022,0,0,.98,0),
        (98,.003,0,0,.82,0),(100,.44,.14,0,0,0),(102,.13,.04,.12,0,0),
        (104,.336,.05,.15,0,0),(106,.108,0,.03,0,0),(108,.623,.02,.371,0,0),
        (111,.235,0,.107,0,0),(114,.128,.017,0,0,0),(121,.042,.03,0,0,0),
        (132,.012,0,0,.31,0),(138,.015,0,0,.34,0)]:
        for index,value in enumerate((jaw,rounding,wide,seal,lip),1):
            key(parts[index],'value',t,value)
        key(gate,'location',t,(gate.location.x,.022*jaw,-.042*jaw))
        for side,j in zip((-1,1),jaws):
            j.rotation_euler.y=side*.29*jaw
            j.keyframe_insert(data_path='rotation_euler',index=1,frame=t)
        key(heat,'default_value',t,.004+.035*jaw)
    for t,a,b in [(1,0,0),(18,.12,.04),(37,.31,.318),(51,.487,.277),(68,.02,.087),
                  (83,0,.028),(94,0,.102),(112,.036,.046),(133,.24,.12),(140,.27,.13)]:
        key(parts[6],'value',t,a)
        key(parts[7],'value',t,b)


def sit(s,retime):
    retime(1.54,6)
    s.frame_set(1)
    face()
    speak(s)
    for name,scale in [('Wire',.116),('Isolation',.46),('Call light',.105),
                       ('Monitor',.151),('Level',.139),('Return',.33),('Desk return',.27)]:
        practical(s,name,[(1,scale),(65,scale*.864),(118,scale*.97),(140,scale*.813)])
    # The cool screen is below eye level, the long soft key is a return
    # from the old opal reading light. The pupils still reflect the window.
    light(s,'Window reflected',(.266,-.116,.139),(-.03,-.04,.01),.622,(.516,.733,1),.058,.261)
    k=light(s,'Unbleached muslin',(-.191,-.109,.12),(0,0,-.041),.345,(1,.662,.425),.157,.242)
    for t,e in [(1,.315),(54,.341),(88,.382),(138,.309)]:key(k,'energy',t,e)
    led=light(s,'Reading line',(.06,-.258,-.074),(0,0,.009),.06,(.528,.877,1),.101,.009)
    for t,e in [(1,.06),(12,.079),(39,.041),(64,.033),(92,.052),(136,.031)]:
        key(led,'energy',t,e)
    camera(s,[(-8,(-.591,-.622,.088),(.06,.003,-.026),(-.012,-.029,-.009)),
              (43,(-.51,-.665,.047),(.027,.001,-.027),(-.02,-.027,-.007)),
              (86,(-.418,-.683,.024),(.002,-.006,-.026),(-.039,-.007,.002)),
              (143,(-.334,-.699,.015),(-.013,-.008,-.022),(-.039,-.004,.002))],4.22,95)
