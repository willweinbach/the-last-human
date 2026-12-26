"""Validate the deliverable camera, weather and materials without committing a frame to the queue."""
import json
from math import degrees, atan2
import numpy as np
from mathutils import Vector
from . import build, ROOT, STEAM, WAVES, SQUALL
from .surfaces import audit
from .scans import SCANS

LANDMARKS={
    'entry':(0,-.18,1.84),
    'tower':(-11.54,-.62,14.786),
    'antenna':(-26.97,13.86,21.054),
    'plant':(21.0,9.05,9.18),
    'van':(-9.19,-12.84,1.96),
    'lamp':(18.87,-13.88,7.72),
}
REQUIRED={'stormWood','rainCrete','roadPools','highwayPaint','firNeedles',
          'rainImpact','agedGalv','downwash','fleetGrime','caseWeave','steelDoor'}

def project(cam,point,aspect):
    x,y,z=cam.matrix_world.inverted() @ Vector(point)
    if z>=0: raise ValueError('Landmark behind lens')
    k=cam.data.lens/(cam.data.sensor_width*-z)
    return .5+x*k,.5-y*k*aspect

def bounds(a):
    data=np.asarray(a)
    return np.round([data.min(axis=0),data.max(axis=0)],6).tolist()

def fitted_check(s):
    """Check every fitted insert, including the narrowest glyphs and fabric panels."""
    fits={}
    for obj in s.objects:
        if obj.type!='MESH':continue
        mesh=obj.data
        for slot in obj.material_slots:
            material=slot.material
            source=material.get('instrument_source') or material.get('fitted_source')
            if not source:continue
            assert source in material['image_sources'].split(),obj.name
            assert mesh.uv_layers.active and len(mesh.uv_layers.active.data)==len(mesh.loops),obj.name
            layer=mesh.uv_layers.active.data
            uv=np.empty(len(layer)*2,dtype=np.float32)
            layer.foreach_get('uv',uv)
            uv=uv.reshape(-1,2)
            assert np.isfinite(uv).all() and uv.min()>=-.00001 and uv.max()<=1.00001,obj.name
            w,h=SCANS.size(source)
            px=uv*np.asarray((w,h))
            dims=px.max(axis=0)-px.min(axis=0)
            # A fitted texture degenerating to one row/column is an authoring error.
            assert dims.min()>1,(obj.name,dims)
            areas=[]
            for face in mesh.polygons:
                p=px[list(face.loop_indices)]
                a=p[1:-1]-p[0]
                b=p[2:]-p[0]
                area=.5*float(np.sum(a[:,0]*b[:,1]-a[:,1]*b[:,0]))
                assert abs(area)>.00001,(obj.name,face.index,area)
                assert np.min(np.linalg.norm(p-np.roll(p,1,axis=0),axis=1))>.00001,obj.name
                assert face.area>0,(obj.name,face.index)
                areas.append(area)
            # Opposed sides of a closed steel leaf use different projections.
            if 'fitted_source' not in material:assert min(areas)>0 or max(areas)<0,('Reversed chart',obj.name)
            fits.setdefault(source,[]).append(tuple(dims))
    return {k:{'pieces':len(pieces),'footprints_px':bounds(pieces)} for k,pieces in fits.items()}

def set_check(s):
    assert s.render.engine=='CYCLES'
    assert s.view_settings.view_transform=='AgX'
    assert s.render.fps==24 and s.render.fps_base==1
    assert (s.frame_start,s.frame_end)==(1,120)
    assert (s.render.resolution_x,s.render.resolution_y) in ((4096,2160),(4800,2160))
    assert not s.render.use_motion_blur
    assert s.cycles.use_adaptive_sampling and 512<=s.cycles.samples<=2048
    assert s.cycles.use_denoising and not s.cycles.denoising_use_gpu
    assert s.cycles.denoising_quality=='HIGH'
    assert s.cycles.denoising_prefilter=='ACCURATE'
    assert s.camera.data.sensor_width==36
    assert s.camera.data.sensor_fit=='HORIZONTAL'
    assert not any(o.data.dof.use_dof for o in s.objects if o.type=='CAMERA')
    assert not s.render.use_simplify
    assert not any(o.hide_render for o in s.objects if o.type in ('MESH','CURVE'))
    assert not s.render.film_transparent
    audit(s)
    images=s['exterior_surface_sources'].split()
    assert not REQUIRED-set(images),sorted(REQUIRED-set(images))
    fans=[o for o in s.objects if o.name.startswith('Roof fan · driven wheel')]
    assert len(fans)==28
    assert all(o.animation_data and o.animation_data.action for o in fans)
    assert min(o['speed_rpm'] for o in fans)>200
    assert max((p.co.x*p.co.x+p.co.y*p.co.y)**.5 for p in fans[0].data.vertices)<.77
    waves=[o for o in s.objects if o.name.startswith('Rain · reflected wavelets')]
    if s['exterior_weather'][3]>0:
        assert len(waves)==13
        assert all(len(o.data.shape_keys.key_blocks)==4 for o in waves)
    for o in s.objects:
        if o.type!='CURVE':continue
        assert o.data.bevel_depth>0 and o.data.splines
    geometry={}
    materials={}
    for o in s.objects:
        for slot in o.material_slots:
            m=slot.material
            if 'image_sources' in m:
                names=m['image_sources'].split()
                assert len(set(names))>=2
                materials[m.name]=names
        if o.type=='MESH' and o.data.name not in geometry:
            xyz=np.empty(len(o.data.vertices)*3,dtype=np.float32)
            o.data.vertices.foreach_get('co',xyz)
            assert np.isfinite(xyz).all()
            geometry[o.data.name]=len(o.data.polygons)
    return {'active_fans':len(fans),'materials':materials,'scans':images,'objects':len(s.objects),'unique_mesh_polygons':sum(geometry.values())}

