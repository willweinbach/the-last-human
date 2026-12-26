"""Full-frame, 24 fps portrait plate and a restrained live rig."""
import math
from types import SimpleNamespace
import bpy
from mathutils import Vector
import numpy as np
from .forms import m, axis, group, U, origin, ramp


def key(target, prop, f, value):
    setattr(target, prop, value)
    target.keyframe_insert(data_path=prop, frame=f)


def shoot(width=4096, samples=1024, threshold=.035, threads=4, quick=False,
          crop=False, head=False, exposure=.1, use_border=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.name = 'Operator   /   Last in the building'
    s['test_lights_only'] = bool(quick)
    s.unit_settings.system = 'METRIC'
    s.unit_settings.scale_length = 1.
    r = s.render
    r.engine = 'CYCLES'
    r.fps = 24
    s.frame_start, s.frame_end = 1, 144
    r.resolution_x = width
    r.resolution_y = round(width * 2160 / 4096)
    r.resolution_percentage = 100
    r.pixel_aspect_x = r.pixel_aspect_y = 1.
    r.film_transparent = True
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    r.image_settings.color_depth = '8' if quick else '16'
    r.image_settings.compression = 13
    r.threads_mode = 'FIXED'
    r.threads = threads
    r.use_persistent_data = True
    r.use_motion_blur = False
    r.use_border = use_border
    r.use_crop_to_border = crop
    if r.use_border:
        r.border_min_x, r.border_max_x = (.302, .699) if head else (.371, .634)
        r.border_min_y, r.border_max_y = (0.,1.) if head else (0., .794)
    c = s.cycles
    s.cycles_curves.shape = 'THICK'
    s.cycles_curves.subdivisions = 2
    c.device = 'CPU'
    c.samples = samples
    c.pixel_filter_type = 'BLACKMAN_HARRIS'
    c.filter_width = 1.171
    c.preview_denoising_use_gpu = False
    c.use_adaptive_sampling = True
    c.adaptive_min_samples = min(samples,8 if quick else 16)
    c.adaptive_threshold = threshold
    c.use_denoising = True
    c.denoising_use_gpu = False
    c.denoising_prefilter = 'FAST' if quick else 'ACCURATE'
    c.denoising_quality = 'HIGH'
    c.max_bounces = 3 if quick else 6
    c.diffuse_bounces = 1 if quick else 2
    c.glossy_bounces = 3
    c.transmission_bounces = 3
    c.sample_clamp_indirect = 3.
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = exposure
    s.world = w = bpy.data.worlds.new('Corridor spill')
    w.node_tree.nodes.get('Background').inputs[0].default_value = (.009,.012,.021,1.)
    cam = bpy.data.cameras.new('Full-frame portrait')
    s.camera = camera = bpy.data.objects.new('Unit A',cam)
    s.collection.objects.link(camera)
    cam.sensor_fit = 'HORIZONTAL'
    cam.sensor_width = 36.
    cam.lens = 80.
    cam.clip_start = .01
    cam.clip_end = 24.
    cam.dof.use_dof = False
    cam.dof.aperture_blades = 9
    cam.dof.aperture_ratio = 1.1
    cam.dof.aperture_fstop = 6.3
    cam.dof.focus_distance = 2.658 if head else 5.889
    # Frame dimensions recover the 2400 x 1080 design inside the crop marks.
    # 918 design pixels cover the 1536 pattern divisions from crown to cuff.
    width_m = 2400 * 1536 / 918 * U
    y = width_m * cam.lens / cam.sensor_width
    for f in [1, 26, 62, 104, 128, 144]:
        t = (f-1)/143.
        drift = float(ramp(min(1., t/.832)))
        target = m((512.0,455.12, 0.))
        pos = target + np.array([.035 * (1.-drift), -y*(1.024-.024*drift), .012*(1.-drift)])
        if head:
            target = m((514, 232, 0.))
            pos = target + np.array([.0, -2.48, 0.])
        key(camera,'location', f, pos)
        key(camera, 'rotation_euler', f, (Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler())
    s.frame_set(1)
    return s


def light(s, balance=1.):
    def lamp(label, p, target, tint, power, w, h, roll=0.):
        l = bpy.data.lights.new(label, 'AREA')
        l.energy = power
        l.color = tint
        l.shape = 'RECTANGLE'
        l.size, l.size_y = w,h
        o = bpy.data.objects.new(label,l)
        s.collection.objects.link(o)
        o.location = p
        aim = (Vector(target)-Vector(p)).to_track_quat('-Z','Y')
        if roll:
            from mathutils import Quaternion
            aim = aim @ Quaternion((0,0,1),roll)
        o.rotation_euler = aim.to_euler()
        return o
    # Overhead diffuser, the side of the open portal and cool bounce from
    # the closed service door. All heights are relative to the jacket belt.
    lamp('Aisle   /   ceiling', (-.433,1.08,1.034), (0,-.026,.464),
         (.706,.819,1.), 117., .247, .761, .41)
    lamp('Gate   /   window to the right', (.361,1.18,.768), (0,-.03,.48),
         (.79,.893,1.), 58., .297, .167, -.225)
    lamp('Bounce   /   service leaf', (.349,-.927,.437), (0.,-.011,.394),
         (.72,.805,.988), 3.21, .502, .497)
    lamp('Bounce   /   return wall', (-1.32,-.368,.884), (.18,0,.398),
         (.987,.741,.573), 3.25, .61, .735)
    lamp('Service lamp   /   near row',(-.55,-.75,.568),(-.041,-.096,.24),
         (.731,.818,1.),5.32,.041,.462,.733)
    # Light through a glazed transom over the far service aisle. The beam
    # falls off at the collar, leaving the reflective strip under the ceiling.
    transom = lamp('Transom   /   rain on glass',(.866,.461,.755),(.083,.009,.561),
                   (.792,.915,1.),.977,.219,.492,-.104)
    transom.data.spread = math.radians(60.)
    top = lamp('Ceiling   /   second tube',(.148,.322,1.356),(.0,-.021,.554),
               (.718,.846,1.),4.82,.513,.094,.227)
    top.data.spread=math.radians(63.)
    # Shallow reflections in the wet hem from the nearer floor tile and a
    # second overhead fixture along the parallel row.
    floor = lamp('Floor   /   service stripe',(.422,-.943,-.216),(.013,-.097,-.074),
                 (.679,.813,1.),.479,.054,.591,-.728)
    floor.data.spread=math.radians(73.)
    row = lamp('Near wall   /   diffused white',(.627,-.511,.794),(.094,-.061,.19),
               (.743,.833,1.),.844,.393,.271,.134)
    row.data.spread=math.radians(67.)
    # A grazing view of the near ceiling tile breaks across the lower
    # creases, as it does on a coated shell under a ceiling grid.
    near=lamp('Ceiling   /   edge tile',(-.071,-.392,.712),(.047,-.082,.022),
              (.679,.811,1.),1.07,.514,.095,.071)
    near.data.spread=math.radians(56.)
    # Narrow reflected pools along the floor, falling away before the face.
    red = (1.,.003,.008)
    a = lamp('Emergency fixtures   /   left', (-.724,.119,-.024), (-.156,-.023,.031),
             red, 5.362 * balance, .155,.601, .167)
    b = lamp('Emergency fixtures   /   return', (.702,.266,-.074), (.238,-.029,-.021),
             (1.,.012,.023), 2.76 * balance, .152,.588, .126)
    c = lamp('Emergency reflections   /   return wall',(.389,-.676,-.181),(.029,-.117,-.014),
             (1.,.012,.015),.64 * balance,.075,.227,.47)
    d=lamp('Emergency reflections   /   locking rail',(-.294,-.294,.014),(-.124,-.101,.021),
           (1.,.009,.022),.058*balance,.053,.221,.18)
    for ob in [a,b,c,d]:
        ob.data.spread = math.radians(66. if ob in [a,b] else 73. if ob==c else 34.)
        power = ob.data.energy
        for f,level in [(1,.46),(21,.987),(51,.81),(74,.96),(99,.92),(118,.872),(144,.863)]:
            key(ob.data,'energy',f,power*level)


def rig():
    base = group('Operator   /   balance')
    upper = group('Rib cage   /   breath', base)
    skull = group('Head   /   listen',upper, (511.,321.,14.))
    left = group('Left   /   upper arm',upper,(241.,526.,-1.))
    right = group('Right   /   upper arm',upper,(783.,526.,-1.))
    return SimpleNamespace(base=base, upper=upper, skull=skull, arms={-1:left,1:right})


def movement(r):
    for f in range(1, 145):
        t = (f - 1) / 24.
        # One gently arrested inhale as the carrier goes quiet, followed by
        # a longer exhale. Shoulder motion is delayed by the collar.
        def ribs(dt):
            return .57 * math.sin(1.713*dt - .461) + .39 * math.sin(1.15*dt + .571)
        breath, arm = ribs(t), ribs(t-.142)
        alert = float(ramp((t-.422)/1.98) - .254*ramp((t-3.12)/2.55))
        drift = math.sin(t*.755+.142)
        key(r.base,'rotation_euler',f,(.00273*drift, .00318*math.sin(t*.957), -.0051*drift))
        key(r.base,'location',f,(.00122*drift,.00102*math.cos(t*.668), .00045*breath))
        breathing_scale=np.array([1+.00232*breath,1+.018*breath,1+.00648*breath])
        key(r.upper,'scale',f,breathing_scale)
        # The rib cage expands. Attached rigid parts travel with their
        # mounting points without acquiring the deformation of the chest.
        for attachment in [r.skull,r.radio,*r.arms.values()]:
            key(attachment,'scale',f,1./breathing_scale)
        key(r.upper,'rotation_euler', f,(.00332*breath,.00312*drift,-.00558*alert))
        key(r.skull,'rotation_euler',f,(.0281*alert-.0091*breath, .0175*alert-.00312*drift,
                                      .079*(1.-alert)-.0093*math.cos(t*2.09)))
        for sign, ob in r.arms.items():
            key(ob,'rotation_euler',f,(.00594*arm + .00621*sign*drift,
                                      -.00651*arm*sign,.01241*arm*sign))
            delta = np.array([sign*.411*breath, .45*arm, .53*(arm-breath)]) * U
            loc = (axis(origin(ob)-origin(ob.parent)) * U) + delta
            key(ob,'location',f,loc)
