"""Run with Blender 5.3 in background from the project root. No saves."""
import bpy as b, numpy as np, json, os, sys, time, traceback, hashlib, re, csv
from mathutils import Vector
from pathlib import Path
from collections import Counter
home=Path(__file__).resolve().parents[1]; repo=home.parent
original=home/'00 Original v001'
flags=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
to=home/'01 Audit'/(flags[0] if flags else 'Original');to.mkdir(parents=True,exist_ok=True)
def v(x):return [round(float(a),7) for a in x]
def act(x):
 a=getattr(getattr(x,'animation_data',None),'action',None)
 return a.name if a else None
def data(o,attr,k=1,dt=np.float32):
 z=np.empty(len(o)*k,dt)
 o.foreach_get(attr,z)
 return z.reshape(-1,k) if k!=1 else z
def surface(m):
 if not m.node_tree:return dict(name=m.name,nodes={},flat=True)
 ns=m.node_tree.nodes;bs=next((n for n in ns if n.type=='BSDF_PRINCIPLED'),None)
 src={n.name:n.image.name if n.image else None for n in ns if n.type=='TEX_IMAGE'}
 chan={}
 if bs:
  for k in ['Base Color','Metallic','Roughness','Anisotropic','Anisotropic IOR Level','Normal','Transmission Weight','IOR','Coat Weight','Subsurface Weight','Emission Strength','Alpha']:
   if k not in bs.inputs:continue
   t=bs.inputs[k]
   chan[k]=t.links[0].from_node.name if t.is_linked else v(t.default_value) if hasattr(t.default_value,'__len__') else round(float(t.default_value),5)
 return dict(name=m.name,users=m.users,source=m.get('physical_source',''),nodes=dict(Counter(n.type for n in ns)),maps=src,channel=chan,anim=act(m.node_tree),flat=not src and not any(n.type.startswith('TEX_') or n.type=='GROUP' for n in ns),out=any(n.type=='OUTPUT_MATERIAL' and n.is_active_output and any(i.is_linked for i in n.inputs) for n in ns))
def mesh(d):
 n=len(d.vertices);f=len(d.polygons)
 pts=data(d.vertices,'co',3)
 area=data(d.polygons,'area')
 ids=data(d.polygons,'material_index',1,np.int32)
 counts=np.bincount(ids,minlength=len(d.materials))
 uvs={}
 for u in d.uv_layers:
  uv=data(u.data,'uv',2)
  uvs[u.name]=[v(uv.min(0)),v(uv.max(0)),int((~np.isfinite(uv)).sum())] if len(uv) else []
 normals=data(d.polygons,'normal',3)
 lens=np.sum(normals*normals,axis=1)
 loops=data(d.loops,'edge_index',1,np.int32)
 edges=np.bincount(loops,minlength=len(d.edges)) if len(loops) else np.zeros(len(d.edges),int)
 ix=data(d.loops,'vertex_index',1,np.int32)
 unused=n-np.count_nonzero(np.bincount(ix,minlength=n))
 return dict(name=d.name,vertices=n,edges=len(d.edges),faces=f,triangles=len(d.loops)-2*f,loose_vertices=int(unused),invalid_xyz=int((~np.isfinite(pts)).sum()),degenerate=int((area<1.e-13).sum()),surface_m2=round(float(area.sum(dtype=np.float64)),7),zero_normals=int((lens<.01).sum()),custom_normals=d.has_custom_normals,edge_boundaries=int((edges==1).sum()),loose_edges=int((edges==0).sum()),shared_over_two=int((edges>2).sum()),uv=uvs,materials=[m.name if m else None for m in d.materials],slot_faces=counts.tolist(),shape_keys=bool(d.shape_keys))
def obj(o):
 d=o.data
 z=dict(name=o.name,kind=o.type,asset=d.name if d else None,groups=[c.name for c in o.users_collection],parent=o.parent.name if o.parent else None,visible=not o.hide_render,pos=v(o.matrix_world.translation),size=v(o.dimensions),scale=v(o.scale),action=act(o),data_action=act(d),modifiers=[dict(name=m.name,type=m.type,enabled=m.show_render,**{k:getattr(m,k) for k in ['width','segments','levels','render_levels','thickness','count'] if hasattr(m,k) and isinstance(getattr(m,k),(float,int))}) for m in o.modifiers],constraints=[c.type for c in o.constraints])
 if o.type in {'MESH','FONT','CURVE','SURFACE'}:
  pts=np.array([o.matrix_world@Vector(a) for a in o.bound_box]);z.update(bounds=[v(pts.min(0)),v(pts.max(0))],slots=[a.material.name if a.material else None for a in o.material_slots])
 if o.type=='LIGHT':z.update(type=d.type,watts=d.energy,rgb=v(d.color),shadow=d.use_shadow,shape=getattr(d,'shape',None),radius=getattr(d,'shadow_soft_size',None),width=getattr(d,'size',None),height=getattr(d,'size_y',None))
 if o.type=='CAMERA':z.update(lens=d.lens,sensor=d.sensor_width,dof=d.dof.use_dof,clipping=[d.clip_start,d.clip_end],camera_type=d.type)
 if o.type=='CURVE':z.update(radius=d.bevel_depth,paths=len(d.splines),points=sum(len(p.points)+len(p.bezier_points) for p in d.splines),resolution=d.bevel_resolution,caps=d.use_fill_caps)
 if o.type=='FONT':z.update(text=d.body,font=d.font.name,extrude=d.extrude)
 return z
