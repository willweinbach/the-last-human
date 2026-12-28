"""Service recess below the top landing. Local right-handed flight space. No fixtures on a travel surface."""
from finishes import *
def build(c,p):
 a=Batch();t=Batch();r=Batch()
 # Maintenance strip opens down. Body fixed with short suspension blocks.
 x=.28;y=.804
 for sd in sides:
  a.box(x+sd*.451,y,-.258,.095,.064,.078,zn)
  a.box(x+sd*.451,y,-.232,.146,.114,.025,iron)
  a.box(x+sd*.524,y,-.361,.046,.191,.159,al)
 a.plate(x,y,-.331,1.123,.18,.102,iron,.023,.004,5,'z')
 a.plate(x,y,-.409,1.022,.147,.061,head,.035,.013,7,'z')
 for k in sides:
  a.box(x,y+.071*k,-.398,1.005,.007,.022,inox)
  t.rod((x-.523,y+.051*k,-.451),(x+.523,y+.051*k,-.451),.0037,al,12)
 for j in range(7):
  xx=x-.486+.162*j
  t.rod((xx,y-.086,-.453),(xx,y+.086,-.453),.0037,tin,12)
  for k in sides:t.rod((xx,y+k*.086,-.454),(xx,y+k*.086,-.367),.0038,tin,12)
 light=lamp(c,'Stair   /   soffit kit',(x,y,-.464),(.28,.011,-2.084),13.27,(.993,.851,.697),.873,.109,spread=143)
 light.parent=p
 # Electrical junction with a fixed perimetric seal and charger identification.
 for w,d,h,cy,m in [(.552,.143,.474,-.482,iron),(.563,.018,.483,-.409,rub),(.583,.038,.494,-.393,cold),(.556,.012,.473,-.372,paint)]:a.plate(-.251,cy,-.999,w,d,h,m,.016,.0034,5)
 for k in sides:
  for s0 in sides:
   r.cyl(-.251+k*.245,-.366,-.999+s0*.201,.011,.008,tin,'y',24,.001)
   a.box(-.251+k*.245,-.361,-.999+s0*.201,.013,.0016,.0022,key,(0,k*s0*.56,0))
 a.plate(-.231,-.364,-.913,.341,.007,.099,cold,.006,.0016)
 lettering(c,'EMERGENCY LIGHTING',(-.231,-.36027,-.896),.027,ivory,1,(pi/2,0,pi),parent=p,thick=.00056,width=.307)
 lettering(c,'07    /    STAIR B',(-.231,-.36027,-.938),.022,ivory,1,(pi/2,0,pi),parent=p,thick=.00056,width=.265)
 for k in range(3):
  w=-.173-.065*k
  r.cyl(w,-.36,-1.048,.017,.017,iron,'y',24,.001)
  r.cyl(w,-.351,-1.048,.014,.008,glints[1] if k==1 else key,'y',24,.0022)
 a.box(-.25,-.365,-1.166,.338,.004,.036,zn)
 for i in range(14):a.plate(-.093-i*.023,-.362,-1.166,.009,.003,.028,iron,.004,.0006,5)
 # Conduits from the rear wall to battery and weatherproof luminaire.
 for j,z in enumerate([-.822,-.959,-1.091]):
  
  t.cyl(-.906,-.478,z,.017,.741,zn,'x',24,.001)
  t.cyl(-1.237,-.478,z,.033,.073,rub,'x',24,.002)
  for pos in [-.543,-.581]:t.cyl(pos,-.478,z,.027,.032,tin,'x',6,.002)
  for pos in [-.766,-1.075]:
   a.box(pos,-.52,z,.052,.061,.096,iron)
   t.cyl(pos,-.478,z,.022,.026,inox,'x',24,.001)
   for k in sides:t.cyl(pos,-.488,z+k*.036,.008,.024,tin,'y',6,.001)
 runs=[(-.418,-.469,-.756),(-.418,-.469,-.435)]
 for j in range(1,13):
  q=j*pi/24;r0=.098;runs.append((-.418,-.469+r0*(1-cos(q)),-.435+r0*sin(q)))
 runs.extend([(-.418,.609,-.337)])
 for j in range(1,10):
  q=j*pi/18;r0=.195;runs.append((-.418+r0*(1-cos(q)),.609+r0*sin(q),-.337))
 loom(c,'Stair   /   soffit supply',[runs],zn,.014,parent=p)
 for z in [-.736,-.693]:t.cyl(-.418,-.469,z,.026,.031,inox,n=8,ch=.001)
 for y in [.31,.013]:
  t.cyl(-.418,y,-.337,.021,.038,tin,'y',20,.001)
  a.box(-.418,y,-.269,.03,.017,.096,zn)
  a.box(-.418,y,-.228,.1,.041,.014,iron)
 for name,part,w in [('Service   /   charger',a,.00113),('Service   /   lamp and feeds',t,0),('Service   /   charge test',r,0)]:part.emit(c,name,parent=p,bevel=w)
