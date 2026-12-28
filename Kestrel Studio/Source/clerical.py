"""Small-scale paper, reel, seal and identity props."""
from guidance import *
paperstock=mat('22  |  Uncoated letter stock',(.731,.709,.602),.717,.001,.012,stock='paper',span=.229,bump=.000071,amp=.109,variation=.041)
olive=mat('22  |  Canvas folder',(.133,.206,.149),.639,.01,.037,stock='archiveBox',span=.297,bump=.000116,amp=.186,variation=.119)
wipe=mat('22  |  Carbon transfer',(.118,.156,.17),.592,stock='pigment',span=.109,bump=.000019)
cord=mat('22  |  Access braid',(.095,.162,.173),.779,stock='wristStrap',span=.048,bump=.000091,amp=.344)
bsdf(cord).inputs['Sheen Weight'].default_value=.156
def line(c,p,body,u,v,z,h,m=wipe,k=1,**kw):
 return lettering(c,body,(u,v,z),h,m,k,rot=(0,0,0),parent=p,thick=.000028,**kw)
def sharpie(c,base,x,y,z,angle):
 node=link(c,'Retractable pen',(None),(x,y,z+.0055),angle,base)
 t=Batch()
 t.profile((0,0,0),[(-.071,.00041),(-.068,.0007),(-.067,.00166),(-.053,.0046),(-.051,.0051),(-.048,.0052),(-.0475,.0055,wire),(-.021,.0055,wire),(-.020,.0049),(-.019,.0052),(-.018,.0054,fern),(.046,.0054,fern),(.047,.0053),(.0474,.0047),(.049,.0047),(.05,.0054),(.061,.0054),(.062,.005),(.062,.003),(.067,.003),(.068,.0027)],tin,'x',32)
 for j in range(11):t.cyl(-.044+.0019*j,0,0,.00555,.00051,iron,'x',32)
 t.plate(.042,.0001,.00734,.039,.0044,.00074,al,.0018,.00029,3,'z')
 t.cyl(.058,0,.006,.0018,.0029,tin,'z',20,.0002)
 t.cyl(.026,0,.00656,.0014,.0013,tin,'z',20,.0002)
 t.emit(c,'Refill   /   nitrile, push cap and pocket clip',parent=node)
def pad(c,p,angle,body='KEY   REGISTER',number='07',colour=olive):
 root=pack(c,body+'   /   '+number,p,angle)
 a=Batch();v=Batch()
 a.plate(0,0,.0013,.184,.228,.0026,colour,.005,.00048,4,'z')
 for i in range(10):
  a.plate(.00032*cos(i*2.23),.00063*sin(i*6.943),.0027+i*.0002,.168,.216,.0002,paperstock,.0016,.000061,2,'z')
 for j in range(4):
  y=.103-.003*j
  a.box(0,y,.00482,.166,.00043,.00014,ink)
 for side in sides:a.cyl(.069*side,.094,.0058,.004,.003,tin,'z',28,.00049)
 a.plate(0,.106,.0059,.174,.017,.0033,iron,.002,.0003,3,'z')
 a.plate(0,.106,.0074,.058,.016,.0014,tin,.001,.00031,3,'z')
 for j in range(13):
  y=.051-j*.01
  v.box(.001,y,.00477,.151,.00021,.00011,wipe)
  if j>0:line(c,root,'%02d'%j,-.067,y+.005,.00475,.0041,wipe)
 for u in [-.058,-.026,.041]:v.box(u,-.0088,.00477,.00024,.121,.00011,wipe)
 v.box(-.064,.066,.00483,.02,.017,.00023,fern)
 line(c,root,body,.011,.07,.00475,.0097,ink,0,width=.127,spacing=1.191)
 line(c,root,number,-.064,.066,.00498,.009,ivory)
 line(c,root,'FACILITIES   /   SITE 07      •      INTAKE',.011,.059,.00475,.0038,wipe,width=.127)
 line(c,root,'K–07    /    RECEPTION      •      RETURN HARD COPY TO SHIFT LEAD',0,-.097,.00475,.00396,wipe,width=.148)
 line(c,root,'01. 39',-.042,.046,.00479,.0051,ink)
 line(c,root,'02. 04',-.042,.036,.00479,.0051,ink)
 for j,h in enumerate(('EAST  /  17','RECEIVING')):line(c,root,h,.007,.046-.01*j,.00479,.0051,ink)
 from stockmark import stamp
 stamp(v,'K'+number,-.05176,-.085,.0046,.029,.006,ink,'+z')
 a.emit(c,'Night log   /   bound stack',parent=root);v.emit(c,'Offset lithography',parent=root)
 sharpie(c,root,.022,-.015,.00487,-1.198)
