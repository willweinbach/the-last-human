"""A ribbed thermoformed overnight case. All components live under one travel pivot.
The perimeter zipper follows an arc-length path around the actual parting line.
"""
from stormwear import *
from trayfit import satin,chrome
from cardcage import mark
from microdrive import captive
from isolate import Press

pc=mat('14  |  Co-extruded   •   garnet',(.332,.046,.026),.378,.018,.206,stock='abs',span=.168,bump=.00019,fine=True,amp=.213,variation=.041,polish=.085)
strap=mat('14  |  Trim   •   saddle brown',(.057,.025,.015),.516,.001,.127,stock='grip',span=.063,bump=.000073,amp=.248,fine=True,variation=.074)
edgecoat=mat('14  |  Trim   •   cordovan',(.169,.026,.017),.432,.001,.179,stock='grip',span=.103,bump=.000057,amp=.161,fine=True)
web=mat('14  |  Gusset   •   nylon tape',(.038,.022,.019),.663,stock='caseWeave',span=.12,bump=.000217,amp=.23,fine=True)
bsdf(web).inputs['Sheen Weight'].default_value=.232
bronze=mat('14  |  Teeth   •   oxidised nickel',(.188,.123,.077),.318,.779,.082,stock='machineSatin',span=.104,bump=.000014,amp=.077,fine=True)
leather=mat('14  |  Travel tag   •   saddle',(.294,.111,.037),.516,.001,.137,stock='grip',span=.041,bump=.000089,amp=.307,fine=True)
# Co-extruded top skin with integral pressed flutes and return around all four corners.
X=.243;Y=.1575;H=.3395;R=.051;Z0=.43
def mold(x,y,z,side):
 corner=Vector((np.clip(x,-X+R,X-R),min(y,Y-R),np.clip(z,-H+R,H-R)))
 delta=Vector((x,y,z))-corner
 normal=delta.normalized()
 q=corner+R*normal
 # A small crown in the backing and steep-shouldered flutes terminating in a round cap.
 f=min(1.,(X-abs(x))/.087,(H-abs(z))/.077)
 crown=.002163*max(0.,f)*(1.-(x/X)**2)*(1.-(z/H)**2)
 gap=abs(x-.054*max(-3,min(3,round(x/.054))))
 tip=max(0.,abs(z+.009)-.219)
 flute=.009771*exp(-((gap/.01253)**2+(tip/.026)**2)**1.617)
 q.y+=(crown+flute)*max(0.,normal.y)**2
 q.y*=side;normal.y*=side;q.z+=Z0
 return q,normal

def shell(a,b,s):
 cache={}
 def pad(i,surface):
  if i not in cache:
   k=len(a.V)
   q,n=mold(*i,s)
   a.V.append(q);cache[i]=k
  return cache[i]
 def quad(v,reverse):
  ind=tuple(pad(p,0) for p in v)
  a.face(ind[::-1] if reverse else ind,pc,smooth=True)
 # Nonuniform layout follows the press. Deliberately no edge is split midway beside a neighbouring face.
 xx=np.linspace(-X,X,181).tolist()
 zz=np.r_[np.linspace(-H,-.206,46)[:-1],np.linspace(-.206,.194,18)[:-1],np.linspace(.194,H,46)].tolist()
 yy=np.r_[np.linspace(.006,.105,5)[:-1],np.linspace(.105,Y,16)].tolist()
 for x0,x1 in zip(xx,xx[1:]):
  for z0,z1 in zip(zz,zz[1:]):
   quad(((x0,Y,z0),(x1,Y,z0),(x1,Y,z1),(x0,Y,z1)),s>0)
 for sign in sides:
  for y0,y1 in zip(yy,yy[1:]):
   for x0,x1 in zip(xx,xx[1:]):
    quad(((x0,y0,sign*H),(x1,y0,sign*H),(x1,y1,sign*H),(x0,y1,sign*H)),sign*s<0)
   for z0,z1 in zip(zz,zz[1:]):
    quad(((sign*X,y0,z0),(sign*X,y1,z0),(sign*X,y1,z1),(sign*X,y0,z1)),sign*s<0)
 # Close the volume at the parting face on the actual perimeter, including the corner radii.
 rim=[(x,yy[0],-H) for x in xx[:-1]]+[(X,yy[0],z) for z in zz[:-1]]+[(x,yy[0],H) for x in xx[:0:-1]]+[(-X,yy[0],z) for z in zz[:0:-1]]
 idx=[pad(p,0) for p in rim]
 # Join straight runs to an interior lip. These are not coplanar polygons with collinear n-gon ears.
 centre=len(a.V);a.V.append((0.,yy[0]*s,Z0))
 for k,j in enumerate(idx):
  a.face((centre,j,idx[(k+1)%len(idx)]) if s>0 else (centre,idx[(k+1)%len(idx)],j),pc)
 # A TPU cup wraps the whole trihedral corner. Inset into the shell by 0.61 mm.
 for xside in sides:
  for zside in sides:guard(b,xside,zside,s)

