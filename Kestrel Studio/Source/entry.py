"""Twelve-bay storefront with two pivot doors, weather seals and sheltered glass."""
from weatherkit import *
from parts import locate
def glaze(name,dirt,span=.32,fog=.018):
 m=mat('12  |  '+name,(.964,.986,.979),fog,0,.014,trans=1.,ior=1.511,stock=dirt,span=span,bump=.000006,polish=.005,amp=.009)
 t=m.node_tree;bs=bsdf(m);bs.inputs['Thin Wall'].default_value=False
 # Analytic straight-path transmittance for direct shadow rays through parallel faces.
 n=t.nodes.new;wire=t.links.new
 rays=n('ShaderNodeLightPath');rays.location=(333,-496)
 tr=n('ShaderNodeBsdfTransparent');tr.location=(627,-235);tr.inputs[0].default_value=(.954,.977,.969,1.)
 mix=n('ShaderNodeMixShader');mix.location=(951,156)
 wire(rays.outputs['Is Shadow Ray'],mix.inputs[0]);wire(bs.outputs[0],mix.inputs[1]);wire(tr.outputs[0],mix.inputs[2])
 out=next(k for k in t.nodes if k.type=='OUTPUT_MATERIAL');out.location=(1217,161);wire(mix.outputs[0],out.inputs[0])
 return m
def instruments(c):
 crystal=glaze('Meter crystal   •   crown','glass',.251,.016)
 import pressure
 pressure.build(c,crystal)
satinpivot=mat('12  |  Temper   •   hinge',(.287,.32,.344),.305,.834,.112,stock='machineSatin',span=.162,bump=.000041,amp=.12,polish=.048,fine=True)
handleMetal=mat('12  |  Pulls   •   brushed champagne',(.477,.322,.158),.324,.903,.075,stock='machineSatin',span=.215,bump=.000029,amp=.134,polish=.079,anis=.29,variation=.079)
def pivot(c,sign,glazing,old):
 x0=1.083*sign;y0=-.125
 label='Right' if sign==1 else 'Left';n=pack(c,'Intake   /   '+label+' door   •   rotate local Z',(x0,y0,0))
 n['hinge']='Opening out • rotate Z • 0 to '+str(92*sign)+' deg'
 n.lock_location=(True,)*3;n.lock_rotation=(True,True,False);n.lock_scale=(True,)*3
 cons=n.constraints.new('LIMIT_ROTATION');cons.name='Swing stop';cons.owner_space='LOCAL';cons.use_limit_z=True
 cons.min_z=radians(min(0,92*sign));cons.max_z=radians(max(0,92*sign));cons.use_transform_limit=True
 a=Batch();v=Batch();g=Batch();p=Batch();hinge=Batch();pull=Batch();caps=Batch()
 x=sign*.542
 # Thermally broken inner and outer stiles
 for t in (.0545,1.031):
  u=sign*t
  a.box(u,-.046,1.517,.087,.078,2.604,dark)
  a.box(u,-.086,1.517,.074,.009,2.601,coat)
  a.box(u,-.015,1.517,.087,.024,2.598,metal)
  for z in (.309,2.763):v.screw(u,-.091,z,.006,ironwork,shadow)
 for z,h in ((.297,.164),(2.774,.09)):
  a.box(x,-.046,z,.902,.075,h,metal)
  a.box(x,-.081,z,.901,.018,h-.006,coat)
  for dz in sides:a.box(x,-.088,z+dz*(h/2-.007),.893,.005,.004,pale)
 for ux in (.094,.989):a.box(sign*ux,-.049,1.552,.019,.028,2.365,gasket)
 for uz in (.382,2.726):a.box(x,-.049,uz,.898,.038,.021,gasket)
 a.box(sign*.0101,-.070,1.515,.005,.041,2.593,gasket)
 a.box(x,-.052,.2125,1.067,.029,.0083,gasket)
 g.box(x,-.046,1.553,.882,.014,2.33,glazing)
 for z in (.433,1.373,2.53):
  for k in sides:
   hinge.cyl(x0,y0,z+.057*k,.021,.051,satinpivot,n=40,ch=.00155)
   hinge.cyl(x0,y0,z+.0824*k,.0176,.0027,inox,n=40,ch=.0005)
   hinge.cyl(x0,y0,z+.0838*k,.0125,.0021,iron,n=32,ch=.00029)
   hinge.cyl(x0,y0,z+.0307*k,.0187,.00163,brass,n=40,ch=.00031)
   hinge.plate(x0+sign*.032,y0+.016,z+.057*k,.071,.032,.047,satinpivot,.005,.0014,5)
   hinge.screw(x0+.044*sign,y0+.00008,z+.057*k,.0065,al,ironwork,phase=z+.17*k,washer=True)
  v.cyl(x0,y0,z,.021,.057,satinpivot,n=44,ch=.002)
  v.plate(x0-sign*.034,y0+.019,z,.067,.043,.053,satinpivot,.005,.0015,5)
  v.screw(x0-.045*sign,y0-.00242,z,.0071,al,ironwork,phase=z*1.46,washer=True)
 dx=sign*.215
 # Through-bolts, gasketed bushings and spun caps. Gripping portion is between its two standoffs.
 pull.profile((dx,-.195,1.38),[(-.342,.019),(-.339,.0235),(-.305,.0235),(-.303,.022),(-.302,.022),(-.3,.0235),(.301,.0235),(.302,.022),(.304,.022),(.306,.0235),(.338,.0235),(.341,.019)],handleMetal,n=64)
 for z in (1.11,1.65):
  caps.profile((dx,-.045,z),[(-.015,.025),(-.009,.025),(-.008,.029,gasket),(.009,.029,gasket),(.012,.029),(.014,.025),(.022,.023),(.025,.019),(.126,.019),(.135,.016)],inox,'y',32)
  v.cyl(dx,-.031,z,.023,.011,metal,'y',28,.001)
 for t in (.079,.995):a.plate(t*sign,.036,1.209,.091,.085,.117,metal,.017,.004)
 a.plate(x,.068,1.209,.888,.061,.072,ironwork,.026,.007)
 a.plate(x,.104,1.209,.787,.022,.058,inox,.018,.004)
 # Inspection cylinders and pivot-side sensor.
 a.plate(.052*sign,-.094,.907,.048,.009,.117,metal,.015,.002)
 v.cyl(.052*sign,-.103,.916,.016,.012,tin,'y',32,.002)
 v.box(.052*sign,-.1092,.916,.0034,.001,.019,shadow)
 v.cyl(sign*.0515,-.092,2.296,.006,.009,glints[0],'y',24,.001)
 for q,part,bv,replace in [(a,'Stiles',.0015,None),(v,'Door gear',0,None),(g,'Laminated lite',.001,None),(pull,'Grip',0,old.get('pull')),(caps,'Standoffs',0,old.get('chrome'))]:
  q.emit(c,label+'   /   '+part,(-x0,-y0,0),parent=n,bevel=bv,old=replace)
 hinge.emit(c,label+'   /   Hinge',old=old.get('alum'))
 return n
