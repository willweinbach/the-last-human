"""A continuous landform from the edge of the survey to the headwall, without skydomes."""
from weatherkit import *
from mathutils.noise import noise as N
from groves import Skin
def surfacing():
 stone=mat('13  |  Cascades   •   wet andesite',(.046,.054,.056),.706,.011,.032)
 import crag
 return crag.finish(stone)
def ridges(c,rim):
 from landscape import smooth,inverse,surface,grade
 wall=surfacing()
 # Radial extension from the real survey lip. Heights at the lip match all survey vertices.
 # Every subsequent layer varies in both horizontal coordinates. No fixed vertical facets.
 s['north_pass']=True
 a=Batch();count=len(rim);rings=517;weights=[]
 for i in range(rings+1):
  u=i/144.
  d=238.*u**1.287 if i<=144 else 238.+498.*((i-144)/192.)**1.233
  if i>336:d=736.+1472.*((i-336.)/181.)**1.146
  for j,(x,y,h) in enumerate(rim):
   r=sqrt(x*x+y*y);X=x*(1+d/r);Y=y*(1+d/r)
   q=Vector((X*.0131,Y*.0131,.1831));w=Vector((X*.0131,Y*.0121,.776))
   h1=N(q*1.348);h2=N(w*1.518+Vector((4.,1.31,.997)))
   # Accumulated volcanic ridges interrupted by steep drainages.
   fold=d+19.1*N(q*.571)+5.8*h2
   base=12.+.151*d+7.7*sin(.056*fold)+4.211*cos(.092*fold+2.8)
   rock=11.9*(1.-abs(N(q+Vector((2.,-3.,h1*.21))))) +9.161*h2
   etch=6.17*(.49-abs(N(w*2.796)))+3.19*N(q*5.961)+1.47*N(q*11.81)+.816*N(q*23.88)+.246*N(q*41.538)
   g=base+rock+etch+9.446*h1+6.*N(w*.712)
   if 205.<d<739.:
    # A second, continuous mountain system. Larger folded rock beds are split
    # first by ice-carved valleys, then finer fans, stepped scree and gullies.
    b1=Vector((X*.00348,Y*.00392,.318))
    bx=N(b1*.512);by=N(b1*.69+Vector((.018,3.71,0)))
    b1+=Vector((.423*bx,.394*by,.13*h1))
    band=sin(d*.01834+bx*1.693+1.2375)
    fold0=1.-abs(N(b1*.911))
    fold1=(1.-abs(N(b1*2.636)))*fold0
    fold2=(.38-abs(N(b1*5.153)))*fold1
    height=(29.4+.073*d+81.7*fold0**2+34.*fold1+33.*fold2+32.3*band
          +22.1*bx+17.3*by+12.7*h2+11.8*h1+etch*1.684)
    ramp=smooth((d-205.)/161.)
    # Glacial cross joints follow a common strike, with narrow re-entrant screes.
    b2=Vector((.01134*X+.0138*Y,.0045*Y-.0037*X,.713+.121*by))
    valleys=abs(N(b2+Vector((bx*.476,.14*h1,0))))
    windows=N(b1*2.1+Vector((1.093,3.15,.012)))
    crest=(1-valleys)**3*(1.-abs(N(b2*2.12)))
    ridge=smooth((windows+.374)/.802)*smooth((d-260.)/271.)
    strata=11.04*(1-abs(N(w*2.718)))+5.612*N(w*5.799)
    tooth=38.2*crest*ridge+strata*(.748+.699*crest)
    height=height*(.906+.084*windows)+tooth
    g=g*(1-ramp)+(max(19.,height)+37.*smooth((d-418.)/281.))*ramp
   mix=smooth(d/54.)
   z=h*(1.-mix)+g*mix
   contour=1.
   # End the access corridor in a natural notch, continuous with the surveyed ground.
   if Y< -169. and X<98.:
    t,v=inverse(X,Y)
    high=smooth((d-211.)/267.)
    if abs(v)<107.+259.*high:
     bed=grade(t)-.18
     # Lift the shoulders out of the cutting beyond the surveyed lip, on a changing pitch.
     apron=7.291+6.49*smooth((d-756)/319.)+smooth(d/176.)*2.871+high*6.707+smooth((d-173.)/131.)*(1.81+1.73*sin(.083*t))
     bank=smooth((abs(v)-apron)/(13.53+1.631*sin(t*.17)+4.752*smooth(d/86.)))
     cut=bed+bank*(12.135+3.791*h1+2.1*h2+etch*.432+.933*sin(t*.181)+high*(6.77+7.4*h1+etch*1.431))
     roll=smooth((abs(v)-24.-high*9.6-10.*smooth((d-766)/329.))/(49.+8.5*h2+216.*high))
     transition=smooth(d/9.1)
     if d<9.1:cut=surface(X,Y)*(1-transition)+cut*transition
     # Match the surveyed rim exactly. At the far boundary the carriageway
     # and shoulder are cut flush with the profile of the scene.
     fade=smooth(d/4.1)
     z=cut*(1.-roll)+(z*fade+h*(1.-fade))*roll if d>.00001 else h
     contour=roll
   # Keep the pavement corridor exact while distributing runnels in adjacent talus.
   if contour>.001 and d>3.:
    pitch=.113*X+.157*Y+.68*z+1.02*h1
    joint=(abs(sin(pitch*.537))**.718-.578)*1.433
    gulley=1.-abs(N(Vector((X*.031,Y*.019,.108+.218*h2))))
    z+=smooth(d/43.)*contour*(joint-4.69*gulley**7+2.19*N(w*4.327))
   a.V.append((X,Y,z))
   weights.append(smooth((d-71.)/192.)*contour)
 import incision,headwall
 incision.basin(a,count,rings)
 d=headwall.bake(a,weights,count,rings,D.objects['Mountain saddle · horizon'],wall,c)
 d.visible_diffuse=True;d.visible_shadow=True;d['description']='Continuous 2,208 m watershed extension registered to all four sides of the terrestrial survey.'
 # The same finite cloud volume covers near and far geometry. Attenuation accumulates with distance.
 fog=D.objects['Marine layer · fog']
 fog.scale=(24.722,34.522,16.131)
 points=np.asarray([v.co for v in fog.data.vertices]);mn=points.min(0);mid=.5*(mn+points.max(0))
 fog.location=(-mid[0]*fog.scale.x,-24.6-mid[1]*fog.scale.y,-16.36-mn[2]*fog.scale.z)
 dens=next(k for k in W('Suspended water').node_tree.nodes if k.type=='VOLUME_SCATTER').inputs['Density']
 dens.default_value=.00224

