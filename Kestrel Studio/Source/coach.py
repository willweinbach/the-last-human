"""Interior detailing, lamp carriers, optics and exterior hardware."""
from weatherkit import *
def detail(c,base,ctr,steer,signage,wet):
 b=Batch();t=Batch();v=Batch()
 srs=mat('16  |  Injection   •   instrument shroud',(.029,.034,.039),.516,.03,.035,stock='grip',span=.185,bump=.00023,amp=.101,polish=.048)
 phosphor=mat('16  |  LCD   •   warm white',(.982,.868,.661),.453,.052,.065,.957,stock='frost',span=.087,bump=.000039,amp=.08)
 cove=mat('16  |  LCD   •   black',(.01,.019,.022),.189,.072,.41,.27,stock='fingerprint',span=.276,bump=.000023,amp=.106)
 def txt(body,x,y,z,height,finish=phosphor,width=.101):
  lettering(c,body,(x,y,z),height,finish,1,(pi/2,0,0),parent=base,width=width,thick=.000083)
 for i,x in enumerate((-.538,-.328)):
  z=1.406
  b.profile((x,1.59,z),[(0,.086),(.009,.087),(.021,.085),(.023,.08,inox),(.023,.076,inox),(.021,.073,key),(.014,.073,key)],key,'y',68,black)
  for j in range(41):
   th=pi*(1.229-j*1.458/40);rr=.066-(j%5==0)*.002
   v.box(x+rr*cos(th),1.57532,z+rr*sin(th),.011 if j%5==0 else .0065,.00095,.0016,ivory if j<36 else coral,(0,-th,0))
   if j%5==0:txt(str(j//5 if i==0 else j*4),x+.05*cos(th),1.57488,z+.05*sin(th),.0085,ivory,.026)
  b.cyl(x,1.5715,z,.008,.01,iron,'y',24,.00078)
  b.cyl(x,1.5665,z,.005,.002,inox,'y',24,.0004)
  b.box(x-.0197,1.5707,z-.0151,.066,.003,.00267,coral,(0,-.639,0))
  txt('RPM' if i==0 else 'MPH',x,1.57485,z-.025,.00843,label)
  b.cyl(x,1.5635,z,.076,.0021,wet,'y',64,.0006)
 # Odometer, machine symbols and command stalks
 b.plate(-.432,1.582,1.352,.073,.022,.04,srs,.006,.002,n=4)
 b.plate(-.432,1.569,1.352,.061,.005,.029,cove,.004,.001)
 txt('021761',-.432,1.5658,1.352,.011,phosphor)
 for j in range(3):
  b.cyl(-.455+j*.022,1.584,1.44,.005,.016,glints[3] if j==1 else key,'y',16,.001)
 for sign in sides:
  b.rod((-.433,1.506,1.295),(-.433+sign*.248,1.495,1.355),.0098,key,20)
  xx=-.433+sign*.231
  b.cyl(xx,1.495,1.351,.018,.081,srs,'x',28,.004)
  for j in range(5):b.cyl(xx+sign*(.014+j*.004),1.495,1.351,.01835,.0019,iron,'x',26,.00041)
 # Wheel horn, twin switch packs, double-stitch to inside radius.
 center=Vector(ctr)
 def pt(x,y,z):return tuple(center+steer@Vector((x,y,z)))
 b.plate(*pt(0,-.061,0),.164,.022,.131,srs,.047,.008,9,rot=steer)
 b.plate(*pt(0,-.073,.008),.073,.005,.039,key,.016,.001,7,rot=steer)
 for j in range(5):b.plate(*pt((j-2)*.009,-.076,.007),.0035,.001,.019,inox,.0016,.0002,n=3,rot=steer)
 for i in sides:
  b.plate(*pt(.13*i,-.017,.009),.08,.055,.056,iron,.022,.008,6,rot=steer)
  for j in range(3):
   b.plate(*pt((.109+j*.02)*i,-.048,.009),.0183,.012,.035,key,.005,.003,4,rot=steer)
   b.box(*pt((.109+j*.02)*i,-.0541,.009),.008,.00094,.0015,label,steer)
   if j==1:b.box(*pt((.109+j*.02)*i,-.0541,.009),.0015,.00094,.008,label,steer)
 for j in range(147):
  th=j*2*pi/147
  p=pt(.1799*cos(th),-.01135,.1799*sin(th));q=pt(.1799*cos(th+.0268),-.01135,.1799*sin(th+.0268))
  v.rod(p,q,.000625,cold,6)
 # Backlit station and physical preset switches.
 headunit=pack(c,'Cab   /   radio and HVAC',(0,1.589,1.276),(.17,0,0));headunit.parent=base
 v2=Batch()
 v2.plate(0,-.014,0,.368,.017,.194,srs,.016,.003,n=6)
 v2.plate(0,-.025,.021,.234,.011,.104,cove,.013,.002,n=6)
 for j in range(6):
  xx=-.095+j*.038
  v2.plate(xx,-.025,-.059,.035,.009,.026,key,.004,.002)
  lettering(c,str(j+1),(xx,-.02978,-.059),.011,ivory,1,parent=headunit,thick=.00006)
 for k in sides:
  x=.151*k
  v2.profile((x,-.023,.012),[(.001,.029),(.004,.031),(.009,.03,al),(.011,.026,metal),(.027,.026,key),(.031,.022,iron)],black,'y',48,key)
  for j in range(32):
   th=j*pi/16
   v2.cyl(x+.026*cos(th),-.042,.012+.026*sin(th),.00127,.013,srs,'y',6)
  v2.box(x,-.054,.031,.0022,.001,.0065,ivory)
  for z in (-.053,.066):v2.plate(x,-.029,z,.047,.011,.021,iron,.006,.002)
 for text,x,z,sz in [('VOLUME',-.151,-.053,.0071),('TUNE',.151,-.053,.0071),('02:16',.077,.045,.0127),('FM   87.9',-.042,.023,.019),('RADIO      /      STANDBY',-.019,-.011,.008)]:
  lettering(c,text,(x,-.035 if abs(x)>.13 else -.03068,z),sz,phosphor,1,parent=headunit,thick=.00009)
 v2.box(0,-.0306,.004,.195,.00033,.0017,metal)
 v2.emit(c,'Instrument pack   /   tuning',parent=headunit)
 for j in range(3):
  x=-.136+j*.136
  b.cyl(x,1.674,1.013,.057,.043,srs,'y',32,.004)
  b.cyl(x,1.648,1.013,.039,.042,iron,'y',32,.007)
  for q in range(19):
   an=q*pi/18
   b.box(x+.047*cos(an),1.649,1.013+.047*sin(an),.006,.003,.003,ivory if j!=2 else (coral if q<10 else cyan),(0,-an,0))
 b.plate(0,1.706,1.031,.453,.117,.162,key,.043,.012,n=9)
 # Defrost screen, glove compartment and windshield nozzles.
 for sign in sides:
  x=.53*sign
  t.plate(x,1.978,1.342,.599,.104,.016,iron,.025,.004,n=6,axis='z')
  for j in range(39):
   t.plate(x+(j-19)*.013,1.979,1.351,.007,.075,.005,black,.003,.001,axis='z')
  t.plate(sign*.427,2.271,1.367,.046,.026,.018,gasket,.009,.003,axis='z',rot=Euler((-.24,0,0)).to_matrix())
 b.plate(.491,1.67,1.129,.425,.043,.219,srs,.034,.012,7)
 b.plate(.491,1.641,1.183,.163,.025,.046,key,.011,.002)
 b.plate(.491,1.629,1.19,.141,.018,.018,iron,.004,.002)
 plates(c,base,'Cab   /   fittings',[('Column and switches',b,0),('Defrost',t,0),('Stitches and dials',v,0)])
 # A shielded loading strip mounted just below the equipment rack.
 a=Batch()
 for i in sides:
  x=i*.914
  a.plate(x,-.989,2.389,.105,1.271,.076,iron,.016,.003,n=5,axis='x')
  a.plate(x+i*.017,-.989,2.353,.076,1.197,.021,glints[5],.009,.003,n=4,axis='x')
  for y in (-1.547,-.424):a.box(x,y,2.402,.198,.063,.117,ironwork)
  practical(c,base,'Van   /   load strip',(x+i*.069,-.985,2.331),(i*1.517,-1.17,.037),7.8,(.789,.875,1.),1.13,.075,119)
  # Resting guard and recessed side latch, keyed pull, drain screws.
  for y in (.681,-2.248):
   p=pack(c,'Door   /   latch',(i*1.024,y,1.244),i*pi/2);p.parent=base
   q=Batch()
   q.plate(0,-.054,0,.252,.027,.103,key,.047,.007,n=7)
   q.plate(0,-.069,0,.211,.011,.065,black,.031,.004,n=7)
   q.plate(.009,-.095,.011,.18,.028,.032,iron,.015,.006,n=5)
   for sign in sides:q.plate(.009+sign*.078,-.077,.006,.031,.037,.041,ironwork,.013,.005)
   q.cyl(-.106,-.071,.001,.012,.008,tin,'y',24,.001)
   q.box(-.106,-.0755,.001,.003,.001,.013,shadow)
   q.emit(c,'Utility   /   draw catch',parent=p)
  a.plate(i*.994,-.765,.694,.038,.472,.017,metal,.006,.001,axis='x')
 a.emit(c,'Utility   /   service lighting',parent=base)
