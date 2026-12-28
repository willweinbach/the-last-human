"""Distinguish split UV or normal seams from open skins on the evaluated object.
Does not modify any mesh. Reports the actual remaining one-sided rims at object scale.
"""
import sys,collections
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from manifold import *
stage=b.context.scene
dg=b.context.evaluated_depsgraph_get()
path=home/'01 Audit'/'Surface reports'
tag=sys.argv[-1];base=json.loads((path/(tag+'.json')).read_text())['meshes']
opened={k:v['open_shells'] for k,v in base.items() if v.get('open_shells')}
out={};bykind=collections.Counter()
for o in stage.objects:
 if o.type!='MESH' or o.data.name not in opened:continue
 raw=o.data.name;key=str((raw,[(m.type,m.name,m.show_render) for m in o.modifiers]))
 if key in out:out[key]['users'].append(o.name);continue
 e=o.evaluated_get(dg);d=e.to_mesh()
 v=attr(d.vertices,'co',3,np.float32)
 edges=attr(d.edges,'vertices',2);entry=attr(d.loops,'edge_index')
 degrees=np.bincount(entry,minlength=len(edges))
 splits=edges[degrees==1]
 if len(splits):
  # Count coincident points at the precision of the streamed site vertices.
  values,old,idx=np.unique(v[np.unique(splits)].astype('d').round(6),axis=0,return_index=True,return_inverse=True)
  loc=idx.ravel()[np.searchsorted(np.unique(splits),splits)]
  order=np.sort(loc,axis=1)
  unique,num=np.unique(order,axis=0,return_counts=True)
  free=unique[(num==1)&(unique[:,0]!=unique[:,1])]
 else:free=[]
 parts=[];length=0.
 if len(free):
  labels=islands(len(values),free)
  group=labels[free[:,0]]
  L=np.linalg.norm(values[free[:,1]]-values[free[:,0]],axis=1)
  length=float(L.sum())
  un,counts=np.unique(group,return_counts=True)
  for k,cnt in zip(un,counts):
   index=np.where(group==k)[0];pts=values[np.unique(free[index])]
   parts.append([int(cnt),round(float(L[index].sum()),6),pts.mean(0).round(6).tolist(),np.ptp(pts,axis=0).round(6).tolist()])
  parts.sort(key=lambda a:-a[1])
 category='solid return' if not len(splits) else 'split seam' if not len(parts) else 'boundary'
 bykind[category]+=opened[raw]
 out[key]=dict(mesh=raw,users=[o.name],kind=category,open_components=opened[raw],rim_segments=len(splits),edges_with_extra_faces=int((degrees>2).sum()),free_edges=len(free),rim_count=len(parts),metres=length,rims=parts)
 e.to_mesh_clear()
print('INSPECT',len(out),bykind,flush=True)
(path/(tag+' boundary.json')).write_text(json.dumps(dict(counts=bykind,meshes=list(out.values())),indent=1,ensure_ascii=False))