def guard(a,sx,sz,sy):
 # A geodesic moulding over the pressure points with flat webs on each side.
 N=14
 xs=np.linspace(.164,X,N+1);zs=np.linspace(.256,H,N+1);ys=np.linspace(.071,Y,N+1)
 # Surfaces share their vertices, including the crease around the case.
 lookup={};panels=[]
 def point(x,y,z):
  i=(x,y,z)
  if i not in lookup:
   p,n=mold(x*sx,y,z*sz,sy)
   taper=min(1.,max(0.,(x-.164)*138),max(0.,(z-.256)*126),max(0.,(y-.071)*147))
   lookup[i]=len(a.V)
   a.V.extend([p+n*(.00166+.00238*taper),p-n*.00061])
  return lookup[i]
 def panel(p,reverse):
  h=tuple(point(*u) for u in p)
  panels.append(h[::-1] if reverse else h)
 for i in range(N):
  for j in range(N):
   x,xx=xs[i:i+2];z,zz=zs[j:j+2];y,yy=ys[j:j+2];v,vv=ys[i:i+2]
   panel(((x,Y,z),(xx,Y,z),(xx,Y,zz),(x,Y,zz)),sx*sz*sy>0)
   panel(((x,y,H),(xx,y,H),(xx,yy,H),(x,yy,H)),sx*sz*sy<0)
   panel(((X,v,z),(X,vv,z),(X,vv,zz),(X,v,zz)),sx*sz*sy<0)
 boundary=set()
 for f in panels:
  for k,j in zip(f,f[1:]+f[:1]):
   if (j,k) in boundary:boundary.remove((j,k))
   else:boundary.add((k,j))
  a.face(f,strap,smooth=True);a.face(tuple(j+1 for j in reversed(f)),strap,smooth=True)
 for i,j in sorted(boundary):a.face((j,i,i+1,j+1),strap,smooth=True)
 q,n=mold(sx*.185,Y,sz*.277,sy)
 a.profile(q,[(.00361,.00634),(.0041,.00642),(.0051,.00614),(.00556,.00477),(.00556,.00261),(.00542,.00242)],bronze,'z',28,head=iron,rot=n.to_track_quat('Z','X').to_matrix())


def contours(r=.0535,x=.246,z=.342):
 # Uniform samples, starting at the top. The reversed tangent crossed with +Y points radially out.
 long=2*(z-r);short=2*(x-r);bend=pi*r*.5
 lengths=[short,long,short,long]
 perimeter=2*(long+short)+4*bend
 def at(q):
  q=q%perimeter;ang=pi/2
  for i in range(4):
   c0=(1,-1,-1,1)[i]*(x-r);c1=(1,1,-1,-1)[i]*(z-r)
   if q<lengths[i]:
    u=c0+r*cos(ang)-q*sin(ang);v=c1+r*sin(ang)+q*cos(ang)
    break
   q-=lengths[i]
   c0=( -1,-1,1,1)[i]*(x-r);c1=(1,-1,-1,1)[i]*(z-r)
   if q<bend:
    ang+=q/r;u=c0+r*cos(ang);v=c1+r*sin(ang)
    break
   q-=bend;ang+=pi/2
  return Vector((u,0,Z0+v)),Vector((-sin(ang),0,cos(ang))),Vector((cos(ang),0,sin(ang)))
 return perimeter,at

