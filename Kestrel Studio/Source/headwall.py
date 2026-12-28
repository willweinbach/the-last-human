"""Break the coarse drainage catchment into strike, dip, scarp and bench.
A matched two-to-one transition preserves both flanks of the highway and the survey seam.
Local coordinates and distances are in real metres.
"""
import numpy as np
def ramp(u):
 v=np.clip(u,0,1);return v*v*(3.-2.*v)
def octaves(seed=8734):
 rng=np.random.default_rng(seed)
 gradient=2*np.pi*rng.random((512,512))
 a=np.cos(gradient);q=np.sin(gradient)
 def f(x,y,k):
  i=np.floor(x).astype('i');j=np.floor(y).astype('i')
  u=x-i;v=y-j
  h=i+29*k;z=j-47*k
  def sample(s,t):
   l=(h+s)%512;r=(z+t)%512
   return (u-s)*a[l,r]+(v-t)*q[l,r]
  t=ramp(u);w=ramp(v)
  return 1.536*((sample(0,0)*(1.-t)+sample(1,0)*t)*(1.-w)+(sample(0,1)*(1.-t)+sample(1,1)*t)*w)
 return f
def bake(a,weight,n,rings,old,wall,c):
 # Densify the outer two thirds without cracks. Use native mesh buffers
 # to avoid holding millions of Python tuples during file generation.
 import bpy as b
 from mill import move
 cut=139
 original=np.asarray(a.V,dtype='f').reshape(rings+1,n,3)
 wt=np.asarray(weight,dtype='f').reshape(rings+1,n)
 count=2*(rings-cut)+1
 new=np.empty((count,n*2,4),dtype='f')
 new[::2,::2,:3]=original[cut:];new[::2,::2,3]=wt[cut:]
 new[::2,1::2]=(new[::2,::2]+np.roll(new[::2,::2],-1,axis=1))*.5
 new[1::2]=(new[:-1:2]+new[2::2])*.5
 points=np.vstack((original[:cut].reshape(-1,3),new[:,:,:3].reshape(-1,3)))
 weights=np.concatenate((wt[:cut].ravel(),new[:,:,3].ravel()))
 for start in range(0,len(points),98304):
  ps=points[start:start+98304];ws=weights[start:start+98304]
  from batholith import survey
  ps[:,2]=survey(*ps.T,ws)
 assert np.isfinite(points).all() and points[:,2].min()>-18.47
 print('Granite, elevation',len(points),points[:,2].min(),points[:,2].max(),flush=True)
 inner=np.arange(n,dtype='i')
 outer=len(points)-2*n+np.arange(2*n,dtype='i')
 i0=len(points)+inner;o0=len(points)+n+np.arange(2*n,dtype='i')
 base=points[np.r_[inner,outer]].copy();base[:,2]=-18.47
 xyz=np.vstack([points,base])
 def tile(g):
  h=np.roll(g,-1,axis=1)
  return np.stack([g[:-1],g[1:],h[1:],h[:-1]],axis=-1).reshape(-1,4)
 gr=np.arange(cut*n,dtype='i').reshape(cut,n)
 dense=np.arange(cut*n,len(points),dtype='i').reshape(count,2*n)
 def bridge(v,u):
  a=u[::2];b=u[1::2];c=np.roll(a,-1);w=np.roll(v,-1)
  return np.vstack([np.stack(tr,axis=1) for tr in [(v,a,b),(v,b,w),(w,b,c)]])
 quads=np.vstack((tile(gr),tile(dense),tile(np.stack([i0,inner])),tile(np.stack([outer,o0]))))
 tris=np.vstack([bridge(gr[-1],dense[0]),bridge(i0,o0)[:,::-1]])
 d=b.data.meshes.new('Watershed   /   headwalls and crags')
 d.vertices.add(len(xyz));d.vertices.foreach_set('co',xyz.ravel())
 loops=np.r_[quads.ravel(),tris.ravel()]
 starts=np.r_[np.arange(0,quads.size,4,dtype='i'),np.arange(quads.size,len(loops),3,dtype='i')]
 d.loops.add(len(loops));d.loops.foreach_set('vertex_index',loops)
 d.polygons.add(len(starts));d.polygons.foreach_set('loop_start',starts)
 d.update(calc_edges=True)
 d.materials.append(wall)
 d.polygons.foreach_set('use_smooth',np.ones(len(starts),'?'))
 # Preserve continuous, weathered faces while breaking shading across sharp ridges.
 d.set_sharp_from_angle(angle=.638)
 old.data=d;old.modifiers.clear();old.location=(0,0,0);old.rotation_euler=(0,0,0);move(c,old)
 return old

