"""Preflight the complete dolly move against the real near-field geometry.

Run independently of rendering. The factory, rails and posts do not move.
Water in the air and droplets are intentionally allowed to cross the lens.
"""
import json
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from . import ROOT,build

def bounds(obj):
    corners=np.array([tuple(obj.matrix_world @ Vector(p)) for p in obj.bound_box])
    return corners.min(axis=0),corners.max(axis=0)

def build_island(s):
    deps=bpy.context.evaluated_depsgraph_get()
    scans=[]
    for obj in s.objects:
        if obj.type not in {'MESH','CURVE'}:continue
        if obj.name.startswith(('Wind driven rain','Rain in light','Rain · reflected','Marine layer')):continue
        near,far=bounds(obj)
        if np.any(far<(8.12,-51.24,-.51)) or np.any(near>(19.14,-34.91,5.013)):continue
        if obj.animation_data:raise ValueError('Moving obstacle in camera area: '+obj.name)
        eval_obj=obj.evaluated_get(deps)
        if eval_obj.type=='CURVE':
            mesh=eval_obj.to_mesh()
        else:
            mesh=eval_obj.data
        try:
            mesh.calc_loop_triangles()
            vertices=np.empty((len(mesh.vertices),3),dtype=np.float32)
            triangles=np.empty((len(mesh.loop_triangles),3),dtype=np.int32)
            mesh.vertices.foreach_get('co',vertices.reshape(-1))
            mesh.loop_triangles.foreach_get('vertices',triangles.reshape(-1))
            transform=np.array(eval_obj.matrix_world,dtype=np.float32)
            vertices=vertices @ transform[:3,:3].T+transform[:3,3]
            xyz=vertices[triangles]
            keep=(xyz.max(axis=1)>(8.12,-51.24,-.51)).all(axis=1)&(xyz.min(axis=1)<(19.14,-34.91,5.013)).all(axis=1)
            triangles=triangles[keep]
            if not len(triangles):continue
            used,index=np.unique(triangles.reshape(-1),return_inverse=True)
            tree=BVHTree.FromPolygons(vertices[used].tolist(),index.reshape((-1,3)).tolist(),all_triangles=True)
            scans.append((obj.name,tree,len(triangles)))
        finally:
            if eval_obj.type=='CURVE':eval_obj.to_mesh_clear()
    if not scans:raise ValueError('Empty dolly volume')
    return scans

def inspect(s):
    geometry=build_island(s)
    nearest=[]
    shutter=s.render.motion_blur_shutter
    aperture=s.camera.data.clip_start
    film_width=s.camera.data.sensor_width
    aspect=s.render.resolution_x/s.render.resolution_y
    for f in range(1,121):
        s.frame_set(f)
        cam=s.camera
        half_width=aperture*film_width/(2*cam.data.lens)
        safety=(aperture**2+half_width**2*(1+1/aspect**2))**.5
        p=cam.matrix_world.translation
        contacts=[]
        for name,tree,_ in geometry:
            point,normal,index,distance=tree.find_nearest(p)
            if point is not None:contacts.append((distance,name,point))
        if not contacts:raise ValueError('No nearby surface at frame '+str(f))
        dist,name,point=min(contacts,key=lambda row:row[0])
        nearest.append({'frame':f,'surface':name,'distance_m':round(dist,6),'near_plane_margin_m':round(dist-safety,6),
                        'eye_m':tuple(round(u,6) for u in p),'closest_point_m':tuple(round(u,6) for u in point)})
    s.frame_set(1)
    p=np.array([item['eye_m'] for item in nearest])
    speed=np.linalg.norm(np.diff(p,axis=0),axis=1)
    # The distance to a static surface cannot fall faster than the dolly moves.
    # Include a margin of half a frame and half the open shutter on each side.
    travel=float(speed.max())*(.5+shutter/2)*1.05
    critical=min(nearest,key=lambda row:row['distance_m'])
    clearance=critical['near_plane_margin_m']-travel
    if clearance<=0:raise ValueError('Near clipping plane intersects the dolly corridor')
    return {'critical':critical,'conservative_clearance_m':round(clearance,6),
            'nearest_objects':sorted({item['surface'] for item in nearest}),
            'mesh_count':len(geometry),'triangles':sum(count for _,_,count in geometry),
            'frames':nearest}

if __name__=='__main__':
    scene=build(threads=2)
    report=inspect(scene)
    output=ROOT/'work'/'outside'/'clearance.json'
    output.parent.mkdir(exist_ok=True,parents=True)
    output.write_text(json.dumps(report,indent=2)+'\n')
    print('Dolly clearance',report['conservative_clearance_m'],'m',report['critical'])

