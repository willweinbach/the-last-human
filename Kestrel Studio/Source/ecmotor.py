"""Non-rotating EC motor end bracket, cable, seal and six-way controls. Fan wall at 480 V."""
from weatherkit import *
from cardcage import mark
from plenum import screen
sp=mat('11  |  Drive   •   electrocoat',(.059,.076,.084),.427,.267,.193,stock='powder',span=.143,bump=.000048,amp=.221,polish=.132,variation=.166)
an=mat('11  |  Drive   •   alloy housing',(.299,.327,.356),.373,.817,.075,stock='casting',span=.206,bump=.000152,amp=.31)
green=mat('11  |  Drive   •   enabled',(.119,.492,.192),.251,.064,.37,1.28,stock='vinyl',span=.037,bump=.000009)
def cap(t,ring):
 # The plug fan runs in front of this fixed stator. A cast ribbed heat sink bolts to the stationary end.
 t.profile((0,0,0),[(-.247,.054),(-.2462,.0565),(-.244,.0587),(-.2391,.059),(-.237,.0783),(-.2347,.0806),(-.2318,.0812),(-.2306,.08)],an,'y',64)
 t.cyl(0,.2312,0,.084,.0018,gasket,'y',72,.00041)
 t.cyl(0,.2476,0,.0509,.003,sp,'y',66,.00087)
 t.cyl(0,.24911,0,.0457,.0017,lap,'y',64,.00041)
 ring(t,0,.24931,0,[(.0463,-.00039),(.0473,-.00039),(.0473,.00072),(.0463,.00072)],nick,80)
 for i in range(36):
  angle=i*2*pi/36;l=cos(angle);h=sin(angle);p=(.0693*l,.2401,.0693*h)
  if i%6:
   t.plate(*p,.0175,.00776,.00346,an,.00151,.00077,4,'y',rot=Euler((0,-angle+.154,0)).to_matrix())
  else:
   t.cyl(p[0],.23828,p[2],.0088,.0069,an,'y',32,.00071)
   t.cyl(p[0],.24181,p[2],.0072,.0015,nick,'y',36,.00019)
   t.cyl(p[0],.245,p[2],.00568,.0056,zn,'y',6,.00063,phase=angle+.383)
   t.cyl(p[0],.24781,p[2],.0027,.00039,key,'y',6,.00011,phase=angle+.415)
 # Etched diameter line and serial on the aluminium disc.
 mark(t,'E C    7 5 0',0,.25005,.0163,.0082,paint,sg=1)
 mark(t,'480 V   /   3~',0,.25002,-.0013,.00513,label,sg=1)
 mark(t,'60 Hz     IP54',0,.25001,-.0115,.00453,label,sg=1)
 from stockmark import stamp
 stamp(t,'EC750',0,.24996,-.024,.053,.0074,label,'+y')
 for sg in sides:t.box(.0228*sg,.24999,.00674,.036,.00014,.00094,amber)
 # Lead bonded to the rear brace and trapped under three stainless bands.
 start=len(t.V)
 t.cyl(.122,.172,0,.0169,.024,iron,'x',16,.0012)
 t.cyl(.137,.172,0,.0157,.0145,zn,'x',8,.0013)
 t.cyl(.15,.172,0,.0124,.0131,key,'x',24,.0018)
 line=bez((.156,.172,0),(.203,.172,0),(.157,.221,.026),(.212,.221,.026),13)
 line+=[Vector((.418,.253,.026)),Vector((.443,.254,.026))]
 for u,v in zip(line,line[1:]):
  n=(v-u).normalized();t.rod(u-.00088*n,v+.0009*n,.0073,wire,14)
 for d in (.217,.313,.408):
  y=.221+(d-.212)*.154
  t.plate(d,y-.016,.015,.014,.042,.049,zn,.0038,.00084,4,'x')
  t.cyl(d,y-.009,.039,.00438,.0036,nick,'z',6,.00066)
 t.plate(.446,.251,.026,.023,.041,.031,key,.004,.0017,3,'x')
 t.V[start:]=[Euler((0,-3*pi*.25,0)).to_matrix()@Vector(v) for v in t.V[start:]]
