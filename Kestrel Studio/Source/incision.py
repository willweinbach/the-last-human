"""A scale-aware, eight-neighbour drainage and incision pass on the actual ring survey."""
import numpy as np
def basin(a,n,rows):
 xyz=np.asarray(a.V,dtype='d');z=xyz[:,2];count=len(z)
 h=z.reshape(rows+1,n)
 st=np.arange(count).reshape(h.shape)
 dest=st.ravel().copy();steep=np.zeros(count)
 # Measure plan area on the nonuniform annular grid.
 for i in (-1,0,1):
  for j in (-1,0,1):
   if not (i or j):continue
   other=np.roll(st,(i,j),axis=(0,1));other[0]=st[0];other[-1]=st[-1]
   t=other.ravel();p=xyz-xyz[t];d=np.hypot(p[:,0],p[:,1])
   slope=p[:,2]/np.maximum(d,.093);take=slope>steep
   dest[take]=t[take];steep[take]=slope[take]
   if i==0 and j==1:du=d
   if i==1 and j==0:dv=d
 area=np.maximum(du*dv,.042)
 # Stream area accumulation on the directed downslope graph.
 active=(dest!=st.ravel())
 volume=area.copy();order=np.argsort(z)[::-1]
 for k in order[active[order]]:volume[dest[k]]+=volume[k]
 # Taper into the matched survey rim. Valley floors are undisturbed and the
 # channels shallow as the gradient approaches the angle of repose.
 strength=np.clip((z-3.505)/15.,0,1)*np.clip((steep-.068)*4.533,0,1)
 run=np.clip((np.log1p(volume)-2.781)/6.62,0,1)
 digging=(np.power(run,1.236)*strength*8.721).reshape(h.shape)
 def neighbors(x):return .25*(np.roll(x,1,0)+np.roll(x,-1,0)+np.roll(x,1,1)+np.roll(x,-1,1))
 blend=np.minimum(1.,np.arange(rows+1)/21.)**2
 blend[-1]=0.
 channels=digging*.537+neighbors(digging)*.311+neighbors(neighbors(digging))*.152
 channels*=np.minimum(1.,np.maximum(0.,(h-3.667)*.192))
 h-=channels*blend[:,None]
 # Local cap on vertex pinches. Conserve adjacent crest lines.
 blur=neighbors(h)
 h+=np.clip(blur-h,-2.811,2.811)*.204*blend[:,None]*np.clip((h-3.783)/12.,0.,1.)
 print('Drainage',len(order),int(np.sum(volume>=300)),'channels',float(np.amax(channels)),flush=True)
 a.V=xyz.tolist()
