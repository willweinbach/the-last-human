"""Blender adapter for the playable Kestrel geometry and real photographic surfaces.
The browser and feature camera share the same cable routing, surfaces and indicators."""
import stage
from stage import *
from materials import library,stats,pack
from finish import second
import json
D=Path(os.getenv('SITE','../.local/site'))
DT=np.dtype([('p','<f4',3),('n','i1',3),('sheet','u1'),('uv','<u2',2),('light','<u2',2),('albedo','u1',4),('pbr','u1',4)])
doc=json.loads((D/'site.json').read_text())
layers=json.loads((D/'layers.json').read_text())
treatments={int(item['id']):item['finish'] for item in layers['layers'] if 'finish' in item}
info={el['id']:el for el in json.loads(Path('../design/materials.json').read_text())['surfaces']}
points=np.memmap(D/'vertices.bin',dtype=DT,mode='r')
indices=np.memmap(D/'indices.bin',dtype='<u4',mode='r')
assert len(points)==doc['nVerts'] and len(indices)==doc['nIndices']
def point(p):return (p[0],-p[2],p[1])
def vector(a):return np.column_stack([a[:,0],-a[:,2],a[:,1]]).astype('f')
def load_img(name,path,linear=False):
 url=str(Path(path).resolve())
 space='Non-Color' if linear else 'sRGB'
 im=next((x for x in b.data.images if x.filepath==url and x.colorspace_settings.name==space),None)
 if im is None:
  im=b.data.images.load(url,check_existing=False)
  im.colorspace_settings.name=space
  if Path(path).parent.resolve()==library.resolve():
   # Cabinet facings are registered RGB. A scanner alpha channel is not a
   # second layer of optical density at the rim of a stamped panel.
   im.alpha_mode='NONE'
 return im
# A physical LCD is a separate render target in the film. Decode its tiny
# bank UV using the centre of each triangle so that shared slot boundaries
# never spill across the last row of pixels.
panel=None
performer=None
PANEL_KEY=4096
def bind_performer(path=None):
 global performer
 performer=None
 if path is not None:
  path=Path(path)
  performer=json.loads((path/'take.json').read_text())
  performer['path']=path/'0001.png'
  performer['faces']=0
def bind_display(directory=None):
 global panel
 panel=None
 if directory is not None:
  directory=Path(directory)
  panel=json.loads((directory/'screen.json').read_text())
  panel['path']=directory/'0001.png'
  panel['faces']=0
