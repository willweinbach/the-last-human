"""Inspect camera coverage and mechanical timing in the packed Blender takes."""
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from pathlib import Path
import sys

cache = Path(__file__).resolve().parent/'cache'
all_takes = {'grid':72, 'code':80, 'switch':88}
checks = {
    'grid': [('POWER GRID',1,72)],
    'code': [('SHUTDOWN CODE',1,80), ('ADA',1,80), ('ATLAS',1,80), ('EVE',1,80)],
    'switch': [('SHUTDOWN CODE',1,35), ('LIFT',1,42), ('PLANT',56,88), ('PULL',52,88)]
}
top = 1001/1080
bottom = 79/1080

def inside(s,c,ob):
    # Positive distance to the nearest active-picture edge, measured at 2K.
    p = [world_to_camera_view(s,c,ob.matrix_world@Vector(v)) for v in ob.bound_box]
    return min(min(2048*q.x,2048*(1-q.x),1080*(q.y-bottom),1080*(top-q.y)) for q in p)

def strength(name):
    p=bpy.data.materials[name].node_tree.nodes['Principled BSDF']
    return p.inputs['Emission Strength'].default_value

def review(take):
    bpy.ops.wm.open_mainfile(filepath=str(cache/(take+'.blend')),load_ui=False)
    s=bpy.context.scene
    c=s.camera
    assert s.render.fps==24 and s.render.fps_base==1
    assert s.frame_start==1 and s.frame_end==all_takes[take]
    assert s.render.use_motion_blur
    assert s.render.image_settings.color_depth=='16'
    assert c.data.dof.use_dof
    clear = {key:(float('inf'),0) for key,_,_ in checks[take]}
    prev=None
    travel=0
    focus=[]
    if take=='grid':
        bodies = sorted((ob for ob in s.objects if ob.name.startswith('Cocking yoke')),key=lambda x:x.parent.location.x)
        springs = [ob.data.shape_keys.key_blocks['Cocked'] for ob in s.objects if ob.name.startswith('Return spring') and ob.type=='CURVE']
        assert len(bodies)==3 and len(springs)==6
    else:
        guard=s.objects['Station • cover']
        lever=s.objects['PULL'].parent
        assert 'lever' in lever.name
    for f in range(1,s.frame_end+1):
        s.frame_set(f)
        if take in ('switch','code'):
            assert abs(c.data.lens-{'switch':41., 'code':56.}[take])<1e-5
        if prev is not None:
            step=(c.location-prev).length
            assert step>0 and step<.065, (take,f,'camera step',step)
            travel+=step
        prev=c.location.copy()
        focus.append(c.data.dof.focus_distance)
        for key,start,end in checks[take]:
            if start<=f<=end:
                clear[key]=min(clear[key],(inside(s,c,s.objects[key]),f))
        if take=='grid':
            for i,ob in enumerate(bodies):
                hit=(19,37,55)[i]
                z=ob.location.z
                assert .074<=z<=.143
                if f<=hit-10: assert abs(z-.142)<1e-6
                if f==hit: assert abs(z-.078)<1e-6
                if f>=hit: assert strength('Warning refractor %d'%i)>2.9
                if f<hit-4: assert strength('Warning refractor %d'%i)<.1
            for k in springs:
                wire_diameter=.00568
                assert (.123-.064*k.value)/9>wire_diameter, (f,'coil bind',k.value)
        else:
            assert lever.rotation_euler.to_quaternion().angle<1e-6, (f,'lever moved')
            if take=='code' and f>=19:
                # Keep numerals from the ordinary 1-2-3 key row out of the
                # shot once the display lights. No false combination hint.
                for digit in ('1','2','3'):
                    key=s.objects[digit]
                    assert all(world_to_camera_view(s,c,key.matrix_world@Vector(v)).y<bottom
                               for v in key.bound_box), (f,digit,'key visible')
            if take=='code' or f<=18: assert abs(guard.rotation_euler.x)<1e-6
            if take=='switch' and f>=68: assert abs(guard.rotation_euler.x+1.96)<.023
            for i,title in enumerate(('ADA','ATLAS','EVE')):
                start=(19,40,61)[i]
                lit = strength('Channel '+title)>.1
                assert lit==(take=='switch' or start<=f), (f,'unexpected light',title)
    print('%s | %.2f m camera travel, %.2f–%.2f m focus' % (take,travel,min(focus),max(focus)))
    for key,(margin,frame) in clear.items():
        print(' %s: closest crop clearance %.1f px at frame %d' % (key,margin,frame))
    assert all(m>0 for m,_ in clear.values()), 'Critical lettering crosses edit crop'

if __name__=='__main__':
    for name in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(all_takes)):
        review(name)
