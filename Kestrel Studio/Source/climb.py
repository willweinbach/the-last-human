"""Rehang both permanent maintenance ladders. The filter gallery occupies the original east path."""
from weatherkit import *
from parts import locate
from cardcage import mark
from servicebay import sleeve
from collections import Counter
WALL='South elevation · mechanical mezzanine · '
ROOF='Mechanical deck · louvers, cooling, radio · '
AZ=mat('14  |  Stay   •   safety enamel',(.741,.318,.034),.382,.034,.297,stock='highwayPaint',span=.252,bump=.000087,amp=.114,variation=.107,fine=True)
caps=mat('14  |  Stay   •   textured end grips',(.028,.032,.036),.52,.037,.12,stock='rubberWear',span=.168,bump=.000076,amp=.189,fine=True)
# x0 y0 old first, old top, final centre, landing, first rung, number of intervals, number on moving section
setup={'W':(-11.24,-.73,1.56,13.62, -11.24,-1.017,13.764,.434,46,5),
       'E':(11.27,-.3,1.29,9.876, 11.868,-.687,10.071,.272,34,4)}
def detach(which):
 x,y,z0,z,_,__,*rest=setup[which];q=Counter();forms=[]
 def match(pt,d,v):
  u,w,t=pt;X=abs(u-x);Y=w-y;dx,dy,h=d
  if t<z0-.012 or t>z+1.113 or X>.435 or Y>.02 or Y<-.82:return False
  def fits(a,b,c):return abs(dx-a)<.00009 and abs(dy-b)<.00009 and abs(h-c)<.00009
  if fits(.62,.036,.036) and X<.001 and abs(Y+.22)<.001:q['rungs']+=1;return True
  if fits(.054,.22,.084) and abs(X-.31)<.0006 and abs(Y+.106)<.001:q['arms']+=1;return True
  if fits(.112,.049,.053) and X<.001 and abs(Y+.25)<.001:q['clamps']+=1;return True
  if fits(.038,.037,z-z0+.66) and X<.001:q['guide']+=1;return True
  if fits(.034,.074,z-z0+1.1) and abs(X-.31)<.001:q['stiles']+=1;return True
  if .021<dx<.027 and .021<dy<.027 and abs(t+h*.5-(z+1.03))<.0002:q['cage']+=1;return True
  return False
 for o in list(s.objects):
  if not o.name.startswith(WALL if which=='W' else ROOF):continue
  if o.type=='MESH':
   locate(o,match)
   if o.get('reuse_shell'):D.objects.remove(o,do_unlink=True)
  if o.type!='CURVE' or abs(o.data.bevel_depth-.016)>.00008:continue
  for path in list(o.data.splines):
   if len(path.points)!=15:continue
   l=path.points[0].co;r=path.points[-1].co
   if abs(.5*(l.x+r.x)-x)>.00008 or abs(l.y-y+.24)>.0002:continue
   forms.append((o,path,l.z))
 print('Release',which,dict(q),len(forms),flush=True)
 assert q['cage']==8 and q['rungs']==(42 if which=='W' else 30) and q['stiles']==2 and q['guide']==1
 assert len(forms)==(12 if which=='W' else 8) and len({o for o,_,__ in forms})==1
 o=forms[0][0]
 assert len(o.data.splines)==len(forms)
 return o
def clear_top():
 # Shorten the terminal span. Re-seat the terminal post and its socket on the new end.
 cut=Counter()
 for o in list(s.objects):
  if not o.name.startswith(ROOF) or o.type!='MESH':continue
  # locate(remove=False) leaves mesh coordinates untouched, so process a small
  # coordinate set directly. End points and posts share the same nominal station.
  for v in o.data.vertices:
   x,y,z=v.co
   if abs(y+.38)<.064 and 13.6298<z<14.76 and abs(x+11.51)<.061:
    v.co.x+=.719;cut['W']+=1
   if abs(y-.148)<.064 and 9.8888<z<11.018 and abs(x-11.55)<.061:
    v.co.x-=.188;cut['E']+=1
  o.data.update()
 print('Reseat railing',dict(cut),flush=True)
 assert min(cut.values())>24 and len(cut)==2

