"""Operator stations. Millimetre-scale formed parts, hand-off records and the shift ink stamp."""
from clerical import *
padink=mat('23  |  Violet duplicating ink',(.073,.038,.12),.587,stock='pigment',span=.162,bump=.000016)
teak=mat('23  |  Lacquered maple handle',(.229,.092,.029),.315,.02,.36,stock='wood',span=.172,bump=.000058,variation=.17,amp=.25)
sleeve=mat('23  |  Pocket kraft',(.458,.291,.137),.681,stock='archiveBox',span=.297,bump=.000114,amp=.209,variation=.093)
def settle():
 o=next(o for o in s.objects if o.name.startswith('Access   /   woven loop'))
 v=o.data.vertices;N=len(v)//4-1
 for i in range(N+1):
  t=i/N;ph=2*pi*t
  # The fold follows the pin at both ends, lies flat in two places and rises over a small stiff crease.
  rise=.0053*exp(-((min(t,1-t)/.074)**2))+.0028*exp(-((t-.421)/.068)**2)+.00131*exp(-((t-.776)/.056)**2)
  if rise<.00006:rise=0
  mid=Vector((.048*sin(ph)-.022*sin(ph*.5)**2+.009*(.5-t),.038+.143*sin(ph*.5)+.01*sin(ph)**2,.00048+rise))
  d=Vector((.048*2*pi*cos(ph)-.022*pi*sin(ph)-.009,.143*pi*cos(ph*.5)+.02*pi*sin(2*ph),0)).normalized()
  roll=min(.57,rise/.0062)*sin(ph*2.35)
  side=Vector((-d.y*cos(roll),d.x*cos(roll),sin(roll)));up=d.cross(side)
  for j,(a,f) in enumerate([(-1,-1),(1,-1),(1,1),(-1,1)]):v[4*i+j].co=mid+side*(a*.0046)+up*(f*.00048)
 o.data.update();edge(o,.00014,3)
 o['touching_vertices']=sum(1 for pt in v if abs(pt.co.z)<.000001)
 o['min_clearance']=min(pt.co.z for pt in v);print('Braid min z',o['min_clearance'],o['touching_vertices'])
 # Reduce the local stock size and break identical bright highlights on formed clip blanks.
 clip=mat('23  |  Dress nickel   •   clip',(.506,.519,.521),.337,.881,.143,stock='machineSatin',span=.073,bump=.000011,amp=.036,fine=True)
 for o in s.objects:
  if o.name.startswith('Visitor   /   PVC'):
   for slot in o.material_slots:
    if slot.material==al:slot.material=clip
def badges(c,pt,a,n,start,prefix):
 p=pack(c,'Headphone panel   /   '+prefix,pt,a)
 station=Batch()
 for i in range(n):
  x=(i-(n-1)/2)*.321;labelid=prefix+' %02d'%(i+start)
  # The 26 mm jack panel is centred 41 mm from the wall plate datum. Face y = -.335 m.
  station.plate(x-.061,-.33575,1.443,.088,.00159,.028,iron,.002,.00034)
  station.plate(x-.061,-.33669,1.443,.081,.00044,.022,label,.0019,.00012)
  station.plate(x-.092,-.33698,1.443,.012,.00018,.021,fern,.0008,.000046)
  station.screw(x-.111,-.33495,1.443,.0031,al,iron,phase=i*.8)
  station.screw(x+.111,-.33495,1.443,.0031,al,iron,phase=i*.51)
  lettering(c,labelid,(x-.055,-.33696,1.443),.0179,ink,1,thick=.00012,width=.056,parent=p)
  # Seated safety washers at the two fixing bosses.
  for sd in sides:
   station.cyl(x,-.323,1.747+.032*sd,.0083,.004,inox,'y',24,.0007)
  # Thin engraved witness marks underneath reserved bays.
  for j in (-1,1):station.box(x+.143*j,-.31161,1.49,.0008,.0004,.268,cold)
 station.emit(c,'Dress plates   /   jack nos. and aluminium cup washers',parent=p)
def cloak(c,pos,angle,n,first):
 p=pack(c,'Personal storage   /   '+first,pos,angle)
 holder=Batch();locks=Batch()
 for i in range(n):
  x=(i-(n-1)/2)*.393
  tag=first+' %02d'%(i+1)
  holder.plate(x,-.27633,1.803,.115,.0028,.046,inox,.0055,.00081,4)
  holder.plate(x,-.27816,1.803,.108,.0012,.039,fern if first=='S' else lap,.0042,.00049,3)
  for side in sides:holder.screw(x+.046*side,-.27876,1.803,.00331,al,iron,phase=i*.491)
  lettering(c,tag,(x,-.27881,1.803),.032,ivory,1,thick=.00014,width=.067,parent=p)
  if i%4==3:
   # Existing shackle and brass body retained. Pin the inspector's painted witness line to the flat.
   locks.plate(x-.102,-.32936,.938,.032,.00093,.015,fern,.0011,.00021)
   locks.cyl(x-.102,-.32956,.923,.00282,.0018,tin,'y',20,.00042)
   lettering(c,'%02d'%(i+1),(x-.102,-.32986,.938),.0116,ivory,1,thick=.000094,parent=p)
  else:
   for t in (-1,1):holder.screw(x-.103,-.28485,.981+.077*t,.00378,tin,iron,phase=t*.3+i)
 plates(c,p,'Lock-up',[('Pressed ID and latch rivets',holder,0),('Inspection tape',locks,0)])
