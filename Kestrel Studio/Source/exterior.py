"""Develop the production exterior directly from the archived film stage."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from weatherkit import *
import optics,extra
version,steps=sys.argv[sys.argv.index('--')+1:]
s.frame_set(60);s.name='Kestrel 07  |  South approach'
tune(s);s.render.resolution_x=4096;s.cycles.volume_bounces=2;s.cycles.max_bounces=9;s.cycles.transmission_bounces=8
s.cycles.adaptive_threshold=.016;s.cycles.samples=320
s.render.filepath='//Output/Approach/'
optics.gpu(s)
for im in D.images:
 if im.source!='FILE' or im.packed_file or not im.filepath:continue
 f=Path(b.path.abspath(im.filepath)).resolve()
 if home/'Media' in f.parents:continue
 dst=home/'Media/Facility'/f.name
 if not dst.exists():
  dst=home/'Media/Exterior'/f.name
  if not dst.exists():dst.parent.mkdir(exist_ok=True,parents=True);shutil.copy2(f,dst)
 im.filepath=str(dst)
groups={'01   |   Camera track':('Unit A',),'02   |   Downpour and atmosphere':('Marine','Wind','Cooling','Rain','Return air','Mountain','High cloud','Cloud break'),'03   |   Landscape':('Douglas','Sword','Watershed'),'04   |   Reception and portico':('Intake','Cantilever','Canopy','West lounge','Crew bag','Insert · form','Insert · screen','Insert · terminal','Insert · keypad','Insert · keyboard','Insert · monitor','Insert · keys'),'05   |   South elevation':('South','Plant access','Shielded','Plant approach','Filter','East plant'),'06   |   Chillers and radio':('Mechanical deck','Roof fan','Repeater'),'07   |   Power yard':('Primary feed','Oil circulation','Switchyard','Insert · dial'),'08   |   Service crew':('Service fleet','Maintenance','Portable','Load space','Roadside'),'09   |   Access and paving':('Apron','Service entrance','Gate apron','Service yard','Intercom','Interlock','Lot'),'10   |   Instruments and printed inserts':('',)}
F={k:col(k) for k in groups}
for o in list(s.objects):
 k=next(k for k,match in groups.items() if o.name.startswith(match));move(F[k],o)
multi=col('11   |   Envelope and plant')
if os.getenv('K_STAGE'):
 import registration
 registration.intake()
if 'N' in steps:
 import envelope
 envelope.build(multi)
if 'R' in steps:
 import roof,yardwork
 roof.build(multi);yardwork.build(multi)
if 'G' in steps:
 import entry
 entry.build(col('12   |   Curtain wall and instrumentation'))
if 'L' in steps:
 import landscape
 landscape.build(col('13   |   Outbound and watershed'))
if 'I' in steps:
 import nightdesk
 nightdesk.build(col('14   |   Night desk'))
if 'V' in steps:
 import transport
 transport.build(col('16   |   Transport'))
if 'Q' in steps:
 import weather_qc
 weather_qc.build(steps)
if 'Z' in steps:
 import seamwork
 seamwork.build()
 if not os.getenv('K_STAGE'):extra.probe_drives()
if 'W' in steps:
 import stormwear
 stormwear.stand(col('14.2   |   Canes and luggage'))
if 'U' in steps:
 import spinner
 spinner.equip(col('14.3   |   Checked bag'))
if 'T' in steps:
 import parasol,daybook
 parasol.rail(D.collections['14.2   |   Canes and luggage'])
 daybook.build(col('14.4   |   Reading table'))
if 'Y' in steps:
 import timetable
 timetable.build(col('14.5   |   West information board'))
b.context.view_layer.update();fit_types()
extra.add(optics.shots)
cc=col('15   |   Survey lenses')
for name,(f,*info) in optics.shots.items():
 if os.getenv('K_STAGE') or not name.startswith(('E','R','S')) or not info:continue
 camera(cc,name,*info)
for o in s.objects:
 if o.type in ['CAMERA','LIGHT'] and o!=s.camera:o.hide_set(True)
s['edition']=version;s['original_camera']='Unit A';s['time']='02.16 / showers';s.frame_set(60)
view_setup(s,(.31,3.45,5.51),(-.233,.965,.08),39)
save(home/'02 Stages'/('Approach '+version+'.blend'))
