"""Check the entire triangulated valley, alone and loaded with the alpine forest."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from weatherkit import *
import landscape,optics
s.frame_set(60)
tune(s);s.name='South   /   Terrain plate'
c=col('13   |   Lower catchments')
if os.getenv('K_SURVEY_ONLY'):
 landscape.horizon.sky();landscape.field(c);landscape.drive(c)
else:landscape.build(c)
b.context.view_layer.update()
save(home/'02 Stages'/('Summit '+sys.argv[-1]+'.blend'))
