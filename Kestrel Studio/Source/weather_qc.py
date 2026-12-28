from weatherkit import *
def build(steps):
 import continuity,checkin,merge,horizon
 horizon.limit(s)
 atmos=next(c for c in s.collection.children if c.name.startswith("02   |"))
 merge.weather_offset(link(atmos,"Intake air  /  marine boundary",None))
 continuity.shared(next(c for c in s.collection.children if c.name.startswith('11   |')))
 checkin.build(col('17   |   Reception joinery'))
 import utility
 utility.roof(col('18   |   Access fittings'))
 utility.desk(col('19   |   Under the desk'))
 import pedestals
 pedestals.build(col('20   |   Intake storage'))
