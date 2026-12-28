"""Soft goods at intake. Two insulated layers folded through 180 degrees.
Coordinates follow the original shelf and its three hard clearance planes."""
from devicefit import *
from seam import tube
import bmesh
from relief import points
weave=mat('25  |  Vest   •   storm blue',(.043,.058,.072),.756,.013,.026,stock='repairCloth',span=.091,bump=.000131,amp=.338,fine=True)
chalk=mat('25  |  Vest   •   care label',(.563,.553,.492),.714,.018,.018,stock='repairCloth',span=.062,bump=.000074,amp=.174,fine=True)
web=mat('25  |  Vest   •   yellow binding',(.528,.336,.029),.606,.024,.045,stock='clothTape',span=.057,bump=.000137,amp=.492,fine=True)
flax=mat('25  |  Vest   •   button thread',(.335,.321,.293),.683,.018,.0,stock='clothTape',span=.036,bump=.000013,amp=.159,fine=True)
stp=mat('25  |  Vest   •   return tape',(.454,.501,.508),.453,.286,.101,stock='clothTape',span=.023,bump=.000132,amp=.423,fine=True)
shell=mat('25  |  Vest   •   shell fabric',(.094,.119,.142),.631,.022,.062,stock='repairCloth',span=.133,bump=.000123,amp=.349,polish=.158,fine=True)
def prepare():
 t=shell.node_tree;bs=bsdf(shell)
 im=D.images.load(str(home/'Media/Facility/thermalVest.png'),check_existing=True)
 im.colorspace_settings.name='sRGB'
 tex=t.nodes.new('ShaderNodeTexImage');tex.image=im;tex.label='Shell   •   project scan';tex.location=(-688,853);tex.interpolation='Cubic'
 mix=t.nodes.new('ShaderNodeMixRGB');mix.location=(-382,792);mix.inputs[0].default_value=.611
 inp=bs.inputs['Base Color'];t.links.new(inp.links[0].from_socket,mix.inputs[1]);t.links.new(tex.outputs['Color'],mix.inputs[2]);t.links.new(mix.outputs[0],inp)
 for m in (weave,web,flax,stp,shell):
  p=bsdf(m);p.inputs['Sheen Weight'].default_value=.224;p.inputs['Sheen Roughness'].default_value=.593
def fabric(f,x,t,v):
 # x [-1,1] along the garment. t [0,1] runs over both faces and the fold.
 # v [0,1] traverses the padded lining. At v=1 we reach the outer shell.
 lip=abs(x);roundoff=lip**16;phi=2.492+1.852*f
 X=x*(.1683-.0058*f)+.0036*sin(phi+12*t+3*x)+.0034*sin(5.72*t+phi)+.0059*f
 X+=.00093*sin(16.8*t+1.57*f)+.0021*x*sin(18.49*t-7.7*x+phi)
 bend=.0018*math.sin(17*x+phi)+.00338*math.cos(x*6.71+phi)+.0012*math.sin(x*38.2+phi)
 center=.1061+.009*f+roundoff*.0159+.00531*x*(1-1.81*f)+bend
 ratio=.183+.817*v
 end=.349-.00931*f+.00369*x-.006*sin(5.3*x+phi)-.0151*roundoff
 if t<=.394:
  d=(.394-t)/.394;Y=center+(end-.0035-center)*d;z=.5*(1-ratio)
 elif t>=.606:
  d=(t-.606)/.394;Y=center+(end-.019*f-center)*d;z=.5*(1+ratio)
 else:
  theta=((t-.394)/.212-.5)*pi
  Y=center-(.0371+.0067*f)*ratio*cos(theta);z=.5+(.5*ratio)*sin(theta)
 # Tension across the padded bend. The zip and binding restrain the crown.
 # A few V-shaped darts run from the seam into the gathered face.
 cinch=math.exp(-((abs(x)-(.599-.033*f))/.103)**8)
 if f:cinch+=1.887*math.exp(-(x/.074)**8)
 dt=t-.5
 g=exp(-(dt/.132)**4)*min(1.,max(0.,(.961-lip)*6.3))
 tuck=.00534*cinch+.00331*sin(9.8*x-17.33*t+2.1*f)+.00121*sin(21*x+8.2*t+.69*f)
 tuck+=.00437*exp(-(((x+.395-.84*dt+.24*(1-f))/.064)**2+((t-.472)/.093)**2))
 tuck+=.00519*exp(-(((x-.762-.992*dt)/.061)**2+((t-.534)/.083)**2))
 tuck+=.00361*exp(-(((x-.372+1.369*dt)/.058)**2+((t-.45-.112*(1-f))/.079)**2))
 tuck+=.00264*exp(-(((x+.807-1.43*dt)/.052)**2+((t-.46)/.062)**2))
 relax=.00212*sin(27.39*x+33.7*t+sin(11*x+phi))+.00117*cos(44.81*x-17.22*t+phi+sin(15*t))
 Y+=(tuck+relax+.00121*sin(91*t+7.6*x+phi))*g*ratio
 X+=.0015*g*ratio*sin(43.7*t+10.3*x+phi)
 # Small asymmetry where the two lower faces fan out around the turn.
 z+=.0467*g*ratio*(.74*sin(6.81*x+31.116*t+phi)+.26*sin(25*x-phi))*sin(pi*z)
 toe=max(0.,1.-(1.-t)/.058,1.-t/.051)
 quad=cos(122.76*Y+3.81*x+phi)
 # One continuous deformation field at the compressed contact between both layers.
 meet=.19631+.00281*sin(28.*Y+8.74*X)+.00331*cos(X*55.+Y*17.133)+.00071*sin(Y*147+X*38)
 ceiling=.28461+.00574*sin(X*61.7+Y*21.7)+.00397*cos(46.1*Y-X*22.)+.00251*sin(174*X+1.39*sin(71*Y))+.00097*quad
 floor=.1215002
 lo,hi=(meet+.000094,ceiling) if f else (floor,meet)
 inset=.00967*roundoff+.0053*toe*toe+.00254*cinch
 z=(.5+(z-.5)*(1.-inset*2/(hi-lo)))
 Z=lo+z*(hi-lo)
 # Interior gap goes from 8 to 17 mm, with seam draw at either selvedge.
 Z+=.0034*(1.-v)*(sin(10.2*x+31*Y+f)+.51*cos(21.*x-53.*Y))
 return Vector((X,Y,Z))
