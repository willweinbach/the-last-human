"""Small works at intake. Local offsets match the 952 and 1136 mm work surfaces."""
from weatherkit import *
from parts import locate
prefix='Intake · suspended ceiling and affidavit counter · '
get=lambda k:D.objects[prefix+k]
def pointer(c):
 base=pack(c,'Pointing device   /   shell and wheel',(.426,2.539,.952),.127)
 def pick(p,d,q):
  return abs(p[0]-.426)<.012 and abs(p[1]-2.539)<.039 and abs(p[2]-.97)<.021 and d[0]<.072
 candidates=[]
 for o in list(s.objects):
  if o.name.startswith(prefix) and o.type=='MESH' and any(k in o.name for k in ('keycaps.002','dry_black','dry_rubber')):
   if locate(o,pick) and o.get('reuse_shell'):candidates.append(o)
 a=Batch();v=Batch();g=Batch()
 # C2-ish Hermite sections over independently measured width and height offsets.
 stations=[(-.056,.006,.015),(-.054,.015,.021),(-.048,.024,.028),(-.033,.0305,.037),(-.016,.0315,.04),(.004,.0298,.037),(.024,.0304,.0325),(.042,.0298,.024),(.051,.027,.02),(.056,.02,.017),(.057,.005,.015)]
 def radius(y):
  j=max(0,min(len(stations)-2,next((k for k,r in enumerate(stations) if r[0]>=y),len(stations)-1)-1))
  t=(y-stations[j][0])/(stations[j+1][0]-stations[j][0])
  def h(key):
   z=[stations[max(0,min(j+i,len(stations)-1))][key] for i in (-1,0,1,2)]
   return z[1]+.5*t*(z[2]-z[0]+t*(2*z[0]-5*z[1]+4*z[2]-z[3]+t*(-z[0]+3*z[1]-3*z[2]+z[3])))
  return h(1),h(2)
 def pt(y,q,k=1):
  w,h=radius(y);off=sin(q)
  return (w*cos(q)*k,y,.012+((h-.012)*off**.846 if off>=0 else .0106*off)*k)
 # At each station the section goes from +X, over +Z and around the sole.
 n=48;stations_y=[a0[0]+(a1[0]-a0[0])*j/6 for a0,a1 in zip(stations,stations[1:]) for j in range(6)]+[stations[-1][0]]
 for j,y in enumerate(stations_y):
  top=n*j
  for k in range(n):a.V.append(pt(y,2*pi*k/n))
  if j:
   for k in range(n):
    l=top-n+k;p=top-n+(k+1)%n
    a.face((l,l+n,p+n,p),key if k<24 else rub,smooth=True)
 a.face(tuple(range(n)),key);a.face(tuple(reversed(range(len(a.V)-n,len(a.V)))),key)
 for sign in sides:
  v.plate(0,.031*sign,.0014,.036,.016,.0029,rub,.004,.0006,axis='z')
  # Two moulded rocker panels follow the crown, with an 0.8 mm parting line and thumb relief.
  N=29;M1=68;off=len(g.V)
  for layer in [1.027, .993]:
   for j in range(M1):
    t=j/(M1-1)
    for k in range(N):
     u=k/(N-1)
     y=-.007+.058*t+.0051*(1-u*u)*(1-t)
     w,h=radius(y);hole=.00054+.0052*max(0,1-((y-.0284)/.0151)**6)**.5
     q=pi/2+sign*(math.asin(hole/w)+(1.269-math.asin(hole/w))*u)
     g.V.append(pt(y,q,layer))
  for j in range(M1-1):
   for k in range(N-1):
    ix=off+j*N+k
    face=(ix,ix+1,ix+N+1,ix+N)
    if sign>0:face=tuple(reversed(face))
    g.face(face,cold,smooth=True)
    g.face(tuple(reversed([p+N*M1 for p in face])),key,smooth=True)
  rim=[*range(N-1),*range(N-1,N*M1-1,N),*range(N*M1-1,N*(M1-1),-1),*range(N*(M1-1),0,-N)]
  for k,l in enumerate(rim):
   l+=off;other=off+rim[(k+1)%len(rim)]
   f=(other,l,l+N*M1,other+N*M1)
   g.face(tuple(reversed(f)) if sign>0 else f,iron)
 v.cyl(0,.028,.031,.0087,.0081,rub,'x',40,.001)
 v.cyl(0,.028,.031,.007,.0086,iron,'x',32,.001)
 for i in range(29):
  theta=2*pi*i/29
  v.box(0,.028-.00856*sin(theta),.031+.00856*cos(theta),.0062,.00077,.00081,key,(theta,0,0))
 v.cyl(0,.0578,.012,.0046,.011,wire,'y',20,.001)
 v.plate(0,-.035,.0346,.008,.002,.0011,glints[4],.0013,.00029,axis='z',rot=Euler((.542,0,0)).to_matrix())
 parts=[]
 for family,q in [('Optical base',a),('Moulded paddles',g),('Scroll and relief',v)]:
  old=candidates.pop(0) if candidates else None
  if old:del old['reuse_shell']
  parts.append(q.emit(c,'Mouse   /   '+family,parent=base,old=old))
 assert not candidates
 # Correct the table grain to run with the board, and take the glare off of the key legends.
 desk=mat('14  |  Desktop   •   satin birch',(.316,.235,.146),.419,0,.141,stock='beechDesk',span=.844,bump=.000113,amp=.243,polish=.071)
 p=next(n for n in desk.node_tree.nodes if n.type=='TEX_COORD')
 r=desk.node_tree.nodes.new('ShaderNodeVectorRotate');r.location=(-1853,189);r.rotation_type='Z_AXIS';r.inputs['Angle'].default_value=pi/2
 p.location.x=-2058;dest=p.outputs['Object'].links[0].to_socket
 desk.node_tree.links.new(p.outputs['Object'],r.inputs['Vector']);desk.node_tree.links.new(r.outputs['Vector'],dest)
 o=get('birch.001');o.data.materials[0]=desk
 for m in ('Counter keyboard','Counter function key'):
  p=bsdf(W(m))
  if not p.inputs['Roughness'].is_linked:p.inputs['Roughness'].default_value=.42
