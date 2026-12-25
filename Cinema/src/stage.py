import bpy as bpy, numpy as np
from pathlib import Path
import os,time,math,random,sys
from math import pi,sin,cos,sqrt,radians
from mathutils import Vector,Matrix,Quaternion,Euler
b=bpy
def start(label,size=1200,samples=12,clear=True):
 global s,view
 b.ops.wm.read_factory_settings(use_empty=True)
 s=b.context.scene;s.name=label
 s.render.engine='CYCLES'
 s.render.fps=24;s.frame_start=1;s.frame_end=144
 s.render.resolution_x=size;s.render.resolution_y=int(size*9//20)
 s.render.resolution_percentage=100
 s.render.use_persistent_data=True;s.render.film_transparent=clear
 s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.image_settings.color_depth='8';s.render.image_settings.compression=18
 s.render.filepath='//work/frames/'
 s.render.use_motion_blur=False
 s.cycles.samples=samples;s.cycles.max_bounces=4;s.cycles.diffuse_bounces=1;s.cycles.glossy_bounces=3;s.cycles.transmission_bounces=3
 s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.035;s.cycles.adaptive_min_samples=min(samples,4)
 s.cycles.sample_clamp_indirect=2.75
 s.cycles.use_denoising=True;s.cycles.denoising_use_gpu=True
 s.cycles.denoising_prefilter='FAST';s.cycles.denoising_quality='BALANCED'
 s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0
 w=b.data.worlds.new('Studio');s.world=w
 w.node_tree.nodes.get('Background').inputs[0].default_value=(.012,.016,.024,1)
 c=b.data.cameras.new('Anamorphic   /   Large format');c.clip_start=.01;c.clip_end=1000
 view=object3('Unit A',c);s.camera=view;c.sensor_width=36
 b.context.preferences.filepaths.save_version=0
 return s
def device():
 pref=b.context.preferences.addons['cycles'].preferences
 pref.compute_device_type='METAL';pref.get_devices()
 for d in pref.devices:d.use=d.type=='METAL'
 s.cycles.device='GPU' if 'CPU' not in os.environ else 'CPU'
def object3(name,data=None,loc=(0,0,0),parent=None):
 ob=b.data.objects.new(name,data);s.collection.objects.link(ob);ob.location=loc;ob.parent=parent;return ob
def mesh(name,V,F,mat=None,loc=(0,0,0),parent=None,smooth=False):
 d=b.data.meshes.new(name)
 d.from_pydata(V if type(V)==list else list(V),[],F if type(F)==list else list(F))
 d.update()
 if mat:d.materials.append(mat)
 if smooth:d.polygons.foreach_set('use_smooth',np.ones(len(d.polygons),dtype=bool))
 o=object3(name,d,loc,parent)
 return o
def key(o,attr,frame,v):
 setattr(o,attr,v);o.keyframe_insert(data_path=attr,frame=frame)
def cam(p,t,lens,fstop=0,tilt=0,frame=1,focus=None):
 rot=((Vector(t)-Vector(p)).to_track_quat('-Z','Y')@Quaternion((0,0,1),tilt)).to_euler()
 key(view,'location',frame,p);key(view,'rotation_euler',frame,rot);key(view.data,'lens',frame,lens)
 if fstop:
  dof=view.data.dof;dof.use_dof=True;dof.aperture_fstop=fstop;dof.aperture_blades=9;dof.aperture_ratio=1.45
  key(dof,'focus_distance',frame,focus or (Vector(t)-Vector(p)).length)
def lamp(name,loc,target,color,power,w=1,h=None,roll=0):
 d=b.data.lights.new(name,'AREA');d.color=color;d.energy=power;d.shape='RECTANGLE';d.size=w;d.size_y=h or w
 o=object3(name,d,loc);o.rotation_euler=((Vector(target)-Vector(loc)).to_track_quat('-Z','Y')@Quaternion((0,0,1),roll)).to_euler()
 return o
def lit(name='Black lacquer',rgb=(.08,.09,.1),metal=.35,rough=.29,coat=0,bump=0,spec=0,emit=0):
 m=b.data.materials.new(name);m.diffuse_color=(*rgb,1)
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Metallic'].default_value=metal
 bs.inputs['Roughness'].default_value=rough;bs.inputs['Coat Weight'].default_value=coat
 if emit:
  bs.inputs['Emission Color'].default_value=(*rgb,1);bs.inputs['Emission Strength'].default_value=emit;m.cycles.emission_sampling='NONE'
 if bump or spec:
  new=m.node_tree.nodes.new;link=m.node_tree.links.new
  noise=new('ShaderNodeTexNoise');noise.location=(-810,50)
  noise.inputs['Scale'].default_value=130;noise.inputs['Detail'].default_value=5;noise.inputs['Roughness'].default_value=.62
  scratch=new('ShaderNodeBump');scratch.location=(-340,-110);scratch.inputs['Distance'].default_value=.01;scratch.inputs['Strength'].default_value=bump
  link(noise.outputs['Fac'],scratch.inputs['Height']);link(scratch.outputs['Normal'],bs.inputs['Normal'])
  if spec:
   n=new('ShaderNodeTexNoise');n.location=(-780,380);n.inputs['Scale'].default_value=8.5;n.inputs['Detail'].default_value=6.5;n.inputs['Roughness'].default_value=.77
   ramp=new('ShaderNodeMapRange');ramp.location=(-350,240);ramp.inputs[1].default_value=.27;ramp.inputs[2].default_value=.72;ramp.inputs[3].default_value=max(.05,rough-spec);ramp.inputs[4].default_value=rough+spec
   link(n.outputs['Fac'],ramp.inputs[0]);link(ramp.outputs[0],bs.inputs['Roughness'])
 return m
def curve(name,paths,m,radius=.005,parent=None,bevel=1,taper=0):
 d=b.data.curves.new(name,'CURVE');d.dimensions='3D';d.bevel_depth=radius;d.bevel_resolution=bevel;d.materials.append(m);d.use_fill_caps=True
 for path in paths:
  p=d.splines.new('POLY');p.points.add(len(path)-1)
  p.points.foreach_set('co',np.column_stack((path,np.ones(len(path),float))).astype(np.float32).ravel())
  if taper:p.points.foreach_set('radius',np.linspace(1,taper,len(path),dtype=np.float32))
 return object3(name,d,parent=parent)
def bevel(o,w,seg=2):
 m=o.modifiers.new('Edge highlight','BEVEL');m.width=w;m.segments=seg;m.harden_normals=True
def render(frame,path):
 t=time.time();s.frame_set(frame);s.render.filepath=os.path.abspath(path);b.ops.render.render(write_still=True)
 print('Time',path,frame,round(time.time()-t,2),flush=True)
def bake(path):
 s.frame_set(84);b.ops.wm.save_as_mainfile(filepath=os.path.abspath(path),compress=True)