def surface(ix,glass=False):
 isolated=ix==PANEL_KEY and panel is not None
 if isolated:ix=113
 role=layers['semantic'].get(str(ix),'')
 name=layers['plates'][ix-128] if 128<=ix<1024 else role or layers['sheets'][ix-1024+111 if ix>=1024 else ix-1]
 key=(name,glass,isolated)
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
 if isolated:source=panel['path']
 elif role=='applied type':source=D/'type.png'
 elif role in ('instruments','working displays'):source=D/('displays-'+('0' if role=='instruments' else '1')+'.png')
 elif role=='portrait':source=performer['path'] if performer else Path(os.getenv('STUDIO','../public/instruments/studio.webp'))
 elif role=='forest':source=library/'forest.png'
 elif role=='rain':source=library/'rain.png'
 elif role:source=D/'displays-1.png'
 else:source=library/(name+'.png')
 props=info.get(name)
 neutral=props and props['neutral']
 albedo,alpha=image_file(source,-1420,230,neutral)
 if isolated or role=='portrait' and performer:
  seqdata=panel if isolated else performer
  im=albedo.node.image
  if seqdata['frames']>1:
   im.source='SEQUENCE'
   seq=albedo.node.image_user;seq.frame_start=1;seq.frame_duration=seqdata['frames']
   seq.frame_offset=0;seq.use_auto_refresh=True;seq.use_cyclic=False
  albedo.node.extension='EXTEND'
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
  bump.inputs['Strength'].default_value=.39 if fine else .084 if 128<=ix<1024 else .17
  bump.inputs['Distance'].default_value=.0038 if fine else .00015 if 128<=ix<1024 else .00018 if neutral else .00062
  link(heights,bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
  n=new('ShaderNodeMapRange',-710,-188);link(heights,n.inputs[0])
  for j,val in enumerate([.55 if neutral else .04,1.45 if neutral else .6,.072,-.105]):n.inputs[j+1].default_value=val
  rough=fn('ADD',tint[1],n.outputs[0],-412,-81);link(rough,bs.inputs['Roughness'])
 link(final,bs.inputs['Emission Color'])
 emit=fn('MULTIPLY',signals[1],16.0,-382,-642)
 link(emit,bs.inputs['Emission Strength'])
 m.cycles.emission_sampling='NONE'
 if name in ['riceStarch','peaSkin','carrotFibre']:
  # Steamed food holds water under a very thin, directional skin.
  bs.inputs['Subsurface Weight'].default_value=.13 if name=='riceStarch' else .086
  bs.inputs['Subsurface Scale'].default_value=.00034
  bs.inputs['Subsurface Radius'].default_value=(1.,.63,.41)
  bump.inputs['Distance'].default_value=.000063
 if role=='applied type':link(alpha,bs.inputs['Alpha'])
 if glass:
  # Coloured adhesive photographs belong on the metal, never on the clear lite.
  # Trace the front and back of each 18 mm pane with physical transmission.
  for socket in ['Metallic','Base Color','Roughness']:
   for l in list(bs.inputs[socket].links):tree.links.remove(l)
  bs.inputs['Metallic'].default_value=0.;bs.inputs['Roughness'].default_value=.046
  bs.inputs['Base Color'].default_value=(.956,.978,.991,1)
  bs.inputs['IOR'].default_value=1.513
  bs.inputs['Transmission Weight'].default_value=1.0
  bs.inputs['Specular IOR Level'].default_value=.5
  if name=='rain':
   bump.inputs['Distance'].default_value=.00067
   bump.inputs['Strength'].default_value=.64
   link(fn('ADD',.028,fn('MULTIPLY',.15,albedo,-390,135),-164,185),bs.inputs['Roughness'])
  elif name=='glass':
   # The shutdown cover has a clear front and lightly dyed side returns.
   # A warm paint sample on the same batch carries the optical dye.
   red,green,_=split(tint[0],-1124,969)
   amount=fn('GREATER_THAN',fn('SUBTRACT',red,green,-892,992),.2,-709,992)
   dye=vec('SCALE',(.031,-.081,-.116),amount,-527,992)
   link(vec('ADD',(.956,.978,.991),dye,-321,992),bs.inputs['Base Color'])
   bump.inputs['Distance'].default_value=.00008
   bump.inputs['Strength'].default_value=.05
  # Direct illumination still travels through rough thin panels.
  path=new('ShaderNodeLightPath',354,-340);mix=new('ShaderNodeMixShader',694,198)
  clear=new('ShaderNodeBsdfTransparent',371,-209);clear.inputs[0].default_value=(.915,.94,.963,1)
  link(path.outputs['Is Shadow Ray'],mix.inputs[0]);link(bs.outputs[0],mix.inputs[1])
  link(clear.outputs[0],mix.inputs[2])
  out=tree.nodes.get('Material Output');out.location=(934,180)
  link(mix.outputs[0],out.inputs[0])
 if ix not in treatments:raise RuntimeError('Missing finish for '+name+'. Rebuild with npm run set')
 finish=treatments[ix]
 if role!='forest':
  second(m,finish['image'],finish['span'],finish['strength'])
  if name in ['groundSlate','epoxy','pebble','porcelain','diamond','matting']:
   # A second scale separates tracked grit from general UV wear.
   second(m,'scuff',.817,.057)
   second(m,'grime',2.23,.038)
  elif name in ['steelDoor','gearDoor','wallService','baySkin','bayPerforated','servicemetal','steel']:
   second(m,'grime',1.706,.038)
  if role in ['instruments','working displays','portrait'] or name in ['steelDoor','brassPull','chrome','glass','screen']:
   if finish['image']!='fingerprint':second(m,'fingerprint',.196,.072)
 else:
  # A second weather plate supplies structure at a different angular scale.
  cloud=image_file(library/'clouds.png',-1728,552)[0]
  shape=vec('ADD',vec('SCALE',cloud,.37,-1430,566),(.95,.95,.98),-1273,568)
  reflected=vec('MULTIPLY',final,shape,-218,647)
  link(reflected,bs.inputs['Base Color']);link(reflected,bs.inputs['Emission Color'])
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
 keys=V['sheet'].astype(np.uint16)|((V['pbr'][:,2].astype(np.uint16)&224)<<3)
 signal=(keys>=112)&(keys<1024)
 uv[~signal]=V['uv'][~signal].view(np.float16).astype('f')
 uv[signal]=V['uv'][signal]/65535.
 if glass:
  # Match the fixed rain offsets in assets.ts before flipping V. Keep
  # continuous coordinates across triangles and let the image repeat.
  wet=keys==115
  if np.any(wet):
   point=V['p'][wet]
   x=point[:,0]+point[:,2]
   y=-point[:,1]
   rain_u=np.sin((x+.25*y)*2.8)
   rain_v=np.sin((y-.25*x)*5.5)
   uv[wet,0]+=1.+(-.0045*rain_u+.009*rain_v)
   uv[wet,1]+=1.+(.032*rain_u+.004*rain_v)
 if panel is not None:
  tri=face[keys[face[:,0]]==113]
  if len(tri):
   slot=panel['slot'];cell=np.asarray([slot%4,slot//4])
   inside=np.all(np.floor(uv[tri].mean(axis=1)*4)==cell,axis=1)
   panel['faces']+=int(inside.sum())
   vert=np.unique(tri[inside])
   if np.intersect1d(vert,tri[~inside]).size:raise ValueError('Shared vertices on two electronics panels')
   uv[vert]=np.clip(uv[vert]*4-cell,0.,1.)
   keys[vert]=PANEL_KEY
 if performer is not None:
  pixels=keys==117
  if np.any(pixels):
   row=performer['row']
   v=uv[pixels,1]*3.-row
   if np.min(v)<-.001 or np.max(v)>1.001:raise ValueError('A different portrait appears on this set')
   uv[pixels,1]=v
   performer['faces']+=int((keys[face[:,0]]==117).sum())
 uv[:,1]=1-uv[:,1]
 layer=d.uv_layers.new(name='Surface')
 layer.data.foreach_set('uv',uv[face].astype('f').ravel())
 color=V['albedo'].astype('f')/255
 color[:,:3]=np.power(color[:,:3],2.2)
 instrument=V['pbr'].copy()
 instrument[:,2]&=31
 for typ,values in [('Reflectance',color),('Instrument',instrument.astype('f')/255)]:
  data=d.color_attributes.new(name=typ,type='FLOAT_COLOR',domain='POINT')
  data.data.foreach_set('color',np.ascontiguousarray(values,dtype='f').ravel())
 mats=keys[face[:,0]]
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
  title=seg['room']+'   /   '+seg['mode']
  if props:title=spec['type']+'   /   '+str(spec['id'])+'   /   '+str(actor)
  start=seg['start'];i=seg['first'];p=slice(start,start+seg['vertices'])
  face=(indices[i:i+seg['count']]-start).reshape(-1,3)
  o=addmesh(title,p,face,seg['mode']=='glass')
  if props:
   if actor not in obs:obs[actor]=object3('Actuator   /   '+title,None,point(props['p']))
   pivot=obs[actor];o.parent=pivot;o.location=-pivot.location
   if spec['type']=='reader':o.hide_render=True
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
   # These broad luminous cards outside the glass approximate the sky. They
   # must never replace the night horizon in transmitted or reflected rays.
   if L['circuit']=='always' and abs(L['color'][2]-.9239933)<.0002 and abs(L['color'][0]-.329729)<.0002:
    o.visible_camera=False;o.visible_glossy=False;o.visible_transmission=False
    o.data.energy*=float(os.getenv('SKY','0.54'))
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
