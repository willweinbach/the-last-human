"""Registered shell refinements. Build in the same local coordinates as the South Approach."""
from weatherkit import *
import continuity
def build(s,reg,lights,batches,C,steps):
 main=next(c for c in s.collection.children if c.name.startswith('09   |   Grounds'))
 root=D.objects['Survey origin   /   approach datum']
 c=continuity.shared(main)
 # New work was fabricated in metres at approach datum.
 for o in list(c.all_objects):
  if not o.parent:o.parent=root
 # Finish the EPDM of the lower roof in the same sheet as the main deck.
 m=next(x for x in D.materials if 'EPDM and wet' in x.name)
 for o in s.objects:
  if o.name.startswith('Operations   /   North wing   /   Roof'):
   for target in o.material_slots:
    if target.material==W('asphalt'):target.material=m
 # The room glass already has three-dimensional inside, outside and edge faces.
 # Replace rain on the sheltered bays only. Give exposed glazing a finer film.
 import entry
 protected=entry.glaze('Under canopy   •   clean exterior','glass',.921,.017)
 rain=D.materials['Window   /   rain']
 for n in rain.node_tree.nodes:
  if n.type=='BUMP':n.inputs['Strength'].default_value=.123;n.inputs['Distance'].default_value=.000131
  if n.type=='CLAMP' and n.label=='Bounded roughness':n.inputs[1].default_value=.015;n.inputs[2].default_value=.067
  if n.type=='MATH' and n.operation=='MULTIPLY':
   for a in n.inputs[:2]:
    if not a.is_linked and abs(a.default_value-.073)<.0001:a.default_value=.041
 for n in D.materials['Window   /   glass'].node_tree.nodes:
  if n.type=='CLAMP' and n.label=='Bounded roughness':n.inputs[1].default_value=.013;n.inputs[2].default_value=.047
 obj=batches[47];obj.data.materials.append(protected)
 for p in obj.data.polygons:
  if obj.data.materials[p.material_index]==rain and -5.66<p.center.x<7.56:
   p.material_index=len(obj.data.materials)-1
 # The west tower piers are outside. Cover their backs with the lobby's interior lining.
 t=Batch();a=Batch()
 for x,w,h in ((-10.82,1.358,3.39),(-9.401,.27,3.45),(-7.671,.303,3.45),(-5.678,.288,3.45),(-8.54,1.528,2.527)):
  z=.291+h/2
  t.box(x,.128,z,w,.023,h,cold)
  t.box(x,.144,z,w-.018,.011,h-.031,paint)
  for k in sides:t.box(x+k*(w/2-.019),.151,z,.013,.019,h-.016,al)
  t.box(x,.143,.29,w-.021,.021,.16,cold)
  for k in sides:
   for dz in sides:a.cyl(x+k*(w*.5-.044),.154,z+dz*(h*.5-.083),.004,.009,al,'y',8)
 t.emit(c,'West reception   /   insulated spandrels',bevel=.003,parent=root)
 a.emit(c,'West reception   /   cap nuts',parent=root)
 # Add a continuous deck edge at this elevated landing.
 t=Batch()
 for side in sides:
  x=16.38*side
  for y in [8.782,8.954,9.107]:
   t.box(x,y,9.145,9.324,.136,.047,zinc)
  t.box(x,8.812,9.087,9.423,.25,.124,dark)
 t.emit(c,'East and west   /   facade shadow gap',bevel=.003,parent=root)
 # Side approach door light shields. Keep a sightline around the service posts.
 for k in sides:
  y=8.637;pos=16.38*k
  box=pack(c,'Canopy   /   service '+str(k),(pos,8.656,0));box.parent=root
  bulk(c,box,0,3.014,False,37,d=.023,aim=1.27,w=.761)
  u=Batch();u.box(0,.103,3.165,.542,.236,.316,metal)
  u.box(0,.013,3.266,.118,.107,.547,zinc)
  u.emit(c,'Service   /   cast bracket',bevel=.006,parent=box)
  warning(c,box,2.042,-.097,1.657,'SOUTH    /    '+('B' if k>0 else 'A'),fs=.093,w=.599,h=.156)
  u=Batch();u.box(2.042,.079,1.654,.481,.353,.126,dark);u.emit(c,'Service   /   bracket',bevel=.004,parent=box)
def trim(contact):
 pass
