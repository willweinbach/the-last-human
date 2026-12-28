from finishes import *
import cassettes
def build(c,old):
 lamps=col('16    Lighting  ·  live circuits',c)
 cassettes.build(c,old,lamps)
 if (home/'Source/aisle.py').exists():
  import aisle
  aisle.build(c,lamps,old)
