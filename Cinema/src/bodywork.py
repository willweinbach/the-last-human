def crown(n):
 copper=lit('Medical copper',(.58,.165,.038),.91,.248,.22,.07,.073)
 for side in [-1,1]:
  for rad,x,m in [(.292,.665,back),(.261,.71,steel),(.242,.753,copper),(.217,.77,black),(.155,.788,steel),(.146,.797,back),(.078,.808,copper),(.055,.815,red)]:
   o=cyl_mesh('Transducer',0,0,0,rad,rad,.052,m,root);o.location=(x*side,.07,-.196);o.rotation_euler=(0,side*pi/2,0)
  for group in range(4):
   bundle=[]
   for i in range([124,57,8,32][group]):
    u=random.random();v=random.random();off=v*.45
    # A headset's conductors emerge from each transducer, bending around the back
    # of the skull. No free ends. A small number run across the crown.
    path=[]
    for t in np.linspace(0,1,85):
     x=side*(.674+.083*v+.15*sin(t*5+u*.44)*min(3*t,1))
     y=.089+(.71+.88*v)*sin(t*2.3)+t*.6
     z=-.18+(.9+.6*u)*sin(t*4.5)-t*1.49
     path.append((x,y,z))
    bundle.append(path)
   ob=curve('Loom',bundle,[black,copper,red,steel][group],[.023,.012,.005,.018][group],root,1)
   for f,q in [(1,-.09),(82,0),(145,.1)]:
    key(ob,'rotation_euler',f,(q,0,0))
 # slender arcs crossing like a field around a ferrite core
 for group in range(3):
  bundle=[]
  for i in range([74,49,5][group]):
   u=random.random();v=random.random()
   path=[]
   for t in np.linspace(0,1,78):
    a=t*pi
    x=(.697+.036*v)*cos(a)
    y=.085+(.26*u-.2)*sin(a)
    z=-.196+(1.232+.13*v)*sin(a)**.73
    path.append((x,y,z))
   bundle.append(path)
  curve('Band',bundle,[black,copper,steel][group],[.022,.011,.004][group],root,1)
 for group in range(3):
  paths=[]
  for i in range([15,7,1][group]):
   r=1.32+.12*random.random()
   paths.append([(r*cos(u),.73+(i%3)*.012,.015+r*sin(u)) for u in np.linspace(0,pi*2,210)])
  ob=curve('Induction',paths,[copper,black,red][group],[.006,.021,.004][group],root,1)
  key(ob,'rotation_euler',1,(.10,.12,.0));key(ob,'rotation_euler',145,(-.07,.1,.45))
