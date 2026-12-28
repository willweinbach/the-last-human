"""Measured CC0 surface maps. Local-space triplanar tangent reconstruction on rock and bark."""
from groves import Skin
from weatherkit import *
@lru_cache(None)
def scan(name,key):
 res='2k' if name in ('mossy_rock','marble_cliff_04') else '4k'
 part='diffuse' if name=='forest_leaves_02' and key=='diff' else key
 f=home/'Media'/'Field'/f'{name}_{part}_{res}.jpg'
 if name=='Moss001':
  f=home/'Media'/'Field'/('Moss001_2K-JPG_'+{'diff':'Color','disp':'Displacement','nor_gl':'NormalGL','rough':'Roughness'}[key]+'.jpg')
 assert f.exists(),f
 im=D.images.load(str(f),check_existing=True)
 im.colorspace_settings.name='sRGB' if key=='diff' else 'Non-Color'
 im.alpha_mode='NONE'
 return im
class Field(Skin):
 def coords(self,v,x,y):
  t=self.n('SeparateXYZ',x,y);self.w(v,t.inputs[0])
  return t.outputs
 def xyz(self,a,b,c,x,y):
  t=self.n('CombineXYZ',x,y)
  for i,k in enumerate([a,b,c]):self.link(t.inputs[i],k)
  return t.outputs[0]
 def unit(self,v,x,y):
  f=self.n('VectorMath',x,y);f.operation='NORMALIZE';self.w(v,f.inputs[0])
  return f.outputs[0]
 def dot(self,v,u,x,y):
  f=self.n('VectorMath',x,y);f.operation='DOT_PRODUCT';self.w(v,f.inputs[0]);self.link(f.inputs[1],u)
  return f.outputs[1]
 def xform(self,v,source,dest,x,y):
  n=self.n('VectorTransform',x,y,'Normal in '+dest.lower()+' space');n.convert_from=source;n.convert_to=dest;n.vector_type='NORMAL'
  self.w(v,n.inputs[0]);return n.outputs[0]
 def lookup(self,name,co,x,y):
  samples=[]
  for i,k in enumerate(['diff','rough','disp','nor_gl']):
   n=self.n('TexImage',x,y-361*i,name.replace('_',' ')+'   /   '+k)
   n.image=scan(name,k);n.interpolation='Linear';self.w(co,n.inputs[0])
   samples.append(n.outputs[0])
  return samples
 def scale(self,v,w,x,y):
  n=self.n('VectorMath',x,y);n.operation='SCALE'
  self.link(n.inputs[0],v);self.link(n.inputs[3],w)
  return n.outputs[0]
 def tangent(self,co,name):
  G=self.n('NewGeometry',-4975,1340,'Surface frame')
  n=self.xform(G.outputs['Normal'],'WORLD','OBJECT',-4760,1375)
  mask=self.vec(n,n,-4540,1309)
  wt=self.vec(mask,mask,-4347,1325)
  mag=self.dot(wt,(1.,1.,1.),-4117,1306)
  scale=self.vec(wt,mag,-3897,1306,'DIVIDE')
  factors=self.coords(scale,-3657,1285)
  frame=self.coords(co,-4252,951)
  nsum=None;stack=[]
  for i,(u,v) in enumerate([(1,2),(0,2),(0,1)]):
   y=601-1678*i
   proj=self.xyz(frame[u],frame[v],0.,-3827,y)
   values=self.lookup(name,proj,-3535,y)
   # Combine slopes in the two texture directions. Subtract the component along the
   # unperturbed normal before carrying the result through nonuniform object transforms.
   du,dv,_=self.coords(self.vec(values[3],(.5,.5,.5),-3171,y-1109,'SUBTRACT'),-2932,y-1127)
   q=[0.,0.,0.];q[u]=du;q[v]=dv
   values[3]=self.xyz(*q,-2695,y-1127)
   weighted=[self.scale(v,factors[i],-2456,y-362*j) for j,v in enumerate(values)]
   stack.append(weighted)
  out=[]
  for i,vector in enumerate(zip(*stack)):
   tmp=self.vec(vector[0],vector[1],-2149,357-431*i,'ADD')
   out.append(self.vec(tmp,vector[2],-1932,357-431*i,'ADD'))
  v=out[3];along=self.dot(v,n,-1684,-1057)
  projection=self.scale(n,along,-1483,-1083)
  slope=self.vec(v,projection,-1263,-1039,'SUBTRACT')
  out[3]=self.vec(slope,(1.773,)*3,-1043,-1123)
  return out,n
 def finish(self,normal,slope,depth,weight,rough,c):
  offset=self.scale(slope,weight,-654,-689)
  norm=self.unit(self.vec(normal,offset,-417,-669,'ADD'),-179,-674)
  n=self.xform(norm,'OBJECT','WORLD',55,-811)
  self.end(c,rough,self.bump(depth,.418,.0141,341,-818,'Relief at the plate edge',n))
