"""Turned reading table with pen, type and an off-square stack of loose forms."""
from stormwear import *
from microdrive import captive
from trayfit import satin,chrome
import checkin
from cardcage import mark
def body(c,t):
 def out(a,k,title):
  return a.emit(c,'Table   /   '+title,parent=t,old=orig(k) if k else None)
 # Pen barrel shares a steel batch with the seat ganging hardware.
 assert locate(orig('dry_steel.001'),lambda p,d,v:-9.116<p[0]<-8.357 and 2.02<p[1]<2.816)==24
 a=Batch();h=Batch();q=Batch();r=Batch();v=Batch();f=Batch();l=Batch()
 a.profile((0,0,0),[(.0041,.294),(.006,.303),(.008,.308),(.01,.309),(.02,.309),(.02233,.30846),(.024,.3071),(.025,.305),(.026,.29),(.0346,.155),(.0346,.105),(.035,.1)],iron,n=168)
 for j in range(6):
  phi=2*pi*j/6
  l.cyl(.259*cos(phi),.259*sin(phi),.0028,.0221,.0056,rub,n=36,ch=.0014)
  x=.158*cos(phi);y=.158*sin(phi)
  l.cyl(x,y,.395,.0081,.0121,iron,n=32,ch=.00078)
  u=len(l.V);captive(l,0,0,0,.00553,satin,.947+phi)
  for k in range(u,len(l.V)):
   X,Y,Z=l.V[k];l.V[k]=(x+X,y-Z,.38897+Y)
 q.profile((0,0,0),[(.0344,.147),(.036,.151),(.039,.151),(.041,.149),(.044,.113),(.052,.073),(.0557,.0685),(.0578,.066),(.058,.064)],brass,n=124)
 h.profile((0,0,0),[(.0577,.0625),(.06,.0625),(.0608,.0603),(.0609,.0578),(.062,.0571),(.374,.0571),(.377,.0582),(.38,.067),(.385,.081),(.39,.126),(.392,.14)],key,n=88)
 l.cyl(0,0,.06186,.0584,.00121,tin,n=88,ch=.00038)
 q.profile((0,0,0),[(.3916,.1914),(.392,.1925),(.394,.193),(.402,.193),(.4024,.171),(.4143,.171),(.4156,.193),(.419,.193)],inox,n=136)
 # Thin phenolic reveal separates the honed top from a chamfered laminated rim.
 wood=mat('14  |  Reading table   •   walnut',(.216,.11,.052),.392,.009,.233,stock='wood',span=.725,bump=.000117,amp=.329,polish=.088,anis=.093,variation=.053)
 v.profile((0,0,0),[(.41877,.328),(.4196,.335),(.4211,.338),(.428,.3463),(.431,.3489),(.436,.3514),(.44,.352),(.4602,.352),(.4619,.3513),(.465,.3489),(.4661,.3472),(.467,.3449)],wood,n=208)
 q.profile((0,0,0),[(.4668,.3442),(.4673,.3458),(.4679,.3461),(.4696,.3461),(.4701,.3459),(.4703,.34347)],brass,n=208)
 l.cyl(0,0,.47063,.3434,.00079,rub,n=208,ch=.000237)
 quartz=mat('14  |  Reading table   •   cast mineral',(.478,.438,.381),.295,.01,.147,stock='groundSlate',span=.571,bump=.000079,amp=.161,polish=.079,variation=.036)
 f.profile((0,0,0),[(.47091,.3423),(.4711,.3438),(.4718,.3441),(.4768,.3441),(.4777,.34386),(.47846,.3431),(.47883,.3424),(.479,.3416)],quartz,n=216)
 out(a,None,'shallow foot');out(h,'dry_graphite.003','post');out(q,'escutcheon','rose');out(l,None,'machine screws')
 out(v,'walnut','walnut');out(f,'stone','counter')
