"""Unbadged maintenance van. Forward is +Y. Retains the wheel, rear kit, door, ladder and flasher inventories."""
from weatherkit import *
from parts import locate
import entry,mould
prefix='Service fleet · pressed body and running gear · '
get=lambda k:D.objects[prefix+k]
body=mat('16  |  Coachworks   •   wet pearl grey',(.488,.493,.468),.263,.127,.494,stock='fleetTopcoat',span=1.437,bump=.000066,amp=.104,polish=.053)
polish_layer(body,'rain',.886,.069)
for n in body.node_tree.nodes:
 if n.type=='TEX_IMAGE':n.extension='MIRROR'
p=bsdf(body);p.inputs['Coat IOR'].default_value=1.339;p.inputs['Coat Roughness'].default_value=.163
# Secondary runoff is projected horizontally on the hood and vertically on the flanks.
t=body.node_tree;drop=t.nodes.new('ShaderNodeBump');drop.location=(-66,-343);drop.inputs['Strength'].default_value=.175;drop.inputs['Distance'].default_value=.000181
t.links.new(next(k for k in t.nodes if k.type=='TEX_IMAGE' and 'rain' in k.image.name).outputs[0],drop.inputs['Height']);t.links.new(drop.outputs[0],p.inputs['Coat Normal'])
def interpolate(points,y):
 if y<=points[0][0]:return points[0][1]
 for p,q in zip(points,points[1:]):
  if y<=q[0]:return p[1]+(q[1]-p[1])*(y-p[0])/(q[0]-p[0])
 return points[-1][1]
def section_h(y):return interpolate([(-2.8,2.469),(-2.739,2.546),(-2.533,2.562),(-1.369,2.566),(.61,2.554),(.934,2.521),(1.087,2.483),(1.185,2.426),(1.221,2.396),(2.101,1.4359),(2.175,1.382),(2.232,1.368),(2.604,1.294),(2.715,1.248),(2.748,1.211)],y)
def section_x(y):return interpolate([(-2.8,.932),(-2.739,.982),(-2.53,1.0),(.7,1),(1.214,.997),(2.141,.947),(2.499,.927),(2.654,.907),(2.714,.881),(2.748,.849)],y)
def h(y):
 if y<=2.604:return section_h(y)
 u=(y-2.604)/.191
 # Fold forwards to a vertical shut face. The end of the quarter ellipse is tangent to it.
 return 1.294-.036*u-.092*(1-sqrt(max(0,1-u*u)))
def half(y):
 if y<=2.499:return section_x(y)
 u=(y-2.499)/.296
 return .927-.016*u-.206*(1-sqrt(max(0,1-u*u)))
def bottom(y):
 r=.458;f=min(abs(y-1.675),abs(y+1.678))
 if f<r:return .407+.46*sqrt(max(0,1-(f/r)**2))
 return interpolate([(-2.799,.484),(-2.71,.418),(-2.47,.402),(.42,.397),(2.138,.405),(2.748,.44)],y)
def flank(y,z):
 return half(y)-.022-.047*max(0,(z-1.357)/.934)
def upper(y):return min(h(y)-.151,2.284-.01*max(0,y-.63))
def roofpos(x,y):
 z=h(y)+.025-.0372*max(0,(abs(x)-.372)/.464)**2
 if y>2.142:
  amount=min(1,max(0,(y-2.139)/.092))
  z+=amount*min(1,max(0,(2.772-y)/.127))*(.015*exp(-((abs(x)-.567)*23)**2)-.011*exp(-((abs(x)-.668)*23)**2))
 return z
def sheet(o,t):
 m=o.modifiers.new('Formed section   /   wall %.1f mm'%(t*1000),'SOLIDIFY')
 m.thickness=t;m.offset=-1;m.use_even_offset=True;m.use_rim=True
 return o
def meshgrid(batch,rows,m,reverse=False,shade=True,skip=None):
 n=len(rows[0]);off=len(batch.V)
 for j,row in enumerate(rows):
  batch.V.extend(row)
  if not j:continue
  for i in range(n-1):
   if skip and skip(j,i):continue
   ix=off+(j-1)*n+i
   face=(ix,ix+1,ix+1+n,ix+n)
   batch.face(tuple(reversed(face)) if reverse else face,m,smooth=shade)
