"""Read-only assembly checks for split-face glazing. Apply welding only to temporary bmeshes."""
import bpy,bmesh,json,sys,collections,math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
names=['052   Intake · lane   /   glass','045   compute · return · -1   /   glass','046   compute · return · 1   /   glass']
from mathutils.bvhtree import BVHTree
from mathutils import Vector
bases=['242   Intake · lane','210   compute · return · -1','211   compute · return · 1']
src=root/'Kestrel 07.blend'
with bpy.data.libraries.load(str(src),link=False,relative=False) as (a,b):
    assert all(name in a.meshes for name in names)
    b.meshes=names+bases
def count(d):
    return dict(vertices=len(d.verts),faces=len(d.faces),boundary=sum(e.is_boundary for e in d.edges),nonmanifold=sum(not e.is_manifold for e in d.edges),area=sum(f.calc_area() for f in d.faces),volume=d.calc_volume(signed=True))
out={}
for data,host in zip(b.meshes[:3],b.meshes[3:]):
    assert data.name==names[bases.index(host.name)]
    h=bmesh.new();h.from_mesh(host);h.normal_update()
    tree=BVHTree.FromBMesh(h)
    d=bmesh.new();d.from_mesh(data)
    record=out[data.name]={'source':count(d)}
    bmesh.ops.remove_doubles(d,verts=list(d.verts),dist=0.0000001)
    d.normal_update();record['position_weld']=count(d)
    d.verts.index_update();d.faces.index_update()
    todo=set(d.verts);shells=[]
    while todo:
        seen={todo.pop()};q=list(seen)
        while q:
            u=q.pop()
            for e in u.link_edges:
                t=e.other_vert(u)
                if t in todo:
                    todo.remove(t);seen.add(t);q.append(t)
        box=[[min(v.co[k] for v in seen),max(v.co[k] for v in seen)] for k in range(3)]
        edges={e for v in seen for e in v.link_edges}
        shells.append(dict(bounds_m=[[round(z,7) for z in axis] for axis in box],mm=[round((hi-lo)*1000,3) for lo,hi in box],edge_count=len(edges),boundary=sum(1 for e in edges if e.is_boundary),boundary_length_mm=round(sum(e.calc_length() for e in edges if e.is_boundary)*1000,3)))
    for entry in shells:
        if not entry['boundary']:continue
        box=entry['bounds_m'];mid=Vector([(a+b)*.5 for a,b in box])
        axis=min(range(3),key=lambda j:entry['mm'][j])
        details=[]
        for sign in (1,-1):
            vec=Vector([0.,0.,0.]);vec[axis]=sign
            spans=[]
            for step in range(3):
                for step2 in range(3):
                    at=mid.copy()
                    for j,s in zip([n for n in range(3) if n!=axis],(step-1,step2-1)):
                        at[j]+=(box[j][1]-box[j][0])*s*.445
                    hit,no,ix,dist=tree.ray_cast(at-vec*.000001,vec,.05)
                    if hit is not None:spans.append(round((dist-.000001)*1000,5))
            details.append(dict(direction=sign,hit_count=len(spans),gap_mm=spans))
        entry['surface_nearby']=details
    record['base_mesh']=host.name
    h.free()
    record['shells']=shells
    d.free()
    print(data.name,record['position_weld'],len(shells),shells[:1],flush=True)
(root/'01 Audit/Delivery/Glazing.json').write_text(json.dumps(out,ensure_ascii=False,indent=1)+'\n')

