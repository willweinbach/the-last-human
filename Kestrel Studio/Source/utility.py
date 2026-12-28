"""Fabrication at the sheltered entry and roof inspection ways."""
from weatherkit import *
def roof(c):
 for o in [q for q in s.objects if q.name.startswith('Make-up air   /   ') and q.type=='EMPTY']:
  num=o.name.split()[-1].split('.')[0]
  for side in sides:
   # Machine local y runs along each service bank. Both doors share one hood.
   p=link(c,'AHU '+num+'  /  '+('E' if side>0 else 'W'),None,(side*1.65,0,0),side*pi/2,o)
   a=Batch();v=Batch()
   for j in sides:
    a.plate(.461*j,-.035,2.646,.083,.057,.103,iron,.009,.0024)
    a.plate(.461*j,-.164,2.663,.053,.232,.042,inox,.005,.0014)
    a.plate(.461*j,-.268,2.622,.033,.057,.105,iron,.004,.0017)
    v.screw(.461*j,-.064,2.618,.0099,tin,shadow,washer=True)
    v.cyl(.449*j,-.262,2.601,.014,.074,tin,'x',24,.003)
   a.plate(0,-.266,2.594,.846,.129,.084,coat,.009,.0029,5,'z')
   a.plate(0,-.268,2.63,.869,.169,.018,metal,.008,.0027,5,'z')
   a.plate(0,-.267,2.554,.837,.124,.015,gasket,.005,.0012,4,'z')
   a.plate(0,-.266,2.546,.802,.094,.021,W('iceCell'),.009,.0032,4,'z')
   for k in range(4):
    a.box((k-1.5)*.21,-.267,2.533,.006,.105,.009,metal)
   plates(c,p,'Air handler   /   service rail',[('Adjustable hood, gasket and badge',a,.0008),('Side screws',v,0)])
   loom(c,'Air handler   /   screened tail',[bez((.341,-.015,2.644),(.341,-.121,2.671),(.281,-.132,2.621),(.281,-.219,2.596),17)],wire,.0067,parent=p)
   practical(c,p,'Air handler   /   service light',(0,-.269,2.519),(0,-.043,1.318),.0+19.5,(.759,.865,1),.775,.084,125)
def desk(c):
 # Under-ledge grommet. The three leads through the upper counter terminate here.
 root=pack(c,'South   /   utility desk',(0,3.34,.952),0)
 a=Batch();v=Batch()
 a.plate(0,-.286,.052,.182,.059,.105,key,.009,.0025)
 a.plate(0,-.316,.048,.169,.006,.079,iron,.006,.001)
 for sd in sides:v.screw(sd*.071,-.31891,.077,.0041,al,iron)
 for k in [-1,0,1]:
  a.cyl(k*.044,-.29,.107,.013,.012,iron,'z',24,.0016)
  a.cyl(k*.044,-.29,.114,.0091,.007,rub,'z',20,.0011)
  a.cyl(k*.044,-.29,.117,.0073,.005,rub,'z',22,.0007)
  v.box(k*.044,-.3196,.031,.022,.003,.009,wire)
  v.box(k*.044,-.3213,.031,.016,.0008,.005,ink)
  v.box(k*.044,-.3218,.032,.012,.0004,.0018,al)
 a.plate(-.231,-.224,.024,.139,.041,.048,lap,.004,.00081)
 a.plate(-.231,-.245,.024,.128,.002,.037,iron,.003,.00071)
 a.box(-.222,-.246,.013,.019,.012,.011,wire)
 for sd in sides:v.screw(-.23+sd*.046,-.246,.024,.0037,al,iron)
 # Connect the low keyboard cord to the mini PC on the inside wall of the knee space.
 px=-.509-.02*0
 q=Vector((.175,-.812,0))+axis(-.063)@Vector((-.537,.293,.011))
 target=Vector((-.509,-.542,0))+axis(-.02)@Vector((.095,.044,.015))
 loom(c,'Keyboard   /   upward sweep',[bez(tuple(q+Vector((.00073,0,0))),tuple(q+Vector((-.032,-.005,.003))),tuple(target+Vector((.034,-.021,.004))),tuple(target),15)],wire,.00292,parent=root)
 a.plate(target.x+.004,target.y,target.z,.028,.016,.009,rub,.002,.00069,3,'x')
 v.box(target.x+.02,target.y-.002,target.z,.008,.009,.006,wire)
 # Four pads under the case take up the original 3 mm gap.
 for x in sides:
  for y in sides:
   d=axis(-.02)@Vector((x*.068,y*.071,0))
   a.cyl(-.509+d.x,-.542+d.y,.00154,.009,.00321,rub,'z',24,.00041)
 # Stiffeners on the underside of the long desk, plus back stays onto the under-counter wall.
 for sd in sides:
  for k in range(3):
   x=sd*(.412+.607*k)
   v.plate(x,-.209,-.184,.055,.048,.238,lap,.008,.002)
   a.box(x,-.546,-.083,.044,.669,.038,cold)
   a.rod((x,-.231,-.271),(x,-.775,-.098),.014,inox,16,.003)
   for j in range(2):v.screw(x,-.2331,-.13-j*.083,.0073,al,iron,phase=j*.42)
 a.box(0,-.951,-.085,3.935,.048,.042,iron)
 a.box(0,-.953,-.111,3.896,.041,.01,key)
 a.box(0,-.953,-.116,3.874,.023,.005,lampShade())
 for j in (-1,1):
  practical(c,root,'South   /   under-desk line',(j*.969,-.953,-.124),(j*.969,-.752,-.701),1.39,(1.,.734,.484),1.91,.022)
 plates(c,root,'Counter',[('Glands and stiffeners',a,.00086),('Connectors and wall shoes',v,0)])
def lampShade():
 return mat('14  |  Low level guide',(.751,.632,.427),.427,.016,.17,.68,stock='frost',span=.146,bump=.000025)
