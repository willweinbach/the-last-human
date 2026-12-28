"""Collect the four existing drawing cells for every low-face mesh on the ledger."""
from pathlib import Path
import csv,re,json
from PIL import Image,ImageDraw,ImageFont
from collections import defaultdict,Counter
root=Path(__file__).resolve().parents[1];a=root/'01 Audit';d=a/'Delivery'
rows=[v for v in csv.DictReader(open(a/'Delivery objects.csv')) if v['Type']=='MESH' and 'simple form' in v['Findings']]
ids={i['Assembled ID']:i for i in csv.DictReader(open(d/'Crosswalk.csv'))}
atlas=list(csv.DictReader(open(a/'Release'/'Orbit.csv')))
group=defaultdict(list)
m=ImageFont.truetype(str(root/'Media/Mill/ibm-plex-mono-500.ttf'),13)
title=ImageFont.truetype(str(root/'Media/Mill/barlow-condensed-600.ttf'),18)
cells=[];pages=[]
for n,v in enumerate(rows):
 ind=ids[v['Object']]
 old=atlas[int(ind['Orbit row'])-2];assert old['Object ID']==ind['Standalone ID']
 j=n%10
 if not j:
  sheet=Image.new('RGB',(1030,min(len(rows)-n,10)*118+42),'#16191d');pages.append(sheet)
  dr=ImageDraw.Draw(sheet)
  dr.text((14,12),'KESTREL  07    /    ASSEMBLY ELEMENTS     '+str(len(pages)).zfill(2),font=m,fill='#efad78')
  for col,view in enumerate(('Plan','Return','Face','Underside')):dr.text((570+col*112,12),view.upper(),font=m,fill='#e2dcd8')
 y=38+j*118
 label=' '.join(v['Object'].replace('⚙','').split())
 dr.text((14,y+15),str(n+1).zfill(2)+'   '+label,font=title,fill='white')
 dr.text((14,y+47),ind['Stage']+'    '+v['Type']+'    '+str(v['Faces'])+' faces    '+v['Primary collection'][:29],font=m,fill='#ced0d3')
 dims=' x '.join(f"{float(v[k])*1000:,.2f}" for k in ('Width','Depth','Height'))
 dr.text((14,y+74),dims+' mm',font=m,fill='#a0a6a9')
 dr.line((14,y+113,552,y+113),fill='#34383e')
 x0=(int(old['Column'])-1)*112;y0=(int(old['Row'])-1)*112
 for k,view in enumerate(('Plan','Return','Face','Underside')):
  group[old[view+' drawing']].append((len(pages)-1,x0,y0,570+k*112,y))
for key,items in group.items():
 with Image.open((a/'Release'/key).resolve()) as im:
  for pg,x,y,dx,dy in items:pages[pg].paste(im.crop((x,y,x+112,y+112)),(dx,dy))
for i,p in enumerate(pages,1):p.save(d/('Elements %02d.png'%i))
print(len(rows),Counter(v['Type'] for v in rows),len(group),'sheets sampled')

