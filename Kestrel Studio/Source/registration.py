"""Map stage dimensions to the as-built seven-room survey in Work/Site. Exterior coordinates here."""
from weatherkit import *
def intake():
 # The cast podium stays in the movie. Cut the part inside the 180 mm finished floor.
 drop=[]
 for o in list(s.objects):
  if o.name=='Intake · mullions and glazing · slab':
   for v in o.data.vertices:
    if v.co.y>=0 and v.co.z>.12:v.co.z=.154
    if v.co.y>8.9:v.co.y=9.
   o.data.update()
  elif o.name.startswith(('Intake ·','West lounge','Crew bag','Insert · keyPrint','Insert · capWear','South elevation · mechanical mezzanine · dry','South elevation · mechanical mezzanine · cove')):
   drop.append(o)
  elif o.name.startswith('Plant access ·'):
   # Keep the roof datum. Reseat the two wall runs in front of the southern wall at 8.907.
   if o.type=='MESH':
    for v in o.data.vertices:
     if abs(abs(v.co.x)-21.065)<.001 and min(abs(v.co.y-9.15),abs(v.co.y-36.05))<.001 and min(abs(v.co.z),abs(v.co.z-9.134))<.001:continue
     if v.co.y>4.:v.co.y-=.327
    o.data.update()
   else:o.location.y-=.327
  elif o.name.startswith(('Shielded','Plant approach')) and o.location.y>7:o.location.y-=.327
  elif o.name.startswith('Apron · painted lanes and drainage · asphalt'):
   for v in o.data.vertices:
    if v.co.y>49.:v.co.y+=8.85
   o.data.update()
  elif o.name.startswith('South elevation ·') and o.type=='MESH':
   # Keep the 4.61 m-high timber soffit and all roof-side structures. Lift bottom faces
   # of the upper enclosure and transfer box where they enter the ceiling slab.
   from parts import locate
   def beam(p,d,q):
    if d[1]>8 and d[2]>5 and p[2]>6 and p[1]<5:
     for v in q:
      if 4.19<v.co.z<4.56:v.co.z=4.611
     return True
    return False
   import bmesh
   if o.name.endswith(('black','graphite')) or o.name.startswith(('South elevation · mechanical mezzanine · black','South elevation · mechanical mezzanine · graphite')):
    bm=bmesh.new();bm.from_mesh(o.data)
    for v in bm.verts:
     if -11.69<=v.co.x<=11.59 and min(abs(v.co.z-4.31),abs(v.co.z-4.442))<.002:v.co.z=4.612
    bm.to_mesh(o.data);bm.free()
  # Preserve the front canopy, lights, access control, repeater mast, weather and gate.
 for o in drop:D.objects.remove(o,do_unlink=True)
 print('Integrated fitout replaces',len(drop),'approach-only objects')
 # The upper ridge no longer starts at the edge of the original apron.
 for o in s.objects:
  if o.type=='MESH' and o.name.startswith(('Douglas fir','Sword fern','Watershed · litter')) and abs(o.location.x)<40.185 and 47.5<o.location.y<68.:
   o.location.y+=8.85
def connect(a):
 # A load-bearing slab and an uninterrupted plenum. These do not intrude on the fitted rooms.
 a.box(0,22.5,.012,42.129,26.999,.289,stoop)
 a.box(0,22.439,6.962,42.125,27.203,3.586,dark)
 a.box(0,9.084,4.978,22.764,.221,.384,dark)
 for k in sides:
  x=k*16.389
  a.box(x,8.881,6.92,9.576,.473,4.27,dark)
  a.box(x,9.0049,9.052,9.361,.289,.164,zinc)
  a.box(k*21.037,8.992,2.591,.161,.37,5.187,metal)
  a.box(k*21.028,8.968,.122,.232,.39,.244,stoop)
  # Cavity seal over the clerestories and continuous insulation at the wall heads.
  bottom=5.031 if k>0 else 3.611
  a.box(k*20.907,15.601,(bottom+5.17)*.5,.198,13.224,5.17-bottom,dark)
  a.box(k*20.995,29.069,2.643,.133,13.749,5.045,dark)
  a.box(k*11.486,4.367,2.392,.067,8.821,4.725,metal)
  a.box(k*11.483,8.946,4.621,.196,.416,8.896,metal)
  a.box(k*16.32,35.926,4.861,9.489,.247,.632,dark)
  for xx in [12.815,19.819]:
   a.box(k*xx,35.871,2.297,2.411,.353,4.602,dark)
  # Recessed inner wall at receiving vestibules.
  a.box(k*16.327,35.543,2.249,5.48,.1,4.501,ironwork)
  a.box(k*16.327,35.757,4.446,5.481,.464,.128,metal)
  a.box(k*16.327,35.738,.161,5.471,.448,.046,zinc)
 return a
