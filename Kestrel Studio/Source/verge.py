"""Apron edge and retaining stone. Dimensions register with the original camera pavement."""
from weatherkit import *
def finish(c):
 from landscape import NORTH,place,S,C
 from parts import locate
 obj=D.objects['Apron · painted lanes and drainage · asphalt']
 bounds=(-34.626,37.97,-41.356,48.116+NORTH)
 x0,x1,y0,y1=bounds
 for v in obj.data.vertices:
  x,y,z=v.co;v.co=(x0 if x<0 else x1,y0 if y<0 else y1,z)
 obj.data.update()
 import knuckle
 knuckle.trim()
 # Eliminate two obsolete spans beyond the new west enclosure. Retain the fence run to the mast.
 for m in s.objects:
  if m.type=='MESH' and m.name.startswith('Switchyard · perimeter fence'):
   def trim(p,d,q):
    if p[0]<-34.142:return True
    if p[0]<-34.027 and p[2]>.119:return True
    return False
   locate(m,trim)
 a=Batch();b=Batch()
 # Tension bar tying the trimmed wire to a post and the edge return.
 a.plate(-33.88655,-1.649,1.276,.014,.009,2.311,metal,.00191,.00071,3)
 for k in range(7):
  h=.231+.343*k
  a.plate(-33.929,-1.648,h,.111,.023,.026,zinc,.003,.0011,3)
  a.screw(-33.88655,-1.659,h,.008,tin,iron,phase=k*.794,washer=True)
 a.rod((-33.974,-1.57,2.02),(-31.256,-1.57,2.02),.028,zinc,16)
 a.rod((-33.974,-1.56,.241),(-31.256,-1.56,2.019),.008,metal,12)
 # Separate dimensions for the cast stone and the tarred expansion joints.
 curb=mat('13  |  Granite   •   sawn and damp',(.166,.159,.144),.538,.008,.196,stock='pebble',span=.526,bump=.0011,amp=.537,variation=.19,polish=.128,fine=True)
 tar=mat('13  |  Hot pitch   •   apron joints',(.019,.018,.016),.627,.018,.182,stock='groundSlate',span=.165,bump=.00031,amp=.414)
 def curbRun(x,y,ang,span):
  rot=axis(ang);r=Vector((x,y,0))
  n=round(span/1.671);step=span/n
  for k in range(n):
   p=r+rot@Vector(((k+.5)*step,0,0))
   b.plate(p.x,p.y,-.061,step-.0078,.144,.238,curb,.011,.0043,3,'z',rot=rot)
   p=r+rot@Vector((k*step,0,0))
   if k:b.box(p.x,p.y,-.049,.008,.138,.203,tar,(0,0,ang))
 for x in [x0-.071,x1+.071]:curbRun(x,y0-.143,pi*.5,y1-y0+.286)
 curbRun(x0,y1+.071,0,x1-x0)
 cut=[place((41.356-9.37+S*u)/C,u)[0] for u in [-6.089,6.089]]
 curbRun(x0,y0-.071,0,cut[0]-x0-.082)
 curbRun(cut[1]+.082,y0-.071,0,x1-cut[1]-.082)
 b.emit(c,'Apron   /   jointed kerb and pitch')
 a.emit(c,'Apron   /   west connection to security barrier',bevel=.00093)