def curtain(c):
 prefix='Intake · mullions and glazing · '
 old=lambda k:D.objects[prefix+k]
 for k in ('graphite','graphite.001','powder','powder.001','steel','rubber','black'):
  locate(old(k),lambda p,d,q: abs(p[0])<1.081 and d[0]<1.165 and p[2]<2.851)
 clean=glaze('Sheltered low-iron','glass',.88,.009)
 polish_layer(clean,'fingerprint',.553,.007)
 edge=glaze('Exposed   •   outside runoff','rain',1.702,.031)
 for n in edge.node_tree.nodes:
  if n.type=='BUMP':n.inputs['Distance'].default_value=.000175;n.inputs['Strength'].default_value=.201
 a=Batch();v=Batch();t=Batch()
 def light(x,w,lo,hi,gl):
  a.box(x,.002,(lo+hi)/2,w,.019,hi-lo,gl)
  for sign in sides:
   t.box(x,-.004,(lo if sign<0 else hi),w+.008,.038,.018,gasket)
   t.box(x+sign*w*.5,.001,(lo+hi)/2,.018,.039,hi-lo,gasket)
 for j in range(12):
  x=-10.45+1.9*j
  if abs(x)<1.882:
   sign=1 if x>0 else -1
   light(1.501*sign,.665,.431,2.829,clean)
   light(x,1.681 if False else 1.786,2.993,3.377,clean)
   t.box(.039*sign,.023,3.377,.069,.181,.774,dark)
  else:light(x,1.763,.396,3.377,edge if x<-5.41 or x>7.88 else clean)
  light(x,1.761,3.447,3.777,edge)
  for xx in (x-.803,x+.803):
   for zz in (.351,3.836):v.screw(xx,-.161,zz,.0071,tin,ironwork)
 for i in range(13):
  x=-11.4+i*1.9
  for z in (.547,1.628,2.64,3.56):
   if i==6 and z<2.668:continue
   v.screw(x,-.1245,z,.0054,zinc,shadow,n=12)
  if i==6:
   t.box(0,-.101,3.407,.065,.044,.844,coat)
 for sgn in sides:
  t.box(sgn*1.076,-.074,2.906,.078,.19,.136,metal)
  t.box(sgn*.551,-.077,2.824,1.081,.09,.009,gasket)
  t.box(sgn*.54,-.001,.204,1.078,.338,.003,metal)
  for i in range(8):t.box(sgn*.54,-.16+.041*i,.206,1.074,.009,.003,pale)
  v.plate(.529*sgn,-.163,2.908,.526,.031,.098,shadow,.02,.003)
  v.plate(.529*sgn,-.179,2.908,.45,.007,.061,smoke,.018,.003)
  v.cyl(.745*sgn,-.182,2.908,.005,.004,glints[1],'y',16)
 for i in sides:
  pivot(c,i,clean,{} if i<0 else {key:old(key) for key in ('pull','chrome','alum')})
 a.emit(c,'Storefront   /   Fixed glass',old=old('glass'),bevel=.0008)
 plates(c,None,'Mullion seals',[('Fixings',v,0),('EPDM',t,.001)])
 # Separate the dusty etched interior door lites from the former featureless white emitter.
 dull=old('dull')
 etched=mat('12  |  Sandblasted internal glass',(.319,.418,.443),.413,.015,.268,.127,stock='frost',span=.497,bump=.000056,amp=.185)
 dull.data.materials[0]=etched
 for o in list(c.objects):
  if o.type=='MESH' and 'reuse_shell' in o:raise ValueError(o.name)
 return clean