def act(c,p,name,pos,mode,dest):
 ob=link(c,name,None,pos,0,p);ob.empty_display_size=.113;ob.lock_scale=(True,)*3
 ob['ladder_motion']=mode
 if mode=='guard':
  ob.lock_rotation=(True,True,False);ob.lock_location=(True,)*3
  m=ob.constraints.new('LIMIT_ROTATION');m.name='Return spring';m.use_limit_z=True;m.min_z=min(0,dest);m.max_z=max(0,dest)
  ob['gate_radians']=dest
 else:
  ob.lock_rotation=(True,)*3;ob.lock_location=(True,True,False)
  m=ob.constraints.new('LIMIT_LOCATION');m.name='Captive shoes';m.use_min_z=True;m.use_max_z=True;m.min_z=0.;m.max_z=dest
  ob['lift_m']=dest
 m.owner_space='LOCAL';m.use_transform_limit=True
 return ob

def step(a,f,h,x0,depth,width,stock,outer=.016):
 # Extruded, rolled rung, knurled tread, front seam and swaged collars.
 a.cyl(x0,depth,h,outer,width,stock,'x',24,.0017)
 for j in range(6):
  angle=(j-2.5)*.431+.134
  a.cyl(x0,depth-outer*.927*sin(angle),h+outer*.927*cos(angle),.00183,width-.034,inox,'x',8)
 for k in sides:
  f.cyl(x0+k*(width*.5-.0061),depth,h,outer+.0046,.0126,iron,'x',24,.00172)
  f.cyl(x0+k*(width*.5-.014),depth,h,outer+.0028,.0041,zn,'x',20,.00091)


def rehang(o,k,c,p,x,y,top,first):
 # Move original curve splines to the new stringers, retaining the source curve ID.
 n=len(o.data.splines);o.data.splines.clear()
 o.data.bevel_depth=.00303;o.data.bevel_resolution=2;o.data.use_fill_caps=True
 o.data.materials.clear();o.data.materials.append(inox)
 band=Batch();join=Batch();bolts=Batch()
 z1=top+1.037;z2=max(3.824,first+1.492);ns=64
 def point(t,radial=0):
  c0=cos(t);s0=sin(t);u=.70*c0;v=-.397*s0;w=sqrt(u*u+v*v)
  return (.397*c0+radial*u/w,-.022-.70*s0+radial*v/w,atan2(-.70*c0,-.397*s0))
 for i in range(n):
  h=z1+(z2-z1)*i/(n-1)
  sp=o.data.splines.new('POLY');sp.points.add(ns)
  for j in range(ns+1):
   t=pi*j/ns;u,v,_=point(t)
   co=o.matrix_world.inverted()@Vector((x+u,y+v,h+.0241))
   sp.points[j].co=(*co,1)
   l=len(band.V)
   for r,d in ((.003,-.024),(.003,.024),(-.003,.024),(-.003,-.024)):
    xx,yy,_=point(t,r);band.V.append((xx,yy,h+d))
   if not j:band.face((l+3,l+2,l+1,l),zn)
   else:
    for f in range(4):
     a=l-4+f;b=l-4+(f+1)%4
     band.face((a,b,b+4,a+4),zn,smooth=f%2==0)
    if j==ns:band.face((l,l+1,l+2,l+3),zn)
  for d in sides:
   join.box(d*.3635,-.022,h,.073,.013,.049,zn)
   join.plate(d*.332,-.041,h,.083,.008,.071,metal,.008,.0017)
   bolts.screw(d*.311,-.045,h,.0087,tin,shadow,washer=True,n=12)
   bolts.screw(d*.356,-.045,h,.0067,inox,shadow,washer=True,n=12)
   join.box(d*.355,-.032,h,.023,.011,.047,zn)
  # Components have a tangent frame at each stave. Short shanks clamp band and stave together.
  for w in (.147,.412,.729,1.12,pi/2,pi-1.12,pi-.729,pi-.412,pi-.147):
   u,v,angle=point(w,.006)
   if i==0:
    join.box(u,v,(z1+z2)*.5,.031,.006,z1-z2+.09,zn,(0,0,angle))
    for z,ss in ((z1,1),(z2,-1)):
     join.box(u,v,z+ss*.039,.034,.009,.012,dark,(0,0,angle))
   bolts.rod((*point(w,-.0034)[:2],h),(*point(w,.012)[:2],h),.0091,metal,14,.0005)
   bolts.rod((*point(w,.011)[:2],h),(*point(w,.0176)[:2],h),.0079,tin,6,.0009)
   bolts.rod((*point(w,-.003)[:2],h),(*point(w,-.01)[:2],h),.0079,zn,6,.0006)
 plates(c,p,'Safety hoops '+k,[('Folded bands',band,.00078),('Staves',join,.0014),('Clinch bolts',bolts,0)])

