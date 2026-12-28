"""Find real surface depths and owners under a proof lens."""
from pathlib import Path
import bpy,sys
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).parent))
import optics,extra
extra.add(optics.shots)
s=bpy.context.scene;dep=bpy.context.evaluated_depsgraph_get()
for key in sys.argv[sys.argv.index('--')+1:]:
 name=optics.named(key)
 o=optics.place(s,name,s.objects.get(name));bpy.context.view_layer.update()
 print(name)
 base=o.matrix_world.translation
 for h in [-.28,0,.28]:
  row=[]
  for u in [-.82,-.42,0,.42,.82]:
   direct=o.matrix_world.to_3x3()@Vector((u*18.,h*18.,-o.data.lens))
   hit,p,n,i,id,m=s.ray_cast(dep,base,direct.normalized(),distance=500.)
   if hit:
    obj=(id.name[:19]+str(i))
    q=tuple(round(x,3) for x in ((p.y+1.194,235.1-p.x,p.z+1.314) if key.startswith('B') else p))
    row.append((obj,q))
   else:row.append(None)
  print(row)