def idstrip(c,p,ang,width,num,shift):
 prefix='OPS' if shift else 'STF'
 base=pack(c,'Station   /   '+prefix+' %02d'%num,p,ang)
 # Facing backwards into the service aisle, on the actual front of the channel viewed from the wall.
 a=Batch();rev=link(c,'Rail   /   fuse index',None,(width*.5-.342,.436,.618),pi,base)
 a.plate(0,-.0011,0,.239,.0026,.059,iron,.005,.00053)
 a.plate(0,-.00258,0,.233,.00062,.053,label,.0034,.00017)
 a.plate(-.06,-.003,0,.085,.00031,.048,fern,.002,.00008)
 for sd in sides:
  a.screw(sd*.11,-.00289,0,.00315,al,ink,phase=sd)
 lettering(c,prefix+'–%02d'%num,(-.06,-.00321,0),.0198,ivory,1,parent=rev,thick=.00013,width=.077)
 lettering(c,'MOTOR  /  LIMIT   80 kg',(.043,-.00296,.0118),.01,ink,1,parent=rev,thick=.00016,width=.105)
 from stockmark import stamp
 stamp(a,prefix+'%02d'%num,.041,-.00289,-.0113,.111,.0152,ink)
 a.emit(c,'Workpoint   /   lift plate and fuse code',parent=rev)
 # Small, hard-mounted equipment ID on the near end cap.
 v=Batch()
 tx=width*.5-.158;y=-.535 if shift else -.514
 v.plate(tx,y-.00056,.751 if shift else .736,.131,.00135,.0158,lap,.003,.00023)
 for sd in sides:v.screw(tx+.057*sd,y-.0012,.751 if shift else .736,.0017,al,ink,phase=sd)
 lettering(c,'K07  /  '+prefix+'    %02d'%num,(tx,y-.00129,.751 if shift else .736),.0101,label,1,parent=base,thick=.000124)
 v.emit(c,'Workpoint   /   edge strip',parent=base)
def report(c,pos,a,stamp=True):
 root=pack(c,'Handoff   /   originals',pos,a)
 pad=Batch();inkwork=Batch()
 # Kraft outer wallet and returned stack.  Each edge has a distinct fit.
 pad.plate(0,0,.001,.331,.217,.002,sleeve,.004,.00055,4,'z')
 pad.plate(.081,-.002,.00214,.161,.209,.00042,sleeve,.003,.00011,3,'z')
 nn=14 if stamp else 4
 for j in range(nn):
  pad.plate(-.004*cos(j*6.457),-.004+.00128*sin(.91*j),.0025+j*.000197,.297,.191,.000197,paperstock,.00131,.000054,3,'z',rot=axis(.017*sin(j*1.484)))
 z=.002612+(nn-1)*.000197
 line(c,root,'K   /   07',-.108,.058,z+.000018,.0144,fern,1)
 line(c,root,'SHIFT   HANDOVER',.009,.06,z+.000018,.017,ink,0,spacing=1.141)
 line(c,root,'CONTROL       /       OPERATIONS',.006,.041,z+.000018,.0058,wipe,1)
 for j in range(8):
  inkwork.box(0,.027-j*.013,z+.000038,.271,.00023,.000078,wipe)
 for j,t in enumerate(('02   RECORDS','03   MONITORING','04   RELEASE','05   RADIO','06   LINE   B','07   RESERVE')):
  line(c,root,t,-.093,.0077-j*.013,z+.000069,.0053,wipe,1)
 for x in (-.059,.049):inkwork.box(x,-.019,z+.000038,.00024,.091,.000078,wipe)
 if stamp:
  q=link(c,'Date impression',None,(.093,-.027,z+.00012),.118,root)
  marks=Batch()
  for sd in sides:
   marks.box(0,sd*.0124,0,.066,.00052,.00012,padink)
   marks.box(sd*.033,0,0,.00052,.025,.00012,padink)
  line(c,q,'RECEIVED',0,.001,.000069,.011,padink,0,spacing=1.117)
  marks.emit(c,'Indelible   /   impression',parent=q)
 from stockmark import stamp
 stamp(inkwork,'H07',-.115,-.081,z-.0000135,.037,.009,ink,'+z')
 # Binder clip with sprung wire returns.
 clip=Batch()
 clip.plate(-.135,.086,z*.5,.041,.006,z+.002,lap,.0012,.00036,3,'x')
 clip.plate(-.135,.077,z+.00046,.041,.017,.001,lap,.001,.00026,3,'z')
 clip.cyl(-.135,.069,z+.0018,.0018,.041,iron,'x',16,.00026)
 loom(c,'Spring steel   /   return bow',[[(-.153,.069,z+.0018),(-.147,.068,z+.002),(-.14,.043,z+.004),(-.138,.041,z+.004),(-.132,.041,z+.004),(-.13,.043,z+.004),(-.123,.068,z+.002),(-.117,.069,z+.0018)]],al,.00086,parent=root)
 plates(c,root,'Report',[('Kraft wallet and file stack',pad,0),('Registration',inkwork,0),('Spring clamp',clip,0)])
 if not stamp:sharpie(c,root,.053,-.022,z+.00016,.393)
