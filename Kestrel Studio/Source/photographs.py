"""Rectangular mapped runs of the set, in local mounting coordinates."""
from site_data import *
def mounts():
 for i,b in enumerate(doc['batches']):
  if b['mode']!='surface':continue
  verts,face=use(b);fidx=ids(verts)
  groups=np.flatnonzero(np.r_[True,np.diff(fidx)!=0,True])
  for l,h in zip(groups,groups[1:]):
   if fidx[l] in (0,112,113,114,115,116,117):continue
   key=material(fidx[l])
   if (h-l)%4:continue
   p=verts['p'][l:h].reshape(-1,4,3).astype('d')
   t=verts['uv'][l:h].reshape(-1,4,2)
   x=p[:,1]-p[:,0];y=p[:,3]-p[:,0];norm=np.cross(x,y)
   lng=np.linalg.norm(norm,axis=1)
   normals=verts['n'][l:h:4].astype('d')/127.
   boundx=np.linalg.norm(x,axis=1);boundy=np.linalg.norm(y,axis=1)
   okay=(lng>.000021)&(np.abs((x*y).sum(1))<1e-4)&(np.max(abs(p[:,2]-p[:,0]-x-y),axis=1)<.00015)&(abs((norm*normals).sum(1))>.95*lng)
   for idx in np.flatnonzero(okay):
    yield dict(surface=key,room=b['room'],batch=i,first=int(l+4*idx),width=round(float(boundx[idx]),6),height=round(float(boundy[idx]),6),
      center=np.round(p[idx].mean(0),6).tolist(),fwd=np.round(normals[idx],5).tolist(),
      right=np.around(x[idx]/boundx[idx],5).tolist(),up=np.around(y[idx]/boundy[idx],5).tolist(),uv=t[idx].tolist())
if __name__=='__main__':
 import itertools
 q=sorted(mounts(),key=lambda x:x['surface']);(home/'Work/mounts.json').write_text(json.dumps(q,separators=(',',':')))
 with open(home/'Work/mounts.txt','w') as f:
  for k,it in itertools.groupby(q,key=lambda x:x['surface']):
   a=list(it);sizes=collections.Counter((round(x['width'],3),round(x['height'],3)) for x in a);rooms={x['room'] for x in a}
   print(k,len(a),','.join(sorted(rooms)),sizes.most_common(4),file=f)
