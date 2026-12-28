"""Independent pose controls for inspection. Never writes over the file."""
from math import radians
def configure(s,mode,name=''):
 import os
 codes=os.environ.get('K_SERVICE','E13 W13').split()
 for o in s.objects:
  if o.get('ladder_motion') and os.getenv('K_LADDER'):
   if o['ladder_motion']=='guard':o.rotation_euler.z=float(mode)*o['gate_radians']
   if o['ladder_motion']=='extension':o.location.z=(1.-float(mode))*o['lift_m']
  if o.get('riser') and o['riser'][0] in os.getenv('K_RISER',''):
   a=101*float(mode)
   o.rotation_euler.z=radians(min(94,a) if o['riser'][1]=='R' else -max(0,a-7))
  if o.get('car_side')==1:o.location.x=float(mode)*o['car_slide']
  if o.get('fire_door'):o.rotation_euler.z=radians(float(mode)*o['max_angle'])
  if o.get('ahu') and o['ahu'].replace(' ','') in os.getenv('K_AHU','01E1 01E2 01E3').split():o.rotation_euler.z=radians(float(mode)*o['travel_degrees'])
  if o.get('drawer') in os.getenv('K_DRAWER','W1 E1').split():o.location.y=-float(mode)*o['extension']
  if o.get('rack_swing') in codes:o.rotation_euler.z=radians(-o['rack_side']*o['swing_max']*float(mode))
  if o.name.startswith('PULL    |'):o.rotation_euler.x=radians(float(mode)*108)
  if o.get('travel_m'):o.location.x=o['side']*o['travel_m']*float(mode)
  if o.get('hood_span'):o.rotation_euler.y=radians(-91*float(mode))
  if o.get('hinge') and 'Opening out' in o['hinge']:o.rotation_euler.z=radians(float(mode)*92*(1 if 'Right' in o.name else -1))