def edging(c,root):
 a=Batch();teeth=Batch();path=[];cord=[]
 # Support on an inward return. It continues under both shell halves.
 a.forming=3
 a.plate(0,0,Z0,.491,.039,.683,web,.054,.0035,21)
 a.plate(0,0,Z0,.492,.014,.684,strap,.054,.0018,21)
 p,at=contours()
 N=round(p/.00466)
 stitch=Batch()
 for side in sides:
  cord.append([at(j*p/576)[0]-at(j*p/576)[2]*.00174+Vector((0,.019*side,0)) for j in range(576)])
  path.append([at(j*p/576)[0]+Vector((0,.00674*side,0)) for j in range(576)])
  for i in range(N):
   f=(i+(.486 if side>0 else 0.))*p/N
   point,T,D=at(f)
   # Pair of interlocking nickel sliders on the two tapes.
   basis=Matrix((-T,Vector((0,1,0)),D)).transposed()
   center=point+Vector((0,.00257*side,0))+D*.000514
   teeth.plate(*center,.00338,.00511,.00294,bronze,.000713,.000322,2,'z',rot=basis)
   teeth.plate(*(point+D*.000614+Vector((0,-.00046*side,0))),.00191,.00213,.00278,bronze,.000518,.000243,1,'z',rot=basis)
   rim=point+Vector((0,.0121*side,0))-D*.000467
   stitch.rod(rim-.00149*T,rim+.00149*T,.000264,strap,7)
 a.emit(c,'Overnight   /   expanding gusset',parent=root,old=orig('dry_black.002'))
 teeth.emit(c,'Overnight   /   zipper chain',parent=root,old=orig('dry_steel.003'))
 stitch.emit(c,'Overnight   /   saddle seams',parent=root)
 for o in [loom(c,'Overnight   /   piping',cord,edgecoat,.00284,res=3,parent=root,old=orig('claret.001')),loom(c,'Overnight   /   coil seam',path,web,.00189,res=2,parent=root)]:
  for cur in o.data.splines:cur.use_cyclic_u=True

def luggage_lock(c,root):
 # Right-hand catch straddles the seam. Two trapezoidal pulls dock in the safety catches.
 a=Batch();a.forming=3
 x=-.246
 a.plate(x-.0017,0,.615,.007,.033,.165,key,.008,.0021,6,'x')
 a.plate(x-.008,0,.615,.012,.029,.149,iron,.007,.00247,7,'x')
 a.plate(x-.01408,0,.596,.0024,.018,.059,black,.004,.00068,5,'x')
 for h in range(3):
  z=.581+h*.0151
  a.cyl(x-.012,0,z,.0092,.0122,lap,'z',28,.00063)
  a.cyl(x-.012,0,z,.0093,.01054,web,'z',26,.00041)
  for j in (-2,-1,0,1,2):
   ang=2*pi*j/11
   p=Vector((x-.012-.009325*cos(ang),.009325*sin(ang),z))
   offset=len(a.V)
   mark(a,str((9-h+j)%10),0.,0.,0.,.00452,label)
   rot=axis(-pi/2-ang)
   a.V[offset:]=[p+rot@Vector(v) for v in a.V[offset:]]
 for sg in sides:
  a.plate(x-.0147,0,.615+sg*.0604,.006,.0177,.016,strap,.0043,.000791,4,'x')
  a.plate(x-.019,0,.615+sg*.0604,.00468,.0141,.0088,bronze,.0022,.000827,4,'x')
  z=.615+sg*.0931
  a.plate(x-.0036,0,z,.0094,.0173,.0254,bronze,.0051,.00174,5,'x')
  a.rod((x-.009,-.004,z+sg*.005),(x-.009,.004,z+sg*.005),.00339,chrome,20,.0008)
  i0=Vector((x-.011,0,z+sg*.005));i1=Vector((x-.021,0,z-sg*.03344));gap=Vector((0,.005,0))
  for k in sides:
   p=i0+gap*k;q=i1+gap*k
   a.rod(p,q,.00218,satin,16,.00068)
   a.rod(p,i0,.00218,satin,16,.00027)
  a.rod(i1-gap*1.22,i1+gap*1.22,.00223,satin,16,.00047)
 a.cyl(x-.01498,0,.639,.0098,.00411,bronze,'x',36,.00055)
 a.cyl(x-.0178,0,.639,.0061,.00264,nick,'x',36,.00047)
 a.plate(x-.0193,0,.639,.00081,.002,.00763,black,.00062,.00012,3,'x')
 a.emit(c,'Overnight   /   barrel lock and pullers',parent=root)


