"""Afterlight • shot timing, optical scatter, secondary colour and titles.

The input is the uncropped sRGB/AgX 16-bit Cycles negative. The print
area is 20:9 in a 256:135 container. Do not run a second view transform.
"""
from pathlib import Path
from functools import cache
import ctypes as ct
import hashlib
import json
import os
import subprocess
import numpy as np
import cv2 as cv
from PIL import Image, ImageFont, ImageDraw

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent/'work/afterlight'
ROLLS=json.loads((HERE/'cut.json').read_text())
cv.setNumThreads(2)
# Gain, contrast, saturation, warm dye, blue shadows, toe lift, diffusion,
# acutance, edge attenuation, grain. The last two scenes share skin tones.
STOCKS={
    'room': (1.035,.092,.935,.004,.42,.011,.49,.205,.118,2.74),
    'ward': (1.048,.121,.901,-.005,.47,.006,.64,.164,.132,2.7),
    'rain': (1.060,.066,.923,-.015,.48,.010,.92,.215,.106,2.56),
    'work': (1.023,.091,.942,-.009,.57,.012,.625,.226,.088,2.57),
    'faces':(1.046,.046,.865,-.010,.43,.011,.54,.176,.109,2.83),
    'shade':(1.068,.047,.877,-.017,.48,.013,.79,.17,.16,2.9),
    'dawn': (1.057,.137,1.004,.006,.65,.011,.76,.176,.093,2.52),
    'dust': (1.085,.099,.811,-.026,.61,.013,.409,.198,.128,2.87),
    'wax': (1.044,.104,.915,.005,.47,.008,.91,.181,.11,2.67),
    'sky': (1.006,.058,.93,.003,.18,.001,.42,.126,.031,1.98)
}
# Same digital negative stock on either side of an insert.
LOOK={}
for grade,shots in [
    ('room','upstairs waiting'),
    ('rain','two-blocks on-bay on-road'),
    ('work','on-meter out-meter'),
    ('faces','heard'),
    ('ward','breath'),
    ('shade','ten-minutes out-city out-bed'),
    ('sky','on-earth out-earth'),
    ('dawn','on-garden on-pair on-gift on-horizon'),
    ('dust','out-garden out-line out-tap'),
    ('wax','out-vigil')
]:
    for shot in shots.split():LOOK[shot]=grade
assert sorted(LOOK)==sorted(r[0] for film in ROLLS.values() for r in film)
TIME={'on-garden':'FIVE YEARS LATER','out-garden':'THIRTY DAYS LATER'}


def smooth(f):
    t=max(0,min(1,f))
    return t*t*(3-2*t)


def stock(shot,at,pos):
    look=list(STOCKS[LOOK[shot]])
    if shot=='upstairs':
        look[2]=.862
        look[6]=.766
        look[7]=.147
    if shot=='waiting':
        look[3]-=.044*smooth(pos)
        look[2]-=.163*smooth(pos)
    if shot=='heard':
        look[0]=1.09
        look[2]=.829
        look[7]=.116
        look[6]=.85
    if shot=='on-road':
        look[0]=1.012
        look[3]=.006
    if shot=='out-tap':
        look[0]=.987
    if shot=='out-city':
        look[3]-=.017*smooth(pos)
        look[2]-=.094*smooth(pos)
    if shot=='on-horizon':
        look[1]+=.128*smooth(pos)
        look[3]+=.011*smooth(pos)
    if shot=='out-vigil':
        look[3]-=.052*smooth((pos-.49)/.44)
        look[2]-=.198*smooth((pos-.53)/.47)
    ramp=smooth(at/15 if shot=='upstairs' else (at+1)/7)*smooth((719-at)/(19 if shot=='ten-minutes' else 14))
    return np.array([*look,ramp],dtype='f')


@cache
def lab():
    source=HERE/'print.cpp'
    build=ROOT/'build'
    build.mkdir(parents=True,exist_ok=True)
    so=build/('print-'+hashlib.sha256(source.read_bytes()).hexdigest()[:16]+'.so')
    if not so.is_file():
        temp=so.with_suffix('.'+str(os.getpid())+'.so')
        subprocess.run(['c++','-std=c++17','-O3','-fno-math-errno','-fPIC','-shared',source,'-o',temp],check=True)
        temp.replace(so)
    func=ct.CDLL(str(so)).develop
    func.argtypes=[ct.c_int]*4+[ct.c_void_p]*4
    func.restype=None
    return func