def visitor(c,p,ang,num):
 root=pack(c,'Clip pass   /   '+num,p,ang)
 a=Batch();v=Batch()
 a.plate(0,0,.00106,.064,.099,.00212,iron,.005,.00078,5,'z')
 a.plate(0,-.002,.0024,.059,.09,.0009,ivory,.003,.00022,4,'z')
 a.plate(0,.032,.00294,.055,.017,.00022,fern,.001,.000061,3,'z')
 line(c,root,'KESTREL',0,.032,.003065,.0077,ivory,0,spacing=1.14)
 line(c,root,'VISITOR',0,.015,.00288,.0091,ink,0,spacing=1.13)
 line(c,root,num,0,-.005,.00288,.0214,ink,1,spacing=.996)
 line(c,root,'SITE   /   07',0,-.021,.00288,.0044,ink)
 from stockmark import stamp
 stamp(v,num,0,-.035,.00285,.051,.011,ink,'+z')
 a.plate(0,.055,.00191,.014,.024,.0008,rub,.0025,.00026,3,'z')
 a.cyl(0,.046,.003,.0032,.0017,al,'z',22,.00041)
 a.cyl(0,.046,.0038,.0013,.00078,lap,'z',18)
 a.cyl(0,.066,.0036,.002,.02,inox,'x',18,.0003)
 a.plate(0,.079,.00196,.015,.034,.00127,tin,.002,.00037,3,'z')
 a.plate(0,.082,.00627,.014,.026,.00129,al,.003,.00039,3,'z',rot=Euler((-.203,0,0)).to_matrix())
 for i in sides:a.box(i*.0054,.07,.00442,.0028,.009,.0057,tin)
 for i in range(8):a.box(-.005+i*.00143,.092,.00339,.00043,.004,.0018,iron)
 a.emit(c,'Visitor   /   PVC sleeve, flap and spring tab',parent=root)
 v.emit(c,'Foil embossed code',parent=root)
def reception(c):
 pad(c,(.045,-19.652,.772),-.111)
 visitor(c,(-.182,-19.719,.772),.182,'038')
 visitor(c,(-.273,-19.687,.772),-.062,'039')
 # Returned fob and fabric loop. A varying camber and loose twists change the contact patch.
 root=pack(c,'Custodian   /   belt tag',(.358,-19.714,.772),-.218)
 a=Batch()
 a.plate(0,.002,.0031,.042,.069,.0062,iron,.009,.0013,5,'z')
 a.plate(0,.002,.0063,.038,.065,.0021,key,.007,.00057,5,'z')
 a.plate(0,-.005,.0073,.03,.044,.0011,fern,.006,.00038,5,'z')
 line(c,root,'07',0,-.005,.00786,.0147,ivory)
 a.plate(0,.035,.0041,.021,.009,.0054,tin,.002,.0007,4,'z')
 a.cyl(0,.038,.005,.0022,.024,al,'x',18,.0002)
 a.emit(c,'Keycard   /   transponder',parent=root)
 v=Batch();N=93
 for i in range(N+1):
  t=i/N;phase=2*pi*t
  u=.048*sin(phase)-.022*sin(phase*.5)**2+.009*(.5-t)
  y=.038+.143*sin(phase*.5)+.01*sin(phase)**2
  height=.00067+.0037*(.5+.5*cos(phase*2.6))+.003*(.5+.5*cos(phase))**9
  tangent=Vector((.048*2*pi*cos(phase)-.022*pi*sin(phase)-.009,.143*pi*cos(phase*.5)+.02*pi*sin(2*phase),0)).normalized()
  # Angle bounded by the portion of the woven strap that would touch the desk.
  theta=.63*sin(phase*2.35)*min(1,(height-.00054)/.004)
  perp=Vector((-tangent.y*cos(theta),tangent.x*cos(theta),sin(theta)));up=tangent.cross(perp)
  base=len(v.V)
  for h,j in [(-1,-1),(1,-1),(1,1),(-1,1)]:v.V.append(tuple(Vector((u,y,height))+perp*(.0046*h)+up*(j*.00048)))
  if not i:v.face((3,2,1,0),cord)
  if i:
   for j in range(4):
    k=(j+1)%4
    v.face((base-4+j,base-4+k,base+k,base+j),cord if j%2==0 else wire,smooth=True)
  if i==N:v.face(tuple(range(base,base+4)),cord)
 v.emit(c,'Access   /   woven loop',parent=root)
