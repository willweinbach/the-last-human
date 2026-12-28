"""Unaltered image proofs. Layout only. Call with directory, columns, desired width and optional filename stems."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys,math,json
home=Path(__file__).resolve().parents[1]
def font(size,style='Arial'):
 return ImageFont.truetype('/System/Library/Fonts/Supplemental/'+style+'.ttf',size)
def proof(paths,out,n=3,w=440,h=None):
 h=h or round(w*9/16); p=7
 hd=round(max(18,w*.046));face=font(round(hd*.65))
 img=Image.new('RGB',((w+p)*n+p,(h+p+hd)*math.ceil(len(paths)/n)+p),(23,26,31))
 d=ImageDraw.Draw(img)
 for idx,path in enumerate(paths):
  x=(idx%n)*(w+p)+p;y=(idx//n)*(h+p+hd)+p
  with Image.open(path) as tile:
   tile.thumbnail((w,h),Image.Resampling.LANCZOS)
   img.paste(tile,(x+(w-tile.width)//2,y+(h-tile.height)//2))
  d.text((x,y+h+2),path.stem,font=face,fill=(222,226,228))
 img.save(out,quality=94,subsampling=0)
if __name__=='__main__':
 folder,out,n,w,*files=sys.argv[1:]
 root=home/folder
 pics=[next(root.glob(label+'*.png')) for label in files] if files else sorted(root.glob('*.png'))
 proof(pics,home/'Work'/(out+'.jpg'),int(n),int(w))