def scatter(camera,shot):
    # A diffusion layer follows practicals, including saturated LEDs.
    # Work on three radii, with a weak warm return through the backing.
    h,w=camera.shape[:2]
    source=cv.resize(camera,(w//4,h//4),interpolation=cv.INTER_AREA).astype('f')/65535
    value=np.max(source,axis=2,keepdims=True)
    hot=np.clip((value-.595)/.405,0,1)
    energy=(hot*hot)*source
    sigma=w/2560
    def blur(a,s,sy=1):
        return cv.GaussianBlur(a,(0,0),s*sigma,sigmaY=s*sy*sigma)
    scatter=blur(energy,1.72)*.104
    spread=blur(energy,5.84)
    scatter+=spread*np.array([.036,.069,.147],'f')
    lobe=blur(energy[::2,::2].copy(),13.1)
    scatter+=cv.resize(lobe,(w//4,h//4),interpolation=cv.INTER_LINEAR)*.101
    if shot in ('on-road','on-bay','out-city','ten-minutes','two-blocks','heard','on-horizon'):
        scatter+=blur(energy,27.6,.055)*.156
    return cv.resize(scatter,(w,h),interpolation=cv.INTER_LINEAR)


@cache
def letters(phrase,w):
    # An optically spaced time card, inside the action-safe area. Captions
    # and player controls occupy the two outer mattes independently.
    k=3
    path=os.getenv('AFTERLIGHT_FONT','/System/Library/Fonts/Avenir Next.ttc')
    font=ImageFont.truetype(path,round(.0202*w*k),index=int(os.getenv('AFTERLIGHT_FACE','2')))
    base=Image.new('L',(round(w*.412)*k,round(.087*w)*k))
    d=ImageDraw.Draw(base)
    x=.033*w*k
    for c in phrase:
        d.text((round(x),.034*w*k),c,font=font,fill=255,anchor='lt')
        x+=font.getlength(c)+.00395*w*k
    assert x<base.width-.009*w*k
    a=cv.resize(np.asarray(base),(base.width//k,base.height//k),interpolation=cv.INTER_AREA).astype('f')/255
    halo=cv.GaussianBlur(a,(0,0),w*.0065)
    ink=cv.GaussianBlur(a,(0,0),w*.00118)
    return a[:,:,None],np.minimum(.85,halo*2.14+ink*.54)[:,:,None]


def develop(camera,shot,at,pos):
    assert camera.dtype==np.uint16 and camera.shape[2]==3 and camera.flags.c_contiguous
    h,w=camera.shape[:2]
    assert h==round(w*135/256)
    trim=round((h-w*.45)/2)
    lens=scatter(camera,shot)
    picture=np.zeros_like(camera)
    recipe=stock(shot,at,pos)
    assert lens.dtype==np.float32 and lens.flags.c_contiguous and len(recipe)==11
    lab()(w,h,trim,at,camera.ctypes.data,lens.ctypes.data,picture.ctypes.data,recipe.ctypes.data)
    if shot in TIME:
        alpha=smooth((at-315)/9)*smooth((391-at)/9)
        text,shadow=letters(TIME[shot],w)
        x,y=round(.034*w),trim+round(w*.052)
        roi=picture[y:y+len(text),x:x+text.shape[1]]
        white=np.array([60112,61746,62708],'f')
        roi[:]=roi*(1-shadow*alpha)*(1-text*alpha)+white*(text*alpha)
    return picture


def digest(file):
    with open(file,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()


def negative(path):
    assert digest(path)==path.with_suffix('.sha256').read_text(),path
    return cv.imread(str(path),cv.IMREAD_UNCHANGED)


def frames(edition):
    at=0
    for shot,stage,first,count in ROLLS[edition]:
        for local in range(count):
            yield shot,first+local,at,local/(count-1)
            at+=1
    assert at==720
