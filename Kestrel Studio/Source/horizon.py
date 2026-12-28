"""Infinite sky in world direction space. Three-dimensional, continuous ridges between camera and horizon."""
from weatherkit import *
def sky():
 s.world.name='South   /   Overcast at 02.16'
 t=s.world.node_tree;new=t.nodes.new;add=t.links.new;bg=t.nodes['Background']
 def n(name,x,y,title=''):
  k=new('ShaderNode'+name);k.location=(x,y);k.label=title;return k
 def plug(value,sock):
  if isinstance(value,b.types.NodeSocket):add(value,sock)
  else:sock.default_value=value
 def op(a,mode,b,x,y):
  p=n('Math',x,y);p.operation=mode;plug(a,p.inputs[0]);plug(b,p.inputs[1]);return p.outputs[0]
 def scale(a,lo,hi,out1,out2,x,y,interp='SMOOTHERSTEP'):
  p=n('MapRange',x,y);p.interpolation_type=interp
  for i,v in enumerate([a,lo,hi,out1,out2]):plug(v,p.inputs[i])
  return p.outputs[0]
 def mix(a,b,f,x,y,title):
  p=n('MixRGB',x,y,title)
  for i,v in enumerate([f,a,b]):plug(v,p.inputs[i])
  return p.outputs[0]
 view=n('TexCoord',-2801,317,'Sky direction').outputs['Generated']
 coords=n('SeparateXYZ',-2579,381);add(view,coords.inputs[0])
 X,Y,Z=coords.outputs
 az=op(X,'ARCTAN2',Y,-2325,563);az=op(az,'ADD',.315,-2101,578)
 u=op(az,'MULTIPLY',1/1.54,-1880,550);u=op(u,'ADD',.5,-1686,561)
 alt=op(Z,'ARCSINE',0,-2325,292);q=op(alt,'TANGENT',0,-2098,274)
 v=op(q,'MULTIPLY',1/.888,-1880,267);v=op(v,'ADD',.303,-1688,268)
 uv=n('CombineXYZ',-1450,457);add(u,uv.inputs[0]);add(v,uv.inputs[1])
 original=W('Pacific ridge').node_tree
 plate=n('TexImage',-1222,604,'High layer   /   north west');plate.image=original.nodes['Image Texture'].image;plate.extension='EXTEND';add(uv.outputs[0],plate.inputs[0])
 cloud=n('TexImage',-1222,224,'Sea front   /   high strata');cloud.image=original.nodes['Image Texture.001'].image;cloud.extension='EXTEND';add(uv.outputs[0],cloud.inputs[0])
 t1=scale(v,.346,.711,0,.277,-1214,-148)
 front=mix(plate.outputs[0],cloud.outputs[0],t1,-873,644,'Western break')
 fall=scale(op(az,'ABSOLUTE',0,-1452,1012),.549,.759,1,0,-1216,965)
 zenith=scale(v,.789,.989,1,0,-940,1137)
 horizon=scale(v,.325,.44,0,1,-940,920)
 mask=op(fall,'MULTIPLY',zenith,-673,1034);mask=op(mask,'MULTIPLY',horizon,-449,980)
 # Non-repeating continuous storm deck around every azimuth. Flatten and distort the broad cloud noise.
 a=n('VectorMath',-2440,-384,'Storm roll   /   horizontal stratification');a.operation='MULTIPLY';a.inputs[1].default_value=(1,.88,2.98);add(view,a.inputs[0])
 field=n('TexNoise',-2126,-379,'Wind shear');field.noise_dimensions='3D';field.inputs['Scale'].default_value=2.81;field.inputs['Detail'].default_value=8.;field.inputs['Roughness'].default_value=.624;field.inputs['Distortion'].default_value=.436;add(a.outputs[0],field.inputs[0])
 high=n('TexNoise',-2136,-821,'High cloud');high.inputs['Scale'].default_value=12.18;high.inputs['Detail'].default_value=6.9;high.inputs['Roughness'].default_value=.634;high.inputs['Distortion'].default_value=.362;add(a.outputs[0],high.inputs[0])
 signal=op(field.outputs[0],'ADD',op(high.outputs[0],'MULTIPLY',.371,-1859,-773),-1619,-476)
 ramp=n('ValToRGB',-1401,-499,'Night grading   /   upper cloud');cr=ramp.color_ramp;cr.interpolation='B_SPLINE'
 cr.elements[0].position=.48;cr.elements[0].color=(.009,.014,.025,1);cr.elements[1].position=.908;cr.elements[1].color=(.367,.461,.569,1)
 for pos,colour in [(.607,(.021,.033,.052)),(.706,(.083,.129,.168)),(.804,(.173,.223,.271))]:cr.elements.new(pos).color=(*colour,1.)
 add(signal,ramp.inputs[0])
 air=scale(Z,-.01,.281,.51,0,-910,-367)
 dusk=mix(ramp.outputs[0],(.126,.19,.262,1.),air,-556,-311,'Maritime haze')
 cover=mix(dusk,front,mask,-153,373,'Clouds')
 # Soft base illumination remains calibrated to the practical exposures in the film.
 src=n('VectorMath',94,471,'Layer luminance');src.operation='SCALE';add(cover,src.inputs[0]);src.inputs[3].default_value=.667
 darksky=n('VectorMath',319,486,'Sky glow');darksky.operation='ADD';add(src.outputs[0],darksky.inputs[0]);darksky.inputs[1].default_value=(.008,.014,.024)
 bg.location=(614,518);bg.inputs[1].default_value=.728
 add(darksky.outputs[0],bg.inputs[0]);out=next(j for j in t.nodes if j.type=='OUTPUT_WORLD');out.location=(871,523)
 for o in (D.objects['Cloud break'],D.objects['High cloud']):o.data.energy*=1.12
 # Finite fog fades before the distant pass. Scattering volume always encloses the built site.
 fog=D.objects['Marine layer · fog'];fog.scale=(1.21,1.33,1.49);fog.location.y=-16.4
 dens=next(k for k in W('Suspended water').node_tree.nodes if k.type=='VOLUME_SCATTER').inputs['Density'];dens.default_value*=.878