def chassis(c,base):
 # Retain the pressed cargo recesses and mudflaps. Replace the coarse monocoque and zero-thickness windows.
 assert locate(get('fleet'),lambda p,d,q:len(q)==480)==480
 assert locate(get('rubber'),lambda p,d,q:len(q) in (5,693))==703
 cap=Batch();wings=Batch();braces=mould.Draw();seals=mould.Draw()
 ys=[-2.798,-2.779,-2.746,-2.69,-2.531,-2.187,-1.102,-.782,-.323,.161,.571,.597,.648,.817,.923,1.087,1.185,1.221,1.998,2.016,2.101,2.175,2.232,2.394,2.498,2.6,2.641,2.689,2.717,2.74,2.748]
 ys+=list(np.linspace(1.221,2.101,29))
 ys+=list(np.linspace(2.101,2.607,23))+[2.604+.191*sin(j*pi/62) for j in range(1,32)]
 outline={}
 for cy in (-1.678,1.675):ys+=[cy-.458*cos(i*pi/32) for i in range(33)]
 ys=sorted(set(round(float(y),6) for y in ys))
 ys=[y for j,y in enumerate(ys) if j==0 or y-ys[j-1]>.000195]
 for sign in sides:
  rows=[]
  for y in ys:
   b0=bottom(y);w=half(y);top=h(y)
   shoulder=min(1.364,top-.08)
   crown=min(upper(y),top-.046)
   if y>1.999:crown=max(crown,shoulder+.027)
   if y>2.016:
    u=min(1,(y-2.016)/.129)
    shoulder=1.364+u*(top-.135-1.364)
    crown=shoulder+.028+u*.025
   corner=(w-.121,roofpos(w-.121,y))
   side=[(w-.061,b0),(w-.02,b0+.021),(w,b0+.061),(w+.002,max(b0+.091,.81)),(w-.003,max(.961,b0+.126)),(w-.016,shoulder-.046),(flank(y,shoulder),shoulder),(flank(y,crown),crown)]
   # Form a tangent from the upper belt to the roof pressing.
   pt1,pt4=np.asarray(side[-1]),np.asarray(corner)
   pt2=pt1+np.array([-.003,(pt4[1]-pt1[1])*.658])
   reach=min((pt1[0]-pt4[0])*.531,.061)
   pt3=pt4+np.array([reach,-.141*reach])
   for k in range(1,16):
    t=k/15
    side.append(tuple((1-t)**3*pt1+3*t*(1-t)**2*pt2+3*t*t*(1-t)*pt3+t**3*pt4))
   # Retreat under the bumper and use a slightly crowned wing between the arch and the shoulder.
   def roll(z):
    return min(1,max(0,(y-2.264)/.442))*min(1,max(0,(.875-z)/.135))
   rows.append([(sign*(x-.012*roll(z)),y-.029*roll(z),z) for x,z in side])
  outline[sign]=rows
  for y in (-1.678,1.675):
   # Wheel well has a rolled lip, inner return and liner.
   for t0,t1,r,material in [(0,.045,.473,ironwork),(.045,.229,.469,shadow)]:
    points=[]
    for j in range(41):
     theta=pi*j/40;yy=y-r*cos(theta);zz=.404+r*sin(theta)
     points.append([(sign*(half(yy)+.015-u),yy,zz) for u in (t0,t1)])
    meshgrid(wings,points,material,sign>0)
   braces.cyl(sign*.799,y,.436,.401,.042,shadow,'x',28,.006)
 # Roll the top shell around an actual 1.5 m wide windshield opening.
 roofrows=[]
 for j,y in enumerate(ys):
  extent=half(y)-.121;opening=min(.741,extent-.047)
  n=46
  xs=[-extent+.025,-opening]+[opening*(i/n-1) for i in range(1,n*2)]+[opening,extent-.025]
  mid=[(x,y,roofpos(x,y)) for x in xs]
  roofrows.append(outline[-1][j]+mid+list(reversed(outline[1][j])))
 span=len(roofrows[0])
 def openings(j,k):
  if k in (6,span-8) and ys[j]<=2.016 and ys[j-1]>=.597:return True
  if 24<=k<24+n*2 and ys[j-1]>=1.221 and ys[j]<=2.101:return True
  return False
 meshgrid(cap,roofrows,body,False,True,openings)
 # The wing, cowl and radiator return share one continuous row of vertices.
 # Quads across the flange and a moderately crowned pressed face. Drop below the reveal.
 last=len(cap.V)-span
 for k in range(10):cap.face((last+k,last+k+1,last+span-k-2,last+span-k-1),body,smooth=True)
 cap.face(tuple(range(last+10,last+span-10)),body,smooth=True)
 # Recessed bumper beam and hidden radiator support inside the formed panel.
 braces.plate(0,2.583,.786,1.52,.174,.675,ironwork,.092,.025)
 braces.plate(0,2.607,1.079,1.538,.151,.102,ironwork,.043,.018)
 braces.box(0,.513,.566,1.72,3.443,.092,rub)
 braces.plate(0,.449,1.452,1.841,.059,1.897,ironwork,.116,.013)
 for z in (.812,1.167,2.27):braces.box(0,.493,z,1.798,.073,.078,key)
 for x in (-.634,-.312,0,.312,.634):braces.plate(x,.493,1.651,.059,.072,1.284,metal,.024,.01)
 # Return beneath the belt, inner sill and dashboard rail
 for sign in sides:
  braces.plate(sign*.891,1.228,1.014,.086,1.414,.693,key,.058,.014,axis='x')
  braces.plate(sign*.852,1.093,1.102,.106,.561,.086,rub,.026,.006,axis='x')
  braces.plate(sign*.928,.544,1.73,.066,.099,1.28,key,.024,.007,axis='x')
  braces.plate(sign*.907,-.091,.385,.126,2.112,.047,ironwork,.016,.004,axis='z')
  l=[(sign*(half(y)-.016),y,1.321) for y in (.509,.989,1.178,1.894,2.14)]
  loom(c,'Cab   /   door reveal',[l],ironwork,.004,parent=base)
  # Side indicators, bumper wings and parking transducers
  seals.plate(sign*.988,1.069,1.205,.043,.162,.051,gasket,.02,.003,axis='x')
  seals.plate(sign*1.01,1.069,1.205,.014,.14,.039,W('sodiumLens'),.014,.004,axis='x')
  for j in range(11):seals.box(sign*1.017,1.069+(j-5)*.01,1.205,.003,.0023,.028,W('hazard'))
  a=[(sign*(.622-.097*(j/24)),y,roofpos(.622-.097*j/24,y)+.00034) for j,y in enumerate(np.linspace(2.149,2.736,25))]
  loom(c,'Bonnet   /   shut line',[a],gasket,.00293,parent=base)
 for y in (2.152,2.222):
  loom(c,'Scuttle   /   drainage',[[(x,y,roofpos(x,y)+.0035) for x in np.linspace(-.746,.746,36)]],gasket,.0059,parent=base)
 for j in range(61):
  x=(j-30)*.021;y=2.189
  seals.box(x,y,roofpos(x,y)+.003,.009,.062,.012,ironwork,(-.244,0,0))
 # Discard the lattice samples that fell entirely within the glass cutout.
 used=sorted({j for f in cap.F for j in f});newid={i:j for j,i in enumerate(used)}
 cap.V=[cap.V[i] for i in used];cap.F=[tuple(newid[i] for i in f) for f in cap.F]
 import nose
 nose.carrier= nose.index(cap)
 sheet(cap.emit(c,'Utility   /   pressed hood and roof',parent=base),.0035)
 sheet(wings.emit(c,'Utility   /   body in white',parent=base),.006)
 plates(c,base,'Cab',[('Floor and pressed members',braces,.003),('Repeaters and drains',seals,0)])
