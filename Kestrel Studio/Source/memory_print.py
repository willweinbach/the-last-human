"""Place a second personal print inside the existing four by six frame.
The other desk and the original image remain as brought over from the game.
"""
from mill import *
def insert(batches):
 d=batches[508].data
 key=d.materials.find('Surface   /   deskPhoto')
 assert key>=0
 # Duplicate the emulsion response only. Keep the frame, easel, glass and the existing normal input.
 old=d.materials[key];m=old.copy()
 m.name='24  |  Staff   •   print, high pass'
 path=home/'Media'/'Field'/'Summer at Kestrel.png'
 assert path.exists()
 im=D.images.load(str(path),check_existing=True);im.colorspace_settings.name='sRGB'
 chosen=[n for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and Path(n.image.filepath).name=='deskPhoto.png']
 assert len(chosen)==1
 chosen[0].image=im;chosen[0].label='Silver halide print   /   151 × 101 mm'
 d.materials[key]=m
 # Centre the recorded 151:101 window within the new negative, retaining 2.5% bleed top and bottom.
 atlas=d.uv_layers.active;w,h=im.size
 assert w>1500 and w/h>1.59
 extent=.95*(.151/.101)/(w/h)
 loops=[l for f in d.polygons if f.material_index==key for l in f.loop_indices]
 assert len(loops)==6
 for i in loops:
  u,v=atlas.data[i].uv
  assert abs(abs(u-.512)-.4)<.00033
  atlas.data[i].uv=(.5+(u-.512)*extent/.8,v)
 print('Framed original',path.name,w,h,len(loops),m.name,flush=True)

