"""Paired optical modules. Scale by reflector bowl diameter. The outer polycarbonate stays in its gasket."""
from weatherkit import *
import entry
mirror=mat('16  |  Headlamp   •   vacuum metal',(.836,.862,.872),.089,.992,.061,stock='machineSatin',span=.218,bump=.000005,amp=.017,polish=.026)
aluminized=mat('16  |  Headlamp   •   dark baffle',(.123,.142,.171),.223,.785,.17,stock='abs',span=.137,bump=.000007,amp=.04)
collimator=entry.glaze('Headlamp   •   optical crown','glass',.34,.009)
bsdf(collimator).inputs['IOR'].default_value=1.527
flute=entry.glaze('Headlamp   •   amber fluting','glass',.117,.017)
t=flute.node_tree
p=bsdf(flute)
for l in list(p.inputs['Base Color'].links):t.links.remove(l)
p.inputs['Base Color'].default_value=(1,.376,.041,1)
bead=mat('16  |  Headlamp   •   diode',(.745,.642,.318),.238,.226,.423,stock='frost',span=.028,bump=.000003,amp=.07)
def build(buckets,optics,flash,lens,loc,sign,rot):
 axis=rot@Matrix.Rotation(pi,3,'Z')
 for k,(off,hi,rad) in enumerate([(-.064*sign,.033,.092),(.093*sign,-.043,.064)]):
  # Turn a series of closed rings around the reflector, y-out.
  def spin(batch,profile,m,n=72,reed=0):
   start=len(batch.V)
   for j,(v,r) in enumerate(profile):
    for i in range(n):
     a=2*pi*i/n;b=rad*r
     batch.V.append(tuple(loc(off+b*cos(a),v+reed*(i%2),hi+b*sin(a))))
    x=start+j*n;x1=start+(j+1)%len(profile)*n
    for i in range(n):
     j1=(i+1)%n;batch.face((x+i,x1+i,x1+j1,x+j1),m,smooth=not reed)
  # Back flange, snap-fit inner bezel and chromed facets.
  buckets.cyl(*loc(off,.164,hi),rad,.013,key,'y',64,.003,rot=rot)
  spin(buckets,[(.164,.971),(.171,1),(.189,1),(.193,.985),(.195,.96),(.196,.916),(.196,.829),(.195,.819),(.191,.809),(.164,.821)],aluminized)
  spin(buckets,[(.188,.986),(.191,1.012),(.193,1.016),(.1946,1.011),(.1959,.981),(.1959,.949),(.192,.947)],mirror,92)
  spin(buckets,[(.192,.938),(.193,.934),(.197,.922),(.1995,.877),(.199,.862),(.195,.846),(.193,.839)],mirror,112,.00158)
  spin(optics,[(.185,.811),(.196,.828),(.204,.811),(.207,.772),(.207,.728),(.198,.701),(.188,.702)],mirror)
  spin(optics,[(.173,.709),(.195,.743),(.206,.707),(.208,.691),(.206,.656),(.189,.62),(.181,.6),(.173,.602)],key)
  # Ellipsoidal reflector and segmented internal rim. LED rather than an emissive headlamp.
  spin(optics,[(.165,.174),(.166,.302),(.169,.526),(.19,.673),(.203,.651),(.202,.618),(.194,.592),(.183,.502),(.178,.437),(.174,.377),(.171,.277),(.17,.171)],mirror,84)
  optics.cyl(*loc(off,.171,hi),.26*rad,.005,iron,'y',48,.001,rot=rot)
  optics.plate(*loc(off,.174,hi),.024,.0056,.017,mirror,.006,.001,n=5,rot=rot)
  for j in [-1,0,1]:optics.plate(*loc(off+j*.00639,.177,hi),.005,.0025,.0094,bead,.001,.0005,rot=rot)
  for j in range(3):
   a=pi/6+j*2*pi/3
   x=off+rad*.902*cos(a);z=hi+rad*.902*sin(a)
   optics.cyl(*loc(x,.198,z),.0059,.008,key,'y',28,.00071,rot=rot)
   optics.cyl(*loc(x,.202,z),.0043,.003,al,'y',25,.00067,rot=rot)
   optics.cyl(*loc(x,.20349,z),.00234,.00031,ink,'y',6,rot=rot)
  for j in range(20):
   a=j*pi*.1
   x=off+rad*.574*cos(a);z=hi+rad*.574*sin(a)
   buckets.plate(*loc(x,.193,z),.004,.0135,.00166,al,.00051,.0003,rot=rot@Matrix.Rotation(-a,3,'Y'))
  spin(optics,[(.189,.529),(.202,.585),(.21,.567),(.212,.525),(.213,.494),(.212,.474),(.207,.461),(.196,.465),(.192,.49)],mirror,92)
  spin(optics,[(.199,.499),(.206,.49),(.211,.465),(.211,.447),(.207,.445),(.199,.45)],aluminized)
  prof=[(.195,rad*.038),(.19565,rad*.261),(.198,rad*.459),(.2011,rad*.466),(.2073,rad*.46)]
  for j in range(1,13):
   t=pi*.5*j/12
   prof.append((.2073+.01434*sin(t),rad*(.025+.435*cos(t))))
  lens.profile(loc(off,0,hi),prof,collimator,'y',72,rot=axis)
 # Amber prismatic insert.
 x=.139*sign;z=.078
 flash.plate(*loc(x,.171,z),.072,.032,.105,aluminized,.019,.004,n=8,rot=rot)
 flash.plate(*loc(x,.188,z),.068,.009,.101,mirror,.013,.002,n=8,rot=rot)
 for i in range(6):
  for j in range(4):
   u=x+(j-1.5)*.014;w=z+(i-2.5)*.015
   flash.plate(*loc(u,.194,w),.012,.006,.013,W('hazard'),.0037,.0016,n=5,rot=rot)
   flash.plate(*loc(u,.1974,w),.0061,.002,.007,amber,.0019,.0006,rot=rot)
 lens.plate(*loc(x,.201,z),.068,.005,.099,flute,.013,.0014,n=7,rot=rot)
 for j in range(26):
  v=x+.00241*(j-12.5)
  lens.plate(*loc(v,.2037,z),.00275,.00371,.094-.011*(abs(j-12.5)/12.5)**8,flute,.0013,.00115,n=4,rot=rot)
 for j in range(9):
  z0=-.106;u=sign*(-.145+j*.022)
  buckets.plate(*loc(u,.186,z0),.0213,.021,.018,mirror,.00411,.0024,n=6,rot=rot)
  optics.plate(*loc(u,.197,z0),.013,.0037,.012,ivory,.0027,.00072,n=5,rot=rot)
  optics.plate(*loc(u,.199,z0),.0061,.0018,.005,bead,.0011,.00054,n=4,rot=rot)