def telescopic(k,c,p,bottom,rise,num):
 dist=num*rise;first=bottom+dist
 tail=act(c,p,'DROP    |    '+k+'    •    lower ladder',(0,0,dist),'extension',dist)
 back=.103
 rail=Batch();rivet=Batch();shoe=Batch();cap=Batch();knurl=Batch();wiper=Batch()
 # Open throats on the inboard face of the shoes admit the treads during travel.
 # Physical abutments contact the two jaw pairs at opposite ends of stroke.
 for u in sides:
  x=u*.253
  rail.plate(x,back,(bottom+first+.355)*.5,.029,.052,first-bottom+.615,zn,.006,.0018,axis='z')
  cap.plate(x,back,bottom-.138,.031,.054,.019,caps,.007,.0012,axis='z')
  cap.plate(x,back,first+.491,.03,.053,.015,iron,.006,.0013,axis='z')
  for z in (first+.062,first+.39):
   shoe.box(.2885*u,.0965,z,.028,.122,.086,metal)
   shoe.box(.303*u,.051,z,.033,.036,.086,metal)
   for v in sides:
    shoe.box(.258*u,back+v*.036,z,.039,.012,.086,metal)
    shoe.box(.255*u,back+v*.0286,z,.032,.003,.079,brass)
   shoe.box(.2716*u,back,z,.006,.059,.077,brass)
   wiper.screw(.31*u,-.0369,z,.0091,inox,shadow,washer=True)
   wiper.screw(.256*u,.061,z,.0059,tin,shadow,washer=True)
  for z in (bottom+.005,first+.447):
   cap.plate(u*.2705,back,z,.024,.044,.028,AZ,.005,.001,axis='x')
   rivet.cyl(.284*u,back,z,.009,.004,tin,'x',6,.0008)
  # A compression release, mounted on the outer cheek.
  shoe.cyl(u*.324,.101,first+.062,.019,.049,iron,'x',24,.0031)
  shoe.cyl(u*.358,.101,first+.062,.008,.022,inox,'x',20,.0007)
  shoe.cyl(u*.371,.101,first+.062,.024,.023,tpe,'x',24,.0031)
  for m in range(12):
   t=pi*m/6;shoe.cyl(u*.371,.101+.023*cos(t),first+.062+.023*sin(t),.0019,.017,rub,'x',8)
  for z in (bottom,first-rise):
   cap.plate(u*.253,.07669,z+.046,.026,.00082,.067,band,.002,.00021)
 for j in range(num):
  step(knurl,rivet,bottom+rise*j,0,back,.479,AZ if j==0 else zn)
 plates(c,tail,'Lift '+k,[('Spreader',rail,0),('Swages',rivet,0),('Grip',knurl,0),('End plates',cap,0)])
 plates(c,p,'Guide '+k,[('Brass glides',shoe,.0012),('Bolts',wiper,0)])


