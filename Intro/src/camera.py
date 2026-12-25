col('07   /   Camera negative')
D=b.data.cameras.new('Kestrel Optics');cam=obj('A camera',D);s.camera=cam
D.clip_start=.025;D.clip_end=150
def shot(t,e,n,p,q,a,z,lens=33,tilt=0):
 s.timeline_markers.new(n,frame=1+int(t*24))
 for at,x,y in [(t,p,a),(e-1/24,q,z)]:
  v=(Vector(y)-Vector(x)).to_track_quat('-Z','Y').to_euler();v.z+=0
  from mathutils import Quaternion
  ang=(v.to_quaternion() @ Quaternion((0,0,1),tilt)).to_euler()
  key(cam,'location',at,x);key(cam,'rotation_euler',at,ang);key(D,'lens',at,lens)
shot(0,5,'01   /   Intrusion',(-.28,-4,.62),(.04,1,1.06),(.1,11,1.7),(.1,15,1.52),22)
shot(5,10,'02   /   Badge',(-.75,8,1.88),(.12,11.5,1.57),(.25,15.6,1.4),(.25,15.6,1.4),34)
shot(60,66,'11   /   Witness',(-.23,1,1.8),(-.5,4,1.38),(1.46,3,1.51),(1.45,6,1.51),32,-.09)
shot(66,72,'12   /   Two votes',(0,4.5,2.37),(.32,10,1.82),(0,14,1.05),(.04,15,1.45),25)
shot(84,90,'16   /   Last human',(0,-1,1.44),(0,-3,1.44),(0,15,1.44),(0,15,1.44),29)
shot(10,15.5,'03   /   Missing dispatch',(36,-5.8,5.2),(37,-3.2,4.5),(37.6,.3,.13),(38.18,.4,.08),37)
shot(15.5,21,'04   /   Withheld',(39,-2.85,1.84),(40,-2.03,1.36),(38.85,0,.45),(39.23,0,.43),39)
for x,t,e,n in [(80,21,32,'Ada'),(120,32,42.5,'Atlas'),(160,42.5,53,'Eve')]:
 shot(t,e,n,(x-1.95,-4.28,.57),(x-.28,-3.76,-.18),(x-1.33,0,0),(x-1.21,0,0),28)
shot(53,60,'10   /   Transmission',(199.52,-5,0),(199.7,3.5,.03),(199.6,13,0),(199.75,14,0),25,.2)
shot(72,79,'14   /   Emergency power',(238.9,-2,.48),(239.44,-1.57,.22),(239.5,-.12,.01),(239.66,-.19,0),36,-.08)
shot(79,84,'15   /   Direct to operator',(159.28,-3.4,0),(159.1,-4,0),(158.94,0,0),(158.74,0,0),28)
