"""Bolted cartridge links, shunts, spun standoffs and pressed vent inserts for the recording equipment."""
from panels import *
cu=mat('24  |  Power   •   drawn copper',(.684,.294,.141),.326,.948,.076,stock='drawnCopper',span=.212,bump=.000047,amp=.132,polish=.091,fine=True,variation=.103,anis=.24)
ceramic=mat('24  |  Power   •   glazed steatite',(.714,.692,.598),.267,0.,.331,stock='porcelain',span=.14,bump=.000024,amp=.071,fine=True)
dielectric=mat('24  |  Power   •   phenolic',(.061,.035,.024),.338,.02,.147,stock='abs',span=.131,bump=.000051,amp=.086,fine=True)
hood=mat('24  |  Transfer   •   charcoal pearl',(.164,.186,.198),.412,.26,.196,stock='serviceEnamel',span=.539,bump=.000077,amp=.162,fine=True)
guard=mat('24  |  Power   •   fuse shield',(.989,.997,.995),.011,0.,.012,0.,1.503,1.,stock='glass',span=.316,bump=.000006,amp=.027,polish=.002)
# Enable direct lighting through a parallel front and back in the path tracer, leaving all other rays refractive.
t=guard.node_tree;shader=bsdf(guard)
rays=t.nodes.new('ShaderNodeLightPath');rays.location=(361,-466)
tr=t.nodes.new('ShaderNodeBsdfTransparent');tr.location=(649,-202);tr.inputs[0].default_value=(.926,.949,.967,1.)
mix=t.nodes.new('ShaderNodeMixShader');mix.location=(951,154)
t.links.new(rays.outputs['Is Shadow Ray'],mix.inputs[0]);t.links.new(shader.outputs[0],mix.inputs[1]);t.links.new(tr.outputs[0],mix.inputs[2])
out=next(k for k in t.nodes if k.type=='OUTPUT_MATERIAL');out.location=(1172,164);t.links.new(mix.outputs[0],out.inputs[0])
def lug(a,x,y,z,rr=.012,phase=0):
 a.cyl(x,y-.0013,z,rr*1.318,.0027,tin,'y',32,.00042)
 a.cyl(x,y-.005,z,rr*.936,.0067,inox,'y',6,.00065,phase=phase)
 a.cyl(x,y-.009,z,rr*.57,.0024,cu,'y',20,.00048)
 a.cyl(x,y-.01051,z,rr*.278,.0012,iron,'y',6,phase=phase+.741)