def permanent(k,c,p,top,bottom,steps,drop):
 rise=(top-bottom)/steps;first=bottom+rise*drop
 telescopic(k,c,p,bottom,rise,drop)
 beam=Batch();tie=Batch();rib=Batch();bolts=Batch();tread=Batch();end=Batch();track=Batch()
 west=k=='W';rear=.469
 if not west:
  # Box column on a raised pad outside the rain screen.
  beam.plate(.032,rear,.0995,.401,.354,.201,slab,.024,.008,axis='z')
  beam.plate(.032,rear,.216,.37,.315,.032,zn,.021,.004,axis='z')
  beam.plate(.032,rear,(top+.146)*.5,.178,.173,top-.318,metal,.012,.004,axis='z')
  for i in sides:
   for j in sides:
    x=.032+i*.146;y=rear+j*.117
    bolts.cyl(x,y,.236,.023,.009,iron,n=24,ch=.0009)
    bolts.cyl(x,y,.255,.019,.03,tin,n=6,ch=.002)
    bolts.cyl(x,y,.274,.01,.009,zn,n=20,ch=.0013)
   rib.box(.032+i*.078,rear,.321,.006,.226,.124,zn)
   rib.box(.032+i*.11,rear,.271,.047,.012,.082,metal)
  for h in (1.72,3.952,5.119,7.892,9.396):
   # Torsion restraint running diagonally back to the building return.
   # Column mounting plate lies outside the screen. A second leg bears on the corner post.
   tie.box(-.066,rear,h,.018,.151,.153,zn)
   face=-.2831 if h<4.316 else -.2026
   tie.box(face,.807,h,.029,.201,.216,zn)
   tie.rod((-.067,rear+.028,h),(face,.787,h),.036,metal,18,.002)
   for j in sides:bolts.screw(face+.01442,.807+j*.07,h,.0102,tin,shadow,'x',washer=True)
  tie.box(.032,rear,top-.0805,.267,.288,.021,zn)
  tie.box(0,rear,top-.055,.873,.048,.042,zn)
 for t in sides:
  beam.plate(.31*t,0,(top+first+.994)*.5,.038,.074,top-first+1.216,zn,.0043,.0016,axis='z')
  end.plate(.31*t,0,top+1.111,.04,.076,.015,caps,.006,.0017,axis='z')
  end.plate(.31*t,0,first-.117,.04,.076,.017,iron,.004,.0017,axis='z')
  for h in (first+.25,top-.426):
   end.plate(.31*t,-.0386,h,.032,.0032,.111,band,.004,.0006)
 for j in range(drop,steps+1):
  h=bottom+rise*j
  step(tread,bolts,h,0,0,.583,AZ if j in (steps,drop) else zn)
  for t in sides:
   bolts.cyl(.330*t,0,h,.0174,.006,metal,'x',18,.0011)
   bolts.cyl(.335*t,0,h,.0118,.0073,inox,'x',6,.0017)
  if j<steps and (j-drop)%3==0:
   # Two-piece connection at each indexed rung. Track opens to the front.
   rib.box(0,-.022,h,.109,.021,.047,iron)
   rib.box(0,-.037,h,.065,.011,.058,zn)
   for u in sides:bolts.screw(u*.043,-.0324,h,.0067,tin,shadow,n=12,washer=True)
 for t in sides:
  # Rolled guide with a captive throat for a removable carriage.
  track.box(.0175*t,-.056,(first+top-.197)*.5,.004,.027,top-first+.061,al)
  track.box(.0138*t,-.07,(first+top-.197)*.5,.011,.004,top-first+.061,inox)
 track.box(0,-.044,(first+top-.197)*.5,.038,.004,top-first+.061,zn)
 for h in (first-.125,top-.065):
  end.plate(0,-.056,h,.046,.037,.026,caps,.006,.0019,axis='z')
  bolts.screw(0,-.0744,h,.0057,tin,shadow,washer=True)
 # Fix the anchor trays outside the vertical slide path.
 bays=9 if west else 6
 for j in range(bays+1):
  h=first+.167+j*(top-first-.615)/bays
  if west and j==1:h-=.291
  wallY=((.3380 if h<9.1 else .3398) if h>=3.55 else .377) if west else .324
  if not west:
   tie.box(.006,.352,h,.754,.062,.089,metal)
   for t in sides:
    bolts.screw(t*.044,.321,h,.0104,tin,shadow,washer=True)
    rib.box(t*.068,.384,h-.041,.009,.061,.067,zn)
  for t in sides:
   x=t*.316
   rib.box(x,(wallY+.023)*.5,h,.045,wallY-.049,.064,zn)
   rib.plate(x,wallY-.007,h,.134 if t>0 or not west else .122,.017,.149,metal,.012,.002)
   rib.plate(x,.041,h,.063,.014,.082,zn,.009,.001)
   for v in sides:
    bolts.screw(x+t*v*.044,wallY-.0155,h+v*.047,.0092,tin,shadow,washer=True)
   bolts.screw(.31*t,-.037,h,.0088,tin,shadow,washer=True)
 # Measured approach to the roof. Both shoes bear on end stops at full extension.
 plates(c,p,'Climb '+k,[('Stringers',beam,0),('Outriggers',rib,.0023),('Treads',tread,0),('Track',track,.00061),('Fasteners',bolts,0),('End caps',end,0),('Bearing',tie,.0027)])


