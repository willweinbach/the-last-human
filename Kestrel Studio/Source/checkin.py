"""Late shift waiting and equipment check-in. Drawn hardware bodies are in metres."""
from weatherkit import *
trav=mat('14  |  Floor   •   honed silicate',(.284,.276,.242),.364,.013,.125,stock='groundSlate',span=1.351,bump=.000189,amp=.147,polish=.092,variation=.081)
polish_layer(trav,'floorWear',2.253,.092)
inside=mat('14  |  Coating   •   plaster',(.448,.447,.399),.66,stock='paint',span=.916,bump=.000213,amp=.091,polish=.057)
oak=mat('14  |  Joinery   •   elm',(.351,.193,.082),.445,.021,.192,stock='wood',span=.81,amp=.285,bump=.000151,polish=.079,variation=.14)
olive=mat('14  |  Lockers   •   pine green',(.078,.139,.121),.378,.114,.151,stock='serviceEnamel',span=.64,bump=.000125,amp=.153,polish=.124,variation=.068)
enamel=mat('14  |  Lockers   •   warm enamel',(.433,.449,.401),.419,.048,.144,stock='enamel',span=.756,bump=.000125,amp=.13,polish=.119,variation=.059)
felt=mat('14  |  Acoustic   •   recycled felt',(.095,.132,.127),.791,.018,stock='cubicleWeave',span=.232,bump=.000244,amp=.242)
bsdf(felt).inputs['Sheen Weight'].default_value=.233
def locker(c,kind):
 # One half-height door with a folded return, concealed bearing, ventilated header and escutcheon.
 a=Batch();t=Batch();v=Batch();pair=[]
 a.plate(0,0,0,.451,.029,.809,[olive,enamel,cold][kind],.004,.002)
 for sign in sides:
  a.box(sign*.218,.024,0,.013,.029,.793,iron)
  a.box(0,.023,sign*.394,.445,.026,.017,iron)
  t.cyl(-.211,-.017,sign*.331,.007,.068,tin,n=18,ch=.001)
  a.box(-.216,-.015,sign*.332,.021,.007,.059,cold)
 t.plate(.151,-.019,.056,.062,.014,.179,ink,.006,.001)
 t.plate(.151,-.028,.056,.055,.006,.167,smoke,.004,.001)
 t.plate(.151,-.031,.093,.04,.001,.038,key,.004,.00018)
 t.plate(.151,-.032,.118,.029,.002,.003,glints[4],.0009,.0002)
 for j in range(4):
  for k in range(3):
   v.plate(.151+.014*(k-1),-.032,.065-j*.014,.0114,.0051,.0117,wire,.0025,.0009)
   v.box(.151+.014*(k-1),-.0346,.065-j*.014,.0027,.00012,.00042,label)
 t.cyl(.151,-.0215,-.079,.021,.017,inox,'y',24,.0017)
 t.cyl(.151,-.03,-.079,.016,.003,brass,'y',24,.0011)
 t.box(.151,-.032,-.079,.009,.0015,.0023,ink,(0,.167,0))
 for j in range(5):
  z=.272-j*.024
  t.plate(-.038,-.015,z,.19,.002,.013,ink,.005,.0005)
  t.plate(-.038,-.018,z+.005,.195,.012,.009,olive if kind==0 else enamel if kind==1 else cold,.004,.0015,rot=Euler((-.42,0,0)).to_matrix())
 for sign in sides:
  t.cyl(.085,-.039,sign*.119+.006,.0085,.051,tin,'y',16,.001)
  t.cyl(.085,-.019,sign*.119+.006,.012,.009,inox,'y',20,.001)
 t.cyl(.085,-.065,.006,.009,.251,al,n=24,ch=.004)
 a.plate(-.139,-.015,.336,.112,.004,.052,iron,.004,.0007)
 a.plate(-.139,-.0174,.336,.097,.0016,.043,paint,.003,.00024)
 for title,bb,width in [('Door folds',a,.00067),('Pull and vents',t,0),('Keypad',v,0)]:
  o=bb.emit(c,'Coat check   /   '+title,bevel=width);pair.append(o)
 return pair
