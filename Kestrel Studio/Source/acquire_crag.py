"""Record exact CC0 field maps. Copy to the media folder only once verified."""
from pathlib import Path
from urllib.parse import urlparse
import json,hashlib,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[1]
store=root/'Work/Survey'
out=root/'Media/Field'
def get(arg):
 url,p=arg
 assert urlparse(url).hostname in ['api.polyhaven.com','dl.polyhaven.org']
 if not p.exists():
  tmp=p.with_suffix('.part')
  subprocess.run(['curl','-fsSL','--max-time','100','--retry','2',url,'-o',str(tmp)],check=True)
  tmp.replace(p)
 return p
def run():
 entries=json.loads((out/'Manifest.json').read_text())
 lic=(out/'Licenses.md').read_text()
 d=json.loads((store/'catalogue_ph.json').read_text())
 for item,res in [('aerial_rocks_04','4k'),('rocky_terrain_02','4k'),('marble_cliff_04','2k')]:
  f=json.loads(get(('https://api.polyhaven.com/files/'+item,store/(item+'-files.json'))).read_bytes())
  links=[f[s][res]['jpg'] for s in ['Diffuse','Displacement','Rough','nor_gl']]
  with ThreadPoolExecutor(3) as pool:
   paths=list(pool.map(get,[(u['url'],store/Path(u['url']).name) for u in links]))
  for link,path in zip(links,paths):
   content=path.read_bytes()
   assert len(content)==link['size'] and hashlib.md5(content).hexdigest()==link['md5']
   entries[path.name]=dict(source=link['url'],sha256=hashlib.sha256(content).hexdigest(),bytes=len(content))
  name=d[item]['name'];credit=', '.join(d[item]['authors']);w=d[item]['dimensions'][0]*.001
  line=f'| [{name}](https://polyhaven.com/a/{item}) | {credit} | {w:.2f} m | {res} JPEG × 4 |'
  if line not in lic:lic=lic.replace('\n\nFull source',f'\n{line}\n\nFull source')
  print(line,flush=True)
  if '--bind' in sys.argv:
   for path in paths:
    final=out/path.name
    if final.exists():assert path.read_bytes()==final.read_bytes()
    else:subprocess.run(['cp','-cp',str(path),str(final)],check=True)
 if '--bind' in sys.argv:
  (out/'Manifest.json').write_text(json.dumps(entries,indent=2)+'\n')
  (out/'Licenses.md').write_text(lic)
if __name__=='__main__':run()

