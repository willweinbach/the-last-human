"""Kestrel workshop. Coordinates in metres. Templates are linked meshes, never single-view impostors."""
from pathlib import Path
import bpy as b, numpy as np, math, os, random, sys, json, shutil
from math import pi, sin, cos, sqrt, atan2, radians, tan, exp
from mathutils import Matrix,Vector,Quaternion,Euler
from functools import lru_cache
home=Path(__file__).resolve().parents[1];root=home.parent
M=home/'Media/Mill';D=b.data;s=b.context.scene
stats=json.loads((M/'response.json').read_text())
R=random.Random(41072)
sides=(-1,1)
def col(name,parent=None):
 c=D.collections.new(name);(parent or s.collection).children.link(c);return c
def link(c,name,d=None,p=(0,0,0),ang=0,parent=None):
 o=D.objects.new(name,d);c.objects.link(o)
 if parent:o.parent=parent
 o.location=p;o.rotation_euler=(0,0,ang) if type(ang) in (int,float) else ang
 if not d:o.empty_display_size=.088
 return o
def parent_keep(o,ref):
 m=o.matrix_world.copy();o.parent=ref;o.matrix_world=m
def axis(ang):
 return Matrix.Rotation(ang,3,'Z')
def move(c,o):
 for old in o.users_collection:old.objects.unlink(o)
 c.objects.link(o)
def bsdf(m):return next(i for i in m.node_tree.nodes if i.type=='BSDF_PRINCIPLED')
def mat(name,base,rough=.45,metal=0.,coat=0.,glow=0.,ior=1.49,trans=0.,stock=None,span=.45,amp=.11,bump=.00008,polish=.077,anis=0.,fine=False,uvw=False,variation=0,colour=None):
 if os.getenv('K_REVISIT') and name in D.materials:return D.materials[name]
 m=D.materials.new(name);m.diffuse_color=(*base,1.0);m.metallic=metal;m.roughness=rough
 t=m.node_tree;p=bsdf(m);p.location=(285,160);t.nodes.get('Material Output').location=(611,160)
 def node(kind,label,x,y):
  n=t.nodes.new('ShaderNode'+kind);n.location=(x,y);n.label=label;return n
 def remap(src,a,z,y,l,o1=0,o2=1):
  f=node('MapRange',l,-774,y)
  for i,val in enumerate([a,z,o1,o2],1):f.inputs[i].default_value=val
  t.links.new(src,f.inputs[0]);return f.outputs[0]
 def setv(n,value):
  if isinstance(value,b.types.NodeSocket):t.links.new(value,p.inputs[n])
  else:p.inputs[n].default_value=value
 setv('Base Color',(*base,1));setv('Roughness',rough);setv('Metallic',metal);setv('Coat Weight',coat);setv('Coat Roughness',max(.09,rough*.72));setv('IOR',ior);setv('Transmission Weight',trans)
 if anis:setv('Anisotropic',anis) if 'Anisotropic' in p.inputs else setv('Anisotropic IOR Level',anis)
 if glow:
  setv('Emission Color',(*(colour or base),1));setv('Emission Strength',glow)
  m.cycles.emission_sampling='NONE'
 if stock or fine:
  tc=node('TexCoord','Stock coordinates   /   m',-1820,0)
  nn=node('VectorMath','Stock pitch',-1610,0);nn.operation='MULTIPLY'
  if stock:
   aspect,mean,dev=stats[stock]
   im=image(stock,uvw)
   n=node('TexImage','Registered detail' if uvw else stock+'  /  metre scale',-1390,0);n.image=im
   if uvw:
    t.links.new(tc.outputs['UV'],n.inputs[0]);n.extension='EXTEND'
   else:
    n.projection='BOX';n.projection_blend=.25
    nn.inputs[1].default_value=(1/span,1/span,aspect/span)
    t.links.new(tc.outputs['Object'],nn.inputs[0]);t.links.new(nn.outputs[0],n.inputs[0])
   gray=node('RGBToBW','Response',-1060,-140)
   t.links.new(n.outputs[0],gray.inputs[0]);signal=gray.outputs[0]
   if uvw:mean=.205;dev=.134
   m['stock']=stock;m['pitch_m']=span
  else:
   n=node('TexNoise','Mould grain',-1330,0);n.inputs['Scale'].default_value=1/span;n.inputs['Detail'].default_value=3.3
   t.links.new(tc.outputs['Object'],n.inputs[0]);signal=n.outputs[0];mean=.5;dev=.095
  lo,hi=mean-2.6*dev,mean+2.6*dev
  if uvw:c=n.outputs[0]
  else:c=remap(signal,lo,hi,360,'Pigment',1-amp,1+amp)
  tint=node('VectorMath','Batch colour',-480,350);tint.operation='MULTIPLY';tint.inputs[0].default_value=base
  t.links.new(c,tint.inputs[1]);result=tint.outputs[0]
  if variation:
   obj=node('ObjectInfo','Mould lot',-790,710);factor=remap(obj.outputs['Random'],0,1,702,'Inter-part variation',1-variation,1+variation);factor.node.location.x=-500
   value=node('VectorMath','Tolerance',-225,406);value.operation='SCALE';t.links.new(result,value.inputs[0]);t.links.new(factor,value.inputs[3]);result=value.outputs[0]
  setv('Base Color',result)
  if glow and not colour:setv('Emission Color',result)
  r=remap(signal,lo,hi,56,'Reflection spread',min(.985,rough+polish),max(.0015 if trans>.75 else .042,rough-polish));setv('Roughness',r)
  if bump:
   gr=remap(signal,lo,hi,-265,'Pressed relief')
   bn=node('Bump','Surface relief   /   m',-430,-282);bn.inputs['Distance'].default_value=bump;bn.inputs['Strength'].default_value=.47
   t.links.new(gr,bn.inputs['Height']);setv('Normal',bn.outputs[0])
  if fine and stock:
   pock=node('TexNoise','Tool marks',-986,-686);t.links.new(tc.outputs['Object'],pock.inputs[0]);pock.inputs['Scale'].default_value=1010;pock.inputs['Detail'].default_value=2
   mi=node('Bump','Micrograin',-215,-543);mi.inputs['Strength'].default_value=.18;mi.inputs['Distance'].default_value=min(.000067,bump*.75)
   t.links.new(pock.outputs[0],mi.inputs['Height'])
   if bump:t.links.new(bn.outputs[0],mi.inputs['Normal'])
   setv('Normal',mi.outputs[0])
 return m
