"""Reproduce browser survey lenses on the Blender stage with pixel-matched framing.
Run tools/scout.mjs first and use the same TAG. Optional W, ROOMS, SPP and ENGINE.
"""
from walk import *
if __name__=='__main__':
 tag=sys.argv[1]
 src=Path('../.local/scout')/(tag+'-'+os.getenv('ENGINE','chromium'))
 layout=json.loads((src/'log.json').read_text())
 tag=os.getenv('OUT',tag)
 dest=Path('work/compare')/tag
 dest.mkdir(exist_ok=True,parents=True)
 os.environ.setdefault('W',str(layout['W']))
 s=base()
 s.render.resolution_y=round(s.render.resolution_x*layout['H']/layout['W'])
 s.cycles.denoising_quality='HIGH';s.cycles.denoising_prefilter='ACCURATE'
 s.cycles.denoising_use_gpu=False
 s.cycles.adaptive_threshold=float(os.getenv('NOISE','.021'))
 obs=build(os.getenv('ROOMS','spine').split(','))
 print('Imported',len(s.objects),'objects',flush=True)
 device()
 for name in sys.argv[2:] or layout['plates']:
  c=layout['plates'][name]['camera']
  lens=18*s.render.resolution_y/s.render.resolution_x/math.tan(math.radians(c[6])*.5)
  cam(point(c[:3]),point(c[3:6]),lens,frame=1)
  render(1,str(dest/(name+'.png')))
