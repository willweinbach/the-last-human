"""Quick sector rebuild from the archive. Model under the same sun and clouds in the full pass."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from weatherkit import *
import optics,yardwork,continuity
s.frame_set(60);tune(s)
version=sys.argv[-1]
c=col('Service fittings')
yardwork.build(c)
continuity.termination(c)
b.context.view_layer.update()
save(home/'02 Stages'/('Fittings '+version+'.blend'))