def glasswork(c,base):
 lam=entry.glaze('Windscreen   •   laminate','rain',.746,.030)
 glassbs=bsdf(lam);glassbs.inputs['Coat Weight'].default_value=.167
 glassbs.inputs['Coat Roughness'].default_value=.099
 for n in lam.node_tree.nodes:
  if n.type=='BUMP':n.inputs['Distance'].default_value=.000094;n.inputs['Strength'].default_value=.162
  if n.type=='VECT_MATH' and n.label=='Batch colour':n.inputs[0].default_value=(.713,.794,.818)
 # Slight double curvature, deep frit band. Flyaway wiper parts follow the same windshield surface.
 def wind(t,u):
  y=1.219+t*.885
  x=(2*u-1)*(.786+.006*t-.031*abs(2*t-1)**14)
  return Vector((x,y,roofpos(x,y)+.016+.038*sin(pi*u)*sin(pi*t)))
 q=Batch();beads=Batch();pillars=mould.Draw();strip=mould.Draw()
 def enclosure(func,countx,county,rev=False):
  rows=[[func(j/county,i/countx) for i in range(countx+1)] for j in range(county+1)]
  meshgrid(q,rows,lam,rev,True)
  for j in range(county):
   for i in range(countx):
    if i>0 and i<countx-1 and j>0 and j<county-1:continue
    pts=[rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]]
    norm=(pts[1]-pts[0]).cross(pts[3]-pts[0]).normalized()
    if rev:norm.negate()
    f=len(beads.V);beads.V.extend([pt-norm*.007 for pt in pts]);beads.face((f,f+1,f+2,f+3),rub,smooth=True)
 enclosure(wind,52,34)
 hs=[];vs=[]
 for z in [0,1]:hs.append([wind(z,i/40) for i in range(41)]);vs.append([wind(i/40,z) for i in range(41)])
 for sign in sides:
  def side(t,u):
   y=.594+1.424*u
   lo=1.36;hi=upper(y)+.004
   z=lo+(hi-lo)*t
   return Vector((sign*(flank(y,z)+.008+.009*sin(t*pi)*sin(u*pi)),y,z))
  enclosure(side,38,21,sign<0)
  for z in [0,1]:
   hs.append([side(z,i/44) for i in range(45)])
   vs.append([side(i/23,z) for i in range(24)])
  for y in [.606,1.621]:
   u=(y-.594)/1.424
   p=side(0,u);r=side(1,u)
   strip.rod(p,r,.0195,ironwork,16)
   pillars.rod(p-Vector((sign*.024,0,0)),r-Vector((sign*.024,0,0)),.034,key,16)
  # Pressed border covers the return between the side lights and the windscreen.
  outside=1 if sign>0 else 0
  roll=[wind(t,outside)+Vector((sign*.043,0,-.052)) for t in np.linspace(0,1,37)]
  loom(c,'Windscreen   /   formed return',[roll],body,.043,parent=base,res=5)
  # Complete the mirror support with a lower bearing and the wire conduit.
  pillars.rod((sign*.959,1.864,1.36),(sign*1.235,1.865,1.463),.026,ironwork,16)
  pillars.plate(sign*.955,1.838,1.363,.089,.207,.122,ironwork,.036,.013,axis='x')
 mould.droplets(c,base,wind,roofpos,q)
 # Relocate the old sealing strips and replace opaque cards with glass solids.
 sheet(q.emit(c,'Utility   /   glazing',parent=base,old=get('tinted')),.0054)
 sheet(beads.emit(c,'Utility   /   ceramic border',parent=base),.001)
 strip.emit(c,'Quarter rails',parent=base,old=get('rubber.001'))
 vs2=[vs[0],vs[1],*vs[2:]];bladepaths=[];arms=[]
 wiper=Batch()
 for i,src in enumerate((.25,.75)):
  reach=.203 if i==0 else .184
  t=src+.088
  p=wind(1,t)
  wiper.cyl(p.x,p.y,p.z+.017,.028,.062,gasket,n=24,ch=.006)
  wiper.cyl(p.x,p.y,p.z+.053,.013,.011,zinc,n=6)
  path=[wind(.862+.027*(q-.5),src+reach*2*(q-.5))+Vector((0,.004,.007)) for q in np.linspace(0,1,29)]
  hs.append(path)
  bladepaths.append([q+Vector((0,.008,.009)) for q in path])
  arms.append([p+Vector((0,0,.051)),wind(.968,t-.03)+Vector((0,.019,.049)),wind(.893,t-.052)+Vector((0,.017,.037)),path[14]+Vector((0,.013,.014))])
  wiper.plate(*(path[14]+Vector((0,.012,.017))),.081,.032,.035,key,.009,.004)
 loom(c,'Cab   /   stiles',vs2,rub,.012,parent=base,old=get('rubber.004'))
 loom(c,'Cab   /   sill lips',hs,rub,.009,parent=base,old=get('rubber.005'))
 loom(c,'Cab   /   blade clips',bladepaths,metal,.0054,parent=base,old=get('iron.001'))
 loom(c,'Cab   /   wiper arms',arms,ironwork,.0091,parent=base,old=get('graphite.005'))
 plates(c,base,'Glass works',[('Liners',pillars,0),('Wiper drive',wiper,0)])