@lru_cache(None)
def cabinet():
 a=Batch();t=Batch();f=Batch();v=Batch();q=Batch()
 a.plate(0,-.0047,0,.492,.011,.427,lap,.0087,.0014)
 for side in sides:
  for ss in sides:
   x=side*.224;z=ss*.192
   t.profile((x,-.01,z),[(0,.014),(.002,.014),(.005,.012),(.005,.009),(.076,.009),(.078,.011),(.087,.011)],key,'y',24)
   t.cyl(x,-.094,z,.012,.0064,al,'y',32,.0009)
   t.screw(x,-.1011,z,.0071,tin,black,phase=x+z,washer=True)
 # Centre continuous feed and six independent terminal palms, each on an insulator.
 for side in [-1,0,1]:
  x=side*.178
  for j in [-1,0,1]:
   z=j*.127
   a.plate(x,-.015,z,.064,.016,.082,iron,.007,.002)
   t.profile((x,-.022,z),[(0,.025),(.003,.025),(.004,.018),(.006,.018),(.0067,.023),(.009,.023),(.009,.018),(.011,.018),(.0116,.023),(.014,.023),(.014,.018),(.018,.017)],dielectric,'y',28)
   if side:
    a.plate(x,-.044,z,.049,.009,.089,cu,.005,.0017)
    t.plate(x+side*.007,-.032,z-.022,.023,.009,.052,cu,.004,.0014)
    t.cyl(x+side*.007,-.038,z-.042,.006,.027,cu,'y',16,.001)
   lug(t,x,-.0485,z,.01143,.575*j+side)
  if not side:
   a.plate(0,-.044,0,.042,.009,.399,cu,.004,.001)
   for sd in sides:lug(t,0,-.0486,sd*.183,.0091,.681)
 for side in sides:
  for j in [-1,0,1]:
   x=side*.089;z=.127*j
   # Porcelain barrel, spade terminal, nickel ferrule and witness.
   a.plate(x,-.056,z,.079,.045,.056,ceramic,.011,.0037,6)
   for sd in sides:
    u=x+sd*.042
    a.plate(u,-.056,z,.012,.047,.061,inox,.011,.0037,5,'x')
    for k in sides:t.cyl(u+sd*.0058,-.055,z+k*.022,.0029,.00232,tin,'x',16,.00034)
    a.plate(x+sd*.065,-.0514,z,.042,.006,.028,tin,.002,.001)
    t.cyl(x+sd*.068,-.055,z,.0063,.0013,brass,'y',20,.0005)
   f.plate(x,-.0793,z,.046,.0023,.026,paint,.003,.00043)
   f.box(x,-.08061,z+.006,.038,.00054,.004,fern)
   from stockmark import stamp
   stamp(f,'F07',x,-.08045,z-.006,.033,.0061,key)
   a.plate(x,-.053,z+.031,.025,.013,.009,key,.003,.00093)
   f.box(x,-.058,z+.035,.014,.008,.006,red)
 # One removable transparent shield. Support it on the turned stops.
 v.plate(0,-.099,.0,.479,.004,.412,guard,.012,.001,8)
 q.plate(.124,-.10128,.188,.164,.00071,.023,amber,.002,.0001,4)
 return prefab('LV   /   Six links',(a,.00054),(t,0),(f,0),(v,0),(q,0))
@lru_cache(None)
def shaker():
 # Clearance for the original moving upper contact carriage. Limit the embossed relief
 # behind each slide to 15 mm and keep the inner cassettes between the contact posts.
 a=Batch();f=Batch();screws=Batch()
 for sd in sides:
  x=sd*.059
  a.plate(x,-.004,.0,.076,.011,.406,dielectric,.0048,.00081)
  a.plate(x,-.012,.0,.051,.006,.398,cu,.0031,.0006)
  for j in range(5):
   z=.079*(j-2)
   a.plate(x,-.023,z,.067,.017,.053,ceramic,.006,.0021,6)
   a.box(x,-.033,z,.047,.003,.027,inox)
   for k in sides:
    f.box(x+k*.018,-.038,z,.012,.007,.029,cu)
    screws.cyl(x+k*.018,-.042,z,.0088,.0021,brass,'y',24,.00068)
    screws.screw(x+k*.018,-.043,z,.0068,tin,ink,phase=j+.47*k)
   a.plate(x,-.04,z,.02,.013,.022,cold,.003,.00071)
   a.box(x,-.046,z,.012,.0015,.005,ivory)
  for j in range(3):
   z=(j-1)*.094
   f.plate(sd*.148,-.004,z,.056,.009,.062,hood,.005,.0014)
   f.plate(sd*.147,-.009,z,.028,.0039,.038,cu,.003,.00053)
   screws.screw(sd*.147,-.011,z,.0091,inox,key,phase=j*1.236)
 return prefab('LV   /   Shunt board',(a,.0004),(screws,0),(f,.00041))
