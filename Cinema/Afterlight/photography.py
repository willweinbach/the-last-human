"""Afterlight. Work in scene linear using the original Signal stage scale."""
import math, re
import bpy
from mathutils import Vector


def smooth(t):
    t = min(max(t, 0), 1)
    return t*t*(3-2*t)


def key(obj, prop, t, value):
    setattr(obj, prop, value)
    obj.keyframe_insert(data_path=prop, frame=t)


def surface(mat, frequency, depth, spread, grain=1, sheen=0):
    """Layer small-scale tool marks on the production normals and polish.
    Object coordinates follow moving panels. No screen-space texture or
    material replacement. Retain roughness maps, BRDF tint and clear coats.
    """
    tree = mat.node_tree
    if not tree:
        return False
    new, link = tree.nodes.new, tree.links.new
    shaders = [n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED']
    if not shaders:
        return False
    tex = new('ShaderNodeTexCoord')
    tex.location = (-1340, -780)
    scale = new('ShaderNodeVectorMath')
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = (frequency, frequency*grain, frequency)
    scale.location = (-1120, -780)
    link(tex.outputs['Object'], scale.inputs[0])
    noise = new('ShaderNodeTexNoise')
    noise.location = (-920, -780)
    noise.inputs['Scale'].default_value = 1
    noise.inputs['Detail'].default_value = 3.8
    noise.inputs['Roughness'].default_value = .62
    link(scale.outputs[0], noise.inputs[0])
    for bs in shaders:
        normal, rough = bs.inputs['Normal'], bs.inputs['Roughness']
        if depth:
            bump = new('ShaderNodeBump')
            bump.location = (-490, -1070)
            bump.inputs['Strength'].default_value = .32
            bump.inputs['Distance'].default_value = depth
            link(noise.outputs[0], bump.inputs['Height'])
            if normal.is_linked:
                link(normal.links[0].from_socket, bump.inputs['Normal'])
            link(bump.outputs['Normal'], normal)
        bias = new('ShaderNodeMath')
        bias.location = (-680, -780)
        bias.operation = 'MULTIPLY_ADD'
        link(noise.outputs[0], bias.inputs[0])
        bias.inputs[1].default_value = spread
        bias.inputs[2].default_value = -spread*.5
        add = new('ShaderNodeMath')
        add.location = (-466, -780)
        add.operation = 'ADD'
        add.use_clamp = True
        if rough.is_linked:
            link(rough.links[0].from_socket, add.inputs[0])
        else:
            add.inputs[0].default_value = rough.default_value
        link(bias.outputs[0], add.inputs[1])
        link(add.outputs[0], rough)
        if sheen:
            bs.inputs['Sheen Weight'].default_value = sheen
    return True


def texture():
    families = [
        ('fleet white|reflective band|wet cutaway|Automotive · (alpine|fawn|amber-copper|deep-gray|night-blue|petrol|wine)', (68,.00019,.27)),
        ('Aggregate binder|Asphalt repair|Flashed graphite concrete|Rain-dark concrete|brick|matt rolled', (12,.004,.49)),
        ('^Portrait|Carbon$|Black chrome|Titanium|Sapphire|Oiled iris|Gunmetal', (92,.000047,.18,3.7)),
        ('aluminosilicate|Reader glass|Low-e glass|glass plate|wet window|insulated glass|curtain wall', (25,.000016,.135)),
        ('copper|brushed|nickel|brass|steel|aluminum|chrome|violet alloy|graphite enamel|burnished|bronze', (106,.000049,.29,6)),
        ('oak|walnut|beech', (58,.00025,.32,7)),
        ('Bunny pile|Mended cloth|cotton|canvas|lining|footboard|drapes|acoustic cloth', (490,.00016,.28,1,.17)),
        ('soft ivory stock|paper · rough|cotton bond', (835,.000043,.19)),
        ('epoxy|bakelite|vermilion|case enamel|socket porcelain|Deep red enamel|cast body|aged abs|magnesium|PTT cap|anodizing|thumb pad|rubber|seal|tread|insulated cable', (240,.000124,.32)),
    ]
    count = 0
    for mat in bpy.data.materials:
        if not mat.users:
            continue
        for match, params in families:
            if re.search(match, mat.name, re.I):
                count += int(surface(mat,*params))
                break
    print('Surface passes',count,flush=True)


def light(scene, name, p, aim, watts, rgb, width, height):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape = 'RECTANGLE'
    d.size, d.size_y, d.energy, d.color = width, height, watts, rgb
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.location = p
    o.rotation_euler = (Vector(aim)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    return d


def practical(scene, name, stops):
    ob = scene.objects.get(name)
    if ob is None:
        raise ValueError(name)
    d = ob.data
    d.animation_data_clear()
    power = d.energy
    for f, value in stops:
        key(d,'energy',f,power*value)


def camera(scene, keys, fstop, lens):
    # Supersede the lens only. Original animation is still in the .blend.
    data = bpy.data.cameras.new(scene.name+' • spherical')
    cam = bpy.data.objects.new('Afterlight • dolly', data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    data.clip_start, data.clip_end = .007, 3000
    data.sensor_width = 36
    data.dof.use_dof = True
    data.dof.aperture_blades = 9
    data.dof.aperture_ratio = 1.19
    data.dof.aperture_fstop = fstop
    data.lens = lens
    cam.rotation_mode = 'QUATERNION'
    for f, xyz, aim, focus in keys:
        p, look = Vector(xyz), Vector(aim)-Vector(xyz)
        key(cam,'location', f, p)
        key(cam,'rotation_quaternion',f,look.to_track_quat('-Z','Y'))
        key(data.dof,'focus_distance', f, (Vector(focus)-p).dot(look.normalized()))
    return cam


def relight(s, name):
    texture()
    if name == 'response':
        # The wet van crosses the pools of two overhead street lights.
        for i,y in enumerate((-18,-46)):
            light(s,'Sodium pool %d'%i,(3.8,y,6.7),(0,y-1,1.1),960,(1,.56,.26),4.2,.7)
        practical(s,'Side window · passing shops',[(1,.7),(24,1.7),(42,.5),(65,1.5),(88,.8)])
        s.view_settings.exposure -= .14
    elif name in ('diagnosis','price'):
        # Thin moving bounce from a console across the optics.
        a=light(s,'Oscilloscope',(.23,-.23,.078),(0,0,0),.052,(.57,.89,1),.012,.16)
        for f,w in [(1,.012),(17,.064),(38,.02),(58,.058),(76,.02),(111,.055),(125,.008)]:
            key(a,'energy',f,w)
        if name=='diagnosis':
            practical(s,'Call light',[(1,.6),(31,.95),(52,1.2),(71,.68)])
            practical(s,'Monitor',[(1,1.15),(40,.86),(68,1.28)])
    elif name == 'drawing':
        # Put the actual name on the drawing in focus before the 911 screen.
        camera(s,[(37,(-.206,-.212,.206),(-.095,.056,.002),(-.141,.070,.002)),
                  (58,(-.145,-.209,.185),(-.063,.039,.005),(-.09,.043,.004)),
                  (81,(-.079,-.199,.157),(-.013,.022,.006),(.039,.013,.010))],7.1,41)
        light(s,'Warm shade return',(-.34,-.05,.20),(-.12,.075,0),.33,(1,.54,.22),.12,.18)
    elif name == 'silence':
        for ob in ('Rainy side light','Window edge','Street reflection','Cold edge','Side of the window'):
            practical(s,ob,[(20,.84),(35,.94),(50,.25),(72,.075)])
        for ob in ('Ceiling return','Bedside bounce','Low return from oak','Lining return'):
            practical(s,ob,[(20,.9),(42,.87),(72,.42)])
    elif name in ('armed','digits','cover'):
        if name=='armed':
            practical(s,'Copper edge',[(1,.67),(15,1.26),(39,.9),(70,1.09)])
            practical(s,'Glass return',[(1,.76),(36,1.19),(71,.8)])
        else:
            practical(s,'Steel edge',[(1,.95),(30,1.45),(63,.9),(80,1)])
    elif name in ('votes','talk'):
        practical(s,'Passing light',[(1,.8),(20,1.2),(48,1.6),(76,.55)])
        practical(s,'Mix desk',[(1,.9),(37,1.16),(60,1.03),(76,.85)])
    elif name == 'alone':
        practical(s,'Chair from glass',[(1,.9),(46,1.6),(81,.65)])
    elif name == 'ward':
        s.view_settings.exposure += .14


def june(s, name):
    from crane import crane
    # On the floor just behind the pencil drawing. Keep its screen direction.
    crane(s,(-.069,.068,.00155),-.48,.132,flutter=.016)
    if name == 'little-wing':
        camera(s,[(26,(-.177,-.096,.067),(-.068,.071,.026),(-.072,.069,.032)),
                  (54,(-.155,-.199,.15),(-.078,.064,.023),(-.113,.08,.003)),
                  (78,(-.098,-.229,.17),(-.018,.033,.012),(.019,.012,.01)),
                  (95,(-.038,-.226,.197),(.028,.009,.011),(.04,.015,.01))],6.3,49)
        light(s,'Shade reflected in folds',(-.216,.233,.19),(-.12,.12,.01),.46,(1,.54,.28),.14,.1)
    elif name == 'silence':
        camera(s,[(28,(.203,-.29,.157),(-.03,.055,.026),(.043,.004,.01)),
                  (53,(.154,-.348,.119),(-.07,.085,.026),(-.066,.07,.027)),
                  (82,(.066,-.438,.088),(-.089,.117,.065),(-.069,.069,.027))],6.8,53)
        a=light(s,'Headlights fade past the house',(.23,.318,.184),(-.12,.1,0),1.5,(.76,.88,1),.151,.031)
        for t,v in [(28,.22),(40,1.3),(52,1.7),(69,.018),(81,0)]:
            key(a,'energy',t,v)
