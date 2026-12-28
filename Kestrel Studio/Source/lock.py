"""Positive pressure lobbies and full-width sliding-door pocket closures."""
from finishes import *
def chamber(c,parent,north,lamps):
 # Room return, top and bottom channels and short, illuminated fire lobby.
 # Local +Y leads away from the server hall. Relative to the threshold.
 a=Batch();w=Batch();k=Batch();h=Batch()
 length=2.766
 for j in sides:
  a.box(j*2.388,.145,1.708,2.542,.248,3.588,slab)
  a.box(j*2.245,-.159,1.315,.155,.391,2.632,iron)
  a.box(j*1.641,.013,1.34,1.053,.017,2.667,black)
  a.box(j*1.151,.484,1.31,.098,.441,2.621,iron)
  a.box(j*3.618,-.113,1.72,.143,.532,3.563,iron)
  a.box(j*3.542,-.105,1.716,.085,.486,3.506,wall)
  # Guide rails and pressure seals are recessed beyond the leaf backs.
  for z in (.176,2.431):
   w.box(j*1.63,-.002,z,1.084,.019,.082,inox)
   w.box(j*1.63,-.012,z,1.083,.0019,.022,iron)
  w.plate(j*1.147,-.004,1.321,.077,.024,2.632,lap,.007,.002)
  w.plate(j*1.112,-.006,1.32,.023,.026,2.612,rub,.005,.002)
  w.box(j*1.466,-.184,2.62,1.271,.284,.036,iron)
  for f in (.077,.827,1.581):
   w.cyl(j*(.485+f),-.15,2.61,.013,.151,inox,'y',24,.001)
  # Colour carried through on rear reveals, door park and stiles.
  k.plate(j*1.133,.279,1.297,.078,.055,2.598,lap,.009,.002)
  k.box(j*1.147,.312,1.308,.016,.013,2.588,al)
  k.box(j*1.45,1.547,1.44,.167,2.522,2.894,slab)
  k.box(j*1.349,1.549,1.343,.036,2.533,2.664,wall)
  for z in (.098,.932):
   k.plate(j*1.317,1.511,z,.031,2.47,.156,iron,.01,.002,3,'x')
   k.box(j*1.301,1.598,z+.053,.008,2.296,.012,al)
  # Stainless protection bars on the side walls.
  k.cyl(j*1.227,1.511,.948,.028,2.225,inox,'y',32,.003)
  for y in (.468,1.422,2.546):k.cyl(j*1.267,y,.948,.012,.086,tin,'x',18,.001)
  for z in (1.753,2.156):
   for i in range(4):k.screw(j*1.321,2.328-i*.418,z,.008,tin,black,'x')
 a.box(0,.148,3.096,2.247,.243,.961,slab)
 a.box(0,-.124,3.57,7.423,.638,.161,slab)
 a.box(0,-.112,-.091,7.31,.709,.109,slab)
 a.box(0,1.521,-.11,3.037,2.677,.113,slab)
 a.box(0,1.532,2.788,3.03,2.542,.12,slab)
 # Inlaid threshold continues the original floor into the reveal.
 y0=-.302 if north else -.334
 for i in range(-6,6):
  x=.3+i*.6
  k.plate(x,(y0+.246)*.5,-.0185,.598,.245-y0,.037,nick,.002,.0009,2,'z')
 for j in range(5):
  for i in range(5):k.plate((j-2)*.544,.502+i*.514,-.027,.542,.512,.054,sill,.004,.0015,2,'z')
 for j in range(4):
  y=.559+j*.618
  k.box(0,y,2.672,2.821,.615,.101,lap)
  for v in sides:
   k.plate(.562*v,y,2.609,.139,.523,.047,iron,.012,.005,3,'z')
   k.plate(.562*v,y,2.582,.092,.477,.013,head,.007,.002,3,'z')
 # Far face of the airlock is an independent closed service wall, ducts and a locked return door.
 a.box(0,2.909,1.37,3.039,.2,2.802,slab)
 for i in range(2):
  x=-.911+i*1.822
  h.plate(x,2.765,1.319,.745,.107,2.64,cold,.009,.0018)
  for z in (.538,1.242,1.962):
   h.plate(x,2.698,z,.643,.038,.568,iron,.018,.003)
   h.plate(x,2.679,z,.617,.014,.536,lap,.015,.002,3,front=holes,uv=uvrect(.112,.111,.662,.781))
   for j in range(7):h.plate(x,2.653,z+(j-3)*.064,.586,.054,.009,nick,.004,.001,rot=Euler((-.382,0,0)).to_matrix())
 h.plate(0,2.749,1.176,1.115,.143,2.351,iron,.009,.002)
 h.plate(0,2.662,1.116,1.002,.079,2.202,wall,.009,.003)
 h.plate(0,2.623,.226,.964,.004,.396,inox,.004,.0008)
 h.plate(0,2.612,1.61,.371,.022,.584,iron,.028,.003)
 h.plate(0,2.597,1.61,.319,.016,.536,smoke,.021,.003)
 h.plate(-.404,2.61,1.067,.073,.036,.261,inox,.01,.002)
 h.cyl(-.404,2.571,1.088,.016,.088,tin,'y',22,.001)
 h.cyl(-.332,2.532,1.088,.016,.183,tin,'x',32,.002)
 for z in (.251,1.081,1.948):h.cyl(.499,2.614,z,.021,.151,tin,'z',24,.003)
 h.plate(0,2.659,2.446,.687,.102,.117,iron,.016,.003)
 lettering(c,'PRESSURE    LOCK    /    '+('N' if north else 'S'),(0,2.607,2.446),.057,live,1,parent=parent,spacing=1.158,width=.592,thick=.002)
 # Elastomer twin-fin head seal, parking clearance and the shielded return light.
 w.plate(0,.014,2.579,2.264,.034,.095,lap,.006,.0016)
 w.box(0,-.007,2.571,2.242,.013,.072,rub)
 w.plate(0,.111,2.573,2.224,.184,.089,iron,.012,.0027,4)
 w.plate(0,.089,2.529,2.039,.069,.024,nick,.012,.0028,4,'z')
 w.plate(0,.082,2.517,2.005,.055,.014,head,.006,.002,4,'z')
 w.plate(0,.168,2.528,2.181,.018,.067,lap,.009,.002)
 for n in range(-3,4):w.cyl(n*.331,.147,2.523,.0054,.013,al,n=16,ch=.0011)
 tr=Vector(parent.location);rot=axis(parent.rotation_euler.z)
 lamp(lamps,'Pocket   /   header wash',tr+rot@Vector((0,.081,2.505)),tr+rot@Vector((0,-.023,.931)),10.44,(.918,.96,1.),1.98,.054,spread=119)
 a.emit(c,'Pocket lining   /   thermal return',parent=parent)
 k.emit(c,'Airlock   /   galleries, ceiling and tactile panels',parent=parent,bevel=.0011)
 h.emit(c,'Airlock   /   vent core and rear leaf',parent=parent,bevel=.0009)
 w.emit(c,'Pocket   /   recessed rail guides and concealed rollers',parent=parent,bevel=.00056)
 tr=Vector(parent.location);rot=axis(parent.rotation_euler.z)
 for j in sides:
  lamp(lamps,'Airlock   /   recessed luminaire',tr+rot@Vector((j*.562,1.448,2.573)),tr+rot@Vector((j*.583,1.44,.76)),28.36,(.784,.856,1.),.096,2.268,spread=137)