@lru_cache(None)
def ventilated(width,height):
 a=Batch();t=Batch();f=Batch();k=Batch()
 meter=width>1
 if meter:
  for sd in sides:
   z=sd*.265
   a.plate(-.013,-.006,z,.96,.017,.06,iron,.006,.0013)
   for i in range(26):
    x=-.47+.0362*i
    a.box(x,-.019,z,.026,.02,.053,cold)
    for j in range(6):a.box(x,-.029,z+(j-2.5)*.007,.028,.0071,.0024,hood,(.44,0,0))
  for x in [-.477,.231,.453]:
   for j in range(4):
    z=(j-1.5)*.099
    a.box(x,-.01,z,.046,.024,.094,cold)
    t.screw(x,-.022,z,.007,nick,key,phase=x*j,washer=True)
  return prefab('Vault   /   Meter plenum',(a,.0006),(t,0))
 # Construct the face from returns and folded vanes. A real open passage separates each vane.
 W=round(width,4);H=round(height,4);xw=(W-.05)/5; z0=.055;z1=H*.5-.071
 for i in sides:
  a.box(i*(W/2-.009),-.009,0,.016,.021,H-.002,hood)
  for j in [-1,0,1]:
   t.screw(i*(W/2-.009),-.01957,j*(H/2-.028),.0056,tin,key,phase=1+j*.997,washer=True)
 a.box(0,-.009,z1+.0355,W-.035,.021,.068,hood)
 a.box(0,-.009,(-H/2+z0)*.5,W-.035,.021,H*.5+z0,hood)
 for j in range(6):a.box((j-2.5)*xw,-.010,(z0+z1)*.5,.014,.023,z1-z0,hood)
 for j in range(5):
  x=(j-2)*xw;dz=(z1-z0)/14.
  for n in range(14):
   z=z0+dz*(n+.5)
   if n==8:a.box(x,-.01,z,xw-.012,.022,dz,hood);continue
   a.box(x,-.015,z,xw-.013,.032,.0086,hood,(.611,0,0))
   a.box(x,-.0277,z-.0088,xw-.017,.006,.0056,al)
 # Stiffening pressings, inspection tag and serial strip.
 for j in [-1,0,1]:
  x=j*W*.235
  a.plate(x,-.019,-.324*H,.052,.0091,H*.239,hood,.023,.00291,9)
 f.plate(0,-.02027,-.047,.281,.0049,.116,lap,.009,.0017,5)
 f.plate(0,-.02274,-.047,.271,.0022,.108,label,.006,.00074)
 f.plate(-.08,-.02411,-.047,.091,.00087,.082,fern,.003,.00031)
 for j in sides:t.screw(.127*j,-.02397,-.047,.0047,tin,black,phase=j*.921)
 k.box(.043,-.023865,-.028,.119,.000095,.0014,iron)
 return prefab('Vault   /   Louvered cover',(a,.00074),(t,0),(f,0),(k,0))
def build(s,batches,C):
 counts=Counter();measure=Counter();done=set()
 for j,it in enumerate(json.load(open(home/'Source/isolators.json'))):
  name=it['surface'];batch=it['batch'];w,h=it['width'],it['height'];c=C[it['room']]
  if (batch,name) not in done:
   counts[batch,name]=swap(batches[batch],name,black);done.add((batch,name))
  measure[batch,name]+=2
  p=mount(c,it,'Break panel   /   %02d'%(j+1))
  if name=='busbar':
   if w>.51:fit(c,p,shaker())
   else:
    fit(c,p,cabinet())
    typeon(c,p,'FUSES    /    F%02d–F%02d'%((j-2)*6+1,(j-1)*6),.124,-.10167,.188,.016,.139,ink)
  else:
   fit(c,p,ventilated(round(w,3),round(h,3)))
   if w<1.:
    from stockmark import stamp
    serial=Batch();stamp(serial,'LV%02d'%(j+7),.046,-.02384,-.073,.119,.017,key)
    serial.emit(c,'LV   /   %02d  • stock'%(j+7),parent=p)
    typeon(c,p,'K07    /    FACILITIES',.045,-.023902,-.016,.0082,.114,key)
    typeon(c,p,'LV%02d'%(j+7),-.08,-.02457,-.047,.036,.071)
    typeon(c,p,'ISOLATE   /   DC',.045,-.02399,-.045,.0142,.127,key)
 print('Power apertures',dict(counts),dict(measure),flush=True)
 assert counts==measure