def ops(C,p):
 from envelope import pier,dock
 pier(C,p,42.234,[3.081,6.134,9.144],12,breaks=((16.38,4.486,4.416),(-16.38,4.486,4.416),(0.,23.193,5.095)))
 for x,id in [(16.38,'01'),(-16.38,'02')]:dock(C,p,x,id)
 a=Batch();v=Batch();r=Batch();m=Batch()
 for j in range(12):
  x=(j-5.5)*3.483
  bank(a,v,x,7.133 if j in [0,1,2,9,10,11] else 7.079,3.106,2.201 if j in [0,1,2,9,10,11] else 2.914)
 for x in (-19.961,-12.421,12.421,19.961):bulk(C,p,x,4.108,x<-17,95,aim=2.34)
 for x in (-20.619,-11.943,11.943,20.619):pipe(C,p,x)
 for x in (-8.634,0,8.634):bulk(C,p,x,5.446,False,32,aim=3.2,w=.49)
 plates(C,p,'Heat rejection',[('Acoustic fins',a,.004),('Clamp bolts',v,0)])
 # Project the Operations bay beyond the main wall line. Continuous steel beam under deck pans.
 m.box(0,40.841,.017,23.131,10.729,.28,stoop)
 m.box(0,41.168,4.694,23.132,10.557,.733,metal)
 m.box(0,46.318,.551,23.152,.165,1.111,metal)
 m.box(0,46.34,4.494,23.148,.167,1.309,metal)
 r.box(0,46.323,1.133,23.178,.397,.063,zinc,(.118,0,0))
 r.box(0,46.541,1.119,23.188,.052,.099,ironwork)
 for i in range(12):
  x=1.93*(i-5.5)
  m.box(x,46.44,4.479,1.919,.142,1.173,W('panel'))
  m.box(x,46.46,.503,1.917,.141,.985,W('cast'+str((3*i+1)%5)))
  m.box(x,46.489,.158,1.925,.167,.316,stoop)
  for sign in sides:
   for z in (.379,.87,3.998,4.947):v.cyl(x+sign*.805,46.525,z,.013,.031,zinc,'y',12,.003)
 # Clamp the roof membrane along a parapet with no gap at the returns.
 roofing=next(x for x in D.materials if 'EPDM and wet' in x.name) if any('EPDM and wet' in x.name for x in D.materials) else W('asphalt')
 r.box(0,41.176,5.085,23.197,10.494,.052,roofing)
 for j in range(14):
  x=(j-6.5)*1.634
  r.box(x,41.291,5.114,.056,10.12,.012,ironwork)
  r.box(x,46.478,5.158,1.628,.235,.194,zinc)
  r.box(x+.808,46.478,5.259,.047,.251,.021,metal)
 for sgn in sides:
  x=sgn*11.496
  base=pack(C,'Dispatch   /   '+('Sunrise' if x>0 else 'Sunset'),(x,41.19,0),sgn*pi/2)
  pier(C,base,10.483,[2.582,5.15],4)
  for xx in [-2.72,2.72]:bulk(C,base,xx,3.353,sgn>0,69,aim=1.87)
  for xx in [-4.503,4.521]:pipe(C,base,xx,5.249)
  m.box(sgn*11.478,41.22,2.541,.089,10.517,5.065,dark)
  m.box(sgn*11.401,46.33,2.22,.35,.367,4.434,metal)
  # Flashing and a drained rooflight.
  r.box(sgn*11.121,41.819,5.121,.384,8.875,.021,metal)
  for jj in [0,1]:
   x=sgn*(4.25+4.724*jj);y=40.769-.62*jj
   r.box(x,y,5.241,2.954,1.531,.269,metal)
   r.box(x,y,5.376,3.094,1.649,.042,zinc)
   for i in range(5):
    xx=x+.594*(i-2)
    r.box(xx,y,5.428,.565,1.518,.113,coat,(.042,0,0))
    r.box(xx-.297,y,5.481,.044,1.559,.075,metal,(.042,0,0))
 cp=pack(C,'Dispatch   /   North windows',(0,46.473,0),pi)
 for xx in (-9.453,-2.913,3.123,9.417):bulk(C,cp,xx,4.122,False,52,d=.063,aim=3.317)
 for xx in (-10.784,10.784):pipe(C,cp,xx,1.083,d=.062,diam=.089)
 plates(C,None,'Operations   /   North wing',[('Insulated cladding',m,.007),('Roof and flashings',r,.004),('Anchors',v,0)])
def sidesill(C,base,i):
 a=Batch();v=Batch()
 # Vertical trim and sills cover section edges without covering the transoms.
 for x in (-13.532,-.395):
  a.box(x*i,-.081,2.542,.175,.203,5.079,metal)
  a.box(x*i,-.194,2.552,.061,.052,5.084,zinc)
 h=2.564 if i>0 else 1.136
 z0=4.624 if i>0 else 3.629
 for k in range(7):
  x=i*(-13.498+1.867*(k+.5))
  a.box(x,-.185,h,1.87,.263,.078,zinc,(.09,0,0))
  a.box(x,-.314,h-.039,1.871,.036,.054,ironwork)
  a.box(x,-.138,h*.5-.016,1.853,.146,h-.056,W('cast'+str((3*k+2)%5)))
  a.box(x,-.154,.118,1.86,.172,.231,stoop)
  for u in sides:
   for z in (.377,h-.201):v.screw(x+.774*u,-.216,z,.012,zinc,dark)
  a.box(x,-.188,z0,1.879,.261,.092,metal,(.1,0,0))
  if k in (0,5):
   bulk(C,base,x,z0+.265,i<0,53,d=.11,aim=2.96,w=.54)
 plates(C,base,'Window perimeter',[('Limestone and zinc',a,.004),('Tie rods',v,0)])
