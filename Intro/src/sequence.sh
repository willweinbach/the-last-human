set -eu
mkdir -p production/frames
W=1280 SPP=4 production/blender/bin/python src/draw.py 240:1440 1896:2016
W=1152 SPP=3 production/blender/bin/python src/draw.py 0:240:2 1440:1896:2 2016:2160:2
