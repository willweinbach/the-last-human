"""Shielded walking lights seated at the hard edge of the perimeter. A hollow tenon carries the flex."""
from weatherkit import *
from cardcage import mark
from roadway import die,spun
opal=mat('14  |  Walkway   •   frosted cover',(.637,.756,.842),.321,.021,.105,2.147,stock='frost',span=.132,bump=.000021,amp=.136,polish=.064)
@lru_cache(None)
def build(lift=0.):
 a=Batch();f=Batch();t=Batch();k=Batch()
 # Grout bevel, seal and cast alloy mounting flange.
 a.plate(0,0,.161,.302,.265,.324,stoop,.023,.005,6,'z')
 a.plate(0,0,.322,.257,.217,.009,rub,.024,.002,5,'z')
 a.plate(0,0,.334,.249,.211,.019,die,.022,.003,6,'z')
 f.profile((0,0,.343),[(0,.081),(.009,.081),(.013,.078),(.013,.067),(.061,.060),(.066,.054),(.069,.049),(1.042,.049)],spun,n=36)
 for i in sides:
  for j in sides:
   u,v=.092*i,.073*j
   f.cyl(u,v,.345,.016,.004,tin,'z',24,.00083)
   f.cyl(u,v,.353,.012,.014,inox,'z',6,.0013,phase=2.316*i+.616*j)
   f.cyl(u,v,.362,.007,.006,zn,'z',24,.00061)
 # Inspection hatch and stainless retention clips.
 a.plate(0,-.047,.684,.056,.009,.213,lap,.019,.0012,6)
 a.plate(0,-.052,.684,.049,.007,.205,die,.017,.0011,6)
 for sd in sides:t.screw(0,-.0555,.684+sd*.084,.0049,tin,ink,phase=.951*sd,washer=True)
 f.profile((0,0,1.281),[(0,.051),(.005,.056),(.043,.056),(.048,.059),(.051,.059),(.052,.056),(.059,.056),(.059,.062),(.061,.065),(.19,.065),(.194,.071),(.202,.071)],die,n=40)
 t.screw(0,-.065,1.374,.009,tin,key,phase=.536,washer=True)
 t.screw(0,-.065,1.429,.009,tin,key,phase=.177,washer=True)
 a.plate(0,-.063,1.568,.307,.269,.104,die,.036,.008,8,'z')
 a.plate(0,-.064,1.617,.313,.274,.014,spun,.037,.004,8,'z')
 a.plate(0,-.063,1.508,.304,.266,.021,key,.034,.0032,6,'z')
 a.plate(0,-.064,1.487,.309,.272,.026,die,.035,.004,7,'z')
 a.plate(0,-.104,1.476,.264,.169,.009,nick,.018,.002,6,'z')
 # Recessed opal lens and four asymmetric glare vanes.
 a.plate(0,-.113,1.462,.233,.135,.023,opal,.017,.004,6,'z')
 for l in range(4):a.box(0,-.068-l*.0316,1.445,.242,.0048,.0165,cold,(-.366,0,0))
 for sd in sides:
  a.plate(sd*.132,-.119,1.462,.017,.159,.049,die,.008,.002,5,'x')
  a.plate(sd*.108,-.199,1.559,.043,.014,.064,cold,.006,.0011)
  for j in sides:t.screw(sd*.108,-.206,1.559+.019*j,.00412,tin,black,phase=sd*.914+.34*j,washer=True)
  for j in range(3):a.box(sd*.141,-.121+j*.029,1.548,.024,.012,.057,metal)
 for j in range(8):
  a.plate((j-3.5)*.029,-.068,1.628,.012,.211,.013,die,.005,.002,4,'z')
 a.plate(0,-.198,1.561,.134,.005,.041,iron,.005,.0008)
 a.plate(0,-.201,1.561,.122,.002,.032,tin,.003,.0005)
 for sd in sides:t.screw(.054*sd,-.202,1.561,.00271,inox,key,phase=.884*sd)
 mark(k,'KS-7   //   IP66',0,-.202042,1.561,.00611,ink)
 if lift:
  for part in (a,f,t,k):part.V=[(x,y,z+(lift if z>1.042 else 0.)) for x,y,z in part.V]
  # Shouldered sleeve and a pair of offset shear fasteners on the high version.
  f.profile((0,0,1.107),[(0,.051),(.005,.056),(.015,.056),(.015,.054),(.141,.054),(.141,.057),(.151,.057),(.157,.051)],die,n=36)
  for j in (0,1):t.screw(0,-.054,1.151+.061*j,.0076,tin,key,phase=.373+j*.627,washer=True)
 return [(q.make('Walkway   /   '+name),width) for name,q,width in [('Folded case',a,.00068),('Stem',f,0),('Bolting',t,0),('Etch',k,0)]]
def place(c,p,power=18.72,lift=0.):
 for q,w in build(lift):
  o=link(c,q.name,q,parent=p)
  if w:edge(o,w)
 practical(c,p,'Perimeter   /   marker',(0,-.127,1.429+lift),(0,-2.367-1.01*lift,.148),power,(.752,.866,1),.206,.086,118)