@lru_cache(None)
def image(stock,rgb=False):
 loc=home/'Media/Facility'/(stock+'.png')
 if not loc.exists():loc=home/'Media/Exterior'/(stock+'.png')
 if not loc.exists():
  loc=M/(stock+'.png')
  if not loc.exists():shutil.copy2(root/'output/imagegen'/(stock+'.png'),loc)
 im=D.images.load(str(loc),check_existing=False);im.colorspace_settings.name='sRGB' if rgb else 'Non-Color';im.alpha_mode='NONE'
 return im
@lru_cache(None)
def font(key):
 a=['barlow-condensed-600','ibm-plex-mono-500','chakra-petch-700','barlow-condensed-500','anton-400'][key]
 f=D.fonts.load(str(M/(a+'.ttf')));f.pack();return f
def lettering(c,body,p,height,m,key=0,rot=(pi/2,0,0),thick=.00011,bevel=0,align='CENTER',parent=None,spacing=1,width=None,title=None):
 d=D.curves.new(title or body[:45],'FONT');d.font=font(key);d.body=body;d.size=height;d.align_x=align;d.align_y='CENTER';d.space_character=spacing;d.resolution_u=6
 d.extrude=thick/2;d.bevel_depth=bevel;d.bevel_resolution=1;d.materials.append(m)
 o=link(c,title or body.replace('\n',' • ')[:55],d,p,rot,parent)
 if width is not None:o['width_limit']=width
 return o
def fit_types():
 b.context.view_layer.update()
 for o in list(D.objects):
  if o.type=='FONT' and 'width_limit' in o and o.dimensions.x>o['width_limit']:o.scale.x*=o['width_limit']/o.dimensions.x
