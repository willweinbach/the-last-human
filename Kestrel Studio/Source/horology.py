"""A 428 mm dial clock. Dial, movement, three hands and bezel in case space."""
from weatherkit import *
from servicebay import sleeve
from microdrive import captive
import entry
def assemble(c,parent,x,z):
 body=pack(c,'Shift clock   /   02.16',(x,-.006,z))
 body.parent=parent
 b=Batch();a=Batch();q=Batch()
 # Backing plate touches the panel and gives a reveal behind the rolled case.
 b.profile((0,0,0),[(0,.078),(.0006,.079),(.0055,.079),(.006,.076),(.0067,.061),(.011,.061),(.012,.153),(.0136,.156),(.015,.2017),(.0167,.205),(.019,.206),(.022,.206)],key,'y',152)
 for k in range(4):
  t=k*pi/2+.785398
  b.cyl(.147*sin(t),-.0068,.147*cos(t),.011,.01357,rub,'y',36,.0012)
 for k in range(7):
  t=2*pi*k/7
  h=Batch();captive(h,.186*sin(t),0,.186*cos(t),.0057,inox,.245*k)
  h.emit(c,'Case   /   back screw',(0,-.01498,0),(pi,0,0),parent=body)
 metal=mat('14  |  Clock   •   rolled AlMg',(.497,.491,.45),.293,.936,.051,stock='machineSatin',span=.203,bump=.000014,amp=.105,polish=.068,anis=.232)
 b.profile((0,0,0),[(.0209,.205),(.0214,.208),(.022,.212),(.023,.2134),(.024,.214),(.045,.214),(.0457,.2138),(.0465,.2126)],metal,'y',176)
 # The stepped flange forms the chapter ring and a flat gasket seat at 62 mm.
 sleeve(b,(0,-.054,0),.214,.200,.0163,metal,'y',.00086,176)
 sleeve(b,(0,-.0651,0),.2138,.20856,.00683,metal,'y',.00065,176)
 sleeve(b,(0,-.06725,0),.2102,.2026,.00214,metal,'y',.00043,176)
 sleeve(b,(0,-.05505,0),.2001,.1958,.01408,cold,'y',.00031,176)
 sleeve(b,(0,-.062295,0),.2085,.195,.00071,rub,'y',.000181,176)
 sleeve(b,(0,-.065783,0),.2084,.200,.000796,rub,'y',.000091,176)
 b.cyl(0,-.04735,0,.1997,.0023,ivory,'y',176,.00026)
 crystal=entry.glaze('Clock   •   mineral','glass',.351,.021)
 q.cyl(0,-.064,0,.2079,.00275,crystal,'y',176,.000333)
 b.cyl(0,-.051,0,.0082,.0058,brass,'y',52,.00052)
 b.cyl(0,-.05626,0,.00423,.00955,iron,'y',40,.00024)
 b.cyl(0,-.06061,0,.00547,.00156,red,'y',48,.00039)
 b.cyl(0,-.0614,0,.00147,.00044,tin,'y',32,.000194)
 b.emit(c,'Case   /   mineral seat and movement',parent=body)
 q.emit(c,'Case   /   crystal',parent=body)
 for j in range(60):
  t=pi*j/30;h=.02346 if not j%5 else .01138
  u=.18674-h/2
  a.plate(u*sin(t),-.048554,u*cos(t),.00534 if not j%5 else .00168,.000138,h,ink,.00026,.000031,3,rot=Euler((0,t,0)).to_matrix())
  if not j%15:lettering(c,str(j//5 if j else 12),(.132*sin(t),-.048588,.132*cos(t)),.0394,ink,1,parent=body,thick=.00019)
 lettering(c,'KESTREL',(0,-.04854,.076),.0123,ink,0,parent=body,spacing=1.337,thick=.000114)
 lettering(c,'QUARTZ',(0,-.04854,-.081),.0065,cold,1,parent=body,spacing=1.179,thick=.000114)
 a.emit(c,'Case   /   minutes',parent=body)
 # Separate hand origins at the spindle. Travel is clockwise about local Y.
 for i,(pos,r,w,y,mt) in enumerate([(10+16.7/12,.115,.0144,.0544,ink),(16.7,.174,.0093,.0569,ink),(42.,.179,.00263,.05947,red)]):
  n=Batch()
  h=r+.028
  if i==2:
   n.plate(0,0,(r-.033)*.5,w,.00068,r+.033,mt,.00082,.00012,5)
   n.plate(0,0,-.0327,.0071,.0012,.0237,mt,.0014,.00024,5)
  else:
   n.plate(0,0,(r-.028)/2,w,.00114,h,mt,.00142,.00026,5)
  n.cyl(0,0,0,.0097-.0015*i,.00167,mt,'y',48,.00032)
  n.emit(c,'Case   /   '+['hour','minute','second'][i],(0,-y,0),(0,pos*pi/30,0),parent=body)