def landing(k,c,p,z):
 west=k=='W';u=1 if west else -1
 a=Batch();b=Batch();f=Batch();rail=Batch();grate=Batch();stop=Batch()
 left=-.435;right=.439 if west else .484
 front=.066;back=.716 if west else 1.917
 mid=(front+back)/2;length=back-front;w=right-left;x0=(left+right)*.5
 # Grating rests above the front flashing. Separate perimeter and interlocked crossbars.
 # Clip the last strip around the base of the retained roof post.
 xE=.38 if west else right
 for x in (left+.006,xE-.006):a.box(x,mid,z-.021,.012,length,.042,zn)
 for v in (front+.008,back-.008):
  a.box((xE+left)*.5,v,z-.024,xE-left-.023,.016,.048,AZ if v<mid else metal)
 if west:
  a.box((right+xE)*.5,.306,z-.021,right-xE,.48,.042,metal)
  a.box(-.051,.407,z-.053,.752,.166,.022,zn)
  a.box(.0,.079,z-.07,.86,.025,.052,metal)
  for i in sides:
   a.box(i*.309,.039,z-.071,.041,.087,.036,metal)
   b.screw(.309*i,.066,z-.032,.0084,inox,shadow,washer=True)
   a.rod((i*.307,.101,z-.075),(i*.307,.328,z-.403),.019,metal)
   a.box(i*.307,.326,z-.393,.08,.032,.141,zn)
 else:
  # Beams sit on the mast and continue to bearing pads above the return cap.
  for x in (-.348,.361):
   a.box(x,mid,z-.067,.047,length,.049,zn)
   for i in (.971,1.722):
    if x<0:a.box(x,i,z-.104,.111,.156,.026,iron)
    b.screw(x,i,z-.042,.0084,inox,shadow,washer=True)
  for v in (.16,1.039,1.799):
   a.box(.013,v,z-.112,.747,.04,.042,metal)
  for i in sides:
   a.rod((.032+i*.052,.469,z-.661),(.033+i*.274,.16,z-.124),.028,zn)
  a.rod((.075,.506,z-1.604),(.359,1.799,z-.121),.039,zn)
  a.rod((.064,.514,z-.723),(.349,1.039,z-.121),.029,metal)
 # Continuous ribs. The strand bottoms are deliberately recessed.
 nb=round((xE-left-.045)/.031)
 for i in range(nb+1):
  x=left+.025+(xE-left-.05)*i/nb
  grate.box(x,mid,z-.019,.005,length-.0315,.035,zn)
 for q in range(round(length/.076)):
  y=front+.051+(length-.102)*q/(round(length/.076)-1)
  grate.box((xE+left)*.5,y,z-.008,xE-left-.022,.005,.011,inox,(.13,0,0))
 # Round corners in the hand rails with individual weld sockets.
 for side in sides:
  x=side*.404;y0=.153;ys=.341;edge=.643 if west else 1.876 if side>0 else .805
  positions=[ys,edge] if west or side<0 else [ys,1.101,edge]
  for i,y in enumerate(positions):
   if west and side>0 and i==1:continue
   rail.cyl(x,y,z+.531,.0214,1.061,zn,n=20,ch=.0021)
   rail.cyl(x,y,z+.027,.0327,.051,iron,n=16,ch=.0022)
   # Projecting feet bolt to the outside fascia.
   a.box(x,y,z-.028,.056,.084,.057,metal)
   for t in sides:b.screw(x,y+t*.033,z+.001,.0068,inox,shadow,washer=True)
   for h in (.526,1.046):
    rail.cyl(x,y,z+h,.0256,.067,metal,n=18,ch=.0032)
  for h in (.526,1.046):
   rail.rod((side*.31,.027,z+h),(x,y0,z+h),.0214,zn,20,.0017)
   rail.rod((x,y0-.008,z+h),(x,edge+.012,z+h),.0214,zn,20,.002)
   rail.cyl(x,y0,z+h,.024,.049,metal,n=16,ch=.006)
   if side==u:
    endX=.449 if west else -.506
    endY=.637 if west else .835
    rail.rod((x,edge,z+h),(endX,endY,z+h-.088 if west else z+h-.133),.0214,zn,18,.002)
  rail.box(x,(y0+edge)*.5,z+.049,.008,edge-y0,.098,zn)
 if not west:
  for h in (.526,1.046):rail.rod((-.41,1.876,z+h),(.406,1.876,z+h),.0214,zn,20,.0017)
  rail.cyl(-.41,1.876,z+.539,.0214,1.058,zn,n=20,ch=.003)
  rail.cyl(-.41,1.876,z+.033,.0327,.071,iron,n=16,ch=.0021)
  rail.box(0,1.876,z+.049,.824,.008,.098,zn)
  rail.box(-.424,1.876,z-.019,.038,.084,.046,metal)
 # Self-closing gate. Full round pintles pass through two real bored collars.
 xa=-u*.344;ya=.341
 gate=act(c,p,'SWING    |    '+k+'    •    roof gate',(xa,ya,z),'guard',u*radians(87))
 g=Batch();r=Batch();t=Batch()
 for h in (.517,1.048):
  stop.cyl(xa,ya,z+h,.0095,.161,inox,n=28,ch=.0014)
  for v in sides:
   stop.plate(xa-.03*u,ya,z+h+v*.057,.089,.029,.017,metal,.009,.002,axis='z')
   stop.cyl(xa,ya,z+h+v*.071,.0149,.012,tin,n=6,ch=.001)
   sleeve(stop,(xa,ya,z+h+v*.0453),.019,.00986,.0056,brass)
  sleeve(r,(0,0,h),.021,.0102,.083,iron)
  g.cyl(u*.339,0,h,.0204,.645,AZ,'x',24,.002)
  for v in (.047,.107,.566,.626):g.cyl(u*v,0,h,.0214,.036,caps,'x',24,.0014)
  stop.plate(.374*u,ya-.0346,z+h,.097,.013,.082,iron,.007,.0016)
  stop.plate(.339*u,ya-.02604,z+h,.044,.0042,.061,rub,.005,.0009)
  stop.plate(.403*u,ya-.024,z+h,.036,.012,.085,metal,.005,.0013)
  b.screw(.403*u,ya-.041,z+h,.0086,tin,shadow,washer=True)
 g.cyl(.663*u,0,.782,.0204,.551,AZ,n=24,ch=.002)
 g.cyl(.663*u,0,.799,.022,.195,caps,n=24,ch=.003)
 for h in (.517,1.048):
  g.cyl(.663*u,0,h,.0241,.054,AZ,n=24,ch=.0053)
  g.cyl(.663*u,0,h,.023,.063,AZ,'x',24,.0051)
 for dx in (.165,.493):
  g.box(u*dx,.002,.873,.032,.011,.347,zn)
  for h in (.749,.839,.975):t.screw(u*dx,-.0035,h,.0059,tin,shadow,n=12)
 g.plate(.328*u,-.006,.821,.442,.009,.189,AZ,.017,.0021)
 g.plate(.328*u,-.011,.795,.424,.0014,.117,lap,.008,.00032)
 mark(t,'ROOF     /     07 '+k,.328*u,-.01091,.887,.027,ink)
 mark(t,'KEEP GATE CLOSED',.328*u,-.01207,.796,.029,ivory)
 # Reverse side of the guard, legible when approached from the plant.
 g.plate(.328*u,-.000661,.821,.258,.00219,.101,lap,.0061,.0004)
 mark(t,'KEEP GATE CLOSED',.328*u,.000571,.837,.0179,ivory,1)
 mark(t,'ROOF ACCESS   /   07 '+k,.328*u,.000517,.799,.0102,label,1)
 for j in sides:
  for h in (.747,.843):t.screw(u*(.328+.164*j),-.0117,h,.0048,tin,shadow,n=12)
 plates(c,p,'Landing '+k,[('Angle stock',a,.0017),('Walking surface',grate,.00076),('Guard rails',rail,.0013),('Jamb stops',stop,0),('Anchors',b,0)])
 plates(c,gate,'Gate '+k,[('Barrel',r,0),('Grip rails',g,.0012),('ID',t,0)])


