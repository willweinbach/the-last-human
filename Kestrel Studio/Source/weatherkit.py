"""Exterior shop, coordinates in metres. Wall space +Z up, outward along -Y."""
from finishes import *
W=lambda key:D.materials['EXT · '+key]
metal=W('steel');zinc=W('zinc');dark=W('graphite');coat=W('powder');gasket=W('rubber');shadow=W('black');stoop=W('slab');pale=W('alum')
ochre=W('mark');white=W('white');band=W('reflector');ironwork=W('iron')
def pack(c,title,p,rot=0):
 e=link(c,title,None,p,rot);e.empty_display_type='CUBE';return e
def practical(c,parent,title,p,q,w,rgb,x,y,spread=135):
 o=lamp(c,title,p,q,w,rgb,x,y,spread=spread);o.parent=parent;return o
def plates(c,base,title,parts):
 for desc,mesh,bevel in parts:
  if mesh.F:mesh.emit(c,title+'   /   '+desc,parent=base,bevel=bevel)
def bulk(c,base,x,z,sodium=False,Watt=92,d=.095,aim=1.23,w=.689):
 a=Batch();t=Batch()
 a.plate(x,-d-.068,z+.061,w*.627,.142,.221,metal,.039,.009)
 a.box(x,-d-.223,z+.087,w,.28,.137,dark)
 a.box(x,-d-.226,z+.16,w+.023,.282,.019,zinc,(.076,0,0))
 a.box(x,-d-.227,z+.012,w-.025,.256,.037,shadow)
 a.box(x,-d-.221,z-.004,w-.066,.225,.024,W('honey' if sodium else 'iceCell'))
 for i in sides:
  a.box(x+i*(w*.5-.022),-d-.228,z+.064,.027,.287,.157,metal)
  for l in (0,1):
   t.screw(x+i*(w*.5-.023),-d-.374,z+.023+l*.084,.0087,pale,shadow)
 for j in range(4):
  a.box(x+(j-1.5)*w*.188,-d-.223,z-.021,.008,.263,.011,ironwork)
 a.cyl(x,-d-.04,z+.218,.021,.087,metal,n=12,ch=.005)
 a.cyl(x,-d-.04,z+.281,.014,.071,ironwork,n=12)
 a.box(x,-d-.021,z+.312,.064,.055,.092,metal)
 plates(c,base,'Wall pack   ·   '+str(round(x,2)),[('Hood',a,.005),('Torx',t,0)])
 return practical(c,base,'Shielded LED   ·   '+base.name,(x,-d-.216,z-.031),(x,-d-aim,z-3.6),Watt,(1,.472,.194) if sodium else (.704,.887,1),w*.92,.192,122)
def bank(a,v,x,z,w,h,d=.106,interval=.12):
 a.box(x,-d-.029,z,w-.018,.061,h-.043,shadow)
 a.box(x,-d-.064,z,w-.051,.023,h-.067,W('fins'))
 for sign in sides:
  a.box(x+sign*(w/2-.043),-d-.174,z,.086,.348,h,dark)
  a.box(x+sign*(w/2-.064),-d-.347,z,.027,.015,h-.014,pale)
  a.box(x,-d-.172,z+sign*(h/2-.032),w+.033,.364,.066,metal)
  for j in range(5):
   v.screw(x+sign*(w/2-.031),-d-.351,z+(j-2)*((h-.256)/4),.014,zinc,shadow,n=12,washer=True)
 a.box(x,-d-.369,z-h*.5+.01,w+.117,.118,.026,zinc,(.163,0,0))
 n=round((h-.161)/interval)
 for i in range(n):
  u=z+(i-(n-1)*.5)*(h-.165)/n
  a.box(x,-d-.194,u,w-.159,.232,.017,coat,(.598,0,0))
  a.box(x,-d-.285,u-.057,w-.145,.021,.028,metal)
 for j in range(1,round(w/1.36)):
  a.box(x+w*(j/round(w/1.36)-.5),-d-.303,z,.057,.084,h-.132,dark)
def pipe(c,base,x,h=9.219,d=.099,diam=.161):
 r=diam/2;y=-d-.141;t=Batch()
 t.cyl(x,y,h/2,r,h-.046,zinc,n=24,ch=.002)
 t.cyl(x,y,.238,r+.018,.476,ironwork,n=24,ch=.01)
 t.cyl(x,y,.043,r+.062,.086,shadow,n=24,ch=.006)
 for z in [.536+j*1.291 for j in range(7)]+[h-.279]:
  if z>h-.236:continue
  t.cyl(x,y,z,r+.012,.068,metal,n=24,ch=.003)
  t.box(x,-d-.035,z,.061,.092,.051,dark)
  t.plate(x,-d,z,.235,.027,.155,zinc,.01,.003)
  for i in sides:
   t.screw(x+i*.096,-d-.013,z,.011,ironwork,shadow)
   t.box(x+i*(r+.011),y,z,.028,.064,.042,metal)
   t.cyl(x+i*(r+.011),y-.037,z,.009,.017,zinc,'y',6,.002)
 t.box(x,-d-.108,h-.15,.342,.299,.338,dark)
 t.box(x,-d-.115,h-.013,.367,.31,.045,zinc)
 t.box(x,-d-.106,h-.299,.342,.3,.029,metal)
 t.emit(c,'Scupper   /   '+str(x),parent=base)
def warning(c,p,x,y,z,text,key=0,w=.442,h=.139,bright=ivory,base=dark,fs=.099):
 a=Batch();a.plate(x,y,z,w,.014,h,base,.009,.0018)
 for i in sides:a.screw(x+i*(w*.5-.014),y-.007,z,.007,tin,ink)
 a.emit(c,'Legend holder   /   '+text,parent=p)
 return lettering(c,text,(x,y-.0073,z),fs,bright,key,parent=p,width=w-.051,thick=.00045)
def guardpost(a,x,y):
 a.cyl(x,y,.023,.185,.047,ironwork,n=24,ch=.008)
 for i in range(4):
  q=.7854+i*pi/2
  a.cyl(x+.148*cos(q),y+.148*sin(q),.057,.02,.024,zinc,n=6,ch=.003)
 a.cyl(x,y,.518,.111,.96,metal,n=32,ch=.009)
 for z in (.652,.79):a.cyl(x,y,z,.112,.071,band,n=32,ch=.001)
 a.profile((x,y,.993),[(0,.114),(.018,.114),(.04,.108),(.061,.086),(.073,.057),(.078,.015)],ironwork,n=32)
def railings(a,p,q,z,h=1.102,count=None,foot=True):
 p,q=Vector((*p,0)),Vector((*q,0));length=(q-p).length;N=count or max(1,math.ceil(length/1.77))
 theta=atan2((q-p).y,(q-p).x)
 for j in range(N+1):
  x,y,_=p.lerp(q,j/N)
  a.cyl(x,y,z+h/2,.024,h,zinc,n=12)
  if foot:
   a.box(x,y,z+.008,.12,.12,.016,metal)
   a.cyl(x,y,z+.072,.035,.126,ironwork,n=12)
 for height,r in ((h,.025),(h*.52,.019)):
  a.rod((p.x,p.y,z+height),(q.x,q.y,z+height),r,zinc,12,.002)
 if foot:a.box((p.x+q.x)*.5,(p.y+q.y)*.5,z+.08,length,.028,.128,dark,(0,0,theta))
