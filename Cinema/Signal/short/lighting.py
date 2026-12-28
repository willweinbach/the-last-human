"""Blender lighting passes for the two locked camera angles, frame 43."""
import json
from pathlib import Path
import sys
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'src/native'))
import take

workspace = Path(sys.argv[-2])
shot = sys.argv[-1]
assert shot in ('bay', 'june-empty')
scene = bpy.context.scene
scene.frame_set(43)
profile = take.PLANS[shot]
take.configure(scene, None, profile, False)
scene.render.motion_blur_shutter = profile['shutter']
scene.camera.data.dof.aperture_fstop = profile['stop']


def expose(name):
    directory = workspace/'renders'/name
    directory.mkdir(exist_ok=True, parents=True)
    scene.render.filepath = str(directory/'0043.png')
    bpy.ops.render.render(write_still=True)


def level(names, ratio):
    for name in names:
        data = scene.objects[name].data
        data.animation_data_clear()
        data.energy *= ratio


camera = scene.camera
projection = camera.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=4096, y=2160)
projection = projection @ camera.matrix_world.inverted()
(workspace/'renders').mkdir(parents=True, exist_ok=True)
(workspace/'renders'/f'{shot}-camera.json').write_text(json.dumps([list(row) for row in projection]))

# Animate the weather separately from the two lighting exposures.
for obj in scene.objects:
    if obj.name.startswith(('Precipitation ·', 'Runoff ·', 'Rain in headlamps')):
        obj.hide_render = True
if shot == 'bay':
    expose('bay-lit')
    level(['Streetlight, down the block', 'Blue reflection', 'Night sky'], .38)
    level(['Station fluorescent', 'Station fluorescent.001', 'Canopy', 'Canopy.001',
           'Empty seat · ceiling spill', 'Empty seat · fluorescent return'], .04)
    expose('bay-shadow')
else:
    expose('empty-lit')
    level(['Rainy side light', 'Window edge', 'Street reflection', 'Cold edge', 'Side of the window'], .08)
    level(['Ceiling return', 'Bedside bounce', 'Low return from oak', 'Lining return'], .37)
    expose('empty-shadow')
