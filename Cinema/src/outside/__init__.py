"""Kestrel 07 · 02:16 · exterior. From Cinema, put src on sys.path, import outside, call build()."""
import stage
import bpy
from . import surfaces,structure,weather,yard,infrastructure,fleet,condensate,water,maintenance
from .fabricate import Shop,ROOT
from .scans import SCANS

STEAM=.32
WAVES=1.0
SQUALL=.24

def camera():
    for frame in range(-1,123):
        u=(frame-1)/119
        t=u+.09*u*(1-u)*(2*u-1)
        eye=(10.45+6.24*t,-48.72+11.1*t,1.89+.6*t)
        focus=(1.08+1.84*t,1.7,6.26-.81*t)
        stage.cam(eye,focus,28.5,0,0,frame)
    stage.view.data.dof.use_dof=False
    stage.view.data.dof.aperture_ratio=1
    stage.view.data.sensor_fit='HORIZONTAL'
    stage.view.data.clip_start=.057
    stage.view.data.clip_end=920

def build(width=4096,samples=768,*,aspect=4096/2160,density=.0045,rain=1,steam=STEAM,waves=WAVES,squall=SQUALL,threads=3,gpu=False,native=True,require_4k=True,motion=False):
    """Build all 120 frames of the exterior. DCI 4K by default, with a
    protected 20/9 crop. GPU selection is explicit. The production path
    rejects lower-resolution source files before the first render.
    """
    if width<1 or samples<1 or aspect<=0 or threads<1:raise ValueError('Invalid render settings')
    if min(density,rain,steam,waves,squall)<0:raise ValueError('Negative weather strength')
    s=stage.start('Kestrel · South approach',width,samples,False)
    s.frame_end=120
    s.render.resolution_y=round(width/aspect)
    s.render.image_settings.color_depth='16'
    s.render.image_settings.color_mode='RGB'
    s.render.filepath=str(ROOT/'work'/'outside'/'frame-')
    s.render.use_motion_blur=motion
    s.render.motion_blur_shutter=.438
    if not gpu:
        s.render.threads_mode='FIXED'
        s.render.threads=threads
        s.cycles.device='CPU'
    else:
        stage.device()
    s.cycles.denoising_use_gpu=False
    s.cycles.denoising_prefilter='ACCURATE'
    s.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
    s.cycles.denoising_quality='HIGH'
    s.cycles.adaptive_threshold=.015
    s.cycles.adaptive_min_samples=min(samples,32)
    s.cycles.max_bounces=6
    s.cycles.diffuse_bounces=2
    s.cycles.volume_bounces=1
    s.cycles.caustics_reflective=False
    s.cycles.caustics_refractive=False
    # Keep direct practicals intact, but contain rare overly energetic
    # specular samples before a denoiser can spread them over a large area.
    s.cycles.sample_clamp_direct=32.
    s.cycles.sample_clamp_indirect=2.75
    s.cycles.seed=77
    s.view_settings.exposure=0
    camera()
    with SCANS.use(native or require_4k):
        g=Shop(surfaces.palette())
        weather.atmosphere(s,g,density)
        weather.trees(g)
        structure.build(g)
        structure.service_gallery(g)
        infrastructure.build(g)
        yard.build(g)
        fleet.build(g)
        maintenance.build(g)
        g.flush('Sundries')
        weather.precipitation(g,rain)
        weather.local_squalls(g,squall if rain else 0.)
        condensate.build(g,steam)
        water.crests(g,waves)
        surfaces.audit(s)
    if require_4k and s['exterior_small_sources']:
        raise ValueError('Pending 4K materials: '+s['exterior_small_sources'])
    s['exterior_weather']=[float(x) for x in (density,rain,steam,waves,squall)]
    s.frame_set(1)
    print('Exterior ready',len(s.objects),'objects',sum(len(m.polygons) for m in bpy.data.meshes),'unique faces',flush=True)
    return s

