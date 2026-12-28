"""Shoot locked insert negatives using the practical locations from the first unit.

From Cinema: blender -b -t 5 -P src/evidence.py -- june phone tape switch mic
Add --study after the double dash for viewfinder frames. Set ART_ROOT to a
project directory containing output/imagegen and .local/reels if held separately.
"""
from pathlib import Path
from os import environ
import sys
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'work'
OUT = WORK / 'evidence'
ART = Path(environ.get('ART_ROOT', ROOT.parent)).resolve()
# Coordinates in Blender metres. Focus is the signed optical-axis distance.
SHOTS = {
    'june': ('june', 30, (-9.760,-7.019,1.099), (-10.207,-7.320,1.178), 70, 3.8, .002),
    'phone': ('unanswered', 23, (-9.521,-7.693,.826), (-9.725,-7.383,.796), 60, 5.6, -.054),
    'tape': ('rewind', 38, (-9.745,-6.446,1.24), (-10.065,-6.892,1.099), 64, 6.3, -.039),
    'mic': ('dispatch', 36, (-.448,18.375,1.076), (-.627,18.762,1.121), 63, 10, -.026),
    'switch': ('breaker', 104, (19.094,-6.917,1.306), (19.74,-6.600,1.488), 65, 3.5, .003),
}


def load_scene(stage, frame):
    bpy.ops.wm.open_mainfile(filepath=str(WORK / 'stages' / (stage + '.blend')))
    scene = bpy.context.scene
    for image in bpy.data.images:
        if image.source not in ('FILE', 'SEQUENCE') or image.packed_file:
            continue
        path = Path(bpy.path.abspath(image.filepath)).resolve()
        if not path.is_file():
            source = ART / path.relative_to(ROOT.parent)
            if not source.is_file():
                raise FileNotFoundError(source)
            image.filepath = str(source)
    scene.frame_set(frame)
    return scene


def softbox(scene, origin, target, color, intensity, width, height):
    lamp = bpy.data.lights.new('Insert', 'AREA')
    lamp.shape = 'RECTANGLE'
    lamp.size, lamp.size_y = width, height
    lamp.energy = intensity
    lamp.color = color
    rig = bpy.data.objects.new('Insert', lamp)
    scene.collection.objects.link(rig)
    rig.location = origin
    rig.rotation_euler = (Vector(target) - rig.location).to_track_quat('-Z', 'Y').to_euler()