def beacons(c,p,k,top,first):
 # Gull-wing hood over an IP-sealed strip. Feed pipe runs up the outside stile.
 m=-1 if k=='W' else 1;x=.457*m
 lights=Batch();a=Batch();bits=Batch()
 levels=[top-.176,top-4.234]+([top-8.315] if k=='W' else [])
 a.cyl(.338*m,.024,(top+first+.08)*.5,.0079,top-first-.361,iron,n=16)
 a.plate(.343*m,.037,first+.22,.08,.062,.149,metal,.012,.003)
 a.cyl(.344*m,.042,first+.324,.0111,.074,zn,n=16,ch=.002)
 a.rod((.343*m,.044,first+.195),(.343*m,.348 if k=='W' else .324,first+.195),.011,rub)
 for i in range(12):
  h=first+.516+i*(top-first-.751)/11
  a.cyl(.338*m,.024,h,.011,.018,inox,n=14,ch=.001)
  a.box(.328*m,.023,h,.023,.024,.018,metal)
 for h in levels:
  a.box(m*.396,.02,h,.155,.035,.068,metal)
  a.box(x,-.127,h,.046,.292,.041,zn)
  a.box(x,-.299,h+.01,.121,.184,.072,metal)
  lights.plate(x,-.299,h+.051,.135,.199,.011,zn,.012,.0022,axis='z')
  lights.plate(x,-.299,h-.029,.113,.175,.012,rub,.009,.0016,axis='z')
  lights.plate(x,-.299,h-.037,.103,.165,.013,head,.008,.003,axis='z')
  for i in sides:
   a.box(x+i*.058,-.299,h-.034,.012,.189,.027,metal)
   for j in sides:bits.screw(x+i*.052,-.299+j*.083,h+.0562,.0058,inox,shadow,'z')
  bits.screw(.383*m,.0025,h,.0083,tin,shadow,washer=True)
  practical(c,p,'Landing lights   /   '+k,(x,-.298,h-.046),(0,-.202,h-1.533),13.82,(.793,.894,1),.106,.135,144)
 plates(c,p,'Step lights '+k,[('Pipe and box',a,.0027),('Diffusers',lights,0),('Fixings',bits,0)])

def build(c):
 clear_top()
 for k,t in setup.items():
  _,__,___,____,x,y,top,bottom,steps,drop=t
  first=bottom+(top-bottom)*drop/steps
  p=pack(c,'Roof access   /   '+('West' if k=='W' else 'East'),(x,y,0))
  p['landing_m']=top;p['pitch_mm']=1000*(top-bottom)/steps
  p['adjustment']='Rotate the self-closing gate locally in Z. Slide the bottom section down in local Z.'
  o=detach(k)
  rehang(o,k,c,p,x,y,top,first)
  permanent(k,c,p,top,bottom,steps,drop)
  landing(k,c,p,top)
  beacons(c,p,k,top,first)

