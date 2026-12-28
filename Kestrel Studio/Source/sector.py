from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from weatherkit import *
import envelope,servicebay
version=sys.argv[-1]
if os.getenv('K_STAGE'):envelope.reg.intake()
s.frame_set(60)
tune(s)
c=col('Service pairs')
envelope.hollow().emit(c,'Receiving   /   Returns and column lines',bevel=.004)
servicebay.build(c,not os.getenv('K_BARE'))
b.context.view_layer.update()
fit_types()
save(home/'02 Stages'/('Access '+version+'.blend'))