def ledger(c):
 # Retain the cupped folio profile. Rebuild the top two sheets with closed thickness, developed ruling and fitted typesetting.
 root=pack(c,'Entry book   /   linen and stock',(.944,3.423,1.136),.127)
 item=get('paper')
 count=locate(item,lambda p,d,q:len(q)==42 and abs(p[0]-.944)<.126 and abs(p[1]-3.423)<.041)
 assert count==84,count
 paper=mat('14  |  Entry book   •   rag stock',(.75,.702,.601),.748,stock='paper',span=.137,bump=.000036,amp=.125)
 line=mat('14  |  Ruling   •   blue grey',(.196,.254,.26),.721,stock='pigment',span=.082,bump=.000009,amp=.134)
 navy=mat('14  |  Ballpoint   •   blue black',(.017,.036,.071),.533,stock='pigment',span=.017,bump=.000008,amp=.195)
 leaf=Batch();writing=Batch();txt=[]
 def rise(x):
  t=min(1,abs(x)/.201)
  return .0129+.0122*sin((t**.56)*2.4)
 def block(x,y,w,h,material,thick=.000016):
  off=len(writing.V);L=max(1,math.ceil(w/.00131))
  for j in range(L+1):
   xx=x+(j/L-.5)*w
   for yy,d in ((-h/2,0),(h/2,0),(h/2,thick),(-h/2,thick)):writing.V.append((xx,y+yy,rise(xx)+d-.0000018))
   if j:
    for u in range(4):
     i=off+4*(j-1);l=(u+1)%4
     writing.face((i+u,i+l,i+l+4,i+u+4),material)
  writing.face(tuple(reversed(range(off,off+4))),material)
  writing.face(tuple(range(off+4*L,off+4*L+4)),material)
 def type_line(body,x,y,size,material,style=1,turn=0):
  d=lettering(c,body,(x,y,0),size,material,style,rot=(0,0,turn),thick=.000013,parent=root)
  txt.append(d)
 for sign in sides:
  N=232;off=len(leaf.V)
  for j in range(N+1):
   x=sign*(.000456+.2005*j/N)
   for y,h in [(-.14397,-.00016),(.14397,-.00016),(.14397,0),(-.14397,0)]:leaf.V.append((x,y,rise(x)+h))
   if j:
    for k in range(4):
     t=off+4*(j-1);f=(t+k,t+(k+1)%4,t+(k+1)%4+4,t+k+4)
     leaf.face(f if sign>0 else tuple(reversed(f)),paper,smooth=k in [1,3])
  f=tuple(range(off,off+4));f1=tuple(range(off+4*N,off+4*N+4))
  leaf.face(f if sign<0 else tuple(reversed(f)),paper);leaf.face(f1 if sign>0 else tuple(reversed(f1)),paper)
  mid=.1035*sign
  type_line('KESTREL   /   07',mid-.057,.125,.009,ink,0)
  type_line('OPERATIONS     '+('0164' if sign<0 else '0165'),mid+.058,.125,.0047,line)
  block(mid,.115,.168,.0015,ink)
  for x,title in [(-.070,'TIME'),(-.031,'STATION'),(.017,'WORK ORDER'),(.062,'INITIALS')]:
   type_line(title,mid+x,.108,.00424,ink)
  for j in range(18):block(mid,.101-j*.013,.168,.00027 if j else .00052,line)
  for dx in (-.084,-.056,-.006,.042,.084):block(mid+dx,-.0096,.00028,.2213,line)
  type_line('SOUTH   /   ACCESS REGISTER',mid-.041,-.132,.0042,line)
  type_line('K 07   •   002',mid+.057,-.132,.0042,line)
  # Keep forms sparse. Pressure varies across short pen strokes and departures from the baseline.
  events=[('21.55','Gate','IN  01'),('22.17','Plant','341'),('22.41','Roof','246'),('23.36','Cooling','462'),('00.04','Hall','07'),('01.22','Relay','491'),('01.41','Gate','B2'),('02.03','Plant','512')] if sign<0 else []
  for j,row in enumerate(events):
   y=.0945-j*.013
   for text,x in zip(row,(-.069,-.032,.017)):
    type_line(text,mid+x+R.uniform(-.002,.002),y+R.uniform(-.0008,.0008),R.uniform(.0054,.0067),navy,3,R.uniform(-.082,.083))
   # Different initials use short paths with real pressure changes and an occasional underline.
   glyphs={'J':[(.2,.7),(.95,.72),(.6,.66),(.408,-.449),(.261,-.641),(.026,-.6),(-.05,-.28)],'A':[(-.19,-.55),(.56,.68),(.713,-.41),(.943,-.28),(.097,-.051),(.864,.069)],'V':[(0,.51),(.091,.683),(.31,-.681),(.92,.76)],'M':[(-.08,-.48),(.308,.73),(.369,-.233),(.9,.691),(.757,-.329),(1.2,.118)],'T':[(0,.569),(.59,.721),(1.2,.62),(.518,.527),(.309,-.573),(.44,-.368)],'L':[(.759,.331),(.618,.659),(.287,.419),(.39,-.316),(-.132,-.543),(.448,-.412),(.913,-.473)],'S':[(.841,.536),(.646,.617),(.132,.286),(.11,.018),(.669,-.141),(.684,-.351),(.394,-.557),(-.119,-.483)]}
   sx=R.uniform(.0044,.0071);sy=R.uniform(.0037,.0056);x0=mid+.052+R.uniform(-.002,.003)
   for k,char in enumerate(['JV','MT','JV','AL','ST','MT','LS','AT'][j]):
    points=[(x0+sx*(u+k),y+v*sy+R.uniform(-.00017,.00017)) for u,v in glyphs[char]]
    if j in [2,3,7] and k==1:points.extend([(x0+sx*2.3,y-.0017),(x0-.0019,y-.0038)])
    pts=[(xx,yy,rise(xx)+.000041) for xx,yy in points]
    for start,end in zip(pts,pts[1:]):writing.rod(start,end,R.uniform(.000108,.000173),navy,6)
 # Convert the impressions to real surface-following type. Avoid floating labels over the curved binding.
 b.context.view_layer.update();dg=b.context.evaluated_depsgraph_get()
 for obj in txt:
  tmp=b.data.meshes.new_from_object(obj.evaluated_get(dg));start=len(writing.V)
  # Font outlines and caps use separate points. Close the printed shapes on each line first.
  points,source=np.unique(np.asarray([q.co for q in tmp.vertices]).round(8),axis=0,return_inverse=True)
  source=source.ravel()
  for p in points:
   x,y,z=obj.matrix_local@Vector(p);writing.V.append((x,y,z+rise(x)+.0000039))
  for poly in tmp.polygons:writing.face(tuple(start+int(source[i]) for i in poly.vertices),obj.data.materials[0])
  b.data.objects.remove(obj,do_unlink=True);b.data.meshes.remove(tmp)
 leaf.emit(c,'Folio   /   turned leaves',parent=root)
 writing.emit(c,'Folio   /   ink and typesetting',parent=root)
 # Solve the support tangent for the actual pen on its bowed page. The soft rubber
 # sleeve and the back of the barrel define the two contacts, with 0.04 mm of compression.
 origin=Vector((.944,3.423,1.136))+axis(.127)@Vector((.071,-.01,.031))
 direc=axis(.127-.981)
 def clearance(u,r):return rise(.071+u*cos(.981))+r-.031
 samples=[(u,clearance(u,.0055 if u<-.021 else .0051)) for u in np.linspace(-.056,.062,300)]
 slope,bias=min([(a,max(y-a*u for u,y in samples)) for a in np.linspace(-.114,.115,181)],key=lambda l:l[1])
 def off(co):
  x,y,z=direc.transposed()@(co-origin)
  return (bias+slope*x-.00004 if -.0805<x<.0715 and abs(y)<.0059 and abs(z)<.0061 else 0)
 for o in list(s.objects):
  if o.type!='MESH' or not o.name.startswith(prefix) or not any(k in o.name for k in ('dry_graphite','dry_steel','dry_rubber')):continue
  for vert in o.data.vertices:vert.co.z+=off(vert.co)
 for poly in get('dry_steel.002').data.splines:
  for vert in poly.points:vert.co.z+=bias+slope*(direc.transposed()@(vert.co.xyz-origin)).x-.00004
 root['pen_support_dz']=float(bias);root['barrel_slope']=float(slope)
 # Issue card on the desk, aligned to the clipped holder.
 tag=pack(c,'Badge   /   south entrance',(.69,3.249,1.1391),.047)
 q=Batch();q.box(0,.023,.000021,.088,.008,.000042,navy)
 from stockmark import stamp
 stamp(q,'C04',-.01591,-.015,0.,.051,.01,ink,'+z',.000047)
 q.emit(c,'Access   /   strip',parent=tag)
 for text,x,y,size,m in [('KESTREL   /   07',-.014,.023,.0049,ivory),('VISITOR',-.014,.005,.0117,ink),('C 04',.029,-.006,.006,ink)]:
  lettering(c,text,(x,y,.000047 if y==.023 else .000008),size,m,0,rot=(0,0,0),parent=tag,thick=.000026)