def windscreen(scene):
    # Sub-millimetre open-cell foam, for the insert only. The foam's original
    # albedo and texture remain under the reticulated surface.
    tree = bpy.data.materials['Surface   /   radioFoam'].node_tree
    shader = tree.nodes.get('Principled BSDF')
    geometry = tree.nodes.new('ShaderNodeNewGeometry')
    cells = tree.nodes.new('ShaderNodeTexVoronoi')
    cells.feature = 'DISTANCE_TO_EDGE'
    cells.inputs['Scale'].default_value = 1030
    tree.links.new(geometry.outputs['Position'], cells.inputs['Vector'])
    depth = tree.nodes.new('ShaderNodeMapRange')
    depth.inputs['From Max'].default_value = .31
    depth.inputs['To Min'].default_value = 1.44
    depth.inputs['To Max'].default_value = .35
    tree.links.new(cells.outputs['Distance'], depth.inputs['Value'])
    color = shader.inputs['Base Color']
    tint = tree.nodes.new('ShaderNodeVectorMath')
    tint.operation = 'SCALE'
    tree.links.new(color.links[0].from_socket, tint.inputs[0])
    tree.links.new(depth.outputs[0], tint.inputs['Scale'])
    tree.links.new(tint.outputs[0], color)
    bump = tree.nodes.new('ShaderNodeBump')
    bump.invert = True
    bump.inputs['Strength'].default_value = .78
    bump.inputs['Distance'].default_value = .00055
    tree.links.new(cells.outputs['Distance'], bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'], shader.inputs['Normal'])

    # Only the desk microphone has an open line. Keep other warm lamps intact.
    rig = scene.objects['ops   /   surface.017']
    frost = rig.data.materials.find('Surface   /   frost')
    ring = bpy.data.materials.new('Dispatch   /   on air')
    lamp = ring.node_tree.nodes.get('Principled BSDF')
    lamp.inputs['Base Color'].default_value = (.98,.003,.005,1)
    lamp.inputs['Emission Color'].default_value = (1,.004,.002,1)
    lamp.inputs['Emission Strength'].default_value = 4.2
    rig.data.materials.append(ring)
    for face in rig.data.polygons:
        if face.material_index == frost:
            center = rig.matrix_world @ face.center
            if (center - Vector((-.6127,18.8241,1.0949))).length < .02:
                face.material_index = len(rig.data.materials)-1


def expose(name, study):
    stage, frame, position, target, lens, stop, focus = SHOTS[name]
    scene = load_scene(stage, frame)
    camera = scene.camera
    camera.animation_data_clear()
    camera.data.animation_data_clear()
    camera.location = position
    aim = Vector(target) - camera.location
    camera.rotation_euler = aim.to_track_quat('-Z', 'Y').to_euler()
    camera.data.lens = lens
    camera.data.sensor_width = 36
    dof = camera.data.dof
    dof.use_dof = True
    dof.aperture_fstop = stop
    dof.aperture_blades = 9
    dof.focus_distance = aim.length + focus
    scene.view_settings.exposure = {'phone': -.68, 'tape': -.24, 'june': -.24, 'switch': -.43, 'mic': -.1}[name]
    for light in scene.objects:
        if light.type == 'LIGHT':
            light.data.energy *= .36 if light.name.startswith('house') else .64
    if name == 'june':
        softbox(scene, (-10.095,-7.546,1.281), target, (1,.78,.59), .49, .145, .083)
    if name == 'phone':
        softbox(scene, (-9.932,-7.154,1.018), target, (.46,.72,1), .87, .36, .026)
    if name == 'tape':
        softbox(scene, (-9.98,-7.267,1.481), target, (.46,.72,1), 3.3, .36, .026)
        softbox(scene, (-9.853,-7.312,1.04), target, (1,.65,.3), 1.0, .18, .027)
    if name == 'switch':
        softbox(scene, (19.71,-6.231,1.413), target, (.46,.72,1), 1.5, .19, .06)
        softbox(scene, (19.847,-6.852,1.643), target, (1,.075,.035), .91, .14, .04)
    if name == 'mic':
        windscreen(scene)
        softbox(scene, (-.525,18.952,1.208), target, (.16,.53,1), 2.75, .052, .22)
        softbox(scene, (-.767,18.836,1.155), target, (1,.014,.032), 3.2, .155, .098)
        softbox(scene, (-.542,18.59,1.275), target, (.42,.70,1), 1.9, .081, .043)
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == 'METAL'
    scene.cycles.device = 'GPU'
    render = scene.render
    render.resolution_x, render.resolution_y = (768,405) if study else (4096,2160)
    render.resolution_percentage = 100
    render.use_border = False
    render.use_persistent_data = False
    render.film_transparent = False
    render.image_settings.file_format = 'PNG'
    render.image_settings.color_mode = 'RGB'
    render.image_settings.color_depth = '8' if study else '16'
    render.image_settings.compression = 10
    render.threads_mode = 'FIXED'
    render.threads = 5
    scene.cycles.samples = 8 if study else (192 if name == 'june' else 44)
    scene.cycles.adaptive_min_samples = 3 if study else (12 if name == 'june' else 5)
    scene.cycles.adaptive_threshold = .16 if study else (.045 if name == 'june' else .125)
    scene.cycles.use_denoising = True
    scene.cycles.denoising_use_gpu = True
    scene.cycles.use_auto_tile = False
    render.filepath = str(OUT / (name + ('-study' if study else '') + '.png'))
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for name in [arg for arg in args if arg != '--study'] or SHOTS:
        expose(name, '--study' in args)
