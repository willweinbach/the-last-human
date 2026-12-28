"""Final close-fitting details after the independent draw checks. Always start from v003."""
from pathlib import Path
import sys,os,bpy as b
sys.path.insert(0,str(Path(__file__).resolve().parent))
os.environ['K_REVISIT']='1'
import mill,seal_die,plant_relief,vest_fix
s=b.context.scene
assert Path(b.data.filepath).name=='Campus v003.blend' and s['campus']
before=len(s.objects),len(b.data.actions)
print('INTAKE',before,flush=True)
seal_die.apply()
print('Bindings',vest_fix.apply(),flush=True)
plant_relief.apply()
assert before==(len(s.objects),len(b.data.actions))
s['edition']='v004'
mill.save(mill.home/'02 Stages'/'Campus v004.blend',orphans=False)

