# Keep each shell smooth up to its true 3D Voronoi boundary.
def cut_near_cells(vertices,normals,polygons,centers):
 from scipy.spatial import cKDTree
 from collections import defaultdict
 import numpy as np
 tree=cKDTree(centers)
 dist,neighbors=tree.query(vertices,k=5)
 label=neighbors[:,0]
 ids=defaultdict(list)
 points=vertices.tolist()
 norms=normals.tolist()
 added={tuple(p):i for i,p in enumerate(np.round(vertices,decimals=6))}
 def point(p):
  tag=tuple(np.round(p[:3],decimals=6))
  idx=added.get(tag)
  if idx is not None:return idx
  idx=len(points);added[tag]=idx
  points.append(p[:3]);norms.append(p[3:]/max(.001,np.linalg.norm(p[3:])))
  return idx
 data=np.column_stack([vertices,normals])
 for fi in polygons:
  tags=label[fi]
  if min(tags)==max(tags):
   ids[tags[0]].append(fi);continue
  # keep the near half-space for each of the competing cells
  near=np.unique(neighbors[fi,:3])
  pts=data[fi]
  for k in near:
   poly=list(pts)
   for j in near:
    if j==k:continue
    d=centers[j]-centers[k]
    threshold=d@(.5*(centers[j]+centers[k]))
    test=[p[:3]@d-threshold for p in poly]
    if min(test)>0:poly=[];break
    if max(test)<=0:continue
    clipped=[]
    for i in range(len(poly)):
     a,b=test[i-1],test[i]
     if (a>0)!=(b>0):
      clipped.append(poly[i-1]+(poly[i]-poly[i-1])*(a/(a-b)))
     if b<=0:clipped.append(poly[i])
    poly=clipped
   if len(poly)<3:continue
   out=list(dict.fromkeys(point(p) for p in poly))
   if len(out)>2:ids[k].append(out)
 return np.array(points),np.array(norms),ids
