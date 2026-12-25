"""Blender adapter for the playable Kestrel geometry and real photographic surfaces.
The browser and feature camera share the same cable routing, room signs and indicators."""
import stage
from stage import *
from materials import library,stats,pack
import json
D=Path('../.local/site')
DT=np.dtype([('p','<f4',3),('n','i1',3),('sheet','u1'),('uv','<u2',2),('light','<u2',2),('albedo','u1',4),('pbr','u1',4)])
doc=json.loads((D/'site.json').read_text())
layers=json.loads((D/'layers.json').read_text())
info={el['id']:el for el in json.loads(Path('../design/materials.json').read_text())['surfaces']}
points=np.memmap(D/'vertices.bin',dtype=DT,mode='r')
indices=np.memmap(D/'indices.bin',dtype='<u4',mode='r')
assert len(points)==doc['nVerts'] and len(indices)==doc['nIndices']
def point(p):return (p[0],-p[2],p[1])
def vector(a):return np.column_stack([a[:,0],-a[:,2],a[:,1]]).astype('f')
def load_img(name,path,linear=False):
 im=b.data.images.load(str(Path(path).resolve()),check_existing=True)
 if linear:im.colorspace_settings.name='Non-Color'
 return im
def surface(ix,glass=False):
 role=layers['semantic'].get(str(ix),'')
 name=layers['plates'][ix-128] if ix>=128 else role or layers['sheets'][ix-1]
 key=(name,glass)
 if key in cache:return cache[key]
 m=lit(('Window   /   ' if glass else 'Live   /   ' if role else 'Surface   /   ')+name,(.63,.64,.65),0,.42)
 m['physical_source']=name if not role else {'applied type':'vinyl','instruments':'screen','working displays':'screen','forest':'forest','rain':'rain','portrait':'screen'}.get(name,'screen')
 tree=m.node_tree;bs=tree.nodes.get('Principled BSDF')
 link=tree.links.new
 def new(typ,x,y):
  node=tree.nodes.new(typ);node.location=(x,y);return node
 def inp(sock,val):
  if type(val) in (int,float,list,tuple):sock.default_value=val
  else:link(val,sock)
 def fn(typ,a,d,x,y):
  node=new('ShaderNodeMath',x,y);node.operation=typ
  inp(node.inputs[0],a);inp(node.inputs[1],d)
  return node.outputs[0]
 def vec(op,c1,c2,x,y):
  node=new('ShaderNodeVectorMath',x,y);node.operation=op
  inp(node.inputs[0],c1);inp(node.inputs[3 if op=='SCALE' else 1],c2)
  return node.outputs[0]
 def attr(label,x,y):
  n=new('ShaderNodeVertexColor',x,y);n.layer_name=label
  return n.outputs
 def split(c,x,y):
  n=new('ShaderNodeSeparateXYZ',x,y);link(c,n.inputs[0]);return n.outputs
 def image_file(path,x,y,linear=False):
  n=new('ShaderNodeTexImage',x,y);n.image=load_img(name,path,linear)
  n.interpolation='Linear'
  return n.outputs
 tint=attr('Reflectance',-1120,720)
 signals=split(attr('Instrument',-1120,-430)[0],-914,-450)
 if role=='applied type':source=D/'type.png'
 elif role in ('instruments','working displays'):source=D/('displays-'+('0' if role=='instruments' else '1')+'.png')
 elif role=='forest':source=library/'forest.png'
 elif role=='rain':source=library/'rain.png'
 elif role:source=D/'displays-1.png'
 else:source=library/(name+'.png')
 props=info.get(name)
 neutral=props and props['neutral']
 albedo,alpha=image_file(source,-1420,230,neutral)
 color=albedo
 if role in ['applied type','instruments','working displays','portrait']:
  pat=load_img(name,library/(m['physical_source']+'.png'),True)
  n=new('ShaderNodeTexImage',-1374,-245);n.image=pat
  col=n.outputs[0];offset=.21 if role!='applied type' else .009
  variation=vec('ADD',vec('SCALE',col,offset,-1050,-172),(.995,.995,.995),-844,-170)
  color=vec('MULTIPLY',color,variation,-682,116)
 elif neutral:
  gray=new('ShaderNodeRGBToBW',-1122,108);link(albedo,gray.inputs[0])
  mean,sd=stats(name)
  remap=new('ShaderNodeMapRange',-908,134)
  for j,k in enumerate([mean-3.2*sd,mean+3.2*sd,.56,1.45]): remap.inputs[j+1].default_value=k
  link(gray.outputs[0],remap.inputs[0]);color=remap.outputs[0]
 elif name=='forest':
  color=vec('MULTIPLY',color,(.13,.22,.41),-830,120)
 final=vec('MULTIPLY',color,tint[0],-442,318)
 link(final,bs.inputs['Base Color'])
 link(signals[0],bs.inputs['Metallic'])
 link(tint[1],bs.inputs['Roughness'])
 if not role or name=='rain':
  heights=color if neutral else albedo
  bump=new('ShaderNodeBump',-230,-345)
  fine=name in ['servers','switches','distribution','accelerators','rackback','drives','mesh','heatexchanger','transformer','grille','patchframe','vaultDrives','busbar','circuitBoard','cooling','powerShelf','airBank','patchRear']
  bump.inputs['Strength'].default_value=.39 if fine else .084 if ix>=128 else .17
  bump.inputs['Distance'].default_value=.0038 if fine else .00015 if ix>=128 else .00018 if neutral else .00062
  link(heights,bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
  n=new('ShaderNodeMapRange',-710,-188);link(heights,n.inputs[0])
  for j,val in enumerate([.55 if neutral else .04,1.45 if neutral else .6,.072,-.105]):n.inputs[j+1].default_value=val
  rough=fn('ADD',tint[1],n.outputs[0],-412,-81);link(rough,bs.inputs['Roughness'])
 link(final,bs.inputs['Emission Color'])
 emit=fn('MULTIPLY',signals[1],16.0,-382,-642)
 link(emit,bs.inputs['Emission Strength'])
 m.cycles.emission_sampling='NONE'
 if role=='applied type':link(alpha,bs.inputs['Alpha'])
 if glass:
  bs.inputs['Metallic'].default_value=.19;bs.inputs['Roughness'].default_value=.11;bs.inputs['IOR'].default_value=1.5
  if name=='rain':
   link(fn('ADD',.052,albedo,-164,185),bs.inputs['Alpha'])
  else:bs.inputs['Alpha'].default_value=.165
 cache[key]=m
 return m
def addmesh(title,ix,face,glass):
 d=b.data.meshes.new(title);V=points[ix];F=len(face);nv=len(V)
 d.vertices.add(nv);d.vertices.foreach_set('co',vector(V['p']).ravel())
 d.loops.add(F*3);d.loops.foreach_set('vertex_index',face.astype(np.int32).ravel())
 d.polygons.add(F);d.polygons.foreach_set('loop_start',np.arange(0,F*3,3,dtype=np.int32))
 d.update(calc_edges=True)
 d.polygons.foreach_set('use_smooth',np.ones(F,dtype=bool))
 normals=vector(V['n'])/127.;normals/=np.maximum(1e-7,np.linalg.norm(normals,axis=1))[:,None]
 d.normals_split_custom_set_from_vertices(normals)
 uv=np.empty((nv,2),'f')
 signal=V['sheet']>=112
 uv[~signal]=V['uv'][~signal].view(np.float16).astype('f')
 uv[signal]=V['uv'][signal]/65535.
 uv[:,1]=1-uv[:,1]
 layer=d.uv_layers.new(name='Surface')
 layer.data.foreach_set('uv',uv[face].astype('f').ravel())
 color=V['albedo'].astype('f')/255
 color[:,:3]=np.power(color[:,:3],2.2)
 for typ,values in [('Reflectance',color),('Instrument',V['pbr'].astype('f')/255)]:
  data=d.color_attributes.new(name=typ,type='FLOAT_COLOR',domain='POINT')
  data.data.foreach_set('color',np.ascontiguousarray(values,dtype='f').ravel())
 mats=V['sheet'][face[:,0]]
 ids,indices=np.unique(mats,return_inverse=True)
 for index in ids:d.materials.append(surface(int(index),glass))
 d.polygons.foreach_set('material_index',indices.astype(np.int32))
 return object3(title,d)
def build(rooms=('spine',),lights=True,active=True):
 global cache
 cache={}
 obs={}
 for seg in doc['batches']:
  if seg['room'] not in rooms and seg.get('actor') is None:continue
  if seg['mode']=='void' and seg['room'] not in rooms:continue
  actor=seg.get('actor')
  props=doc['actors'][actor] if actor is not None else None
  spec=props['spec'] if props else None
  if seg['room'] not in rooms and spec['type']!='gate':continue
  if 'LOD' in os.environ and seg['fade']!=0 and seg['fade']<float(os.environ['LOD']):continue
  title=seg['room']+'   /   '+seg['mode']
  if props:title=spec['type']+'   /   '+str(spec['id'])+'   /   '+str(actor)
  start=seg['start'];i=seg['first'];p=slice(start,start+seg['vertices'])
  face=(indices[i:i+seg['count']]-start).reshape(-1,3)
  o=addmesh(title,p,face,seg['mode']=='glass')
  if props:
   if actor not in obs:obs[actor]=object3('Actuator   /   '+title,None,point(props['p']))
   pivot=obs[actor];o.parent=pivot;o.location=-pivot.location
 if lights:
  for i,L in enumerate(doc['lamps']):
   if L['room'] not in rooms:continue
   p=Vector(point(L['p']));n=Vector(point(L['n']));u=Vector(point(L['u']));v=n.cross(u)
   width,height=L['size']
   power=L['watts']*float(os.getenv('ENERGY','1.0'))
   o=lamp(L['circuit']+'   /   '+str(i),p,p+n,L['color'],power,width,height)
   o.rotation_euler=Matrix((u,-v,-n)).transposed().to_euler()
   o.data.spread=radians(165)
   o.data.use_shadow=True
 return obs
def base():
 s=start('Kestrel   /   Unit B',int(os.getenv('W','1600')),int(os.getenv('SPP','16')),False)
 s.view_settings.exposure=float(os.getenv('EV','0.2'))
 s.cycles.max_bounces=7;s.cycles.diffuse_bounces=3;s.cycles.glossy_bounces=4
 s.cycles.transparent_max_bounces=9
 s.cycles.adaptive_threshold=.028
 s.render.image_settings.color_mode='RGB'
 return s
if __name__=='__main__':
 t=time.time()
 s=base()
 registry=build(os.getenv('ROOMS','spine').split(','))
 print('Imported',len(s.objects),'objects in',round(time.time()-t,2),flush=True)
 device()
 for i,(p,t,lens) in enumerate([
  ((0,1.617,11.62),(0,1.73,-8.45),20),
  ((-.52,1.37,5.15),(1.421,1.62,2.1),27),
  ((-.09,1.631,9.47),(-1.74,1.54,8.43),41),
  ((-.44,1.16,7.63),(-.01,2.01,2.4),22)]):
  if sys.argv[1:] and str(i) not in sys.argv[1:]:continue
  cam(point(p),point(t),lens,frame=1);render(1,'work/hall-'+str(i)+'.png')