def front(c,base):
 hood=mould.Draw();t=mould.Draw();f=Batch();lens=mould.Draw();bodies=mould.Draw();flash=mould.Draw();buckets=mould.Draw();optics=Batch();guard=mould.Draw();vent=mould.Draw()
 clear=entry.glaze('Headlamp   •   polycarbonate','glass',.351,.021)
 # Deep molded bumper with integrated lower intake, reflectors, parking sensors and front registering plate.
 mould.bumper(t,hood,guard,body)
 mould.fascia(c,base,body,half,roofpos,h)
 for sgn in sides:
  guard.plate(sgn*.749,2.856,.489,.192,.045,.189,rub,.065,.008)
  optics.cyl(sgn*.749,2.878,.489,.071,.014,iron,'y',36,.002)
  optics.cyl(sgn*.749,2.887,.489,.053,.015,inox,'y',36,.002)
  lens.cyl(sgn*.749,2.898,.489,.048,.008,clear,'y',36,.002)
  for k in range(4):
   xx=(.351+k*.081)*sgn
   guard.box(xx,2.885,.46,.012,.036,.121,metal,(0,-.19*sgn,0))
  for k in (.539,.819):guard.cyl(k*sgn,2.876,.593,.014,.018,key,'y',24,.002)
 for j in range(4):guard.box(0,2.885,.403+j*.036,1.193,.014,.008,ironwork)
 guard.plate(0,2.89,.577,.41,.051,.207,gasket,.026,.003)
 guard.plate(0,2.919,.577,.342,.013,.169,zinc,.019,.001)
 guard.plate(0,2.927,.577,.327,.008,.157,label,.014,.001)
 for x in (-.136,.136):
  for z in (.521,.635):guard.cyl(x,2.937,z,.006,.012,metal,'y',6,.001)
 for text,z,ht,font in [('FLEET   /   07',.629,.019,0),('A   4176',.573,.076,2),('SERVICE',.517,.015,1)]:
  lettering(c,text,(0,2.932,z),ht,ink,font,(pi/2,0,pi),parent=base,thick=.0003,spacing=1.1)
 vent.plate(0,2.77,.928,1.178,.142,.509,ironwork,.126,.019)
 vent.plate(0,2.837,.929,1.128,.036,.459,gasket,.104,.007)
 vent.plate(0,2.857,.932,1.053,.028,.429,black,.081,.006)
 for i in range(5):
  z=.769+i*.077
  vent.plate(0,2.89,z,.923+i*.011,.049,.024,dark,.011,.003,rot=Euler((-.152,0,0)).to_matrix())
  vent.plate(0,2.914,z+.009,.911+i*.012,.012,.009,zinc,.004,.001)
 for j in range(23):
  xx=.041*(j-11)
  vent.plate(xx,2.881,.926,.009,.031,.354 if abs(xx)<.4 else .29,metal,.003,.001)
 # Body-colored, rolled nose and lower plenum moulding.
 import nose

 for sign in sides:
  x=sign*.676
  rot=Matrix.Rotation(sign*.181,3,'Z')
  def loc(u=0,v=0,w=0):
   # Positive 'v' is measured out from a lamp seat, not the vehicle origin.
   return Vector((x,2.715,1.006))+rot@Vector((u,v,w))
  nose.apron(bodies,loc,body)
  bodies.plate(*loc(0,.116),.435,.041,.344,key,.091,.009,rot=rot)
  bodies.plate(*loc(0,.131),.422,.029,.337,gasket,.092,.007,rot=rot)
  buckets.plate(*loc(0,.143),.398,.018,.312,inox,.083,.006,rot=rot)
  buckets.plate(*loc(0,.152),.38,.013,.297,key,.076,.004,rot=rot)
  # Molded annular housing, complete from the reflector well to the weather seal.
  loops=[]
  for depth,ww,hh,rad in [(.128,.439,.355,.095),(.147,.434,.346,.093),(.219,.422,.331,.084),(.235,.417,.326,.081),(.239,.401,.311,.079),(.238,.381,.289,.073),(.219,.372,.281,.071),(.164,.369,.262,.066),(.143,.361,.258,.061),(.082,.343,.241,.061)]:
   pts=[]
   for j,(sx,sz) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
    for k in range(25):
     a=(j+k/24)*pi/2
     pts.append(loc(sx*(ww/2-rad)+rad*cos(a),depth,sz*(hh/2-rad)+rad*sin(a)))
   loops.append(pts)
  first=len(bodies.V);count=len(loops[0])
  for ring in loops:bodies.V.extend(ring)
  for j in range(len(loops)):
   for k in range(count):
    i=first+j*count;z=first+((j+1)%len(loops))*count;l=(k+1)%count
    bodies.face((i+k,z+k,z+l,i+l),key if j<3 else (rub if j<5 else inox),smooth=True)
  import projectors
  projectors.build(buckets,optics,flash,lens,loc,sign,rot)
  buckets.plate(*loc(-.057*sign,.172,-.106),.208,.029,.029,lap,.011,.004,n=6,rot=rot)
  lens.plate(*loc(0,.232),.401,.014,.313,clear,.073,.004,n=7,rot=rot)
  for u in sides:
   v=x+.195*u
   guard.cyl(*loc(.188*u,.166,-.011),.006,.018,tin,'y',10,rot=rot)

 # Recess the width of the grille on the headlight returns.
 vent.V=[(u*.67,2.724+(v-2.717)*.982,z) for u,v,z in vent.V]
 for old,q,bev in [('black.005',t,0),('black.006',bodies,0),('chrome.003',buckets,0),('glass',lens,0),('hazard.002',flash,0),('screen',optics,0),('grille',vent,0)]:
  q.emit(c,'Nose   /   '+old,parent=base,old=get(old),bevel=bev)
 plates(c,base,'Bonnet',[('Carrier',hood,0),('Idler',guard,.002)])