def lockers(c):
 base=pack(c,'Parcel hold   /   east',(11.221,4.851,.187),-pi/2)
 a=Batch();t=Batch();v=Batch()
 w=4.166
 a.box(0,-.294,.058,w-.1,.469,.114,iron)
 a.box(0,-.318,.969,w,.617,1.722,cold)
 a.box(0,-.648,.973,w,.046,1.688,ink)
 for sign in sides:
  a.box(w*.5*sign,-.396,.977,.044,.731,1.772,oak)
  a.box(w*.5*sign,-.741,1.773,.048,.034,1.672,al)
 for j in range(10):
  x=(j-4.5)*.46
  a.box(x,-.639,.973,.009,.087,1.659,iron)
 a.box(0,-.64,.981,w,.091,.016,iron)
 rigs={}
 for j in range(9):
  for row in (0,1):
   x=(j-4.)*.46;z=.568+.825*row;number=j+1+(1-row)*9
   code=0 if j<3 or j>=7 else 1 if j<6 else 2
   unit=pack(c,'Locker   /   %02d'%number,(x,-.688,z));unit.parent=base
   if code not in rigs:
    rigs[code]=locker(c,code)
    for o in rigs[code]:o.parent=unit
   else:
    for origin in rigs[code]:
     ob=origin.copy();ob.parent=unit;c.objects.link(ob)
   lettering(c,'%02d'%number,(-.139,-.01848,.336),.028,ink,1,parent=unit,thick=.00021)
 a.box(0,-.374,1.842,4.245,.776,.047,oak)
 a.box(0,-.139,2.154,4.116,.179,.607,felt)
 a.box(0,-.253,2.482,4.233,.483,.049,oak)
 a.box(0,-.419,2.447,4.119,.036,.029,al)
 a.box(0,-.418,2.43,4.067,.027,.009,glints[5])
 for i in range(4):
  x=(i-1.5)*1.027
  practical(c,base,'Check in   /   warm strip',(x,-.416,2.411),(x,-.231,2.14),3.1,(1,.748,.44),.969,.032,108)
 for i in range(9):
  x=(i-4)*.492
  for sign in sides:a.box(x+.073*sign,-.412,1.864,.009,.59,.012,iron)
 for j in range(3):
  x=(j-1)*1.375
  a.box(x,-.23,2.155,1.364,.006,.55,felt)
  for side in sides:
   for dir in sides:t.screw(x+.638*side,-.234,2.155+dir*.235,.008,tin,key)
 lettering(c,'PERSONAL EFFECTS',(0,-.239,2.157),.143,ivory,0,parent=base,spacing=1.18,thick=.003)
 for x,txt in [(-1.381,'INTAKE'),(1.364,'01   —   18')]:lettering(c,txt,(x,-.239,2.153),.067,ivory,1,parent=base,spacing=1.14,thick=.001)
 plates(c,base,'Casework',[('Stiles and nosings',a,.0025),('Screws',t,0)])
def clock(c,parent,x,z):
 import horology
 horology.assemble(c,parent,x,z)
