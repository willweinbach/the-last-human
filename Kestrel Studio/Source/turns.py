"""Complement the Cycles contact sheets with release-wide isolated geometry studies.
Per-placement color shaded technical projections. Evaluated meshes, helpers reported
separately. Point emitters shown as independent surveyed dot masks, not full crowns.
This script never writes to any Blender library."""
import bpy as b,sys,json,os,numpy as np,time,ctypes,struct,zlib,math
from mathutils import Vector,Matrix
from pathlib import Path
from collections import Counter
home=Path(__file__).resolve().parents[1]
project=ctypes.CDLL(str(home/'Source'/'inspection.dylib')).project
project.argtypes=[ctypes.c_int]*3+[ctypes.c_void_p]*5;project.restype=ctypes.c_int
world=b.context.scene
dest=sys.argv[-1]
out=home/'Work'/'Orbit'/dest;out.mkdir(parents=True,exist_ok=True)
b.context.view_layer.update()
graph=b.context.evaluated_depsgraph_get()
def chunk(tag,data):
 s=tag+data
 return struct.pack('>I',len(data))+s+struct.pack('>I',zlib.crc32(s))
def png(buf,path):
 n,m,_=buf.shape
 data=np.zeros((n,m*3+1),'u1');data[:,1:]=buf.reshape(n,m*3)
 path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',m,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(data.tobytes(),2))+chunk(b'IEND',b''))
def attr(seq,name,n,kind):
 a=np.empty((len(seq),n),kind)
 if len(seq):seq.foreach_get(name,a.ravel())
 return a
def rgb(m):
 if m is None:return (.73,.64,.52)
 if m in color:return color[m]
 base=m.diffuse_color[:3]
 if m.node_tree:
  nd=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
  if nd:base=nd.inputs['Base Color'].default_value[:3]
 pix=np.array(base).clip(.008,1.)**.4545
 color[m]=np.clip(.14+.853*pix,0.,1.)
 return color[m]
def rotation(p):
 return np.array((-Vector(p)).to_track_quat('-Z','Y').to_matrix().inverted(),dtype='f')
modes=[('Plan',rotation((-.333,-.519,1.))),('Return',rotation((.941,.31,-.213))),('Face',rotation((-.28,-1.,.187))),('Underside',rotation((-.406,.515,-1.)))]
width=112;cols=18;rows=14;per=cols*rows
visible=[];helpers=[];color={};rejected=[]
for o in sorted(world.objects,key=lambda x:(next((c.name for c in x.users_collection),''),x.name)):
 if o.type in ('MESH','CURVE','FONT','SURFACE','META'):visible.append(o)
 else:helpers.append([o.name,o.type])
manifest={'file':b.data.filepath,'scene':world.name,'objects':len(world.objects),'views':[t[0] for t in modes],'columns':cols,'rows':rows,'side':width,'helpers':helpers,'entries':[]}
tiles=np.zeros((len(modes),rows,width,cols,width,3),'u1')
tiles[:]=[93,105,119]
def flush(page):
 for j,(name,M) in enumerate(modes):
  a=tiles[j].reshape(rows*width,cols*width,3)
  a[::width,:,:]=[72,83,94];a[:,::width,:]=[72,83,94]
  png(a,out/('%03d %s.png'%(page,name)))
 tiles[:]=[93,105,119]
 (out/'Objects.json').write_text(json.dumps(manifest,ensure_ascii=False))
 print('TURN',page,len(manifest['entries']),len(visible),round(time.monotonic()-start,1),flush=True)
def draw(o,i):
 j=i%per;page=i//per+1;row,col=divmod(j,cols)
 meta={'number':i+1,'page':page,'row':row+1,'col':col+1,'object':o.name,'type':o.type,'hidden_render':o.hide_render,'data':o.data.name}
 if o.type=='MESH' and not len(o.data.polygons) and len(o.data.vertices):
  m=o.data;point=True;eval_data=None
 else:
  eval_data=o.evaluated_get(graph)
  m=eval_data.to_mesh()
  point=False
  if m is None:
   if o.type=='MESH':
    m=o.data;eval_data=None;meta['rest']=True
   else:
    q=o.copy();q.animation_data_clear();q.hide_viewport=False;q.hide_render=False;q.parent=None
    q.name='Study   /   '+o.name;temp.objects.link(q);q.hide_set(False)
    q.scale=(1,1,1);b.context.view_layer.update()
    eval_data=q.evaluated_get(graph);m=eval_data.to_mesh()
    meta['rest']=True
 try:
  P=attr(m.vertices,'co',3,'f')
  if len(P)==0:raise ValueError('no evaluated vertices')
  if not np.isfinite(P).all():raise ValueError('non-finite coordinate')
  if point or not m.polygons:
   meta['geometry']='point host';meta['points']=len(P)
   A=img=None
  else:
   meta['geometry']='surface'
   T=attr(m.loop_triangles,'vertices',3,'i')
   if not len(T):raise ValueError('no triangulation')
   meta['triangles']=int(len(T))
   ii=attr(m.loop_triangles,'material_index',1,'i').reshape(-1)
   bank=np.ascontiguousarray([rgb(mat)for mat in m.materials] or [(.71,.69,.641)],dtype='f')
   C=np.ascontiguousarray(bank[ii.clip(0,len(bank)-1)])
  counts=[]
  for num,(name,O) in enumerate(modes):
   dst=tiles[num,row,:,col,:,:]
   R=np.ascontiguousarray(O@(np.array(o.matrix_world.to_3x3(),dtype='f') if num<2 else np.diag(o.matrix_world.to_scale())),dtype='f')
   if meta['geometry']=='surface':
    a=np.empty((width,width,3),dtype='u1')
    count=project(width,len(P),len(T),P.ctypes.data,T.ctypes.data,C.ctypes.data,R.ctypes.data,a.ctypes.data)
    dst[:]=a
   else:
    q=(P@R.T)[:,:2]
    xy=np.round((q-(q.max(0)+q.min(0))*.5)*[1,-1]*(width*.88/max(np.ptp(q,axis=0).max(),.001))+width*.5).astype('i')
    for dx,dy in [(0,0),(1,0),(-1,0),(0,1),(0,-1)]:dst[xy[:,1]+dy,xy[:,0]+dx]=[182,214,163]
    count=int(np.count_nonzero(dst[:,:,1]==214))
   counts.append(int(count))
  meta['pixels']=counts
  if min(counts)<=0:meta['flag']='edge or hidden'
 finally:
  if eval_data:eval_data.to_mesh_clear()
 return meta
temp=b.data.collections.new('Hidden studies');world.collection.children.link(temp);b.context.view_layer.update()
original_count=len(world.objects)
start=time.monotonic()
for i,o in enumerate(visible):
 if i//per+1<int(os.getenv('K_BEGIN',1)) or i//per+1>int(os.getenv('K_LAST',9999)):continue
 try:data=draw(o,i)
 except Exception as err:
  data={'number':i+1,'page':i//per+1,'object':o.name,'flag':str(err)}
  if len(rejected)<6:print('EXCEPTION',data,flush=True)
  rejected.append(o.name)
 manifest['entries'].append(data)
 if i%per==per-1 or i==len(visible)-1:flush(i//per+1)
print('CLASS',Counter(a.get('geometry')for a in manifest['entries']),'FLAGS',Counter(a.get('flag')for a in manifest['entries']),flush=True)
if not (os.getenv('K_BEGIN') or os.getenv('K_LAST')):assert original_count==len(manifest['entries'])+len(helpers)

