"""Select a consistent set of local production images, isolated from other shots."""
from pathlib import Path
from contextlib import contextmanager
from PIL import Image, ImageStat
from functools import lru_cache
from .fabricate import ROOT
import materials
import os
import json
from hashlib import sha256

ORIGINAL=ROOT.parent/'output'/'imagegen'
STAGED=ROOT.parent/'output'/'negative-4k'

class Library:
    def __init__(self):
        self.active={}
        self.dimensions={}
        self.native=False
    def __truediv__(self,key):
        return self.active.get(key,ORIGINAL/key)
    @contextmanager
    def use(self,native):
        # Freeze the list of available replacements per build. A later image
        # arriving on disk must not change a frame in a running range.
        self.native=native
        self.active={p.name:p for p in ORIGINAL.glob('*.png')}
        if native:
            folder=Path(os.getenv('OUTSIDE_SCAN_DIR',STAGED)).resolve()
            # Prefer the canonical directory as soon as the primary 4K copy
            # arrives. Staging is allowed to disappear after switchover.
            for p in folder.glob('*.png'):
                if p.name not in self.active:continue
                primary=self.active[p.name]
                if os.getenv('OUTSIDE_SCAN_DIR'):
                    self.active[p.name]=p
                    continue
                with Image.open(primary) as im:
                    if min(im.size)<2160 or max(im.size)<3840:self.active[p.name]=p
        self.dimensions.clear()
        prior=materials.library
        prior_stats=materials.stats
        materials.library=self
        materials.stats=lru_cache(maxsize=None)(self.levels)
        try:
            yield
        finally:
            materials.library=prior
            materials.stats=prior_stats
    def size(self,name):
        path=self/(name+'.png')
        if path not in self.dimensions:
            with Image.open(path) as im:self.dimensions[path]=tuple(im.size)
        return self.dimensions[path]
    def levels(self,name):
        # Match the production grayscale mean and standard deviation. A
        # histogram avoids an additional 8 MP float buffer during assembly.
        path=self/(name+'.png')
        with Image.open(path) as im:
            stats=ImageStat.Stat(im.convert('L'))
        return stats.mean[0]/255,max(.014,stats.stddev[0]/255)
    def inspect(self,names):
        for name in names:
            yield name,self/(name+'.png'),self.size(name)

    def provenance(self,names,strict=False):
        # The production register certifies original, unaltered API PNGs.
        source=ROOT.parent/'design'/'native'/'verified.json'
        log=json.loads(source.read_text()) if source.is_file() else {}
        records={row['id']:row for row in log.get('certified',[])}
        images={}
        pending=[]
        for name,path,(w,h) in self.inspect(names):
            digest=sha256()
            with path.open('rb') as f:
                for part in iter(lambda:f.read(1024*1024),b''):digest.update(part)
            row=records.get(name,{})
            match=(row.get('sourceDigest')==digest.hexdigest() and
                   (row.get('width'),row.get('height'))==(w,h) and
                   log.get('model','').startswith('gpt-image-2.6') and
                   min(w,h)>=2160 and max(w,h)>=3840)
            if not match:pending.append(name)
            images[name]={'file':path.name,'library':path.parent.name,'width':w,'height':h,
                          'sha256':digest.hexdigest(),'prompt_file':row.get('promptFile'),
                          'certified':match}
        if strict and pending:raise ValueError('Uncertified sources: '+' '.join(pending))
        return {'model':log.get('model'),'images':images,'uncertified':pending}

SCANS=Library()