def casters(c,p):
 g=Batch();a=Batch();g.forming=3
 # Four twin wheels remain individually aligned to their last swivel position.
 for i in sides:
  for j in sides:
   ang=-1.33*j+.431*i
   rot=axis(ang);centre=Vector((.184*i,.108*j,0))
   def q(v):return centre+rot@Vector(v)
   a.plate(*centre.xy,.0937,.073,.073,.025,key,.019,.0037,6,'z')
   a.plate(*centre.xy,.0839,.059,.062,.0096,strap,.018,.0011,6,'z')
   a.profile(centre,[(.056,.013),(.062,.014),(.067,.0171),(.068,.026),(.074,.026),(.075,.024),(.079,.024),(.08,.021)],iron,'z',36)
   a.cyl(centre.x,centre.y,.073,.02638,.00267,bronze,n=40,ch=.00038)
   g.plate(*q((0,-.01061,.049)),.0179,.034,.052,key,.008,.002,5,rot=rot@Matrix.Rotation(-.62,3,'X'))
   g.rod(q((0,-.003,.062)),q((0,-.031,.0319)),.00824,iron,20,.00061)
   # Moulded hub cover, steel shoulder axle and a crowned urethane contact band.
   a.rod(q((-.0367,-.031,.03187)),q((.0367,-.031,.03187)),.005,chrome,20,.00027)
   for side in sides:
    swivel=rot@Matrix.Rotation(0. if side==1 else pi,3,'Z')
    axle=q((0,-.031,.03191))
    g.profile(axle,[(.00907,.0206),(.00948,.027),(.0101,.0298),(.0117,.03127),(.013,.0318),(.0158,.032),(.022,.032),(.024,.0317),(.0253,.03087),(.0264,.02925),(.0277,.026),(.0277,.023),(.0273,.0224)],rub,'x',52,rot=swivel)
    a.profile(axle,[(.0269,.0229),(.0277,.0232),(.0283,.0227),(.0286,.0216),(.0286,.0187),(.0279,.0179),(.0279,.0127),(.0283,.0117),(.0293,.011)],nick,'x',44,rot=swivel)
    a.profile(axle,[(.029,.011),(.0306,.0108),(.0312,.0101),(.0312,.00847),(.03197,.00819),(.03244,.00761),(.03244,.0037),(.032,.00321)],satin,'x',40,head=iron,rot=swivel)
    # Broad cap closes the outer side of the axle.
    a.profile(axle,[(.0312,.0078),(.0356,.00781),(.0369,.00717),(.0372,.00661),(.0372,.00316),(.03738,.00276)],strap,'x',32,head=bronze,rot=swivel)
    for k in range(6):
     th=k*pi/3+.173*j+.977*i
     a.cyl(*(axle+swivel@Vector((.02804,.0158*cos(th),.0158*sin(th)))),.00241,.00072,iron,'x',16,.00012,rot=swivel)
 g.emit(c,'Overnight   /   suspension and tyres',parent=p,old=orig('dry_graphite.001'))
 a.emit(c,'Overnight   /   caster axles and hubs',parent=p)