def motion_check(s):
    f0=s.frame_current
    camera=s.camera
    position=[]
    lens=[]
    angle=[]
    points={k:[] for k in LANDMARKS}
    clearance=[]
    rain_positions=[]
    lamps=[]
    fan_angles=[]
    fan=next(o for o in s.objects if o.name.startswith('Roof fan · driven wheel'))
    rain=next(o for o in s.objects if o.name.startswith('Wind driven rain'))
    pilot=next(o for o in s.objects if o.name.startswith('Roadside flash'))
    last=None
    for f in range(1,121):
        s.frame_set(f)
        assert not camera.data.dof.use_dof
        fan_angles.append(fan.rotation_euler.z)
        p=camera.matrix_world.translation
        position.append(tuple(p))
        pose=camera.matrix_world.to_quaternion()
        if last:
            # acos(w) loses low-amplitude lens moves at float32 precision.
            dq=last.rotation_difference(pose)
            angle.append(48*degrees(atan2(np.linalg.norm((dq.x,dq.y,dq.z)),abs(dq.w))))
        last=pose
        lens.append(camera.data.lens)
        lamps.append(pilot.data.energy)
        rain_positions.append(tuple(rain.location))
        clearance.append(min((((p.x-x)**2+(p.y+39.07)**2)**.5-r) for x,r in [(5.227,.24),(16.876,.125),(17.39,.123)]))
        for name,xyz in LANDMARKS.items():
            points[name].append(project(camera,xyz,20/9))
    speed=np.linalg.norm(np.diff(position,axis=0),axis=1)*24
    drops=np.diff(rain_positions,axis=0)*24
    fan_speed=np.diff(fan_angles)*24*30/np.pi
    assert np.max(abs(fan_speed-fan['speed_rpm']))<.1,(bounds(fan_speed),fan['speed_rpm'])
    assert min(speed)>0 and max(speed)<4
    assert min(lens)>=24 and max(lens)<=85
    assert min(clearance)>.32
    assert np.all(drops[:,2]<-5.5)
    assert max(lamps)>5 and min(lamps)<.08
    for name in LANDMARKS:
        assert np.all((np.array(points[name])>.005)&(np.array(points[name])<.995)),name
    s.frame_set(f0)
    return {'lens_mm':bounds(lens),'depth_of_field':bool(camera.data.dof.use_dof),
            'eye_path_length_m':round(sum(speed)/24,4),'eye_range_m':bounds(position),
            'speed_m_s':bounds(speed),'rate_deg_s':bounds(angle),
            'velocity_change_max_m_s_per_frame':round(float(np.abs(np.diff(speed)).max()),6),
            'closest_gate_post_m':round(min(clearance),5),
            'shutter_degrees':round(s.render.motion_blur_shutter*360,3) if s.render.use_motion_blur else 0.,
            'fan_rpm':bounds(fan_speed),'rain_velocity_m_s':bounds(drops),'hazard_watts':bounds(lamps),
            'protected_crop_uv_top_left':{name:bounds(data) for name,data in points.items()}}

def verify(scene):
    report=set_check(scene)
    report['fitted']=fitted_check(scene)
    report['motion']=motion_check(scene)
    return report

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--native',action='store_true',default=True)
    p.add_argument('--require-4k',action='store_true',default=True)
    p.add_argument('--certify',action='store_true',help='Require a matching 4K source digest in design/native/verified.json')
    p.add_argument('--steam',type=float,default=STEAM)
    p.add_argument('--waves',type=float,default=WAVES)
    p.add_argument('--squall',type=float,default=SQUALL)
    args=p.parse_args()
    s=build(threads=2,native=args.native,require_4k=args.require_4k or args.certify,steam=args.steam,waves=args.waves,squall=args.squall)
    report=verify(s)
    report['provenance']=SCANS.provenance(report['scans'],args.certify)
    print('Uncertified',report['provenance']['uncertified'])
    report['source_sizes']=dict(pair.split('=') for pair in s['exterior_surface_sizes'].split())
    report['pending']=s['exterior_small_sources'].split()
    print('Pending 4K',len(report['pending']),report['pending'])
    path=ROOT/'work'/'outside'/'verified.json'
    path.parent.mkdir(exist_ok=True,parents=True)
    path.write_text(json.dumps(report,indent=2)+'\n')
    print('Verified',path,report['motion'])

