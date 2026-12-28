"""Warm-side electrical drops, probes and rear bay identification."""
from finishes import *
def build(c):
 from cardcage import mark
 wt=col('17    Return aisle  ·  supplies and thermal probes',c)
 for side in sides:
  for j in range(4):
   y=-6.+1.184*(3+4*j);x=side*3.5285
   base=link(wt,('West' if side<0 else 'East')+'  /  Drop '+str(j+1),None,(x,y,0),-side*pi*.5)
   a=Batch();v=Batch();p=Batch()
   for k in sides:
    xx=k*.174
    for z0,z1 in ((1.171,1.383),(2.123,3.473)):
     a.cyl(xx,-.046,(z0+z1)*.5,.016,z1-z0,inox,'z',28)
     for z in [z0+.028,z1-.027]:a.cyl(xx,-.046,z,.022,.04,zn,'z',24,.002)
    for z in (2.479,3.277):
     a.box(xx,-.019,z,.108,.035,.028,cold)
     a.cyl(xx,-.046,z,.019,.025,iron,'z',20,.001)
     for sign in sides:a.screw(xx+sign*.041,-.037,z,.005,tin,black)
    a.plate(xx,-.061,1.232,.068,.071,.135,lap,.012,.0016)
   a.plate(0,-.061,1.766,.513,.118,.854,iron,.016,.004)
   a.plate(0,-.123,1.766,.502,.026,.838,wall,.012,.003)
   a.plate(0,-.137,1.801,.405,.008,.437,cold,.012,.002)
   a.plate(0,-.143,1.867,.342,.009,.233,black,.009,.0014)
   for i in sides:
    for k in sides:a.screw(.217*i,-.136,1.766+.378*k,.006,inox,black,phase=.31*i)
   for i in range(10):
    u=-.1395+i*.031
    v.box(u,-.154,1.888,.028,.021,.166,paint if i not in (3,7) else cold)
    open_contact=j+i==4
    v.plate(u,-.166,1.876,.021,.013,.063,iron,.004,.00091,4)
    v.box(u,-.173,1.876,.016,.002,.054,black)
    v.plate(u,-.176,1.88,.017,.017,.034,key,.003,.00085,3,'x',rot=Euler((-.442 if open_contact else .442,0,0)).to_matrix())
    z=1.892 if not open_contact else 1.866
    v.plate(u,-.188,z,.024,.021,.017,lap,.0038,.00114,4,'x')
    for r in range(3):v.cyl(u,-.1986,z+(r-1)*.00354,.0011,.0197,key,'x',10)
    v.box(u,-.165,1.944,.011,.0024,.006,coral if open_contact else olive_mark)
    v.cyl(u,-.166,1.929,.0055,.0024,inox,'y',20,.00051)
    v.box(u,-.1674,1.929,.008,.0007,.0015,iron,(0,.376-i*.208,0))
    v.box(u,-.16,1.779,.027,.016,.029,label)
    v.box(u,-.1682,1.768,.023,.00062,.0031,cyan if i<4 else amber if i<8 else red)
    mark(p,'%02d'%(i+1+j*10),u,-.168056,1.781,.0107,ink)
    mark(p,'C16' if i<8 else 'C20',u,-.16456,1.96,.0056,ink if i not in (3,7) else ivory)
   v.plate(0,-.153,1.673,.331,.015,.079,iron,.009,.001)
   v.plate(-.059,-.164,1.673,.189,.009,.057,smoke,.006)
   for j2 in range(3):
    v.cyl(.071+.029*j2,-.163,1.676,.009,.009,glints[1 if j2==j%3 else 4],'y',18,.001)
   for j2 in range(7):p.box(.011,-.153,1.411+j2*.02,.317,.027,.0039,lap,(.421,0,0))
   a.plate(.011,-.138,1.474,.349,.009,.16,black,.011,.0018,3,front=holes,uv=uvrect(.014,.09,.856,.699))
   a.plate(0,-.138,2.091,.321,.006,.068,label,.005,.001)
   for ix in sides:
    a.cyl(.216*ix,-.145,1.617,.012,.029,al,'y',22,.001)
    a.box(.216*ix,-.16,1.617,.019,.001,.0027,black,(0,.441*ix,0))
   code=('E' if side>0 else 'W')+'-%02d'%(j*6+1)
   lettering(wt,'PDU   /   '+code,(0,-.14115,2.091),.042,ink,1,width=.266,parent=base,spacing=1.151)
   lettering(wt,str(24+(side+j)%3)+'.'+str((7*j+side)%10)+' C',(-.059,-.16864,1.674),.035,glints[2],1,width=.151,parent=base)
   # A guarded batten under a steel lip covers the projecting terminations.
   a.plate(0,-.177,2.194,.494,.231,.044,iron,.011,.002,3,'z')
   a.plate(0,-.252,2.166,.413,.048,.024,head,.006,.002,3,'z')
   for sg in sides:
    a.plate(sg*.232,-.169,2.174,.023,.219,.074,cold,.009,.001,3,'x')
    a.screw(sg*.214,-.29,2.189,.005,al,black)
   tr=Vector(base.location);rot=axis(base.rotation_euler.z)
   lamp(wt,'PDU   /   '+code+'   /   bench light',tr+rot@Vector((0,-.249,2.15)),tr+rot@Vector((0,-.145,1.472)),2.21,(.892,.942,1),.392,.049,spread=119)
   a.emit(wt,'PDU   /   '+code+'   /   can and drops',parent=base)
   v.emit(wt,'PDU   /   '+code+'   /   protection',parent=base,bevel=.00049)
   p.emit(wt,'PDU   /   '+code+'   /   ventilation and legends',parent=base)
   # A shielded probe on a real saddle and a relaxed service loop.
   b1=Batch()
   b1.plate(-.39,-.021,1.672,.149,.047,.283,lap,.008,.001)
   b1.plate(-.39,-.057,1.674,.138,.027,.267,cold,.01,.001)
   for k in range(6):b1.box(-.39,-.073,1.577+.012*k,.101,.006,.004,iron)
   b1.plate(-.39,-.074,1.721,.109,.012,.099,black,.009,.001,3,front=holes)
   for x1,z1 in [(-.39,1.528),(-.221,1.341)]:b1.cyl(x1,-.043 if x1<-.3 else -.074,z1,.011,.031,tin,'z',18,.002)
   b1.emit(wt,'Thermistor   /   '+code,parent=base)
   path=bez((-.39,-.043,1.519),(-.39,-.135,1.198),(-.222,-.241,1.164),(-.221,-.074,1.331),47)
   loom(wt,'Temperature   /   '+code,[path],wire,.0048,parent=base)
olive_mark=mat('04  |  Reset indicator',(.109,.484,.23),.371,.031,.083,stock='pigment',span=.06)
