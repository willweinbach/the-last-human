"""Continuous cut enamel at the far flight. No doubled faces or shaft beyond the head."""
from pathlib import Path
import sys,bpy as b,bmesh
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mill import Batch,planar_sign,home,save

shape=[(.47243,1.73853),(.71682,1.5425),(.5985,1.5425),(.5985,1.4635),
       (.837,1.4635),(.837,1.711),(.759,1.711),(.759,1.60997),(.52185,1.80021)]
def mark(a,m):
 planar_sign(a,0,3.10568,0,shape,.00164,m)
def apply(scene):
 o=scene.objects['Fire stair   /   cradles and ventilation']
 mesh=o.data
 idx,=[k for k,m in enumerate(mesh.materials) if 'Exit marking' in m.name]
 bm=bmesh.new();bm.from_mesh(mesh)
 try:
  old=[face for face in bm.faces if face.material_index==idx and all(.42<v.co.x<.88 and 1.42<v.co.z<1.85 and 3.096<v.co.y<3.11 for v in face.verts)]
  vertices=set(v for f in old for v in f.verts)
  assert len(old)==18 and len(vertices)==24,(len(old),len(vertices))
  assert all(all(f in old for f in v.link_faces) for v in vertices)
  bmesh.ops.delete(bm,geom=list(vertices),context='VERTS')
  q=Batch();mark(q,mesh.materials[idx])
  w=[bm.verts.new(p) for p in q.V];fs=[]
  for face in q.F:
   f=bm.faces.new([w[i] for i in face]);f.material_index=idx
   fs.append(f)
  bm.normal_update()
  assert all(e.is_contiguous and e.is_manifold for f in fs for e in f.edges)
  assert fs[0].normal.y>.999 and fs[1].normal.y<-.999 and len(fs)==11
  bm.to_mesh(mesh);mesh.update()
 finally:bm.free()
 print('STAIR B',len(w),'vertices',len(fs),'polygons',flush=True)
 return dict(mesh=mesh.name,applied_mm=1.64,outline=shape)
if __name__=='__main__':
 apply(b.context.scene)
 save(home/'02 Stages'/'Incident v041.blend',orphans=False)
