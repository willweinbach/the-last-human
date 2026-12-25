from stage import *
from head import head
from collections import defaultdict
import bmesh
def faceset(name,spec):
 V,F,eye=head(name)
 m=spec[0]
 skull=mesh(name.upper()+'   /   Memory',V,F,m,smooth=True)
 skull.parent=root
 for side in [-1,1]:
  b.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=.119,location=(side*eye[0],eye[1],eye[2]))
  ball=b.context.object;ball.data.materials.append(spec[2]);ball.parent=root
 # use a real subdivision surface so the same mesh survives portrait and macro photography
 su=skull.modifiers.new('Surface','SUBSURF');su.levels=2;su.render_levels=2
 b.context.view_layer.objects.active=skull
 b.ops.object.modifier_apply(modifier=su.name)
 return skull
def setup(wh):
 global root,white,red,black,steel,body,s,back
 s=start('K E S T R E L   /   '+wh.upper(),int(os.environ.get('W',1200)),int(os.environ.get('SPP',12)))
 root=object3('Gimbal')
 white=lit('Silver',(.54,.57,.61),.98,.22,.05,.06)
 red=lit('Fibre   /   Live',(1,.002,.013),.12,.27,emit=4.7)
 black=lit('Carbon',(.012,.013,.021),.56,.39,.16,.16,.03)
 steel=lit('Gunmetal',(.08,.09,.115),.9,.27,.23,.12,.065)
 back=lit('Void',(.003,.004,.006),.56,.36,.12,.06)
 base={
 'ada':((.038,.034,.043),.64,.39,.14,.31,.12),
 'atlas':((.056,.06,.07),.8,.31,.16,.23,.14),
 'eve':((.21,.25,.31),.45,.41,.13,.16,.105)
 }
 body=lit('Portrait   /   '+wh,*base[wh])
 skull=faceset(wh,[body,black,red])
 camera(wh)
 lamp('Sky',(-1.9,-.42,3.2),(0,0,0),(.68,.79,1),120,1.5,2.2)
 lamp('Rim',(1.45,1.7,1.4),(0,0,0),(.7,.85,1),236,1.16,2.4,-.5)
 lamp('Edge',(-2.3,1.3,1.7),(0,0,0),(1,.97,.98),198,.22,2.1)
 lamp('Reflection',(1.8,-2.3,.7),(0,0,.1),(.8,.87,1),29,.3,1.3)
 lamp('Slash',(-1.1,-1,-1.9),(0,0,0),(1,.004,.014),34,2,.21)
 lamp('Scarlet',(1,.7,-1.6),(0,0,0),(1,.002,.021),129,2,.66)
 return skull
def camera(n):
 angles={'ada':(-.09,.13,-.7),'atlas':(.08,.0,-.46),'eve':(-.19,.16,-1.11)}
 p,r,a=angles[n]
 for f,d in [(1,-.25),(78,0),(145,.27)]:
  key(root,'rotation_euler',f,(p+.13*d,r+.23*d,a+d))
  cam((0,-14.6-.97*d,.28),(-1.87 if n!='atlas' else -2.27,0,-.33),58,frame=f)
exec(open('src/finish_heads.py').read())
exec(open('src/bodywork.py').read())
def special(n):
 # Let the final shot of Eve's face ask the last question. No type on it.
 if n=='eve':
  for f,angle,p,t,L in [
   (180,(-.22,.05,-.8),(.25,-6,.19),(-.06,-.47,.025),89),
   (216,(-.18,.035,-.64),(.15,-6.35,.17),(-.04,-.45,-.03),87),
   (295,(-.08,.025,-.22),(.05,-7.8,.14),(0,-.41,-.11),80)]:
   key(root,'rotation_euler',f,angle)
   cam(p,t,L,frame=f)
 else:
  for f,angle,p,t,L in [
   (180,(.08,-.02,-.9),(.1,-5.6,.6),(-.03,-.46,.15),92),
   (286,(-.10,.05,-.51),(.1,-6.6,.14),(-.07,-.53,-.08),85)]:
   key(root,'rotation_euler',f,angle);cam(p,t,L,frame=f)
 s.frame_end=295
def main(n):
 r=random.seed(26)
 skull=setup(n)
 alter(skull,n);pedestal(n)
 if n=='ada':crown(n)
 else:pieces(n)
 special(n)
 from materials import finish_faces,pack
 finish_faces();pack()
 if os.getenv('SAVE'):bake(n.capitalize()+'.blend')
 device()
 for f in [int(v) for v in os.getenv('LOOKS','78').split(',')]:
  render(f,'work/'+n+('' if f==78 else '-'+str(f))+'.png')
if __name__=='__main__':
 for n in sys.argv[1:]:main(n)
