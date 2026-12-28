"""Fissured bark, fallen needles and mineral transition. All dimensions in local metres."""
from weatherkit import *
class Skin:
 def __init__(self,m,base,rough,coat=0):
  m.diffuse_color=(*base,1)
  t=self.tree=m.node_tree
  p=bsdf(m);out=next(k for k in t.nodes if k.type=='OUTPUT_MATERIAL')
  for n in list(t.nodes):
   if n not in (out,p):t.nodes.remove(n)
  self.w=t.links.new
  self.p=p
  p.location=(724,321);out.location=(1014,318)
  p.inputs['Base Color'].default_value=(*base,1)
  p.inputs['Metallic'].default_value=0.
  p.inputs['Roughness'].default_value=rough
  p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=.324
  p.inputs['IOR'].default_value=1.457
  self.point=self.n('TexCoord',-2260,106,'Local growth   /   m').outputs['Object']
 def n(self,kind,x,y,label=''):
  n=self.tree.nodes.new('ShaderNode'+kind);n.location=(x,y);n.label=label
  return n
 def link(self,socket,v):
  if isinstance(v,b.types.NodeSocket):self.w(v,socket)
  elif isinstance(v,tuple) and len(v)==3 and socket.type=='RGBA':socket.default_value=(*v,1.)
  else:socket.default_value=v
 def vec(self,v,d,x,y,kind='MULTIPLY'):
  n=self.n('VectorMath',x,y);n.operation=kind;self.w(v,n.inputs[0]);self.link(n.inputs[1],d)
  return n.outputs[0]
 def noise(self,co,name,x,y,scale,detail=5,rough=.621,dist=.173):
  g=self.n('TexNoise',x,y,name)
  self.w(co,g.inputs[0])
  for key,v in [('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',dist)]:g.inputs[key].default_value=v
  return g
 def ran(self,v,a,b,z0,z1,x,y,title=''):
  t=self.n('MapRange',x,y,title)
  t.interpolation_type='SMOOTHERSTEP'
  for i,val in enumerate((v,a,b,z0,z1)):self.link(t.inputs[i],val)
  return t.outputs[0]
 def op(self,a,b,op,x,y):
  n=self.n('Math',x,y);n.operation=op;self.link(n.inputs[0],a);self.link(n.inputs[1],b)
  return n.outputs[0]
 def mix(self,f,a,b,x,y,name,mode='MIX'):
  n=self.n('MixRGB',x,y,name);n.blend_type=mode
  for i,v in enumerate([f,a,b]):self.link(n.inputs[i],v)
  return n.outputs[0]
 def plate(self,co,name,x,y,span):
  a,u,v=stats[name]
  tex=self.n('TexImage',x,y,name+'   /   measured')
  tex.projection='BOX';tex.projection_blend=.441;tex.image=image(name)
  self.w(self.vec(co,(1/span,1/span,a/span),x-211,y),tex.inputs[0])
  lum=self.n('RGBToBW',x+257,y-139);self.w(tex.outputs[0],lum.inputs[0])
  return self.ran(lum.outputs[0],u-v*2.583,u+v*2.583,.01,.988,x+437,y)
 def bump(self,v,w,h,x,y,label,norm=None):
  node=self.n('Bump',x,y,label)
  node.inputs['Strength'].default_value=w;node.inputs['Distance'].default_value=h
  self.w(v,node.inputs['Height'])
  if norm is not None:self.w(norm,node.inputs['Normal'])
  return node.outputs[0]
 def end(self,c,r,normal):
  for v,key in [(c,'Base Color'),(r,'Roughness'),(normal,'Normal'),(normal,'Coat Normal')]:self.link(self.p.inputs[key],v)
