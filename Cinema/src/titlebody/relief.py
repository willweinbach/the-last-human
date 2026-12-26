"""Small real surface offsets sampled from the native textile photographs.

Image contrast is used as a guide to a cloth's raised yarns, interstices
and membrane wrinkles. The numbers describe modelled relief in the film
rather than measured heights of a vendor product. No maps are written.
"""
from functools import lru_cache
import numpy as np
from scipy.ndimage import map_coordinates, uniform_filter
from PIL import Image
from .surfaces import path


@lru_cache(maxsize=6)
def values(file, footprint, span):
    with Image.open(file) as image:
        width,height=image.size
        if sorted((width,height)) != [2160,3840]:
            raise ValueError('A native source is required for relief')
        # These are neutral fabrics. The green channel carries high contrast
        # in both the grey webbing and the blue-black ripstop.
        y=np.array(image.getchannel('G'),dtype=np.float32)
    # Three finite apertures integrate over a fraction of the physical mesh
    # spacing. In particular do not use an individual pixel of a 4K scan as
    # the height of a much larger vertex footprint.
    diameter=max(1,2*int(round(width*footprint/span))+1)
    for _ in range(3):
        uniform_filter(y,size=diameter,mode='wrap',output=y)
    y-=float(y.mean())
    y/=max(.004,float(y.std()))
    return y


def sample(mat,index,uv,footprint):
    """Recover the same registration and metric footprint as the PBR layer."""
    span=mat['width_m_'+str(index)]
    source=mat['scan_'+str(index)]
    dx,dy,_=mat['uv_offset_'+str(index)]
    z=values(path(source),footprint,span)
    h,w=z.shape
    x=uv[...,0]*(w/span)+dx*w-.5
    y=-uv[...,1]*(w/span)-dy*h-.5
    q=map_coordinates(z,[np.atleast_1d(y),np.atleast_1d(x)],order=1,mode='grid-wrap')
    return q.reshape(x.shape)


def textile(mat,uv):
    yarn=sample(mat,1,uv,.000398)
    folds=sample(mat,2,uv,.00063)
    # Limit the rare dark thread to the available cloth thickness.
    return .417*np.tanh(yarn*.743)+.376*np.tanh(folds*.566)


def clear():
    values.cache_clear()