def ridges(c):
 hills=Batch();mountain=mat('13  |  Distant basalt   •   cloud shadow',(.063,.094,.131),.862,.021,0,.265,stock='concrete',span=38,bump=.275,amp=.517)
 # Closed rings of sloping ground. Each crest is sampled around a continuous circle.
 for j in range(3):
  segments=1801
  def point(i):
   a=2*pi*i/segments
   u,v=cos(a),sin(a);f=.743*j
   r=197+(61+8*j)*j+21*sin(a*3+f)+17*cos(a*5+f)+6*sin(a*11+f)
   h=24.5+15*j+11*sin(5*a+f)+4*cos(17*a-2*f)+2.3*sin(47*a+f)+1.4*cos(129*a+f)+6*sin(2*a+3*f)+2.1*cos(9*a-f)
   h=h*.812+1.225*sin(a*49+sin(a*26))+1.033*sin(a*107-1.519*f)+.67*cos(a*237-1.8*f)+.43*cos(a*481)+.29*sin(a*717+.77*f)
   return [(u*(r+rr),v*(r+rr),hh) for rr,hh in [(-30,-8),(-14,h*.63),(0,h),(12,h*.761),(33,-7),(33,-19),(-30,-19)]]
  off=len(hills.V)
  for i in range(segments):hills.V.extend(point(i))
  for i in range(segments):
   for k in range(7):
    p=off+7*i;q=off+7*((i+1)%segments);k1=(k+1)%7
    hills.face((p+k,p+k1,q+k1,q+k),mountain,smooth=True)
 ob=hills.emit(c,'Watershed   /   3D ridge',old=D.objects['Mountain saddle · horizon'])
 ob.visible_diffuse=True;ob.visible_shadow=True
 ob['description']='Three closed layered ridges. Sky lives in the world.'

def limit(s):
 # The tangent sky projection approaches infinity directly above or below.
 # Clamp it both before evaluating tan() and before interpolation across an image.
 t=s.world.node_tree
 for node in list(t.nodes):
  sockets=[]
  if node.type=='MATH' and node.operation=='ARCSINE':sockets=[(node.inputs[0],-.976,.976)]
  if node.type=='COMBXYZ' and any(k.to_node.type=='TEX_IMAGE' for k in list(node.outputs[0].links)):sockets=[(node.inputs[i],0.,1.) for i in (0,1)]
  for i,(sock,lo,hi) in enumerate(sockets):
   if not sock.is_linked or sock.links[0].from_node.label=='Projection bounds':continue
   src=sock.links[0].from_socket
   cl=t.nodes.new('ShaderNodeClamp');cl.location=(node.location.x-159,node.location.y+(-1)**i*218)
   cl.inputs[1].default_value=lo;cl.inputs[2].default_value=hi
   cl.label='Projection bounds';t.links.new(src,cl.inputs[0]);t.links.new(cl.outputs[0],sock)
