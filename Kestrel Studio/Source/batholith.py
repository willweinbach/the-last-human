"""A fictionalized section through the Liberty Bell massif, fitted to Kestrel's drainage apron.
Based on USGS The National Map 3DEP bare-earth samples. See ../Media/Survey.
"""
import numpy as np
from pathlib import Path
from functools import lru_cache
from headwall import ramp,octaves
@lru_cache(None)
def base(name):
 return np.load(Path(__file__).resolve().parents[1]/'Media'/'Survey'/(name+'.npy'),allow_pickle=False)
def sample(name,x,y,m):
 a=base(name)
 N=len(a)
 u=np.clip((N-1)/2+x/m,0.,N-1.001)
 v=np.clip((N-1)/2+y/m,0.,N-1.001)
 i=u.astype('i');j=v.astype('i')
 f=u-i;g=v-j
 return ((1.-f)*a[j,i]+f*a[j,i+1])*(1.-g)+((1.-f)*a[j+1,i]+f*a[j+1,i+1])*g
def survey(x,y,z,w):
 # Survey x is easting, survey y is northing. The site's north wall faces the real east face.
 u=1227.-y/.472
 v=828.+x/.424
 # Blend the two finer source grids into a lower-density reach of the Methow basin.
 # Both correspondences are meter-calibrated, even in oblique ground cuts.
 eu=(u-1226.9)*.999853;ev=(v-828.34)*.999853
 assert abs(eu).max()<6902. and abs(ev).max()<6902.
 low=sample('MethowBasin',eu,ev,16.)
 vertical=sample('WashingtonPass',u,v,5.2)
 edge=ramp((3310.-np.maximum(abs(u),abs(v)))/527.)
 height=vertical*edge+low*(1.-edge)
 # East offsets with a Mercator scale factor at the two mean latitudes.
 uu=(u+106.86)*.999921;vv=(v-446.39)*.999921
 bell=sample('BellTower',uu,vv,1.5)
 s=ramp((1047.-np.maximum(abs(uu),abs(vv)))/191.)
 height=height*(1.-s)+s*bell
 # Grade the hanging valley to a small forest footprint whilst retaining all the upper rock.
 baselevel=1547.-.119*np.clip(v-828.,-2119.,2146.)+.045*np.clip(u-1227.,-2012.,2119.)
 h=.397*(height-baselevel)
 rise=18.+.5*(h+np.hypot(h,34.))+.021*np.hypot(x,y)
 rise=np.minimum(435.,rise)+78.*np.tanh(np.maximum(0.,rise-435.)/78.)
 # Continue the basin out to the boundary. Preserve distant valley variation above site datum.
 distance=np.hypot(x,y);reach=ramp((distance-990.)/840.)
 distant=.392*(height-1040.)
 elevated=32.+.5*(distant+np.hypot(distant,64.))
 rise=(rise*(1-reach)+reach*elevated)*(1.-.207*ramp((distance-1990.)/421.))
 fine=octaves(61788)
 a=fine(.0461*x,.0367*y,1);b=fine(.084*x,.041*y,2)
 minor=fine(.177*x,.193*y,4);crust=fine(.336*x,.281*y,8)
 weather=3.327*a+2.493*(.339-abs(b))+.711*minor+.39*crust
 surface=rise+weather*(.634+.512*ramp(h/185.))
 return drainage(x,y,z+(surface-z)*w)


@lru_cache(None)
def datum():
 # The bent road is monotone along its longitudinal baseline even around the hairpins.
 from alignment import axis,dist
 x,y,a,b=np.array([axis(t) for t in np.linspace(267.31,620.,3529)]).T
 along=dist(x,y);assert np.all(np.diff(along)>0)
 return along,x,y
def drainage(x,y,h):
 # Soften the grade of the outer pass without losing the measured crags.
 # The old section could rise over 200 m in under 90 m on BOTH sides of the valley.
 # Keep the detailed foreground, side slopes at the main saddle and the road cut.
 from alignment import dist,dx,dy
 t=dist(x,y)
 select=(t>116)&(h>14)
 if not np.any(select):return h
 a,b,c=datum();d=t[select]
 xx=np.interp(d,a,b);yy=np.interp(d,a,c)
 s=(x[select]-xx)*dy-(y[select]-yy)*dx
 v=np.abs(s);upper=h[select]
 r=octaves(4453813)
 bend=r(.00413*xx,.00497*yy,16);rib=r(x[select]*.00896,y[select]*.00467,9)
 f=ramp((d-114)/298)*ramp((v-42.)/58.)*ramp((upper-14.)/29.)
 slope=.734+.206*bend+.074*rib+np.sign(s)*(.133+.149*bend)
 flag=23.+np.maximum(v-26.72,0.)*slope
 drop=upper-flag
 # Keep the clefts and breaks even on the lowered side. Blend over the full runout.
 channel=.5*(drop+np.hypot(drop,15.))
 h=h.copy();h[select]=upper-.839*channel*f
 return h

