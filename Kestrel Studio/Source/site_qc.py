from guidance import *
def build(s,reg,lights,batches,C,steps):
 if 'R' in steps:
  import utility
  main=next(c for c in s.collection.children if c.name.startswith('09   |   Grounds'))
  utility.roof(col('18   |   Access fittings',main))
 if 'H' in steps:
  import phones
  phones.build(s,reg,lights,batches,C)
 if 'X' in steps:
  import optical_panels
  optical_panels.build(batches)
 if 'B' in steps:
  import panels
  panels.build(s,batches,C)
 if 'F' in steps:
  import isolators
  isolators.build(s,batches,C)
 if 'D' in steps:
  import relief
  relief.build(s,batches,C)
 if 'Y' in steps:
  import bearings
  bearings.build(s,batches,C)
 if 'Z' in steps:
  import pilot
  pilot.build(s,reg,lights,batches,C)
 if 'T' in steps:
  import devicefit
  devicefit.build(s,reg,lights,batches,C)
 if 'W' in steps:
  import leftluggage
  leftluggage.secure(s,reg,lights,batches,C)
 if 'U' in steps:
  import periphery
  periphery.build(s,reg,lights,batches,C)
 if 'V' in steps:
  import glands
  glands.build(s,reg,lights,batches,C)
 if 'K' in steps:
  import panelshop
  panelshop.build(s,reg,lights,batches,C)
 if 'I' in steps:
  import receipt
  receipt.build(s,reg,lights,batches,C)
 if 'N' in steps:
  import lockerkeys
  lockerkeys.build(s,reg,lights,batches,C)
 if 'C' in steps:
  import memory_print
  memory_print.insert(batches)