def interior(c):
 # Recessed panels keep the left wall free of the luggage and the ganged seat.
 base=pack(c,'West   /   quiet wall',(-11.224,4.818,.187),pi/2)
 t=Batch();v=Batch()
 for j in range(7):
  x=.978*(j-3)
  t.box(x,-.023,1.761,.972,.049,2.929,cold)
  t.box(x,-.061,1.764,.956,.041,2.884,felt)
  if j%3==0:
   for q in range(16):
    t.box(x+(q-7.5)*.058,-.094,1.765,.023,.035,2.885,oak)
  for sign in sides:
   for u in sides:v.screw(x+.436*sign,-.082,1.766+u*1.389,.0063,inox,ink)
 t.box(0,-.112,.338,6.884,.087,.047,oak)
 t.box(0,-.104,3.225,6.882,.139,.066,al)
 t.box(0,-.131,3.184,6.838,.033,.028,glints[5])
 for j in (-2.271,0,2.271):practical(c,base,'West   /   grazer',(j,-.154,3.156),(j,-.068,1.189),7.2,(1,.804,.579),2.261,.039,116)
 plates(c,base,'Quiet wall',[('Oak battens',t,.002),('Screws',v,0)])
 # A pair of legible, low-glare identification panels across the back of reception.
 p=pack(c,'Intake   /   designation',(0,8.912,.187))
 a=Batch();q=Batch()
 for i in sides:
  x=i*5.578
  a.box(x,.066,1.641,4.746,.066,2.49,iron)
  for j in range(4):
   u=x+(j-1.5)*1.181
   a.box(u,.018,1.642,1.172,.048,2.458,olive)
   for sign in sides:
    for di in sides:q.screw(u+.557*sign,-.006,1.64+di*1.179,.007,al,key)
  a.box(x,-.038,2.905,4.803,.229,.061,inox)
  a.box(x,-.137,2.868,4.685,.029,.019,live)
  for j in sides:practical(c,p,'Reception   /   panel wash',(x+j*1.168,-.134,2.843),(x,-.063,1.047),6.732,(.974,.893,.765),2.266,.038,111)
  a.box(x,-.063,1.081,4.793,.115,.133,oak)
  a.box(x,-.127,1.039,4.774,.022,.016,al)
  a.box(x,-.023,.425,4.769,.063,.029,cold)
 lettering(c,'KESTREL',(-5.822,-.021,1.973),.421,ivory,0,parent=p,thick=.021,bevel=.0011,spacing=1.146)
 lettering(c,'SITE    /    07',(-5.861,-.016,1.571),.116,ivory,1,parent=p,thick=.009,spacing=1.13)
 lettering(c,'INTAKE',(4.799,-.021,1.963),.263,ivory,0,parent=p,thick=.021,bevel=.0011,spacing=1.14)
 lettering(c,'VISITOR     CHECK-IN',(4.799,-.014,1.666),.086,ivory,1,parent=p,thick=.008,spacing=1.1)
 clock(c,p,6.818,1.904)
 # Wall-mounted lintel indicator. The existing hallway doors and green return strips remain clear.
 a.plate(0,-.022,2.963,.702,.241,.296,cold,.046,.009)
 a.plate(0,-.143,2.963,.656,.014,.239,olive,.028,.004)
 for sg in sides:a.box(.325*sg,-.107,3.171,.035,.043,.166,al)
 a.box(0,-.081,3.227,.832,.194,.051,iron)
 lettering(c,'NORTH HALL',(0,-.154,2.964),.101,live,0,parent=p,spacing=1.07,thick=.006,width=.563)
 plates(c,p,'Wayfinding',[('Aluminium backs',a,.0021),('Screws',q,0)])
def floor(c):
 for n,k in [('workfloor',trav),('drywall',inside)]:
  m=W(n)
  for obj in s.objects:
   if obj.type=='MESH' and obj.name.startswith(('Intake','South elevation')):
    for slot in obj.material_slots:
     if slot.material==m:slot.material=k
 a=Batch()
 grout=mat('14  |  Floor   •   grout',(.127,.124,.127),.641,stock='concrete',span=.691,bump=.000139,amp=.114)
 for j in range(-9,10):
  x=1.191*j
  a.box(x,4.542,.18703,.0029,8.784,.00037,grout)
 for i in range(15):a.box(0,.337+i*.597, .1871,22.375,.003,.00037,grout)
 # Stainless threshold at the two back doors and a ribbed weather mat for returning staff.
 a.box(0,8.665,.189,3.014,.239,.0043,al)
 for j in range(17):a.box(0,8.549+.013*j,.1911,2.898,.005,.0027,iron)
 a.emit(c,'Field joints and southern threshold')
 for lamp in s.objects:
  if lamp.type=='LIGHT' and lamp.name.startswith('Intake · downlight'):
   x,y,z=lamp.location
   lamp.data.energy*=.93+.129*cos(x*.524+y*.937)
   lamp.data.spread=radians(128 if y>6 else 138)
   if x>5:lamp.data.color=(1,.809,.621)
def build(c):
 floor(c);lockers(c);interior(c)