def uvrect(x=0,y=0,w=1,h=1):return ((x,y),(x+w,y),(x+w,y+h),(x,y+h))
class Batch:
 def __init__(self):
  self.V=[];self.F=[];self.I=[];self.U={};self.M={};self.S=[]
 def tag(self,m):
  if m not in self.M:self.M[m]=len(self.M)
  return self.M[m]
 def face(self,f,m,uv=None,smooth=False):
  if uv is not None:self.U[len(self.F)]=uv
  self.F.append(f);self.I.append(self.tag(m));self.S.append(smooth)
 def box(self,x,y,z,w,d,h,m,rot=None,front=None,uv=None,up=None):
  a,b,c=w*.5,d*.5,h*.5;off=len(self.V)
  vs=[(j*a,k*b,i*c) for i in sides for k in sides for j in sides]
  if rot is not None:
   r=rot if isinstance(rot,Matrix) else Euler(rot).to_matrix();vs=[r@Vector(t) for t in vs]
  self.V.extend((x+u,y+v,z+t) for u,v,t in vs)
  for j,f in enumerate(((0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5))):
   tex=(front if j==2 else up if j==1 else None)
   self.face(tuple(off+i for i in f),tex or m,(uv or uvrect()) if tex else None)
 def plate(self,x,y,z,w,d,h,m,r=.004,ch=.0008,n=3,axis='y',front=None,uv=None,rot=None):
  # Rounded rectangular draw with a small front and rear break. Looking from -Y, +X or +Z.
  if axis=='z':a,b,t=w/2,d/2,h/2
  elif axis=='x':a,b,t=d/2,h/2,w/2
  else:a,b,t=w/2,h/2,d/2
  r=min(a*.998,b*.998,r);ch=min(ch,t*.95,r*.96)
  def point(u,v,k):
   xyz=(u,v,k) if axis=='z' else (k,u,v) if axis=='x' else (u,-k,v)
   if rot is not None:xyz=rot@Vector(xyz)
   return (x+xyz[0],y+xyz[1],z+xyz[2])
  sides2=[(1,1),(-1,1),(-1,-1),(1,-1)]
  outline=[(i*(a-r),j*(b-r),cos((ix+k/n)*pi*.5),sin((ix+k/n)*pi*.5)) for ix,(i,j) in enumerate(sides2) for k in range(n+1)]
  N=len(outline);base=len(self.V);rings=[(-t,ch),(-t+ch,0),(t-ch,0),(t,ch)] if ch else [(-t,0),(t,0)]
  # Optional progressive draw for deep pressed casings. Preserve the planar face and its UV extent.
  steps=getattr(self,'forming',0)
  if steps and ch:
   outer=[(t-ch+ch*sin(k*pi/(2*steps)),ch*(1.-cos(k*pi/(2*steps)))) for k in range(steps+1)]
   rings=[(-v,bias) for v,bias in reversed(outer)]+outer
  for i,(zz,bias) in enumerate(rings):
   self.V.extend(point(xx+(r-bias)*ca,yy+(r-bias)*sa,zz) for xx,yy,ca,sa in outline)
   if not i:self.face(tuple(reversed(range(base,base+N))),m);continue
   j=base+(i-1)*N
   for k in range(N):
    k1=(k+1)%N
    self.face((j+k,j+k1,j+k1+N,j+k+N),m,smooth=bool(steps))
  uvtop=None
  if front:
   q0,q1,q2,q3=uv or uvrect()
   uvtop=[(q0[0]+(q1[0]-q0[0])*(.5+(xx+(r-ch)*ca)/(2*(a-ch)))+(q3[0]-q0[0])*(.5+(yy+(r-ch)*sa)/(2*(b-ch))),q0[1]+(q1[1]-q0[1])*(.5+(xx+(r-ch)*ca)/(2*(a-ch)))+(q3[1]-q0[1])*(.5+(yy+(r-ch)*sa)/(2*(b-ch)))) for xx,yy,ca,sa in outline]
  self.face(tuple(range(len(self.V)-N,len(self.V))),front or m,uvtop)
 def profile(self,p,rings,m,ax='z',n=24,head=None,phase=0,rot=None,roundness=False):
  # Closed spun part with profile specified from back to front.
  offset=len(self.V);angles=[(cos(phase+i*2*pi/n),sin(phase+i*2*pi/n)) for i in range(n)]
  for i,(z,r,*ms) in enumerate(rings):
   for j,(ca,sa) in enumerate(angles):
    rad=r[j] if isinstance(r,(tuple,list)) else r
    a=ca*rad;b=sa*rad
    pt=(a,b,z) if ax=='z' else (z,a,b) if ax=='x' else (a,-z,b)
    if rot is not None:pt=rot@Vector(pt)
    self.V.append((pt[0]+p[0],pt[1]+p[1],pt[2]+p[2]))
   if not i:self.face(tuple(reversed(range(offset,offset+n))),m);continue
   base=offset+(i-1)*n
   for j in range(n):
    a=base+j;k=base+(j+1)%n
    self.face((a,k,k+n,a+n),ms[0] if ms else m,smooth=(n>=16 and not isinstance(r,(tuple,list))))
  self.face(tuple(range(len(self.V)-n,len(self.V))),head or m)
 def cyl(self,x,y,z,r,h,m,ax='z',n=24,ch=0,rot=None,head=None,phase=0):
  t=h*.5;ch=min(t*.96,r*.94,ch)
  rings=[(-t,r-ch),(-t+ch,r),(t-ch,r),(t,r-ch)] if ch else [(-t,r),(t,r)]
  self.profile((x,y,z),rings,m,ax,n,head,phase,rot)
 def rod(self,p,q,r,m,n=14,ch=0):
  delta=Vector(q)-Vector(p)
  self.cyl(*((Vector(q)+Vector(p))*.5),r,delta.length,m,'z',n,ch,delta.to_track_quat('Z','Y').to_matrix())
 def screw(self,x,y,z,r,m,slot,ax='y',n=12,phase=0,washer=False):
  if washer:
   self.profile((x,y,z),[(0,r*1.35),(.15*r,r*1.35),(.22*r,r*1.22)],m,ax,n*2)
   if ax=='y':y-=.22*r
   elif ax=='z':z+=.22*r
   else:x+=.22*r
  self.profile((x,y,z),[(0,r),(.26*r,r),(.43*r,r*.82),(.43*r,[r*(.44 if j%2 else .326) for j in range(n)]),(.20*r,[r*(.417 if j%2 else .311) for j in range(n)],slot)],m,ax,n,slot,phase)
 def make(self,name):
  d=D.meshes.new(name);d.from_pydata(self.V,[],self.F);d.update()
  for m in self.M:d.materials.append(m)
  d.polygons.foreach_set('material_index',np.asarray(self.I,np.int32))
  if any(self.S):
   d.polygons.foreach_set('use_smooth',np.asarray(self.S,bool))
   d.set_sharp_from_angle(angle=.55)
  if self.U:
   v=np.zeros((len(d.loops),2),'f');offsets=np.cumsum([0]+[len(f) for f in self.F])
   for j,uv in self.U.items():v[offsets[j]:offsets[j+1]]=uv
   layer=d.uv_layers.new(name='Print register');layer.data.foreach_set('uv',v.ravel())
  return d
 def emit(self,c,name,p=(0,0,0),ang=0,bevel=0,parent=None,old=None):
  d=self.make(name)
  if old is not None:
   o=old;o.data=d;o.modifiers.clear();o.location=p;o.rotation_euler=(0,0,ang) if type(ang) in (float,int) else ang;move(c,o)
   if parent:o.parent=parent
  else:o=link(c,name,d,p,ang,parent)
  if bevel:edge(o,bevel)
  return o
