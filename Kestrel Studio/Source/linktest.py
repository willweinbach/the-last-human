"""Reproduce append metadata with a small, separate test file."""
from pathlib import Path
import bpy,os,time
D=bpy.data
path=Path(__file__).resolve().parents[1]/'Work'
dest=path/'LinkToy.blend'
scene=bpy.context.scene
scene.name='Unit 1'
bpy.ops.mesh.primitive_cube_add()
D.libraries.write(str(dest),{scene},fake_user=True)
scene.name='Unit 0'
for k in (False,True):
 print('METHOD',k,flush=True)
 with D.libraries.load(str(dest),link=k,relative=False) as (i,o):o.scenes=i.scenes[:]
 print('ATTACHED',len(D.objects),len(D.libraries),len(D.scenes),[s.name for s in D.scenes],hasattr(D.libraries,'remove'))
 for s in o.scenes:
  if s:s.use_fake_user=True
 if k:
  print('MAKE LOCAL',bpy.ops.object.make_local(type='ALL'),flush=True)
  for s in D.scenes:
   if s.library:print('SCENE NOT LOCAL',s.name)
 for lib in list(D.libraries):
  old=[(i.name,i.users) for i in D.user_map().keys() if i.library==lib]
  print("APPEND RECORD",lib.name,"linked",len(old),old[:8],flush=True)
  if not old:D.libraries.remove(lib)
 print('AFTER',len(D.objects),len(D.libraries),[s.name for s in D.scenes])
 bpy.ops.wm.read_factory_settings(use_empty=True)

