import cv2 as cv,numpy as np,sys
from functools import lru_cache
cv.setNumThreads(3)
flow=cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_FAST)
@lru_cache(maxsize=4)
def get(f):
 a=cv.imread(f'production/frames/{f:04d}.jpg')
 if a is None:raise FileNotFoundError(str(f))
 return a
def grey(a):return cv.resize(cv.cvtColor(a,cv.COLOR_BGR2GRAY),(576,324),interpolation=cv.INTER_AREA)
@lru_cache(maxsize=4)
def grid(w,h):return np.indices((h,w),dtype=np.float32)[::-1].transpose(1,2,0).copy()
def halfway(a,b):
 h,w=a.shape[:2];g=grid(w,h)
 x,y=grey(a),grey(b)
 def warp(im,i,j):
  d=cv.resize(flow.calc(i,j,None),(w,h))
  return cv.remap(im,g-d*(w/1152),None,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
 return cv.addWeighted(warp(a,x,y),.5,warp(b,y,x),.5,0)
for f in range(int(sys.argv[1]),int(sys.argv[2])):
 if f%2==1 and (f<240 or 1440<=f<1896 or f>=2016):
  a=get(f-1) if f+1 in [120,240,1584,1728,1896,2160] else halfway(get(f-1),get(f+1))
 else:a=get(f)
 a=cv.resize(a,(1920,1080),interpolation=cv.INTER_LINEAR)
 sys.stdout.buffer.write(memoryview(cv.cvtColor(a,cv.COLOR_BGR2RGBA)))