def bark(m):
 t=Field(m,(.087,.058,.034),.628,.124)
 t.point.node.location=(-5100,864)
 co=t.vec(t.point,(.536,.536,.581),-4700,741)
 (albedo,r,h,normal),n=t.tangent(co,'pine_bark')
 stains=t.noise(t.point,'Moisture and lichen',-1611,936,3.31,7,.636,.468).outputs[0]
 fine=t.ran(stains,.337,.718,.747,1.14,-1139,975)
 c=t.scale(albedo,fine,-878,701)
 g=t.ran(stains,.56,.71,.0,.483,-867,1029)
 pigment=t.vec(c,(.558,.96,.551),-581,668)
 c=t.mix(g,c,pigment,-336,879,'Older green stain')
 fiss=t.ran(h,.164,.707,.565,1.062,-823,414,'Dark seams')
 c=t.scale(c,fiss,-42,636)
 c=t.vec(c,(.597,.663,.683),237,657)
 spread=t.ran(r,.151,.911,.291,.823,57,197,'Rain darkening')
 t.finish(n,normal,h,1.18,spread,c)
 m['survey_m']=2.;m['source']='https://polyhaven.com/a/pine_bark'
def rock(m,k):
 t=Field(m,(.071,.083,.081),.529,.185)
 t.point.node.location=(-5151,872)
 co=t.vec(t.point,(.413,.437,.442),-4904,777)
 co=t.vec(co,(.1291*k,.3391*k,.0321*k),-4658,824,'ADD')
 (albedo,r,h,normal),n=t.tangent(co,'mossy_rock')
 tint=[(.731,.766,.804),(.47,.477,.479),(.824,.733,.64),(.927,.937,.864),(.568,.534,.499)][k]
 obj=t.n('ObjectInfo',-1619,978,'Stone lot')
 f=t.ran(obj.outputs['Random'],.01,.97,.768,1.114,-1325,878)
 c=t.scale(t.vec(albedo,tint,-980,683),f,-311,571)
 spread=t.ran(r,.226,.911,.236,.794,107,73,'Damp mineral')
 t.finish(n,normal,h,.841,spread,c)
 m['survey_m']=3.;m['source']='https://polyhaven.com/a/mossy_rock'
def floor(m):
 t=Field(m,(.034,.029,.021),.641,.055)
 p=t.point;p.node.location=(-4017,873)
 g=t.n('NewGeometry',-2241,-1682)
 n=t.xform(g.outputs['Normal'],'WORLD','OBJECT',-1908,-1693)
 layer=t.noise(p,'Light and seepage',-3701,1403,.1771,7,.671,.302)
 wet=t.noise(p,'Wind shadow',-3681,652,.6912,8,.717,.251).outputs[0]
 # A small warp applied to two differently scaled, measured surfaces. The noise is
 # evaluated in the terrain mesh, so relocating the whole survey preserves registration.
 warp=t.vec(layer.outputs[1],(.379,.446,.181),-3402,1359)
 co=t.vec(p,warp,-3174,1163,'ADD')
 coord=t.vec(co,(.491,.491,.491),-2941,1066)
 coord2=t.vec(co,(.319,.319,.319),-2941,-554)
 dry=t.lookup('forrest_ground_03',coord,-2632,976)
 litter=t.lookup('forest_leaves_02',coord2,-2632,-532)
 shade=t.op(t.op(layer.outputs[0],.51,'MULTIPLY',-2197,1297),wet,'ADD',-1953,1183)
 mask=t.ran(shade,.687,.863,.055,.941,-1698,1024,'Root coverage')
 color,r,h,normal=[t.mix(mask,a,b,-1432,784-j*479,k) for j,(a,b,k) in enumerate(zip(dry,litter,['Organic ground','Film width','Compressed matter','Microtexture']))]
 tint=t.ran(layer.outputs[0],.327,.664,.101,.489,-892,1079,'Cloud shadow and water')
 c=t.scale(color,tint,-608,874)
 c=t.vec(c,(.535,.647,.614),-214,679)
 # Reflectance falls sharply in the damper fine-grained patches.
 spread=t.ran(r,.52,.982,.231,.628,-834,358)
 spots=t.ran(wet,.357,.652,.817,1.061,-807,83)
 shiny=t.op(spread,spots,'MULTIPLY',-335,241)
 dx,dy,_=t.coords(t.vec(normal,(.5,.5,.5),-1189,-684,'SUBTRACT'),-991,-702)
 slopes=t.xyz(dx,dy,0.,-802,-939)
 t.finish(n,slopes,h,2.64,shiny,c)
 m['source']='https://polyhaven.com/a/forrest_ground_03 | https://polyhaven.com/a/forest_leaves_02'

