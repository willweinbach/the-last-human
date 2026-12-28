"""A second sealed lens below the shelf overhang. Bank coordinates in metres."""
from devicefit import *
def build(s,reg,lights,batches,C):
 root=next(o for o in s.objects if o.name.startswith('Left luggage   /   10 columns'))
 c=root.users_collection[0]
 u=.2465
 a=Batch();q=Batch()
 # Shelf underside at 305 mm, front face at 11 mm. Stretcher screw bosses
 # are deliberately inset from the two side slides at ±214 mm.
 a.plate(u,.029,.3026,.384,.031,.0057,iron,.006,.00081,5,'z')
 a.plate(u,.029,.2992,.334,.024,.0041,tin,.005,.0008,4,'z')
 a.plate(u,.027,.2968,.309,.014,.0041,live,.004,.00066,4,'z')
 a.plate(u,.0183,.2953,.316,.0034,.0091,al,.0011,.00033,3,'z')
 for sign in sides:
  q.cyl(u+sign*.179,.029,.2985,.0066,.0029,tin,n=22,ch=.00037)
  q.cyl(u+sign*.179,.029,.29699,.00293,.00024,black,n=6,phase=sign*1.2)
 for i in range(24):a.box(u+.01265*(i-11.5),.033,.2956,.00069,.0056,.00196,ivory)
 plates(c,root,'Cabinet 06',[('Sealed shelf light',a,.00016),('Insert bolts',q,0)])
 practical(c,root,'Cabinet 06   /   angled lens',(u,.0284,.2896),(u,.0683,.227),.062,(1.,.837,.634),.299,.0105,133)

