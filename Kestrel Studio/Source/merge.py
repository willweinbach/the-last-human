"""Keep the original set and camera units when appending a second self contained scene."""
from mill import *
def media(name,im,library):
 if im.packed_file or im.source not in ('FILE','SEQUENCE','MOVIE') or not im.filepath:return
 absfile=Path(b.path.abspath(im.filepath)).resolve()
 if absfile.exists() and (home/'Media') in absfile.parents:im.filepath=str(absfile);return
 path=Path(im.filepath)
 preferred=(library.parent/str(im.filepath).lstrip('/')).resolve()
 if preferred.is_file() and (home/'Media') in preferred.parents:im.filepath=str(preferred);return
 folders=['Exterior','Facility','Mill'] if name=='Approach' else ['Facility','Mill','Exterior']
 for folder in folders+['Field']:
  candidate=home/'Media'/folder/path.name
  if candidate.exists():im.filepath=str(candidate.resolve());return
 raise FileNotFoundError((im.name,im.filepath,library))
def load(filename,bookmark):
 before=set(D.images);ff=set(D.fonts)
 with D.libraries.load(str(filename),link=False,relative=False) as (f,g):
  assert len(f.scenes)==1,f.scenes
  g.scenes=f.scenes[:]
 sn=g.scenes[0]
 for im in set(D.images)-before:media(bookmark,im,filename)
 for font in set(D.fonts)-ff:
  if font.filepath and not font.packed_file and not font.filepath.startswith('<'):
   source=home/'Media'/'Mill'/Path(font.filepath).name
   if source.is_file():font.filepath=str(source)
 return sn
def collapse():
 # Reuse image memory only when the pixel interpretation also matches.
 index={};count=0
 for i in list(D.images):
  if not i.filepath or i.packed_file or i.source!='FILE':continue
  key=(str(Path(b.path.abspath(i.filepath)).resolve()),i.colorspace_settings.name,i.alpha_mode, i.use_half_precision)
  if key in index:i.user_remap(index[key]);count+=1
  else:index[key]=i
 print('Merged',count,'redundant image handles')
def weather_offset(p):
 offset=tuple(-a for a in p.location)
 for m in D.materials:
  if not m.name.startswith('EXT · droplets below'):continue
  t=m.node_tree
  for n in list(t.nodes):
   if n.type=='NEW_GEOMETRY':
    for l in list(n.outputs['Position'].links):
     k=t.nodes.new('ShaderNodeVectorMath');k.operation='ADD';k.location=(n.location.x+88,n.location.y+241);k.label='Film coordinate reference'
     k.inputs[1].default_value=offset;t.links.new(n.outputs['Position'],k.inputs[0]);t.links.new(k.outputs[0],l.to_socket)
 import airvolume
 airvolume.weather(p)
def annex(shell):
 sn=load(shell,'Approach')
 dst=col('09   |   Grounds and envelope');p=link(dst,'Survey origin   /   approach datum',None,(0,-22.2,-.18));p.empty_display_type='ARROWS';p.empty_display_size=.41
 ext=[o for o in sn.objects if o.type!='CAMERA']
 for c in list(sn.collection.children):
  if any(o.type!='CAMERA' for o in c.all_objects):dst.children.link(c)
 for o in list(sn.collection.objects):
  if o.type!='CAMERA':dst.objects.link(o)
 for o in ext:
  if not o.parent:o.parent=p
 s.world=sn.world
 weather_offset(p)
 D.scenes.remove(sn)
 b.context.view_layer.update()
 assert all(o.name in s.objects for o in ext)
 print('Added south, north and services',len(ext),'objects',s.world.name,flush=True)
 return p