def trolley(c,p):
 sockets=Batch();foot=Batch();outer=Batch();sides1=Batch();stops=Batch();clamps=Batch();end=Press();control=Press()
 for side in sides:
  x=.084*side
  sockets.plate(x,.119,.759,.059,.067,.052,key,.0144,.0059,7,'z')
  sockets.plate(x,.124,.7857,.044,.043,.0061,strap,.00916,.00141,7,'z')
  outer.plate(x,.124,.857,.027,.021,.147,satin,.0068,.00079,7,'z')
  sides1.plate(x,.124,.9901,.022,.0162,.1446,al,.0052,.00076,7,'z')
  stops.plate(x,.124,.921,.0307,.0263,.0181,key,.0071,.00123,6,'z')
  stops.plate(x,.124,.9304,.0277,.0219,.00311,iron,.0057,.00054,5,'z')
  stops.plate(x,.124,1.05358,.0252,.0249,.018,strap,.0061,.00161,6,'z')
  for z in (.824,.869,.888):
   stops.cyl(x,.13466,z,.00223,.00089,iron,'y',20,.00029)
  stops.cyl(x,.13489,.911,.00321,.00165,nick,'y',20,.00037)
  for h in (.792,.913):
   foot.plate(x,.11343,h,.004,.00076,.014,iron,.00113,.000142,4)
  for k in sides:
   foot.cyl(x+.019*k,.107,.7859,.00366,.00184,bronze,n=20,ch=.00043)
  # The leather carry handle pivots on two inset brackets with visible bushings.
  clamps.plate(.111*side,-.069,.765,.054,.051,.024,key,.0137,.00338,7,'z')
  clamps.plate(.111*side,-.069,.777,.046,.044,.0078,strap,.012,.00174,7,'z')
  for d in sides:
   clamps.plate(.111*side,-.069+.0177*d,.781,.033,.007,.024,iron,.0057,.0013,7)
  clamps.cyl(.111*side,-.069,.784,.00597,.046,bronze,'y',28,.0012)
  captive(clamps,.111*side,-.091,.784,.00462,chrome,.394*side,False)
 coords=[(-.111,-.069,.784),(-.103,-.069,.807)]
 coords+= [(-.082-.021*cos(k*pi/18),-.069,.807+.021*sin(k*pi/18)) for k in range(1,10)]
 coords+= [( .082+.021*sin(k*pi/18),-.069,.807+.021*cos(k*pi/18)) for k in range(10)]
 coords+=[(.111,-.069,.784)]
 loom(c,'Overnight   /   lifting bail',[coords],strap,.0127,parent=p,res=6,old=orig('dry_rubber.004'))
 clamps.plate(0,-.069,.827,.157,.031,.027,strap,.012,.0049,6)
 for i in sides:clamps.cyl(.076*i,-.069,.827,.016,.007,bronze,'x',32,.00127)
 end.plate(0,.124,1.075,.209,.047,.039,strap,.016,.009,8)
 end.plate(0,.124,1.05981,.169,.036,.013,key,.0064,.0039,7)
 end.plate(0,.124,1.0946,.097,.031,.0026,iron,.0091,.00061,6,'z')
 control.plate(0,.124,1.0971,.086,.0239,.0054,satin,.008,.0013,9,'z')
 for k in range(5):control.plate(.00441*k-.00882,.124,1.09987,.0016,.014,.00069,chrome,.000612,.000119,4,'z')
 for a,key1 in ((sockets,'dry_black.001'),(outer,'dry_steel.002'),(sides1,'dry_alum.003'),(stops,'dry_graphite.002'),(end,'dry_black.003'),(control,'dry_alum.004')):
  a.emit(c,'Overnight   /   pull handle',parent=p,old=orig(key1))
 foot.emit(c,'Overnight   /   pin hardware',parent=p)
 clamps.emit(c,'Overnight   /   pivoting hand grip',parent=p)

def equip(c):
 for k,n in [('dry_black',16),('dry_rubber',192),('dry_steel.001',96),('dry_alum.002',320)]:
  removed=locate(orig(k),lambda p,d,v:-8.263<p[0]<-7.59 and 1.357<p[1]<2.032)
  assert removed==n,(k,removed)
 p=pack(c,'Overnight   /   pomegranate',(-7.91,1.689,.188),pi-.33)
 a=Batch();b=Batch()
 for side in sides:shell(a,b,side)
 a.emit(c,'Overnight   /   formed shell',parent=p,old=orig('claret'))
 b.emit(c,'Overnight   /   moulded corners',parent=p,old=orig('dry_rubber.003'))
 edging(c,p);luggage_lock(c,p)
 casters(c,p);trolley(c,p)
 identity(c,p,a)