def panel(c):
 # Add the reception application's live state on the original monitor at its physical screen depth.
 shell=mat('14  |  Gate terminal   •   black level',(.007,.013,.019),.173,.136,.39,.167,stock='fingerprint',span=.217,bump=.000013,amp=.144)
 get('dull').data.materials[0]=shell
 p=pack(c,'South   /   admission control',(0,3.401,1.381),(.36,0,0))
 a=Batch();sigs=mat('14  |  Phosphor trace   •   blue',(.167,.504,.709),.273,.013,.07,.89,stock='frost',span=.083,bump=.00002,amp=.082)
 greens=mat('14  |  Phosphor trace   •   shift',(.095,.672,.404),.301,.01,.068,1.18,stock='frost',span=.068,bump=.000011,amp=.06)
 def row(x,z,body,h,m=live,font=1):
  lettering(c,body,(-x,.00131,z),h,m,font,rot=(pi/2,0,pi),thick=.00004,parent=p,align='LEFT')
 def rect(x,z,w,h,m=sigs):a.box(-x,.001192,z,w,.000134,h,m)
 row(-.235,.132,'KESTREL   /   07',.026,live,0)
 row(.163,.132,'02.16',.021)
 rect(0,.109,.48,.00143)
 row(-.235,.076,'INTAKE',.018,sigs,0);row(.129,.076,'NIGHT SHIFT',.0115)
 for x in (-.154,.012,.176):
  for z in (-.024,.03):rect(x,z,.136,.00073)
  for dx in (-.068,.068):rect(x+dx,.003,.00082,.054)
 for j,(body,status,m) in enumerate((('SOUTH GATE','OPEN',greens),('RECEIVING','SECURE',live),('DOOR 07','LOCKED',live))):
  x=[-.154,.012,.176][j]
  row(x-.052,.014,body,.008,sigs);row(x-.051,-.007,status,.0158,m,0)
 row(-.235,-.061,'LAST ENTRY',.0091,sigs);row(-.085,-.061,'02.03     PLANT     512',.009,live)
 rect(0,-.093,.48,.00087)
 row(-.235,-.124,'ACCESS   /   SOUTH',.0094);row(.128,-.124,'CONNECTED',.0093,greens)
 a.emit(c,'Desk   /   screen printing',parent=p)
 # Task light from the actual emissive surface.
 practical(c,p,'Desk   /   display', (0,.0021,0),(0,.551,0),.047,(.651,.829,1),.524,.319)
def build(c):
 pointer(c);ledger(c);panel(c)
 import upholstery
 upholstery.build(col('14.1   |   Upholstery and waiting',c))
