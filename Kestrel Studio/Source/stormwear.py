"""Closed umbrellas, supported at their real ferrules and on a round stand rail."""
from weatherkit import *
from servicebay import sleeve
from parts import locate
Z=Vector((0.,0.,1.))
base=Vector((-10.492,1.908,.188))
prefix='West lounge · waiting for Intake · '
orig=lambda k:D.objects[prefix+k]
@lru_cache(None)
def cloth(key):
 col=[(.026,.037,.057),(.034,.079,.068),(.056,.043,.04)][key]
 m=mat('14  |  Rainwear   •   '+('ink','cedar','peat')[key],col,.483,.0,.096,stock='textileSeat',span=.071,bump=.000103,amp=.269,fine=True,variation=.084)
 p=bsdf(m);p.inputs['Sheen Weight'].default_value=.177;p.inputs['Sheen Roughness'].default_value=.471
 polish_layer(m,'rain',.271,.332)
 return m

def storm(c,index,across,yaw,lean):
 from isolate import rivet
 path0=Batch();a=Batch();q=Batch();v=Batch();sleeves=Batch()
 m=cloth(index)
 border=mat('14  |  Folded hem  '+str(index+1),[(.018,.024,.039),(.023,.043,.036),(.032,.023,.017)][index],.593,stock='caseWeave',span=.067,bump=.000139,amp=.192,fine=True)
 wax=mat('14  |  Cane   •   crook  '+str(index+1),[(.227,.108,.042),(.073,.04,.021),(.289,.158,.075)][index],.313,0.,.343,stock='wood',span=.134,bump=.000052,amp=.171,fine=True,variation=.127)
 rot=Euler((lean,0,yaw)).to_matrix()
 # Successive leaves fold over each other. Nine seams continue to the bound hem.
 N=9;P=24;ns=P*N;phase=.375+index*4.333;steps=124
 def point(u,z):
  g=u-int(u)
  if g<0:g+=1
  theta=2*pi*u/N
  width=.0086+.0679*z+.0046*sin(5.217*z)**2
  tie=exp(-((z-.393)/.034)**4)
  cap=max(0.,min((z-.596)/.057,1.))
  shoulder=.5-.5*cos(pi*max(0.,min(1.,(z-.503)/.158)))
  tooth=cos(2*pi*g+.774*sin(2*pi*g+.68))
  deep=exp(-((g-.71)/.081)**2)
  ridge=cos(4*pi*g+.463*sin(theta*2.+z*14))
  lift=(.128*tooth+.044*ridge-.383*deep+.047*cos(13.61*z-3*theta)+.024*cos(43*z+5*theta)+.013*cos(127*z+2*theta))
  rad=width*(.93+lift)
  rad=rad*(1.-tie)+.03314*tie*(.975+.026*tooth-.092*deep)
  twist=.422*z+.117*sin(11*z+phase)+.088*sin(theta+phase+18*z)+phase
  angle=theta+twist
  # Ends of the gores and rib pockets hang at slightly different levels.
  dz=shoulder*(.018*cos(theta*3+.71)+.0067*cos(theta*7+phase)+.023*(cos(g*2*pi)-1.))
  rad*=1.-.086*cap
  rad=.01094+.5*(rad-.01094+sqrt((rad-.01094)**2+.0000034))
  return Vector((rad*cos(angle),rad*sin(angle),z+dz))
 levels=np.linspace(.061,.661,steps+1).tolist()
 for row,z in enumerate(levels):
  for i in range(ns):
   e=i/P
   a.V.append(point(e,z))
   if row:
    k=(row-1)*ns+i;l=(row-1)*ns+(i+1)%ns
    a.face((k,l,l+ns,k+ns),m,smooth=True)
 # Close the mouth around the runner and return to the ferrule. The hidden bundle lies within these folds.
 for j in range(5):
  for i in range(ns):
   end=a.V[steps*ns+i];start=a.V[i];pt=(end,start)[j>=3]
   r=Vector((pt.x,pt.y,0)).normalized()
   k=len(a.V)-ns;l=k+1 if i<ns-1 else k-ns+1
   if j==0:p=end-.00114*r-.000082*Z
   elif j==1:p=r*.0137+Z*(end.z-.0015)
   elif j==2:p=r*.00581+Z*.569
   elif j==3:p=r*.00581+Z*.065
   else:p=start-.00086*r+.0006*Z
   a.V.append(p);a.face((k,l,l+ns,k+ns),border if j in (0,4) else m,smooth=j!=0)
 for i in range(ns):
  k=len(a.V)-ns+i;l=len(a.V)-ns+(i+1)%ns
  a.face((k,l,l%ns,k%ns),border)
 # Derive a rigid pose from the seated tip and tangency to the actual top rail.
 # The cotter at 174 mm stands behind the ferrule and the fabric.
 tip=.0495+.00636*abs(sin(lean))-.00002
 sign=1 if -cos(yaw)*sin(lean)>0 else -1
 pts=np.array(a.V)@np.array(rot).T
 support=.537-tip
 mask=abs(pts[:,2]-support)<.012
 reach=pts[mask,1]*sign+np.sqrt(.012**2-(pts[mask,2]-support)**2)
 y=sign*(.144-reach.max()+.000078)
 x=across-.487*rot[0][2]/rot[2][2]
 pos=base+Vector((x,y,tip))
 root=pack(c,'Stand   /   cane %02d'%(index+1),pos,(lean,0,yaw))
 root['tray_contact_mm']=round((tip-.00636*abs(sin(lean))-.0495)*1e3,4)
 root['rail_side']=sign
 old=orig(('canopy','spruce')[index]) if index<2 else None
 clothpart=a.emit(c,'Cane   /   gathered fabric',parent=root,old=old)
 clothpart['tailoring']='Nine sewn panels, boundary rolled around the runner'
 hems=[]
 for i in range(N):
  pts=[point(i,z) for z in levels]
  hems.append(pts)
  end=pts[-1]
  q.rod(end,end+(end-pts[-3]).normalized()*.0106,.00222,rivet,20,.00044)
  q.rod(end,pts[-4],.00234,border,16,.00034)
  for j in range(3,steps-1,2):
   if abs(levels[j]-.393)<.018:continue
   f=pts[j];q.rod(f,f.lerp(pts[j+1],.616),.000934,border,10,.00016)
 hem=loom(c,'Cane   /   raised seams',hems,border,.00084,parent=root,res=1,old=orig(('canopy.001','spruce.001')[index]) if index<2 else None)
 loom(c,'Cane   /   folded binding',[[point(i/P,.661) for i in range(ns+1)]],border,.00117,parent=root,res=1)
 # Lower end, sleeve and runner. The turn-under of the shade shields the spokes.
 v.profile((0,0,0),[(0.,.00636),(.0019,.00786),(.038,.00827),(.064,.00986),(.068,.0117),(.072,.0117)],key,n=40)
 sleeve(v,(0,0,.057),.00988,.0079,.0117,brass,n=36)
 v.cyl(0,0,.367,.00584,.614,nick,n=32,ch=.00027)
 v.profile((0,0,.599),[(0,.0071),(.029,.012),(.041,.0173),(.096,.0152),(.113,.011)],iron,n=40)
 v.cyl(0,0,.723,.0089,.074,al,n=32,ch=.00058)
 for j in range(9):
  theta=2*pi*j/9
  u=Vector((cos(theta),sin(theta),0))
  v.rod(.692*Z+.011*u,.602*Z+.017*u,.00152,zinc,16,.00022)
 sleeve(v,(0,0,.712),.0164,.0081,.0348,brass,n=52,ch=.0011)
 for z in (.697,.7259):sleeve(v,(0,0,z),.0171,.01561,.00326,iron,n=48,ch=.00046)
 # A folded binding and real press stud control the width of the closed skirt.
 sleeve(sleeves,(0,0,.393),.0351,.03283,.028,border,n=96,ch=.00053)
 for u in sides:
  sleeve(sleeves,(0,0,.393+u*.011),.03524,.0347,.00098,m,n=96,ch=.00019)
  for j in range(57):
   p=j*2*pi/57;pt=Vector((.035067*cos(p),.035067*sin(p),.393+u*.0097))
   q.rod(pt,pt+Vector((-sin(p),cos(p),0))*.00216,.000212,m,8)
 v.plate(0,-.03528,.393,.015,.002,.026,border,.003,.00036,6)
 for y,r,h,f in [(-.03617,.00678,.00183,brass),(-.03706,.00593,.00129,rivet),(-.03803,.00466,.00123,iron)]:
  v.cyl(0,y,.393,r,h,f,'y',36,.00043)
 sleeves.emit(c,'Cane   /   fastening strap',parent=root,old=orig('piping') if index==0 else None)
 v.emit(c,'Cane   /   runner and ferrule',parent=root,old=orig('dry_black.004') if index==0 else None)
 q.emit(c,'Cane   /   pockets and topstitch',parent=root)
 crook=[(0,0,.726),(0,0,.779),(0,0,.826)]+[(.048-.048*cos(i*pi/43),0,.845+.048*sin(i*pi/43)) for i in range(44)]+[(.096,0,.818)]
 loom(c,'Cane   /   stained handle',[crook],wax,.0141,parent=root,res=7,old=orig('walnut.001') if index==0 else None)
 stop=Batch()
 stop.profile((.096,0,.818),[(-.0103,.0029),(-.0091,.0078),(-.0063,.0117),(-.0039,.0134),(.0001,.0141)],wax,n=40)
 stop.cyl(.096,0,.826,.01443,.0038,brass,n=36,ch=.00046)
 stop.emit(c,'Cane   /   end button',parent=root)
def stand(c):
 for k in ('dry_steel.001','escutcheon'):
  o=orig(k)
  locate(o,lambda p,d,v:p[0]<-10.157 and p[1]<2.19 and p[1]>1.424)
 for i,(x,ang,lean) in enumerate([(-.148,.347,-.176),(0.,-.813,.161),(.148,2.445,.152)]):
  storm(c,i,x,ang,lean)