def surf(f,x,t,offset):
 p=fabric(f,x,t,1.)
 if not offset:return p
 n=(fabric(f,x+.0002,t,1.)-fabric(f,x-.0002,t,1.)).cross(fabric(f,x,t+.0001,1.)-fabric(f,x,t-.0001,1.)).normalized()
 return p+n*offset
def bind(a,n,l,fn,m,under=None,uv=False):
 # Closed loft from lining to shell. A single sewn surface around the cut edges.
 start=len(a.V);layer=(n+1)*(l+1)
 def at(i,j,z):return start+i+(n+1)*j+z*layer
 for v in range(2):
  for j in range(l+1):
   for i in range(n+1):a.V.append(tuple(fn(i/n,j/l,v)))
  for j in range(l):
   for i in range(n):
    face=(at(i,j,v),at(i+1,j,v),at(i+1,j+1,v),at(i,j+1,v))
    coords=[(.5+(i+dx-n*.5)/n*.939,.025+.95*(j+dy)/l) for dx,dy in ((0,0),(1,0),(1,1),(0,1))] if uv and v else None
    a.face(face if v else tuple(reversed(face)),m if v else under or m,coords,smooth=True)
 edges=[at(i,0,0) for i in range(n)]+[at(n,j,0) for j in range(l)]+[at(i,l,0) for i in range(n,0,-1)]+[at(0,j,0) for j in range(l,0,-1)]
 for j,pt in enumerate(edges):
  q=edges[(j+1)%len(edges)];a.face((pt,q,q+layer,pt+layer),under or m,smooth=True)