def controls(t,k):
 # Rectifier face. All features live behind the inner door line at x 1.5775 m.
 j=len(t.V)
 t.plate(0,-.00171,0,.207,.0041,.139,iron,.009,.0011)
 t.plate(0,-.004,0,.193,.00171,.126,black,.006,.00063)
 screen(t,0,-.0073,0,.184,.116,29,19,sp,.00178,.343)
 for i in range(9):
  z=(i-4)*.013
  t.plate(0,-.0101,z,.189,.011,.003,sp,.00133,.00059,4,'x',rot=Euler((-.363,0,0)).to_matrix())
 for u in sides:
  t.plate(u*.096,-.00781,0,.0052,.0157,.123,sp,.0019,.00077,4)
  for v in sides:
   t.cyl(.117*u,-.0031,.17*v,.0147,.0069,iron,'y',36,.0012)
   t.cyl(.117*u,-.00693,.17*v,.01236,.0034,al,'y',32,.00056)
   t.screw(.117*u,-.00862,.17*v,.00894,tin,key,phase=v*u*.924,n=24)
 t.plate(0,-.001,.132,.177,.003,.066,inox,.004,.0006,5)
 t.plate(0,-.00261,.132,.169,.00074,.058,sp,.0018,.00029,3)
 t.plate(-.02,-.0031,.132,.081,.00133,.046,lap,.003,.00044)
 mark(t,'EC      /      6',-.02,-.00382,.14,.0107,ivory)
 mark(t,'FAN   ARRAY',-.02,-.00382,.123,.0066,label)
 for u in sides:t.cyl(.077*u,-.00342,.132,.0034,.0014,zn,'y',8,.00031)
 for i in range(2):
  t.cyl(.044,-.004,.14-.017*i,.0054,.0038,black,'y',24,.00044)
  t.cyl(.044,-.0061,.14-.017*i,.00381,.00186,green if i==0 else key,'y',24,.00051)
 t.plate(0,-.000879,-.129,.172,.0021,.082,label,.003,.00056,4)
 t.plate(0,-.00207,-.098,.166,.00063,.0144,amber,.0016,.00022)
 mark(t,'ISOLATE    BEFORE    SERVICE',0,-.00246,-.098,.00691,ink)
 for i,txt in enumerate(('480 V     3 PH    60 Hz','6 × 750 W      IP54')):
  mark(t,txt,0,-.00203,-.116-i*.014,.0077,ink)
 from stockmark import stamp
 stamp(t,'EC6750'+('E' if k>0 else 'W'),0,-.001929,-.152,.134,.0187,ink)
 rot=axis(k*pi/2)
 t.V[j:]=[Vector((k*1.5505,1.336,1.475))+rot@Vector(v) for v in t.V[j:]]
 # Compression shoes and oil resistant boots at both strain reliefs.
 for j in range(3):
  x=k*1.52;y=1.26+j*.084
  for sg in sides:
   z=.983+.203*sg
   t.profile((x,y,z),[(-.024,.0155),(-.019,.0172),(.018,.0197),(.024,.0188)],wire,n=24)
   for m in range(3):t.cyl(x,y,z-.012+m*.008,.0195+.00051*m,.0031,key,n=24,ch=.00073)
  t.cyl(x,y,1.259,.0251,.009,zn,n=32,ch=.001)
  t.cyl(x,y,1.146,.0143,.026,(coral,amber,cyan)[j],n=32,ch=.00064)
  t.cyl(x,y,1.116,.0143,.0311,label,n=32,ch=.00059)
  t.cyl(x,y,.826,.0149,.0168,(coral,amber,cyan)[j],n=32,ch=.00071)
  t.cyl(x,y,.736,.024,.031,zn,n=12,ch=.0014)