def cabin(c,base):
 from upholstery import pad
 seat=mat('14  |  Utility   •   seat trim',(.093,.097,.101),.691,stock='textileSeat',span=.226,bump=.000449,amp=.312)
 a=Batch();v=Batch();t=Batch();cushion=Batch();welt=[]
 for sign in sides:
  x=sign*.452
  a.plate(x,.992,.744,.511,.493,.273,ironwork,.08,.016,axis='z')
  pad(cushion,welt,(x,1.035,.918),.511,.507,.124,Matrix.Identity(3),seat,sign+3)
  pad(cushion,welt,(x,.783,1.323),.496,.821,.178,Matrix.Rotation(-pi/2+.12,3,'X'),seat,sign,True)
  a.plate(x,.746,1.849,.291,.141,.239,seat,.057,.022,rot=Euler((-.17,0,0)).to_matrix())
  for xx in (-.08,.08):v.cyl(x+xx,.764,1.72,.011,.204,tin,n=16)
  a.plate(x,1.188,2.298,.459,.061,.176,key,.036,.014,rot=Euler((.236,0,0)).to_matrix())
  a.box(.7*sign,.653,1.733,.123,.163,1.086,ironwork)
  a.rod((.73*sign,.761,1.806),(.687*sign,.983,.931),.021,gasket,10)
  a.plate(.728*sign,1.836,1.219,.173,.121,.146,black,.024,.007)
  for k in range(6):a.box(.729*sign,1.768,1.175+k*.018,.151,.017,.006,metal,(-.42,0,0))
 a.plate(0,1.876,1.177,1.78,.452,.327,key,.082,.02,axis='z')
 a.plate(0,1.662,1.276,.461,.14,.286,key,.046,.017,n=10,rot=Euler((.171,0,0)).to_matrix())
 a.plate(0,1.589,1.276,.391,.021,.214,smoke,.017,.004,rot=Euler((.17,0,0)).to_matrix())
 a.plate(-.433,1.738,1.401,.488,.267,.238,key,.083,.016,n=12)
 a.plate(-.433,1.602,1.403,.386,.023,.171,shadow,.042,.004)
 for dx in (-.105,.105):
  v.cyl(-.433+dx,1.59,1.4,.077,.015,ink,'y',38,.002)
  for j in range(14):
   angle=j*pi/14
   v.box(-.433+dx+.064*cos(angle),1.579,1.4+.064*sin(angle),.013,.003,.003,ivory,(0,-angle,0))
 # Handwheel and column.
 centre=Vector((-.433,1.398,1.354));normal=Matrix.Rotation(-.364,3,'X')
 pts=[centre+normal@Vector((.194*cos(k*pi/36),0,.194*sin(k*pi/36))) for k in range(73)]
 loom(c,'Cab   /   steering ring',[pts],rub,.018,parent=base)
 for k in [2,34,54]:a.rod(centre,pts[k],.026,ironwork,14)
 v.rod(centre,(-.433,1.783,1.136),.059,metal,24)
 a.plate(*centre,.192,.128,.164,key,.055,.019,n=10,rot=normal)
 a.box(0,1.378,2.185,.261,.058,.094,ironwork,(-.158,0,.124))
 a.rod((0,1.387,2.208),(0,1.292,2.319),.021,metal,12)
 a.plate(0,.862,2.414,1.527,.663,.114,key,.041,.009,axis='z')
 a.plate(.06,1.023,2.357,.443,.181,.071,iron,.029,.006,axis='z')
 a.plate(.06,1.023,2.321,.389,.14,.031,glints[5],.026,.006,axis='z')
 practical(c,base,'Cab   /   interior courtesy',(.06,1.023,2.296),(.156,1.144,1.232),1.82,(1.,.684,.378),.358,.131,135)
 plates(c,base,'Cab',[('Dashboard',a,.002),('Cluster and supports',v,0),('Cushions',cushion,0)])
 loom(c,'Cab   /   sewn trim',welt,wire,.003,parent=base)
def build(c):
 base=pack(c,'Service crew   /   root',(-9.281,-10.135,0),.147);b.context.view_layer.update()
 # Legacy batches are already in world coordinates. Maintain their world transforms.
 for o in list(s.objects):
  if (o.name.startswith('Service fleet') or o.name.startswith('Load space') or o.name.startswith('Roadside flash')) and o.parent is None:
   o.parent=base;o.matrix_parent_inverse=base.matrix_world.inverted()
 chassis(c,base);glasswork(c,base);front(c,base);cabin(c,base)
 import coach,foundry
 foundry.ladder(c,base)
 from cargo import cargo
 cargo(c,base)
 import nose
 nose.sidewall(c,base)
 import rolled
 rolled.build(c,base,get)
 coach.detail(c,base,(-.433,1.398,1.354),Matrix.Rotation(-.364,3,'X'),label,entry.glaze('Dashboard   •   covers','glass',.32,.016))
 for o in [*list(c.objects)]:
  if o.parent==base and o.name.startswith('Service fleet'):
   o.matrix_parent_inverse=Matrix.Identity(4)
