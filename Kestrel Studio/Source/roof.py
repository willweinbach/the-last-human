"""Single ply roofing, acoustic intake boxes and condenser linework."""
from weatherkit import *
H=9.151
def barrier(c):
 membrane=mat('11  |  Roof   •   EPDM and wet seams',(.082,.092,.108),.437,.011,.467,stock='rubberWear',span=4.11,bump=.000623,amp=.218,polish=.12)
 polish_layer(membrane,'roadPools',12.758,.125)
 n=bsdf(membrane);n.inputs['Coat IOR'].default_value=1.335
 n.inputs['Coat Roughness'].default_value=.225
 pavers=W('panel')
 a=Batch();t=Batch();v=Batch();m=Batch()
 for j in range(26):
  x=-20.948+(j+.5)*1.61
  a.box(x,22.596,9.142,1.609,26.854,.016,membrane)
  a.box(x+.802,22.596,9.151,.058,26.854,.005,ironwork)
  for i in range(2):
   a.box(x,17.64+7.44*i+.631*(j%3),9.151,1.56,.047,.004,membrane)
 # Cast curbs take the guardrail flanges. Leave the eastern access point open.
 for i in sides:
  xs=20.868*i
  for lo,hi in ([(16.81,20.854),(22.398,35.854)] if i>0 else [(9.513,35.854)]):
   t.box(xs,(lo+hi)/2,H+.041,.167,hi-lo,.082,metal)
   railings(v,(xs,lo),(xs,hi),H+.082)
  if i>0:
   t.box(xs,13.21,H+.008,.218,7.18,.021,metal)
   for yy in [13.877,14.285]:
    t.rod((20.975,yy,8.229),(21.698,yy,9.075),.069,metal)
    t.box(21.353,yy,9.094,.79,.146,.118,zinc)
   t.box(21.396,14.152,9.139,.653,.99,.041,dark)
   t.box(21.154,14.152,8.673,.067,1.055,.971,metal)
   for j in range(9):t.box(21.132,14.15+(j-4)*.124,9.141,1.047,.049,.086,zinc)
 t.box(0,35.854,H+.041,41.625,.167,.082,metal)
 railings(v,(-20.73,35.854),(20.73,35.854),H+.082)
 # Walk pads have a grid below the top layer for lateral drainage.
 for j in range(44):
  x=-19.565+j*.91
  for y in [21.671,33.838]:
   m.box(x,y,H+.023,.894,.899,.048,pavers)
   for k in range(4):m.box(x,y+(k-1.5)*.199,H+.047,.853,.027,.007,gasket)
 for j in range(12):
  y=22.637+j*.938
  for x in [-19.565,-6.825,5.915,19.565]:
   m.box(x,y,H+.023,.896,.922,.048,pavers)
   for k in range(4):m.box(x+(k-1.5)*.197,y,H+.047,.027,.875,.007,gasket)
 for j in range(8):
  x=-17.983+j*5.138
  for y in [20.686,34.977]:
   v.cyl(x,y,H+.009,.213,.021,ironwork,n=32,ch=.003)
   v.cyl(x,y,H+.019,.145,.005,shadow,n=32)
   for k in range(10):
    q=pi*k/10;dx=.159*cos(q);dy=.159*sin(q)
    v.rod((x+dx,y+dy,H+.02),(x+dx*.681,y+dy*.681,H+.124),.006,zinc,8)
    v.rod((x+dx*.681,y+dy*.681,H+.124),(x-dx*.681,y-dy*.681,H+.124),.006,zinc,8)
    v.rod((x-dx*.681,y-dy*.681,H+.124),(x-dx,y-dy,H+.02),.006,zinc,8)
   v.cyl(x,y,H+.129,.032,.018,zinc,n=6)
 plates(c,None,'Roof   /   north',[('Lap seams',a,.0017),('Curb',t,.004),('Edge protection',v,0),('Walk pads',m,.002)])