def stacks(c,batches):
 for index in range(10):
  # Folder rack face at depth/2 + .04154, outside the fold in the faceplate.
  y=6.6+[-4.186,-3.515,-2.844,-1.005,-.334,.337,1.008,2.847,3.518,4.189][index]
  root=pack(c,'Store   /   %02d'%(index+1),(-17.75595,y,0),pi*.5)
  a=Batch();v=Batch()
  a.plate(0,-.023,1.931,.497,.017,.182,lap,.013,.0025)
  a.plate(0,-.032,1.931,.482,.007,.173,al,.011,.0016)
  a.plate(0,-.036,1.931,.469,.004,.159,paperstock,.006,.00091)
  a.box(-.133,-.0381,1.93,.002,.0004,.128,ink)
  a.box(.041,-.0381,1.923,.302,.0004,.0018,ink)
  for j in sides:
   a.plate(.173*j,-.008,1.931,.063,.017,.157,iron,.007,.001)
   for t in sides:a.screw(.219*j,-.038,1.931+.061*t,.0046,al,iron,phase=.36*j)
  a.plate(.012,-.027,2.038,.266,.028,.008,ink,.002,.00041,3,'z')
  a.plate(.012,-.04,2.036,.244,.018,.008,amber if index==3 else fern,.002,.00045,3,'z')
  a.plate(0,-.027,1.823,.268,.03,.018,iron,.004,.00064)
  for j in sides:a.box(j*.097,-.012,1.823,.061,.026,.011,inox)
  lettering(c,'%02d'%(index+1),(-.177,-.03822,1.929),.079,ink,1,parent=root,width=.081,thick=.00046)
  lettering(c,['ACQUISITION','CALL    LOGS','FIELD    NOTES','ORIGINALS','TRANSFERS','ROUTING','CONSENT','RELEASES','OPERATIONS','INGEST'][index],(.037,-.03822,1.958),.031,ink,0,parent=root,spacing=1.129,width=.286,thick=.00047)
  lettering(c,'K–07     /     R  %03d — %03d'%(1+index*36,36+index*36),(.036,-.03822,1.889),.0185,wipe,1,parent=root,width=.276,thick=.00046)
  from stockmark import stamp
  stamp(v,'R%03d%03d'%(1+index*36,36+index*36),0,-.042,1.823,.181,.012,label)
  # Pressure sensitive serial and clamp fasteners on the painted rail.
  for j in sides:
   a.plate(j*.17,-.002,.341,.116,.0042,.035,iron,.002,.0005)
   for t in sides:a.screw(j*.17+t*.043,-.0041,.341,.0047,al,ink)
  a.emit(c,'Rail   /   card shoe and release hardware',parent=root)
  v.emit(c,'Card shoe   /   position scale',parent=root)
