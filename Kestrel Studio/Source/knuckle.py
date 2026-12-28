"""Perimeter and switchyard fabric, post ties and end returns, all in metres."""
from weatherkit import *
Z=Vector((0,0,1))
def trim():
 # At the west junction the original chain, top wire and individual bindings
 # were continuous curve groups. The old west end has moved in by two bays.
 total=0
 for o in s.objects:
  if o.type!='CURVE' or not o.name.startswith('Switchyard · perimeter fence'):continue
  d=o.data;cut=[];last=1000.
  for i,sp in enumerate(d.splines):
   n=len(sp.points)
   assert n in (5,16,19,181)
   a=sp.points[0].co.x
   # Remove whole pairs, including the knuckled top and bottom ends.
   if a<(-33.99 if n==19 else -33.88655):cut.append(i)
   elif n==181:last=min(last,min(p.co.x for p in sp.points))
  for j in reversed(cut):d.splines.remove(d.splines[j])
  total+=len(cut)
  d.bevel_resolution=1
  print('Wire termination',o.name,len(cut),'removed',len(d.splines),'kept',last,flush=True)
  if last<0:assert abs(last+33.88955)<.0002
 assert total==314,total
 # A heavier round at the guard beside the two readers.
 for o in s.objects:
  if o.type=='CURVE' and o.name.startswith('Service entrance · access control · zinc'):o.data.bevel_resolution=1

def poly(d,p,cycle=False):
 s=d.splines.new('POLY');s.points.add(len(p)-1)
 s.points.foreach_set('co',np.asarray([(*q,1.) for q in p],dtype='f').ravel())
 s.use_cyclic_u=cycle;s.use_smooth=True
def fabric(length,frame):
 # A flat spiral through each diamond. The two strands exchange sides around
 # the nose. Both tips form a knuckled loop. The roll fits over two steel returns.
 d=D.curves.new('Perimeter   /   woven zinc','CURVE')
 d.dimensions='3D';d.bevel_depth=.001945;d.bevel_resolution=1;d.use_fill_caps=True;d.materials.append(zinc)
 x0=.063;x1=length-x0;start=.134;end=2.438;rh=.0384
 y=-.0508
 for x in [x0,x1]:
  frame.plate(x,y,1.285,.016,.013,2.354,metal,.0019,.00058,3)
  for z in (.135,1.181,2.432):
   # Actual clamping strap over the post clip with a bolt and split washer.
   frame.plate(x,-.044,z,.038,.031,.032,zinc,.003,.00087,3)
   frame.cyl(x,-.06013,z,.012,.0028,tin,'y',24,.00083)
   frame.cyl(x,-.065,z,.0091,.0078,metal,'y',6,.00067,phase=z*.449)
   frame.cyl(x,-.0694,z,.0048,.0041,zinc,'y',18,.00044)
 count=66;dx=(x1-x0)/count
 for j in range(count):
  chain=[];x=x0+(j+.5)*dx
  for k in range(61):
   side=(-1 if (j+k)%2 else 1);z=start+rh*k
   xx=x+side*(dx*.5+.00321)
   if k:chain.append((xx-side*.00576,y+side*.00428,z-.00546))
   chain.append((xx,y,z))
   if k<60:chain.append((xx-side*.00576,y-side*.00428,z+.00546))
  poly(d,chain)
  if j%2:continue
  at=x0+(j+1)*dx
  for v,sg in ((start,-1),(end,1)):
   poly(d,[(at+.00321,y,v),(at+.00459,y+.0027,v+sg*.0049),(at+.0033,y+.00412,v+sg*.00815),(at,y+.00526,v+sg*.00962),(at-.00312,y+.00315,v+sg*.008),(at-.00441,y+.0018,v+sg*.00447),(at-.00321,y,v)])
 for j in [4,18,32,46,60]:
  x=x0+(j+1)*dx
  for z,r in ((start,.018),(end,.032)):
   cy=(y-.003+r)*.5;ry=(r-y+.003)*.5
   poly(d,[(x+.00359*sin(i*pi/9),cy+ry*cos(i*pi/9),z+(r+.0051)*sin(i*pi/9)) for i in range(18)],True)
 return d