def intake(c,x,y,a,no):
 base=pack(c,'Make-up air   /   '+no,(x,y,H),a)
 t=Batch();v=Batch();g=Batch()
 # Raft, springs, folded flashing and half-lapped roof panels.
 for j in sides:
  xx=j*1.343
  t.box(xx,0,.065,.258,6.527,.137,dark)
  t.box(xx,0,.227,.139,6.483,.181,metal)
  for k in range(4):
   yy=(k-1.5)*1.931
   v.cyl(xx,yy,.155,.139,.098,gasket,n=16,ch=.005)
   v.cyl(xx,yy,.189,.145,.033,zinc,n=16)
   for k2 in sides:v.cyl(xx+.112*k2,yy,.216,.018,.043,ironwork,n=6)
 import airside
 airside.assembly(c,base,no)
 for k in range(5):
  yy=(k-2)*1.241
  t.box(0,yy,2.728,3.391,1.218,.139,zinc)
  t.box(0,yy+.612,2.784,3.421,.053,.111,metal)
  if k not in (0,4):continue
  for sign in sides:
   xx=sign*1.608
   t.box(xx,yy,1.509,.057,1.206,2.236,coat if k!=4 else metal)
   t.box(xx+sign*.029,yy,1.532,.026,1.144,2.154,W('panel'))
   t.box(xx+sign*.048,yy+.613,1.51,.069,.063,2.393,zinc)
   for z in [.47,2.589]:
    for u in (-.504,.504):v.cyl(sign*1.657,yy+u,z,.012,.028,ironwork,'x',8)
   if k in [0,4]:
    for j in range(14):t.box(sign*1.674,yy,1.09+j*.089,.074,.917,.038,ironwork,(0,.37*sign,0))
 for sign in sides:
  for z in (.387,2.645):t.box(sign*1.633,0,z,.11,6.369,.124,metal)
 bank(t,v,0,1.573,3.027,2.037,d=3.079)
 # Rectangular supply transition to a curb. Standing seams and stiffeners around three directions.
 t.box(0,3.728,1.454,2.403,1.423,1.412,zinc)
 t.box(0,4.849,1.08,2.403,.841,2.16,zinc)
 t.box(0,4.846,.122,2.709,1.116,.248,metal)
 for j in range(3):
  yy=3.121+j*.693
  for sign in sides:
   t.box(1.218*sign,yy,1.451,.048,.058,1.482,metal)
  for z in (.742,2.167):t.box(0,yy,z,2.489,.062,.053,metal)
 for sign in sides:
  for zz in (.354,.897,1.642):
   t.box(sign*1.204,4.845,zz,.063,.947,.066,metal)
   t.box(0,5.269,zz,2.48,.041,.054,metal)
 plates(c,base,'Recovery bank   '+no,[('Insulation',t,.005),('Mounts',v,0)])
 bulk(c,base,0,2.789,False,32,d=3.058,aim=1.763,w=.448)
 return base
def headers(c):
 a=Batch();v=Batch();m=Batch()
 for i in sides:
  y=19.595+.254*i;z=H+.464;r=.153 if i==-1 else .165
  a.cyl(-.129,y,z,r,37.45,zinc,'x',28,.008)
  for j in range(31):
   x=-18.854+j*1.251
   a.cyl(x,y,z,r+.004,.023,metal,'x',28,.002)
   if j%3==0:
    a.cyl(x,y,z,r+.033,.087,ironwork,'x',28,.005)
    for sgn in sides:
     a.box(x,y+sgn*(r+.043),z,.092,.068,.058,metal)
     a.cyl(x,y+sgn*(r+.046),z+.038,.018,.043,zinc,n=6)
    m.box(x,y,H+.142,.23,.31,.293,dark)
    m.box(x,y,H+.044,.364,.408,.097,metal)
  for xx in [-18.777,18.522]:
   a.cyl(xx,y,H+.257,r,.51,zinc,n=24,ch=.016)
   a.cyl(xx,y,H+.064,r+.069,.12,metal,n=24,ch=.009)
 import thermal
 thermal.run(c,a,m);thermal.duct(c)
 # The inspection aisle crosses the pipe rack at the gap between coolers.
 for x in (-8.673,11.434):
  for sign in sides:
   m.box(x+sign*.603,19.587,H+.79,.084,1.462,.153,dark)
   railings(v,(x+sign*.603,18.86),(x+sign*.603,20.309),H+.88,foot=False)
   for k in range(5):
    yy=19.587+sign*(.842+k*.252)
    m.box(x,yy,H+.679-k*.161,1.224,.232,.045,zinc)
    for l in sides:
     m.box(x+l*.573,yy,H+.59-k*.161,.055,.316,.183,metal,(sign*-.562,0,0))
   m.box(x,19.587+sign*.668,H+.383,1.246,.084,.772,metal)
  for k in range(31):m.box(x,19.587+(k-15)*.046,H+.852,1.238,.014,.05,zinc)
 plates(c,None,'Supply and return',[('Jacketed headers',a,0),('Footbridges',m,.003),('Handrail',v,0)])
def build(root):
 c=col('11.3   |   Roof access and rainwater',root);d=col('11.4   |   Air handlers and headers',root)
 barrier(c);headers(d)
 import foundry
 foundry.bells(d)
 for k,(x,y,ang) in enumerate([(-16.1,26.916,0),(-10.233,28.139,pi),(9.261,26.922,0),(15.624,28.379,pi)]):
  intake(d,x,y,ang,'%02d'%(k+1))
 # Slightly raised penthouse over the central risers with double hinged inspection hatches.
 a=Batch();v=Batch()
 import hatches
 hatches.run(col('11.5   |   Relief housings',root))
 for j in (-1,1):
  x=-5.993 if j<0 else 4.897;y=28.64
  a.box(x,y,H+.131,.452,.461,.267,stoop)
  v.cyl(x,y,H+1.451,.054,2.641,zinc,n=16)
  v.cyl(x,y,H+.34,.106,.167,ironwork,n=20)
  for l in sides:
   v.rod((x,y,H+2.632),(x+.411*l,y,H+2.821),.037,metal,14)
   a.box(x+.432*l,y,H+2.813,.422,.574,.12,metal,(0,.227*l,0))
   a.box(x+.416*l,y,H+2.756,.367,.521,.04,W('iceCell'),(0,.227*l,0))
   practical(c,None,'Roof access   /   work light',(x+.417*l,y,H+2.708),(x+l*2.07,y+.081,H),48,(.704,.812,1),.386,.51)
 plates(c,None,'Roof lights',[('Deck fixtures',a,.006),('Masts',v,0)])
