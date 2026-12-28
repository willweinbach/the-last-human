"""Use the installed game fonts to build closed, extruded paths in Blender."""
from pathlib import Path
from fontTools.ttLib import TTFont

project=Path(__file__).resolve().parents[4]
out=project/'Cinema/work/signal/title-study'
out.mkdir(exist_ok=True, parents=True)
for name, weight in [('anton', 400), ('chakra-petch', 700)]:
    root=project/'node_modules/@fontsource'/name/'files'
    font=TTFont(root/f'{name}-latin-{weight}-normal.woff2')
    font.flavor=None
    font.save(out/f'{name}.ttf')