def corners(c,envelope):
 # The outward wire on the last bay and the first wire on the next side
 # meet on paired extensions of a common terminal post.
 a=Batch();b=Batch()
 for x in (-34.161,37.44):
  u=1 if x>0 else -1
  for y in (-39.07,47.605+envelope):
   v=1 if y>0 else -1
   top=Vector((x,y,2.427))
   prev=(u,0) if u*v==1 else (0,v)
   tgt=top+Vector((.481*prev[0],.481*prev[1],.501))
   a.rod(top,tgt,.026,zinc,24,.00191)
   a.cyl(x,y,2.431,.059,.068,metal,n=36,ch=.0032)
   for z in [.135,1.181,2.432]:
    if u*v==1:a.plate(x+.039*u,y,z,.039,.196,.026,metal,.003,.001,3,'x')
    else:a.plate(x,y+.039*v,z,.196,.039,.026,metal,.003,.001)
   for i in range(3):
    h=2.682+i*.106;of=.259+i*.104
    pt1=Vector((x+u*of,y,h));pt2=Vector((x,y+v*of,h))
    a.rod(pt1,pt2,.005,ironwork,12,.0004)
    for p in (pt1,pt2):
     a.rod(p+(p-top).normalized()*.029,p-(p-top).normalized()*.03,.029,metal,24,.0015)
    for j in range(1,5):
     mid=pt1.lerp(pt2,j/5)
     for t in sides:
      r=Vector((.018*u,.016*v,t*.023))
      b.rod(mid-r,mid+r,.0014,zinc,6)
 # The two original sentinel bays have a slightly different wire pitch.
 for x in (-6.28,25.99):
  for i in range(3):
   a.rod((x,-39.07-.259-i*.104,2.682+i*.106),(x,-39.07-.256-i*.108,2.69+i*.109),.0128,metal,18,.0011)
 a.emit(c,'Fence   /   terminal returns and paired posts')
 b.emit(c,'Fence   /   corner barbs')


def warning(c):
 # Enamelled aluminium at the two substation boundaries. Each panel is clamped
 # to the mesh by a pair of backing channels, with a washer under each corner.
 red=mat('13  |  Sign paint   •   vermilion',(.557,.0241,.015),.361,0.,.247,stock='highwayPaint',span=.311,bump=.000033,amp=.147,fine=True)
 milk=mat('13  |  Sign paint   •   bone',(.707,.711,.644),.364,0.,.274,stock='highwayPaint',span=.337,bump=.000037,amp=.155,fine=True)
 a=Batch();v=Batch()
 a.plate(0,-.05621,0,.3556,.0026,.254,al,.0127,.000526,9)
 a.plate(0,-.0575,0,.3548,.000171,.25321,milk,.0124,.000051,8)
 for sig in sides:
  x=sig*.156
  a.plate(x,-.04048,0,.025,.0057,.237,zinc,.004,.00089)
  a.plate(x,-.03719,0,.012,.0031,.228,metal,.004,.00076)
  for g in sides:
   z=g*.105
   v.screw(x,-.05757,z,.0054,tin,ink,washer=True,phase=x*7+z*14)
   v.cyl(x,-.0462,z,.00277,.025,zinc,'y',22,.00033)
   v.cyl(x,-.03248,z,.00621,.00691,metal,'y',6,.00076,phase=(x-z)*7)
   v.cyl(x,-.03684,z,.00816,.00196,tin,'y',26,.00033)
   v.cyl(x,-.029,z,.00278,.00652,zinc,'y',22,.00036)
 # Flat pigments and screen ink. The centre warning has rounded shoulders.
 a.plate(0,-.057613,.068,.299,.000091,.089,ink,.00732,.000034,5)
 a.plate(0,-.057692,.068,.256,.00009,.081,red,.0396,.00003,16)
 a.box(0,-.057601,-.048,.263,.000066,.003,ink)
 q=a.make('Isolation   /   screen stock');d=v.make('Isolation   /   clamp set')
 for n,(x,y,yaw,z) in enumerate(((-16.307,-1.6,0,1.575),(-29.897,-1.6,0,1.612),(26.7075,-2.81,0,1.58),(19.72,1.,pi/2,1.564))):
  root=pack(c,'Substation   /   warning   %02d'%(n+1),(x,y,z),yaw)
  link(c,'Sign   /   baked aluminium',q,parent=root);link(c,'Sign   /   clamp and cover set',d,parent=root)
  for txt,at,h,w,m,depth,spacing,k in [
   ('DANGER',.068,.0617,.178,milk,-.057763,1.101,4),
   ('HIGH VOLTAGE',-.0105,.0551,.283,ink,-.057617,1.053,4),
   ('KEEP OUT',-.078,.0396,.217,ink,-.057617,1.187,0)]:
   lettering(c,txt,(0,depth,at),h,m,k,thick=.000087,parent=root,spacing=spacing,width=w)

