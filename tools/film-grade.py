"""Bake Blender's display transform into the runtime 3D texture.

Run with the local production environment and Blender's config.ocio.
A log shaper allocates precision close to black without clipping linear
values at 1. Red runs fastest, matching WebGL's X axis.
"""
from pathlib import Path
import argparse
import base64
import hashlib
import os
import tempfile
import numpy as np
import PyOpenColorIO as ocio

def display(config):
    scene = 'Linear Rec.709'
    look = ocio.LookTransform(src=scene, dst=scene, looks='AgX - Medium High Contrast')
    out = ocio.DisplayViewTransform(src=scene, display='sRGB', view='AgX')
    transform = ocio.GroupTransform(transforms=[look, out])
    return config.getProcessor(transform).getDefaultCPUProcessor()

def cube(transform):
    v = (2**np.linspace(0, 16, 33)-1)/2048
    b, g, r = np.meshgrid(v, v, v, indexing='ij')
    rgb = np.ascontiguousarray(np.stack([r, g, b], axis=-1), np.float32)
    transform.applyRGB(rgb.reshape(-1, 3))
    return np.rint(255*np.clip(rgb, 0, 1)).astype(np.uint8).tobytes()

def main():
    args = argparse.ArgumentParser()
    args.add_argument('config', type=Path)
    args.add_argument('--check', action='store_true')
    options = args.parse_args()
    target = Path(__file__).resolve().parent.parent / 'src/scene/agx.rgb'
    rgb = cube(display(ocio.Config.CreateFromFile(str(options.config))))
    data = base64.b64encode(rgb) + b'\n'
    if options.check:
        if target.read_bytes() != data:
            raise SystemExit('AgX display cube differs from this Blender installation')
    else:
        with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as f:
            f.write(data)
        os.replace(f.name, target)
    print('AgX · sRGB · 33³', hashlib.sha256(rgb).hexdigest())

if __name__ == '__main__':
    main()