def pathcheck(i,src):
 path=i.filepath
 a=Path(path[2:]) if path.startswith('//') else Path(path)
 if path.startswith('//'):a=src.parent/a
 packed=bool(getattr(i,'packed_file',None) or getattr(i,'packed_files',None))
 source=getattr(i,'source',type(i).__name__)
 exists=packed or not path or source in ['GENERATED','VIEWER'] or a.is_file()
 return dict(name=i.name,path=path,source=source,packed=packed,exists=exists,users=getattr(i,'users',1),space=getattr(getattr(i,'colorspace_settings',None),'name',None))
def checksum(a):
 h=hashlib.sha256();keys=0
 for layer in a.layers:
  for strip in layer.strips:
   for bag in strip.channelbags:
    for fc in bag.fcurves:
     h.update(str((fc.data_path,fc.array_index)).encode());h.update(data(fc.keyframe_points,'co',2).tobytes());keys+=len(fc.keyframe_points)
 return [a.name,keys,h.hexdigest()]
def read(file,src):
 b.ops.wm.open_mainfile(filepath=str(file),load_ui=False,use_scripts=False)
 D=b.data;s=b.context.scene
 measured=None
 if flags and flags[0]=='Delivery':
  measured={}
  for sc in D.scenes:
   if b.context.window and b.context.scene!=sc:b.context.window.scene=sc
   sc.frame_set(sc.frame_current)
   b.context.view_layer.update()
   for ob in sc.objects:
    rec=obj(ob);rec.update(scene=sc.name,frame=sc.frame_current)
    measured[ob.name]=rec
   print('MEASURED',sc.name,sc.frame_current,len(sc.objects),flush=True)
  if b.context.window and b.context.scene!=s:b.context.window.scene=s
  assert len(measured)==len(D.objects)
 dep=[pathcheck(i,src) for cat in (D.images,D.libraries,D.sounds,D.movieclips,D.fonts,D.volumes,D.cache_files) for i in cat if i.name!='Bfont Regular' and getattr(i,'filepath','')!='<builtin>']
 for sc in D.scenes:
  if sc.sequence_editor:
   for a in sc.sequence_editor.strips_all:
    if a.type=='MOVIE':dep.append(pathcheck(a,src))
 return dict(source=str(src.relative_to(repo)),version=list(D.version),scene=s.name,scenes=[dict(name=sc.name,frames=[sc.frame_start,sc.frame_end,sc.frame_current],camera=sc.camera.name if sc.camera else None,cuts=[[m.name,m.frame] for m in sc.timeline_markers],world=sc.world.name if sc.world else None) for sc in D.scenes],engine=s.render.engine,settings=[s.render.resolution_x,s.render.resolution_y,s.cycles.samples,s.cycles.max_bounces,s.cycles.diffuse_bounces,s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure],collections={c.name:dict(children=[a.name for a in c.children],count=len(c.objects),hidden=c.hide_render) for c in D.collections},objects=[measured[o.name] if measured is not None else obj(o) for o in D.objects],meshes=[mesh(d) for d in D.meshes],materials=[surface(m) for m in D.materials],textures=[(t.name,t.type) for t in D.textures],dependencies=dep,actions=[checksum(a) for a in D.actions],worlds={w.name:dict(Counter(n.type for n in w.node_tree.nodes)) if w.node_tree else [] for w in D.worlds})
def main():
 entries=json.loads((original/'manifest.json').read_text())['files'] if not flags else [dict(path=str(Path(i).resolve().relative_to(repo)),sha256=str(i)) for i in flags[1:]]
 order={'Intro/Kestrel.blend':0,'Cinema/Kestrel Exterior.blend':1,'Cinema/work/stages/takeover.blend':2}
 results=[];found={};fail=[]
 for e in sorted(entries,key=lambda e:order.get(e['path'],9)):
  src=repo/e['path'];f=original/e['path'] if not flags else src
  key=e['sha256'];fn=to/(e['path'].replace('/','__')+'.json')
  if key in found:
   results.append(dict(found[key],source=e['path'],duplicate=found[key]['source']));continue
  try:
   if fn.exists() and not flags:r=json.loads(fn.read_text())
   else:
    r=read(f,src);fn.write_text(json.dumps(r,ensure_ascii=False,default=str))
   m=r['meshes']
   z=dict(source=e['path'],record=fn.name,objects=len(r['objects']),meshes=len(m),triangles=sum(a['triangles'] for a in m),materials=len(r['materials']),flat=sum(o['flat'] for o in r['materials']),dependencies=len(r['dependencies']),missing=sum(not a['exists'] for a in r['dependencies']),actions=len(r['actions']),types=dict(Counter(o['kind'] for o in r['objects'])))
   print('AUDIT',z,flush=True);results.append(z);found[key]=z
  except Exception as err:
   traceback.print_exc();fail.append([e['path'],repr(err)])
  (to/'index.json').write_text(json.dumps(dict(assets=results,failed=fail),indent=1))
 (to/'index.json').write_text(json.dumps(dict(assets=results,failed=fail),indent=1))
 if fail:raise RuntimeError(fail)
if __name__=='__main__': main()
