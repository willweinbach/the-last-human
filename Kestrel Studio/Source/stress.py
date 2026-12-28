"""Temporary proof conditions. Never saved into the deliverable."""
import bpy
from math import radians
from mathutils import Vector
def apply(s,kind):
 if 'floatglass' in kind:
  for mat in bpy.data.materials:
   if mat.name!='Window   /   glass':continue
   for n in mat.node_tree.nodes:
    if n.type=='BSDF_PRINCIPLED':n.inputs['Roughness'].default_value=.009
    if n.type=='BUMP':
     n.inputs['Strength'].default_value=.031
     n.inputs['Distance'].default_value=.000012
 if 'march' in kind:
  s.cycles.volume_biased=True;s.cycles.volume_step_rate=.514
 if 'rgb' in kind:s.cycles.denoising_input_passes='RGB'
 if 'unfiltered' in kind:s.cycles.use_denoising=False
 if 'dry' in kind:
  for o in s.objects:
   if o.name.startswith(('Wind driven','Rain in light','Rain · reflected')):o.hide_render=True
 if 'nofog' in kind:
  for o in s.objects:
   if o.name.startswith('Marine layer'):o.hide_render=True
 if 'noair' in kind:
  for o in s.objects:
   if o.name.startswith(('Moon   /   broken cloud','Marine layer','Wind driven','Rain in light','Cooling · drift','Return air')):o.hide_render=True
 if 'optical' in kind:
  m=next(k for k in bpy.data.materials if 'Sheltered low-iron' in k.name)
  p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
  for channel in ['Roughness','Normal','Coat Normal','Base Color']:
   for i in list(p.inputs[channel].links):m.node_tree.links.remove(i)
  p.inputs['Roughness'].default_value=.001
  p.inputs['Base Color'].default_value=(.969,.982,.974,1)
 if 'day' in kind:
  t=s.world.node_tree
  for n in [q for q in t.nodes if q.type=='BACKGROUND']:
   for ln in list(n.inputs[0].links):t.links.remove(ln)
   n.inputs[0].default_value=(.436,.619,.83,1);n.inputs[1].default_value=1.51
  d=bpy.data.lights.new('Temporary north light','SUN');d.energy=2.784;d.angle=radians(11.5);d.color=(1.,.913,.773)
  ob=bpy.data.objects.new('QC only   /   sun',d);s.collection.objects.link(ob)
  ob.rotation_euler=Vector((-.643,.893,-.929) if 'reverse' in kind else (.332,-.916,-.741)).to_track_quat('-Z','Y').to_euler()
  for o in s.objects:
   if o.name.startswith(('Moon   /   broken cloud','Marine layer','Wind driven','Rain in light','Cooling · drift','Return air')):o.hide_render=True
  s.view_settings.exposure=-.297;s.view_settings.look='AgX - Medium High Contrast'
 if 'rake' in kind:
  for j,(p,q) in enumerate([((.334,-3.123,1.711),(1.192,2.311,2.132)),((.112,14.519,1.549),(-1.35,11.264,1.918)),((240.821,-1.317,-.36),(240,-.22,.102)),((40,1.827,1.973),(40,0,.083))]):
   d=bpy.data.lights.new('Temporary cross light','AREA');d.energy=[54,51,18,22][j];d.shape='RECTANGLE';d.size=[.28,.41,.17,.309][j];d.size_y=[1.38,1.72,.712,.708][j];d.color=(1,.874,.784)
   ob=bpy.data.objects.new('QC only   /   rake',d);s.collection.objects.link(ob);ob.location=p;ob.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler()
 if 'wood' in kind:
  # Temporary daylight-balanced stand lights bring out seam, bedding and needle faults under dense cover.
  s.view_settings.exposure=.793;s.view_settings.look='AgX - Base Contrast'
  for j,(p,q,w,size) in enumerate([
    ((-39.195,5.166,4.634),(-41.697,7.452,.641),326.,1.728),
    ((-39.643,8.652,3.98),(-40.641,7.739,3.236),55.,.92),
    ((-34.94,56.04,8.942),(-35.65,58.312,7.514),125.,1.416),
    ((-33.652,58.36,3.041),(-36.097,59.471,1.517),132.,1.638),
    ((-36.756,4.242,2.745),(-36.094,6.776,.318),91.,1.886),
    ((-32.145,2.071,3.383),(-35.251,3.685,.567),168.,1.33),
    ((-19.331,51.061,3.142),(-17.971,53.217,1.016),176.,2.291),
    ((-44.111,7.894,2.182),(-40.252,7.437,.804),219.,1.934)
  ]):
   d=bpy.data.lights.new('Temporary 5600 K proof','AREA');d.energy=w;d.shape='DISK';d.size=size;d.color=(1.,.955,.892)
   ob=bpy.data.objects.new('QC only   /   forest '+str(j),d);s.collection.objects.link(ob);ob.location=p;ob.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler()

 if 'glacier' in kind:
  # A separate daylight exposure for a small framed print in the records room.
  # It uses the same native mountain surface and instanced forest without the facility rain.
  t=s.world.node_tree
  sky=t.nodes.new('ShaderNodeTexSky')
  sky.sky_type='MULTIPLE_SCATTERING';sky.sun_disc=False
  sky.sun_elevation=radians(18.114);sky.sun_rotation=radians(-117.)
  sky.altitude=1317;sky.air_density=.972;sky.aerosol_density=1.486;sky.ozone_density=1.915
  for n in [q for q in t.nodes if q.type=='BACKGROUND']:
   t.links.new(sky.outputs[0],n.inputs[0]);n.inputs[1].default_value=.183
  for o in s.objects:
   if o.type=='LIGHT':o.hide_render=True
   if o.name.startswith(('Wind driven','Rain in light','Cooling · drift','Return air','Rain · reflected')):o.hide_render=True
  fog=bpy.data.materials.get('EXT · Suspended water')
  if fog:
   sc=next(n for n in fog.node_tree.nodes if n.type=='VOLUME_SCATTER')
   sc.inputs['Density'].default_value=.000753
   sc.inputs['Color'].default_value=(.812,.863,.912,1)
  s.cycles.volume_biased=True;s.cycles.volume_step_rate=.713
  sun=bpy.data.lights.new('High pass','SUN')
  sun.energy=7.386;sun.angle=radians(1.83);sun.color=(1.,.794,.571)
  ob=bpy.data.objects.new('Past summer   /   late light',sun);s.collection.objects.link(ob)
  ob.rotation_euler=Vector((.925,.418,-.357) if 'reverse' in kind else (-.923,.437,-.365)).to_track_quat('-Z','Y').to_euler()
  s.view_settings.exposure=-.218;s.view_settings.look='AgX - Medium High Contrast'