def growth(m,trunk=True):
 t=Skin(m,(.073,.052,.037),.718,.108)
 grain=t.vec(t.point,(12.,12.,2.18) if trunk else (39,39,36),-2021,324)
 ripple=t.noise(grain,'Cork distortion',-1807,656,.718,5,.517,.068)
 warp=t.vec(ripple.outputs[1],(1.16,1.337,.836),-1540,579)
 pos=t.vec(grain,warp,-1333,427,'ADD')
 split=t.n('TexVoronoi',-1118,459,'Separation between plates');split.feature='DISTANCE_TO_EDGE'
 split.inputs['Scale'].default_value=1.291;t.w(pos,split.inputs[0])
 ridge=t.ran(split.outputs[0],.021,.231,0,1,-888,530,'Soft split edges')
 rough=t.noise(pos,'Sinuous fissures',-1101,69,1.888,8,.637,.259).outputs[0]
 factor=t.ran(rough,.235,.698,.211,1.32,-872,103)
 signal=t.op(ridge,factor,'MULTIPLY',-656,468)
 lichen=t.noise(t.point,'Lichen islands',-1799,-408,2.63 if trunk else 37.2,6,.677,.417).outputs[0]
 g=t.ran(lichen,.555,.737,.0,.842,-1491,-411)
 stone=t.plate(t.point,'ventDust',-1457,-871,.187 if trunk else .061)
 p=t.mix(signal,(.011,.0079,.0048),(.127,.087,.058),-419,482,'Heart and exposed grain')
 q=t.mix(stone,(.032,.049,.016),(.156,.164,.086),-503,141,'Mineral bloom')
 r=t.mix(g,p,q,-121,417,'Lichen')
 fine=t.noise(t.point,'Flaking cork',-596,-436,206.73 if trunk else 574,4,.583,.131).outputs[0]
 dark=t.ran(fine,.231,.701,.472,1.311,-343,-285)
 color=t.mix(.763,r,dark,111,518,'Split highlights','MULTIPLY')
 normal=t.bump(signal,.689,.012 if trunk else .00053,-166,-759,'Periderm')
 normal=t.bump(fine,.441,.00091 if trunk else .000097,154,-719,'Scales',normal)
 normal=t.bump(stone,.262,.000516 if trunk else .000079,387,-738,'Cork',normal)
 shine=t.ran(rough,.246,.692,.473,.872,396,69,'Rain around edges')
 t.end(color,shine,normal)
def duff():
 m=W('forestfloor')
 t=Skin(m,(.058,.047,.035),.684,.176)
 low=t.noise(t.point,'Seepage',-1776,931,.279,7,.677,.286).outputs
 high=t.noise(t.point,'Tussock',-1781,466,3.91,8,.684,.239).outputs[0]
 caustic=t.vec(low[1],(.13,.157,.06),-1520,833)
 pts=t.vec(t.point,caustic,-1307,732,'ADD')
 fibre=t.plate(pts,'firNeedles',-1059,-111,.807)
 slag=t.plate(t.point,'pebble',-1152,-532,1.0832)
 mould=t.plate(t.point,'grime',-1284,-997,2.286)
 tint=t.ran(low[0],.28,.686,.072,1,-931,928,'Conifer shade')
 mix=t.mix(tint,(.087,.055,.03),(.026,.019,.014),-677,973,'Decomposing wood')
 sprouts=t.ran(high,.446,.71,.034,.869,-1425,402)
 green=t.mix(mould,(.026,.027,.011),(.098,.112,.039),-638,421,'Moss and rush')
 rough=t.mix(sprouts,mix,green,-384,766,'Ground colour')
 wet=t.noise(pts,'Mineral spoil',-843,236,56.2,5,.704,.53).outputs[0]
 f=t.ran(fibre,.142,.817,.3,1.551,-323,-1)
 g=t.ran(slag,.042,.927,.412,1.248,-302,-456)
 w=t.ran(wet,.217,.813,.349,1.314,-417,234)
 c=t.mix(.657,rough,w,-48,729,'Coarse grains','MULTIPLY')
 c=t.mix(.827,c,f,165,521,'Dried needles','MULTIPLY')
 c=t.mix(.715,c,g,399,454,'Aggregate','MULTIPLY')
 normal=t.bump(high,.67,.031,-129,-788,'Leaf bank')
 normal=t.bump(fibre,.551,.0043,101,-794,'Crossed sprays',normal)
 normal=t.bump(slag,.419,.0019,379,-759,'Grit',normal)
 shine=t.ran(low[0],.361,.707,.867,.441,362,153,'Wet hollows')
 t.end(c,shine,normal)
def begin():
 growth(W('bark'),False)
 base=W('bark').copy();base.name='13  |  Douglas fir   •   furrowed bark'
 import scans
 scans.bark(base)
 scans.floor(W('forestfloor'))
 return base
