"""Bench lights and branch detailing. Local backplane is y=0, the reader is at -Y."""
from panels import *
from cardcage import mark
pearl=mat('24  |  Inspection   •   opal polycarbonate',(.648,.698,.756),.282,.034,.116,2.28,stock='frost',span=.13,bump=.000015,amp=.103,polish=.081)
profiles={'Data':(.305,.132,1.366,1.312),'EL':(.386,.125,1.462,1.682),'Break panel':(.244,.133,.278,.613)}
@lru_cache(None)
def channel(style):
 a=Batch();t=Batch();v=Batch();x,y,h,power=profiles[style]
 # Folded aluminium reflector, edge return strips and retained T-channel lens.
 for sd in sides:
  u=sd*x
  a.box(u,-y,0,.014,.028,h,cold)
  a.box(u+sd*.005,-y+.022,0,.0045,.025,h-.005,al)
  a.box(u-.007*sd,-y+.008,0,.005,.005,h-.009,al)
  a.box(u-.011*sd,-y-.013,0,.013,.004,h-.009,nick)
  a.plate(u-.008*sd,-y-.002,0,.006,.013,h-.017,pearl,.005,.0014,4,'x')
  for side in sides:
   z=(h*.5-.014)*side
   a.plate(u,-y,z,.022,.034,.023,key,.003,.001)
   a.box(u+sd*.004,-y*.5,z,.008,y-.017,.016,metal)
   a.plate(u,-.006,z,.024,.012,.039,cold,.003,.001)
   t.screw(u+sd*.001,-y-.017,z,.00428,tin,black,phase=sd*.88+side*.29)
  v.rod((u-.003*sd,-.014,h/2-.014),(u-.003*sd,-y,h/2-.014),.00261,wire)
  for k in range(3):
   z=(k-1)*h*.27
   t.screw(u,-y-.014,z,.00284,tin,black,phase=sd*1.14+k)
 return prefab(style+'   /   Channel light',(a,.00064),(t,0),(v,0))
def install(c,p,style):
 fit(c,p,channel(style));x,y,h,power=profiles[style]
 for sd in sides:
  practical(c,p,style+'   /   Shelf inspection',((x-.0124)*sd,-y-.001,0),(0,-.051,0),power,(.897,.944,1.),.008,h-.055,104)
@lru_cache(None)
def dress():
 a=Batch();t=Batch();v=Batch();f=Batch()
 for row,z in enumerate([.622,.49,-.086,-.229,-.469,-.649]):
  for sd in sides:
   # Close the stripped ends inside slotted wire duct with snap lids and locks.
   c=z+sd*.0613
   a.box(0,-.007,c,.649,.016,.0178,nick)
   for j in range(21):
    x=(j-10)*.031
    a.box(x,-.018,c+sd*.0056,.0216,.012,.0034,cold)
   a.box(0,-.024,c+sd*.0057,.651,.0038,.009,cold)
   for u in sides:t.screw(u*.317,-.026,c+sd*.0056,.0027,tin,key,phase=u*sd+row*.32)
  for group in range(4):
   for j in range(5):
    x=(group-1.5)*.157+(j-2)*.0271
    for sd in sides:
     v.rod((x,-.046,z+.044*sd),(x,-.034,z+.049333*sd),.00433,iron,10,.00055)
    # The miniature identification windows sit proud of the molded fascia.
    a.box(x,-.088,z-.0147,.0185,.0014,.0072,ivory)
    mark(f,'%s%02d'%('ABCDEF'[row],group*5+j+1),x,-.088713,z-.01472,.00354,ink)
 # Main MCB reset handles are moving objects from the footage.
 for j in range(4):
  x=.806*(.232*j-.386);z=1.545*.071
  mark(f,'CB %02d'%(j+1),x,-.038036,z-.08,.00644,ivory)
  for sd in sides:
   for k in range(3):mark(f,('L' if sd>0 else 'T')+str(k+1),x+(k-1)*.039,-.03751,z+sd*.038,.0041,key)
 return prefab('Branch   /   Trough and codes',(a,.00047),(t,0),(v,0),(f,0))
@lru_cache(None)
def tiny(style):
 a=Batch()
 for sd in sides:
  if style==0:
   for j in range(5):mark(a,'R%d'%(j+1 if sd<0 else j+6),sd*.059,-.046767,(j-2)*.079,.00296,ink)
  else:
   for j in [-1,0,1]:
    mark(a,'gG  63 A',sd*.089,-.08053,.127*j+.00054,.00432,ink)
    mark(a,'500V',sd*.089,-.080887,.127*j+.006,.00269,ivory)
 return prefab('LV   /   Ratings '+str(style),(a,0))
def build(s,reg,lights,batches,C):
 for j,it in enumerate(json.load(open(home/'Source/switchboards.json'))):
  style='Data' if j<6 else 'EL'
  p=D.objects[style+'   /   %02d'%(j+1)];c=C[it['room']]
  install(c,p,style)
  if j>=6:fit(c,p,dress())
 for j,it in enumerate(json.load(open(home/'Source/isolators.json'))):
  p=D.objects['Break panel   /   %02d'%(j+1)];c=C[it['room']]
  if j<2:install(c,p,'Break panel')
  if j<4:fit(c,p,tiny(j//2))
  elif it['width']<1:
   for o in p.children:
    if o.type!='FONT':continue
    if o.data.body.startswith('LV'):o.location.y=-.024622
    else:o.location.y=-.02391

