"""Build the outdoor mist as a closed volume cut around occupied and rain-sheltered space.
Space is the building survey, not a viewing position. A uniform medium avoids noisy
short raymarches through the former density mask, including on secondary rays."""
from mill import *
def weather(p):
 # Thin exterior medium under many small hard sources. Ray marching gives stable
 # first-hit transmittance on the covered walk and through the service windows.
 s.cycles.volume_biased=True
 s.cycles.volume_step_rate=.514
 o=D.objects['Marine layer · fog']
 m=D.materials['EXT · Suspended water']
 campus=abs(p.location.y)>1.
 sc=next(n for n in m.node_tree.nodes if n.type=='VOLUME_SCATTER')
 t=m.node_tree
 for n in list(t.nodes):
  if n.type not in ('VOLUME_SCATTER','OUTPUT_MATERIAL'):t.nodes.remove(n)
 sc.location=(-119,86)
 for n in t.nodes:
  if n.type=='OUTPUT_MATERIAL':n.location=(175,91)
 if hasattr(m.cycles,'homogeneous_volume'):m.cycles.homogeneous_volume=True
 m.cycles.volume_sampling='DISTANCE'
 # Keep the existing origin, density, extent and anisotropy. In particular do not
 # shift the original exterior as the Campus is moved to its survey datum.
 b.context.view_layer.update()
 M=o.matrix_local.inverted()
 co=np.asarray([v.co for v in o.data.vertices]);mn=co.min(axis=0);mx=co.max(axis=0)
 a=Batch();a.box(*((mn+mx)*.5),*(mx-mn),m)
 d=a.make('Atmosphere   /   outdoor air');o.data=d
 if o.parent:
  # Outer set is already parented at this point in the Campus assembly.
  root=o.parent
 else:root=None
 zones=[('Main building',0,22.527,42.175,27.048,9.133,0),
        ('Arrival',0,4.53,22.945,9.446,9.817,0),
        ('Sheltered entrance',0,-1.414,22.768,3.347,4.239,0),
        ('Mechanical gallery',-8.317,4.466,6.524,9.978,13.479,0),
        ('Service vehicle',-9.209,-10.477,2.012,6.227,2.487,.147)]
 if campus:zones.append(('North',0,40.594,22.978,11.127,5.197,0))
 for j,(title,x,y,w,h,top,ang) in enumerate(zones):
  # Subtractions continue below the sole plate so the medium has just one exterior shell.
  a=Batch();a.box(x,y,(top-23)*.5,w,h,top+23,m,(0,0,ang))
  a.V=[M@Vector(v) for v in a.V]
  cut=link(o.users_collection[0],'Temporary subtraction',a.make(title))
  cut.matrix_world=o.matrix_world.copy()
  mod=o.modifiers.new('Sealed   /   '+title,'BOOLEAN');mod.operation='DIFFERENCE';mod.object=cut;mod.solver='EXACT'
  b.context.view_layer.update();dep=b.context.evaluated_depsgraph_get()
  d=D.meshes.new_from_object(o.evaluated_get(dep),depsgraph=dep)
  assert len(d.vertices)>8,(title,len(d.vertices))
  o.modifiers.remove(mod);o.data=d;D.objects.remove(cut,do_unlink=True)
 o.data.name='Weather boundary   /   shelter cut'
 o.data.validate(verbose=False);o.data.update()
 o['volumes']=' | '.join(v[0] for v in zones)
 o.display_type='WIRE'
 print('Uniform air',o.name,len(o.data.vertices),len(o.data.polygons),sc.inputs['Density'].default_value)