def make(c,root,base,d):
 prepare()
 # Retire the original three stacking volumes and both printed panels in this bay only.
 p=points(d)
 sel=(p[:,0]>10.816)&(p[:,0]<11.113)&(p[:,2]>.1218)&(p[:,2]<.303)&(p[:,1]<-18.738)&(p[:,1]>-19.149)
 print('Vest surfaces',int(sel.sum()),flush=True)
 assert 150<=sel.sum()<660
 bm=bmesh.new();bm.from_mesh(d);bm.verts.ensure_lookup_table()
 verts={bm.verts[int(i)] for i in np.nonzero(sel)[0]}
 assert all(z in verts for v in verts for e in v.link_edges for z in e.verts)
 bmesh.ops.delete(bm,geom=list(verts),context='VERTS');bm.to_mesh(d);bm.free();d.update()
 pivot=link(c,'Uniform   /   folded at intake',None,(base-.023,0.,0.),0,root)
 a=Batch();t=Batch();zipt=Batch();k=Batch()
 for f in range(2):
  bind(a,84,160,lambda x,t,v:fabric(f,x*2.-1.,t,v),shell if f else weave,weave,bool(f))
  # Binding covers the front edge and crosses the back. No straight decal planes.
  for sg in sides:
   x0=(.599-.033*f)*sg
   for w,off,m in [(.171,.00123,web if f else shell),(.088,.00186,stp if f else key)]:
    bind(a,9,135,lambda x,y,v:surf(f,x0+(x-.5)*w,.034+.924*y,off-(1.-v)*(.00091 if off>.0015 else .00156)),m)
   for j in range(71):
    t0=.34+j*.00509
    for l in sides:
     x=x0+l*.0667
     path=[surf(f,x+.0009*u,t0+.00054*u,.00124-.00047*((u-3)/3)**6) for u in range(7)]
     tube(t,path,.000241,flax if f else ink,6)
  # A rope piping follows the folded selvedge on the two faces.
  for q in (-.975,.968):
   tube(t,[surf(f,q,.007+.984*i/141.,.00049) for i in range(142)],.00131,weave,9)
 # Replace the photo zip with an articulated slider and two staggered rows of teeth.
 bind(a,8,169,lambda x,y,v:surf(1,(x-.5)*.114,.041+.932*y,.00152-(1-v)*.00198),weave)
 for sg in sides:
  tube(t,[surf(1,sg*.019,.046+.921*i/151,.00173) for i in range(152)],.00093,key,9)
  for j in range(124):
   t0=.080+.00691*j+.00173*sg;xx=.011*sg
   pt=surf(1,xx,t0,.00289)
   X=(surf(1,xx+.001,t0,0)-surf(1,xx-.001,t0,0)).normalized()
   Y=(surf(1,xx,t0+.001,0)-surf(1,xx,t0-.001,0)).normalized()
   Z=X.cross(Y).normalized();rot=Matrix((X,Z.cross(X),Z)).transposed()
   zipt.plate(*pt,.0031,.00186,.00142,iron,.00044,.00024,3,'z',rot=rot)
 # Small woven size tag and the folded tab over the zipper.
 bind(a,9,18,lambda x,y,v:surf(1,.169+x*.267,.469+.059*y,-.00047+.00156*v),chalk)
 # Double lock stitches through both short selvedges and the long edges of the care label.
 for edge in sides:
  for j in range(15):
   u=.1791+j*.0164;w=.4985+.0266*edge
   tube(t,[surf(1,u+.0124*i/6.,w+.00038*(i/6.),.00115-.00041*((i-3)/3)**6) for i in range(7)],.000197,flax,6)
  for j in range(14):
   u=.3025+.1241*edge;w=.4721+j*.00381
   tube(t,[surf(1,u+.0006*(i/6.),w+.0027*i/6.,.00115-.00041*((i-3)/3)**6) for i in range(7)],.000197,flax,6)
 # Pull at the end of the closed zip. Stamp is articulated on a wire stirrup.
 q=surf(1,0,.852,.0047);U=(surf(1,0,.858,0)-surf(1,0,.846,0)).normalized()
 X=(surf(1,.03,.852,0)-surf(1,-.03,.852,0)).normalized();N=X.cross(U).normalized()
 mat0=Matrix((X,N.cross(X),N)).transposed()
 zipt.plate(*q,.015,.022,.0057,iron,.004,.0013,6,'z',rot=mat0)
 for sg in sides:zipt.rod(q+X*.0034*sg,q+X*.0034*sg+N*.0071,.00141,nick,16,.0004)
 zipt.rod(q-X*.0047+N*.007,q+X*.0047+N*.007,.0016,nick,16,.0006)
 q1=q-U*.0217+N*.0042
 zipt.plate(*q1,.011,.026,.0021,iron,.003,.00082,6,'z',rot=mat0)
 for sg in sides:zipt.rod(q+N*.007+X*.0024*sg,q1+U*.009+X*.003*sg,.00134,iron,16)
 for j in range(5):zipt.rod(q1-U*(.004+j*.0016)+N*.0011-X*.004,q1-U*(.004+j*.0016)+N*.0011+X*.004,.00039,lap,10)
 mark(k,'M   /   38',0,0,.00261,.00426,ink)
 mark(k,'FIELD ISSUE',0,0,-.0052,.00221,ink)
 k.V=[tuple(surf(1,.302+x/.163,.5+z/.651,.00128-y)) for x,y,z in k.V]
 plates(c,pivot,'Held for collection',[('Folded vest and compressed underlayer',a,0),('Double stitch',t,0),('Slider teeth',zipt,0),('Garment label',k,0)])
