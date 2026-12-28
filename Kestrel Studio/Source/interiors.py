"""Nested reviews on the native all-rooms scene. No destructive edits to the audited site buffers."""
from guidance import *
import guidance,clerical,horizon
def profiles(C,lights):
 for j in (158,162,203,204):
  o=lights[j];d=o.data
  if not d.animation_data:
   d.energy*=2.947;o['calibrated_power']=d.energy
  else:
   # Keep any keyed exposure on the original channel. Use the switch on the matching ballast.
   e=d.copy();e.animation_data_clear()
   ob=link(C['staff' if j<200 else 'ops'],'Recessed task wash   /   '+str(j),e,tuple(o.location),tuple(o.rotation_euler))
   from responses import drive
   drive(e,'energy',[('ballast',o,'data.energy')],'1.84*ballast')
def build(s,reg,lights,batches,C,steps):
 if '1' in steps:
  horizon.limit(s)
  guidance.finishes()
  reception=col('01.   Visitor service',C['lobby'])
  guidance.directory(reception)
  clerical.reception(reception)
  guidance.hall(col('02.   Maintenance and identification',C['spine']),batches)
  clerical.stacks(col('05.   Index hardware',C['archive']),batches)
  profiles(C,lights)
 if '2' in steps:
  import used
  used.build(s,reg,lights,batches,C)
 if '3' in steps:
  import process
  process.build(s,reg,lights,batches,C)
