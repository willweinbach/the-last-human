"""Flat, optically parallel faces. Preserve curved flow sights, the original UVs and the dyed returns."""
from mill import *
def build(batches):
 altered={}
 for i,o in batches.items():
  if o.get('domain')!='glass':continue
  sol=next((m for m in o.modifiers if m.type=='SOLIDIFY'),None)
  if not sol and i!=52:continue
  d=o.data
  flat=np.zeros(len(d.polygons),dtype=bool);d.polygons.foreach_set('use_smooth',flat)
  original=d.attributes.get('custom_normal')
  if original:d.attributes.remove(original)
  d.edges.foreach_set('use_edge_sharp',np.ones(len(d.edges),'?'))
  for mod in o.modifiers:
   if mod.type=='BEVEL':mod.harden_normals=False
   if mod.type=='SOLIDIFY':mod.use_quality_normals=True
  if i in [36,37] and sol:
   group=o.vertex_groups.new(name='Cabinet glass   /   six millimetres')
   for f in d.polygons:
    if f.area>.87:group.add(list(f.vertices),1.,'REPLACE')
   sol.vertex_group=group.name;sol.thickness_vertex_group=sol.thickness/.006;sol.thickness=.006
   sol.name='Vault panel   /   6 mm and instrument inset'
   for mod in o.modifiers:
    if mod.type=='BEVEL':mod.width=.000427
  d.update();altered[i]=o.name
  o['parallel_faces']=True
 bs=bsdf(D.materials['Window   /   glass'])
 if not bs.inputs['Roughness'].is_linked:bs.inputs['Roughness'].default_value=.0125
 print('Parallel panels',len(altered))