def edge(o,w,seg=2):
 a=o.modifiers.new('Rolled edge   /   %.2f mm'%(w*1000),'BEVEL');a.width=w;a.segments=seg;a.harden_normals=True;a.limit_method='ANGLE';a.angle_limit=.68;a.use_clamp_overlap=True
 return o
def loom(c,name,paths,m,r=.004,p=(0,0,0),parent=None,res=2,old=None,ang=0):
 d=D.curves.new(name,'CURVE');d.dimensions='3D';d.bevel_depth=r;d.bevel_resolution=res;d.use_fill_caps=True;d.materials.append(m)
 for path in paths:
  a=d.splines.new('POLY');a.points.add(len(path)-1)
  a.points.foreach_set('co',np.array([(*vec,1.) for vec in path],'f').ravel())
 if old is not None:
  o=old;o.data=d;move(c,o);o.location=p;o.rotation_euler=(0,0,ang)
  if parent:o.parent=parent
  return o
 return link(c,name,d,p,ang,parent)
def bez(a,b,c,d,n=24):
 A,B,C,D=map(Vector,[a,b,c,d])
 return [A*((1-t)**3)+B*(3*t*(1-t)**2)+C*(3*t*t*(1-t))+D*t**3 for t in [k/n for k in range(n+1)]]
def lamp(c,name,p,q,w,rgb,x,y,old=None,spread=145):
 d=D.lights.new(name,'AREA');d.energy=w;d.color=rgb;d.shape='RECTANGLE';d.size=x;d.size_y=y;d.spread=radians(spread);d.use_shadow=True
 if old is None:o=link(c,name,d,p)
 else:o=old;o.data=d;o.location=p;o.name=name;move(c,o)
 o.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler()
 return o
def camera(c,name,p,q,l=40):
 d=D.cameras.new(name);d.lens=l;d.clip_start=.006;d.clip_end=6200 if 'Marine layer · fog' in D.objects else 1680;d.sensor_width=36;d.display_size=.11;d.dof.use_dof=False
 o=link(c,name,d,p);o.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler();o.hide_set(True) if o.name in b.context.view_layer.objects else None
 return o