def identity(c,root,skin):
 # The visitor's tag in the companion unit is centred at (-7.954, -20.318, .641).
 # Solve for the contact at the proudest rib of the pressed face under the leather.
 from stockmark import stamp
 R=Euler((.0546,.0823,.0214)).to_matrix()
 v=np.asarray(skin.V);p=Vector((.1044,-.1681,.64082))
 for i in range(3):
  rel=(v-np.array(p))@np.array(R)
  keep=(abs(rel[:,0])<.0347)&(abs(rel[:,2])<.0554)
  p.y+=(rel[keep,1].min()-.001581)/R[1][1]
 tag=pack(c,'Overnight   /   041 0081',p,R.to_euler());tag.parent=root
 case=Batch();a=Batch();k=Batch();case.forming=3
 case.plate(0,0,0,.0723,.00324,.1126,leather,.00642,.00059,8)
 case.plate(0,-.001642,0,.07036,.001,.1103,strap,.00517,.00031,8)
 case.plate(0,-.002155,0,.06619,.00083,.1061,leather,.00327,.00029,8)
 # Fitted slip with the same 55 × 95 insert, letterpress and human-readable retrieval number.
 case.plate(0,-.002639,0,.056,.000163,.0966,ivory,.00172,.000061,6)
 for txt,z,h in [('KST',.029,.0106),('VISITOR',.015,.0041),('INTAKE    07',-.019,.0038),('041   0081',-.032,.00382)]:
  mark(k,txt,0,-.002722,z,h,ink)
 stamp(a,'0410081',0,-.002716,-.003,.047,.0155,ink)
 for z in (.0401,-.0401):a.box(0,-.002771,z,.043,.000116,.00102,red)
 import entry
 crystal=entry.glaze('Slip   •   acetate','glass',.107,.061)
 cover=Batch()
 cover.plate(0,-.002937,0,.0573,.000221,.0982,crystal,.00171,.000085,7)
 cover.emit(c,'Overnight   /   clear slip',parent=tag)
 thread=Batch()
 for i in sides:
  case.plate(.02913*i,-.00288,0,.00278,.000846,.10083,strap,.00062,.000254,6)
  case.plate(0,-.00288,.04967*i,.0584,.000846,.00256,strap,.00057,.00018,6)
  for j in range(-17,18):
   thread.rod((.031711*i,-.00266,.00283*j-.00091),(.031705*i,-.00266,.00283*j+.00096),.000173,label,8)
  for j in range(-9,10):
   thread.rod((.00291*j-.00094,-.00266,.051388*i),(.00291*j+.00094,-.00266,.051388*i),.00017,label,8)
 # Stitched return around a wire loop at the upper end.
 case.plate(0,.00008,.0557,.0091,.0041,.0144,strap,.00132,.000713,7)
 case.cyl(0,-.0021,.05437,.00239,.00167,bronze,'y',32,.00044)
 sleeve(case,(0,.00022,.0651),.00711,.00582,.00152,bronze,'y',.000395,52)
 a.emit(c,'Overnight   /   retrieval',parent=tag)
 case.emit(c,'Overnight   /   leather and hardware',parent=tag)
 thread.emit(c,'Overnight   /   linen thread',parent=tag)
 k.emit(c,'Overnight   /   ticket',parent=tag)
 # A double waxed cord. The loop encloses the leather handle outside the rolled grip.
 q=p+R@Vector((0,.00022,.069826))
 top=[(.086,-.069+.013881*cos(t),.8277+.013881*sin(t)) for t in np.linspace(pi+.516,-.702,34)]
 def arc(a,b,h,d,N=14):
  return [Vector(a)*(1-t)**3+Vector(b)*(3*t*(1-t)**2)+Vector(h)*(3*t*t*(1-t))+Vector(d)*t**3 for t in np.linspace(0,1,N+1)[:-1]]
 L=Vector((.0945,-.108,.79957));other=L+Vector((.0031,.0003,0))
 path=arc(L,(.087,-.094,.81),(.086,-.085,.819),top[0])+top[:-1]
 path+=arc(top[-1],(.086,-.065,.8041),(.096,-.094,.808),other)
 u=[q+R@Vector((0,.00385*sin(t),.00385*(1-cos(t)))) for t in np.linspace(-pi/2,pi/2,35)]
 front=u[0];back=u[-1]
 path+=arc(other,(.101,-.159,.757),front+Vector((0,0,.053)),front,23)
 path+=u[:-1]
 path+=arc(back,back+Vector((0,0,.052)),(.099,-.156,.761),L,23)
 cord=loom(c,'Overnight   /   waxed cord',[path],strap,.001143,parent=root,res=3)
 cord.data.splines[0].use_cyclic_u=True
 crimp=Batch();pos=(L+other)*.5;rot=Vector((-.196,.836,.633)).to_track_quat('Z','Y').to_matrix()
 crimp.cyl(*pos,.00298,.00848,bronze,n=32,ch=.000378,rot=rot)
 crimp.emit(c,'Overnight   /   binding',parent=root)
 tag['clearance_mm']=float((rel[keep,1].min()-.00162)*1e3)

