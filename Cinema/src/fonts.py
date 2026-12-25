"""Extract our locally bundled OFL typography for production rendering."""
from fontTools.ttLib import TTFont
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def fonts():
 p=root/'work';p.mkdir(exist_ok=True)
 for name,weight in (('anton',400),('ibm-plex-mono',500),('chakra-petch',600),('bebas-neue',400),('barlow-condensed',600)):
  f=TTFont(root.parent/'node_modules'/'@fontsource'/name/'files'/f'{name}-latin-{weight}-normal.woff2')
  f.flavor=None;f.save(p/f'{name}.ttf')
if __name__=='__main__':fonts()
