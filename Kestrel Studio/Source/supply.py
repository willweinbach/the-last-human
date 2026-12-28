from pathlib import Path
import shutil,os,json
from fontTools.ttLib import TTFont
from PIL import Image,ImageStat
here=Path(__file__).resolve().parents[1];root=here.parent
out=here/'Media'/'Mill'
out.mkdir(parents=True,exist_ok=True)
for key,weight in [('barlow-condensed',600),('barlow-condensed',500),('ibm-plex-mono',500),('chakra-petch',700),('anton',400)]:
 folder=root/'node_modules/@fontsource'/key
 f=TTFont(folder/'files'/f'{key}-latin-{weight}-normal.woff2');f.flavor=None;f.save(out/f'{key}-{weight}.ttf')
 shutil.copy2(folder/'LICENSE',out/(key+'-LICENSE.txt'))
stats={}
for p in sorted((root/'output/imagegen').glob('*.png')):
 with Image.open(p) as im:
  w,h=im.size
  im.draft('RGB',(512,512))
  px=im.convert('L').resize((360,240))
  st=ImageStat.Stat(px)
  stats[p.stem]=[w/h,st.mean[0]/255,max(.018,st.stddev[0]/255)]
(out/'response.json').write_text(json.dumps(stats,indent=1))