def slips(c,t):
 a=Batch();g=Batch();g.forming=2
 dz=.000204
 for i in range(5):
  g.plate(-.126+.002*i,.049,.479+dz*(i+.5),.216,.279,dz,label,.00068,.000033,4,'z',rot=axis(-.403+.007*i))
 sheet=D.objects['Table   /   top copy'];sheet.location.z=.479+5*dz
 g.emit(c,'Table   /   170 gsm',parent=t,old=orig('paper'))
 # All printed matter lies on the top face. No raised text under the pen.
 offwhite=mat('14  |  Rule   •   smoke',(.155,.186,.181),.641,stock='paper',span=.161,bump=.000014,amp=.117)
 gray=mat('14  |  Form   •   return slip',(.365,.357,.311),.719,stock='paper',span=.197,bump=.000017,amp=.115)
 def line(x,y,w,d,m=offwhite):a.box(x,y,.000008,w,d,.000033,m)
 def printat(st,x,y,sz,m=ink,alg='CENTER',k=1):
  return lettering(c,st,(x,y,.000012),sz,m,k,(0,0,0),.000032,parent=sheet,align=alg)
 line(0,.102,.187,.00133)
 printat('KESTREL    /    07',-.093,.116,.0124,ink,'LEFT',0)
 printat('F  07 – 14      02',.092,.116,.0059,offwhite,'RIGHT')
 printat('RECEPTION    /    ACCESS RECORD',-.093,.091,.00866,ink,'LEFT',0)
 for j in range(44):line(.041+.001169*j,.091,(.00036,.00068,.00094,.00073,.00089)[(j*j+j//3)%5],.007,ink)
 line(0,.072,.186,.0126,gray)
 for x,st in ((-.075,'BADGE'),(-.026,'NAME'),(.028,'UNIT'),(.062,'IN'),(.082,'OUT')):
  o=printat(st,x,.07194,.0051);o.location.z+=.000023
 for j in range(13):line(0,.06536-j*.01371,.186,.000243)
 for x in (-.09282,-.061,.007,.052,.072,.09282):line(x,-.02369,.000249,.1783)
 for i in range(12):printat('%02d'%(i+1),-.08883,.05854-.01371*i,.00382,offwhite)
 printat('Return your badge at reception before leaving the site.',-.093,-.121,.0044,offwhite,'LEFT')
 printat('01 / 03',.093,-.121,.00449,offwhite,'RIGHT')
 a.emit(c,'Review   /   rules',parent=sheet)
 return sheet.location.z
def ballpoint(c,t,z):
 p=pack(c,'Table   /   mechanical pen',(-.062,-.030,z+.005097),.876)
 p.parent=t
 g=Batch();h=Batch();a=Batch();v=Batch()
 # Two equal diameter bearing bands, tip and button clear the writing surface.
 g.profile((0,0,0),[(-.071,.00111),(-.0704,.00126),(-.0601,.00468),(-.0587,.00489),(-.056,.00489),(-.0558,.00467)],chrome,'x',48)
 h.profile((0,0,0),[(-.05592,.0048),(-.054,.00494),(-.026,.00494),(-.025,.00456),(.0107,.00456),(.0113,.00443)],key,'x',52)
 for j in range(13):
  h.cyl(-.053+.00217*j,0,0,.004984,.000947,rub,'x',46,.00021)
 g.profile((0,0,0),[(.0112,.00449),(.0117,.00492),(.0151,.00492),(.017,.00474),(.053,.00474),(.055,.00491),(.059,.00491),(.0609,.00368),(.0614,.00322)],satin,'x',48)
 for x in (-.0553,.0128,.05647):v.cyl(x,0,0,.0051,.001793,brass,'x',56,.000341)
 g.cyl(.0644,0,0,.003263,.0088,iron,'x',36,.00047)
 v.cyl(.0688,0,0,.003313,.00136,brass,'x',48,.00053)
 v.cyl(-.07117,0,0,.000676,.00079,ink,'x',24,.00015)
 # Sprung stamped clip with rounded crank and a brass shoe.
 tip=[(.057,0,.00424),(.057,0,.00607)]
 tip+=[(.055+.002*cos(i*pi/22),0,.00607+.002*sin(i*pi/22)) for i in range(1,12)]
 tip+=[(.025,0,.00739),(.0226,0,.00711),(.02133,0,.0066),(.02041,0,.00566),(.0195,0,.00511)]
 loom(c,'Table   /   clip', [tip],chrome,.001035,parent=p,res=5,old=orig('dry_steel.005'))
 v.plate(.021,0,.00561,.00468,.00356,.00177,brass,.00146,.00044,6,'z')
 g.emit(c,'Table   /   pen trim',parent=p)
 h.emit(c,'Table   /   grip',parent=p)
 v.emit(c,'Table   /   gold bands',parent=p)
def build(c):
 t=D.objects['Review   /   sign-in forms']
 body(c,t);z=slips(c,t);ballpoint(c,t,z)