def pull(leaf,side,north):
 """Recessed stainless pull on the back of the sliding panel, entirely in the pocket."""
 from cardcage import mark
 # The inside face leaves 4.6 mm to the closest pressure wiper. Staggered edge returns and a true finger recess.
 start=len(leaf.V);s=-side;p=s*.205;x=s*.556
 def skin(a,b,zlo,zhi,m=cold):
  leaf.plate(s*(a+b)/2,.0694,(zlo+zhi)/2,b-a,.0694,zhi-zlo,m,.0045,.00143,4)
 skin(.005,.090,.013,2.589,lap);skin(.320,1.107,.013,2.589)
 skin(.09,.32,.013,.844);skin(.09,.32,1.336,2.589)
 leaf.plate(p,.099,1.09,.2298,.011,.4918,iron,.006,.001)
 leaf.plate(p,.093,1.09,.196,.006,.453,black,.008,.0015)
 for sg in sides:
  leaf.plate(p+sg*.107,.063,1.09,.016,.061,.492,nick,.004,.0013)
  leaf.plate(p,.063,1.09+sg*.237,.201,.061,.018,nick,.004,.0013)
  leaf.plate(p,.0314,1.09+sg*.254,.265,.009,.055,lap,.009,.0021)
  leaf.plate(p+sg*.122,.0314,1.09,.021,.009,.454,lap,.005,.0013)
  for z in [.839,1.342,1.091]:leaf.screw(p+sg*.122,.027,z,.0059,tin,black,n=18,phase=.67*z)
  # Cast D grip with fixed, countersunk flanges. Both attachment pads meet the drawn steel return.
  leaf.plate(p,.058,1.09+sg*.212,.092,.058,.032,inox,.011,.0034)
  leaf.cyl(p,.047,1.09+sg*.206,.023,.035,inox,'z',36,.003)
  for j in sides:leaf.screw(p+j*.033,.029,1.09+sg*.212,.0052,al,key,n=18,phase=.7)
 leaf.cyl(p,.047,1.09,.0168,.403,inox,'z',40,.002)
 leaf.cyl(p,.047,1.09,.01731,.214,wire,'z',40,.0013)
 for j in range(2):
  leaf.cyl(p,.047,1.09+(-1 if j else 1)*.108,.01772,.00528,al,'z',40,.00067)
 # Stiffeners and recessed plate edges, interrupted only at the release.
 for zg in [.476,.518,2.214,2.263,2.312]:
  leaf.plate(x,.0306,zg,1.043,.0104,.023,lap,.005,.00167,4)
  leaf.plate(x,.0254,zg+.003,.922,.0021,.0061,nick,.0021,.00074)
 leaf.plate(x,.031,.247,1.056,.009,.381,nick,.012,.00164)
 for j in range(5):
  for k in sides:leaf.screw(x+.247*(j-2),.0265,.247+.16*k,.00666,tin,black,n=18,phase=.513*k+j*1.657)
 for k in sides:
  leaf.plate(x,.033,1.899+.136*k,1.008,.004,.0113,iron,.0032,.0007)
  for h in [.588,1.652,2.116,2.494]:
   leaf.screw(x+.498*k,.0347,h,.0064,tin,black,n=18,phase=k*.281+h,washer=True)
 leaf.plate(x,.0321,1.522,.871,.0061,.148,iron,.012,.00161)
 leaf.plate(x,.0284,1.522,.855,.00167,.13,wall,.009,.00051)
 mark(leaf,('INTAKE' if not north else 'OPERATIONS') if s<0 else ('LOCK   07' if north else 'LOCK   01'),x,.02711,1.522,.058,ivory)
 # Direction chevron built from a stamped outline, dimensioned independently of the type.
 for k in sides:
  leaf.plate(p+s*.057,.03394,.739+k*.029,.106,.00254,.023,amber,.003,.00043,3,rot=Euler((0,k*s*.574,0)).to_matrix())
  # Small bars of the lower antitrap stripe.
 for h in range(6):leaf.plate(p+s*(.208+h*.044),.034,.741,.017,.0021,.046,amber if north else label,.002,.00031,2,rot=Euler((0,s*.52,0)).to_matrix())
 for h in range(2):
  leaf.plate(.032*s,.0305,1.303+(-1 if h else 1)*.591,.016,.01,1.167,rub,.003,.001)
 # Back local frame is a half-turn about the hinge line.
 leaf.V[start:]=[(-x,-y,z) for x,y,z in leaf.V[start:]]
