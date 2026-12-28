"""Retrieve numeric bare-earth values from the USGS 3DEP Elevation public service.
Use the raster as survey data, never as a photograph or a backdrop.
"""
from pathlib import Path
import json,math,sys,urllib.parse,subprocess,hashlib
import numpy as np
from PIL import Image
from scipy import ndimage
root=Path(__file__).resolve().parents[1]/'Work'/'Survey'
API='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
def acquire(name,lat,lon,span,n):
 root.mkdir(exist_ok=True,parents=True)
 rad=math.radians(lat)
 x=6378137*math.radians(lon);y=6378137*math.log(math.tan(.25*math.pi+rad*.5))
 dr=span*.5/math.cos(rad)
 q=dict(f='json',bbox=','.join('%.4f'%w for w in (x-dr,y-dr,x+dr,y+dr)),bboxSR=3857,imageSR=3857,format='tiff',pixelType='F32',size='%d,%d'%(n,n),interpolation='RSP_BilinearInterpolation',renderingRule='{"rasterFunction":"None"}')
 req=API+'?'+urllib.parse.urlencode(q)
 path=root/(name+'.tif')
 if not path.exists():
  meta=root/(name+'-response.json')
  def get(url,dst):
   subprocess.run(['curl','--max-time','150','--retry','2','-LfsS',url,'-o',str(dst)],check=True)
  get(req,meta)
  r=json.loads(meta.read_bytes())
  if 'href' not in r:raise RuntimeError(r)
  url=r['href'].replace('http://','https://')
  assert urllib.parse.urlparse(url).hostname.endswith('nationalmap.gov')
  get(url,path)
 a=Image.open(path)
 print(a.mode,a.size,flush=True)
 assert a.mode=='F' and a.size==(n,n)
 z=np.array(a)
 print('m',np.percentile(z,[0,2,50,90,100]),'slopes',np.percentile(np.abs(np.diff(z))*n/span,[50,90,99,100]),'1m delta',np.std(z-ndimage.gaussian_filter(z,1)))
 assert (np.isfinite(z)&(z>-200)&(z<5000)).all()
 out=np.ascontiguousarray(z[::-1])
 np.save(root/(name+'.npy'),out)
 (root/(name+'.json')).write_text(json.dumps(dict(credit='Elevation data from U.S. Geological Survey, The National Map, 3DEP.',source=API,request=req,centre=[lat,lon],approximate_m=span,n=n,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),sample_order='row 0 south'),indent=2))
if __name__=='__main__':acquire(sys.argv[1],*[float(x) for x in sys.argv[2:5]],int(sys.argv[5]))