def handstamp(c,pos,ang):
 p=pack(c,'Registry   /   hand stamp',pos,ang)
 a=Batch();v=Batch()
 # Holder with a recess for the printing die and D-shaped feet.
 for sd in sides:
  for j in sides:a.cyl(.037*sd,.023*j,.00155,.0047,.0031,rub,'z',18,.00056)
 a.plate(0,0,.006,.101,.069,.006,iron,.007,.001,4,'z')
 a.plate(0,0,.00968,.092,.058,.003,teak,.003,.00083,3,'z')
 a.plate(0,0,.01186,.08,.041,.002,rub,.003,.00043,3,'z')
 a.plate(0,0,.0169,.089,.047,.0086,teak,.003,.0013,4,'z')
 a.plate(0,0,.02177,.083,.042,.002,bronze,.003,.00043,3,'z')
 a.profile((0,0,.02234),[(0,.018),(.0018,.019),(.003,.019),(.00364,.017),(.0052,.013),(.0066,.012),(.0071,.012),(.0072,.009),(.01,.0095,teak),(.012,.009,teak),(.018,.0097,teak),(.037,.0127,teak),(.044,.016,teak),(.048,.0175,teak),(.05,.0178,teak),(.053,.017,teak),(.056,.0151,teak),(.058,.012,teak),(.059,.008,teak)],bronze,'z',48,teak)
 for sd in sides:
  a.screw(sd*.032,0,.0227,.00221,tin,ink,'z',phase=.3*sd)
 a.plate(0,-.02357,.0169,.065,.00037,.0076,ivory,.001,.000091)
 lettering(c,'RECEIVED',(0,-.02378,.01692),.0073,ink,0,parent=p,spacing=1.1,thick=.000068)
 a.emit(c,'Stamp   /   maple, brass and gum',parent=p)
 # Sloped cover and exposed hinge pintle on matching pad.
 q=pack(c,'Registry   /   inking pad',(pos[0]+.028,pos[1]+.132,pos[2]),ang-.171)
 v.plate(0,0,.006,.119,.076,.012,key,.005,.0016,4,'z')
 v.plate(0,0,.01362,.121,.078,.006,fern,.005,.0012,4,'z')
 v.cyl(0,.038,.0118,.00271,.095,al,'x',24,.00038)
 v.plate(0,0,.01691,.068,.027,.00068,bronze,.003,.00015,3,'z')
 line(c,q,'INDIGO  /  24',0,0,.01727,.00834,ink,1)
 v.emit(c,'Stamp   /   pad and lid',parent=q)
def build(s,reg,lights,batches,C):
 settle()
 a=col('03.   Attendants and voice',C['staff']);o=col('04.   Handover',C['ops'])
 for c,pt,ang,num,start,prefix in [(a,(-3,-10.63,0),-pi/2,8,2,'S'),(a,(-5.945,0,0),0,7,14,'A'),(o,(-3.616,13.2,0),pi,6,4,'W'),(o,(3.616,13.2,0),pi,6,8,'E')]:badges(c,pt,ang,num,start,prefix)
 cloak(a,(-3.527,-2.487,0),-pi/2,9,'S');cloak(a,(-13.383,-12.634,0),pi,6,'N')
 for x,y,t,w,j in [(-3.936,19.375,.039,2.627,6),(3.831,19.416,-.078,2.565,8),(7.202,19.718,-.191,2.973,9),(-5.113,15.676,pi-.161,2.824,10),(5.214,15.601,pi+.108,2.792,11),(-10.1,-3.809,pi/2,2.343,2),(-11.387,-3.953,-pi/2,2.556,3),(-11.387,-6.588,-pi/2,2.608,5)]:
  idstrip(o if j>5 else a,(x,y,0),t,w,j,j>5)
 report(o,(-7.527,23.441,.9015),-.083);handstamp(o,(-7.197,23.417,.9015),-.115)
 report(o,(7.256,23.461,.9015),.057,False)