def view_setup(s,loc,direction=None,dist=6):
 for screen in D.screens:
  for ar in screen.areas:
   if ar.type=='VIEW_3D':
    space=ar.spaces.active;space.clip_start=.01;space.clip_end=6200 if 'Marine layer · fog' in D.objects else 1680
    space.overlay.show_overlays=False;space.shading.type='SOLID';space.shading.color_type='MATERIAL';space.shading.light='STUDIO';space.shading.show_cavity=True;space.shading.cavity_type='BOTH'
    space.region_3d.view_location=loc;space.region_3d.view_distance=dist
    if direction is not None:space.region_3d.view_rotation=Vector(direction).to_track_quat('-Z','Y')
    space.region_3d.view_perspective='CAMERA'
def tune(s):
 s.render.engine='CYCLES';s.render.resolution_x=3840;s.render.resolution_y=2160;s.render.resolution_percentage=100;s.render.use_border=False;s.render.use_crop_to_border=False
 s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='16';s.render.image_settings.compression=28;s.render.use_simplify=False
 s.render.use_persistent_data=True;s.render.threads_mode='AUTO';s.render.film_transparent=False
 s.cycles.samples=256;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_min_samples=16;s.cycles.adaptive_threshold=.018
 s.cycles.max_bounces=10;s.cycles.diffuse_bounces=4;s.cycles.glossy_bounces=5;s.cycles.transmission_bounces=8;s.cycles.transparent_max_bounces=14;s.cycles.sample_clamp_indirect=7
 s.cycles.use_light_tree=True;s.cycles.use_denoising=True;s.cycles.denoising_prefilter='ACCURATE';s.cycles.denoising_quality='HIGH';s.cycles.denoising_use_gpu=False;s.cycles.preview_samples=28;s.cycles.use_preview_denoising=True
 s.cycles.blur_glossy=.6;s.cycles.device='GPU';s.view_settings.view_transform='AgX';s.unit_settings.system='METRIC';s.unit_settings.scale_length=1.
 s.render.filepath='//Output/'
def save(path,pack=False,orphans=True):
 path=Path(path).resolve();path.parent.mkdir(parents=True,exist_ok=True)
 if orphans:b.ops.outliner.orphans_purge(do_recursive=True)
 if pack:b.ops.file.pack_all()
 # Let all outside rays leave the atmosphere, including animated cameras.
 for scene in D.scenes:
  if any(k.name.startswith('Marine layer · fog') for k in scene.objects):
   for o in scene.objects:
    if o.type=='CAMERA':o.data.clip_end=max(6200,o.data.clip_end)
 b.context.preferences.filepaths.save_version=0
 for obj in b.context.selected_objects:obj.select_set(False)
 if s.camera:b.context.view_layer.objects.active=s.camera
 for i in D.images:
  if not i.packed_file and i.source in ('FILE','SEQUENCE','MOVIE') and i.filepath:
   fn=Path(b.path.abspath(i.filepath)).resolve()
   if not fn.is_file():raise FileNotFoundError(fn)
   i.filepath='//'+os.path.relpath(fn,path.parent)
 print('SAVING',str(path),len(s.objects),'objects',len(D.meshes),'meshes',len(D.materials),'materials',len(D.actions),'actions',flush=True)
 b.ops.wm.save_as_mainfile(filepath=str(path),compress=True,relative_remap=False)

def planar_sign(a,x,y,z,shape,depth,m):
 """Extrude one planar symbol facing -Y. Accept either winding of a concave outline."""
 poly=list(shape)
 if sum(u*t-v*r for (u,v),(r,t) in zip(poly,poly[1:]+poly[:1]))<0:poly.reverse()
 n=len(poly);idx=len(a.V)
 for offset in [depth*.5,-depth*.5]:
  a.V.extend((x+u,y+offset,z+v) for u,v in poly)
 a.face(tuple(reversed(range(idx,idx+n))),m)
 a.face(tuple(range(idx+n,idx+2*n)),m)
 for i in range(n):
  j=idx+(i+1)%n;a.face((idx+i,j,j+n,idx+i+n),m)
def indicator(a,x,y,z,sign,w,depth,m):
 # Pressed chevron with a continuous centre web.
 planar_sign(a,x,y,z,[(w*u,w*v*sign) for u,v in [(0,.31),(-.5,-.175),(-.397,-.284),(0,.098),(.397,-.284),(.5,-.175)]],depth,m)