def reader(c):
 for sign,x in enumerate((-4.91,6.91)):
  a=Batch();v=Batch()
  a.plate(x,-2.927,1.61,.165,.015,.232,ironwork,.02,.002)
  a.plate(x,-2.936,1.614,.156,.008,.223,smoke,.019,.003)
  for ix in sides:
   for dz in (.136,-.147):v.screw(x+ix*.078,-2.921,1.653+dz,.0063,zinc,shadow,n=12)
  # moulded proximity mark and rain hood
  for k in range(3):
   rr=.019+k*.009
   pts=[(x-.012+rr*cos(t*.08),-2.94005,1.637+rr*sin(t*.08)) for t in range(-9,10)]
   for p,q in zip(pts,pts[1:]):v.rod(p,q,.0012,label,10)
  a.plate(x-.015,-2.9403,1.637,.02,.0008,.031,label,.004,.00013)
  a.plate(x,-2.894,1.835,.259,.177,.016,metal,.008,.001,axis='z',rot=Euler((.15,0,0)).to_matrix())
  for ix in sides:a.box(x+ix*.113,-2.891,1.809,.012,.124,.037,metal)
  for k in range(8):a.box(x+(k-3.5)*.013,-2.941,1.523,.008,.002,.004,gasket)
  lettering(c,'ACCESS',(x,-2.94081,1.566),.021,ivory,1,thick=.00007,spacing=1.2)
  a.plate(x,-2.94041,1.69,.044,.0014,.0045,glints[1],.0017,.00034)
  a.plate(x,-2.951,1.817,.157,.026,.007,W('iceCell'),.003,.0006,axis='z')
  a.plate(x,-2.951,1.824,.172,.028,.012,metal,.003,.0007,axis='z')
  practical(c,None,'Credential   /   sheltered key light',(x,-2.96,1.81),(x,-2.94,1.578),.084,(.76,.86,1.),.143,.018)
  plates(c,None,'Credential   /   '+str(sign+1),[('Face',a,.00045),('Reader',v,0)])
 a=Batch();v=Batch()
 for i in range(17):
  x=-5.45+i*.804
  for dx in sides:
   for z in (4.204,4.511):v.screw(x+dx*.347,-3.87,z,.009,zinc,shadow,washer=True)
  a.box(x,-3.87,4.173,.758,.014,.028,ironwork)
 for x in (-4.91,6.91):
  for sign in sides:
   for z in (.887,2.593,3.257,3.874):
    v.screw(x+sign*.119,-2.835,z,.018,zinc,shadow,washer=True)
  a.box(x,-2.886,1.416,.089,.084,.104,metal)
  for sign in sides:v.cyl(x+.034*sign,-2.934,1.416,.008,.008,ironwork,'y',8)
  a.box(x,-2.834,1.222,.033,.058,.788,dark)
  a.plate(x,-2.855,.83,.156,.053,.136,metal,.014,.003)
 plates(c,None,'Portico',[('Rivets',v,0),('Conduit',a,.002)])
def build(c):
 instruments(col('12.1   |   Panel meters',c))
 if not os.getenv('K_STAGE'):curtain(col('12.2   |   Framing and swing doors',c))
 reader(col('12.3   |   Access and soffit',c))
