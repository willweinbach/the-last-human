from pathlib import Path
import hashlib, json, subprocess, re, datetime
root=Path.cwd()
target=root/'Kestrel Studio'/'00 Original v001'
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for block in iter(lambda:f.read(2**22),b''): h.update(block)
 return h.hexdigest()
assert not (target/'manifest.json').exists()
paths=sorted([p for d in ['Intro','Cinema','.local'] for p in Path(d).rglob('*.blend*') if re.fullmatch(r'.+\.blend\d*',p.name) and p.is_file()])
out=[]
for p in paths:
 dest=target/p
 dest.parent.mkdir(exist_ok=True,parents=True)
 if not dest.exists():subprocess.run(['cp','-cp',str(p),str(dest)],check=True)
 a=sha(p)
 assert a==sha(dest),p
 out.append(dict(path=str(p),size=p.stat().st_size,sha256=a))
(target/'manifest.json').write_text(json.dumps(dict(timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(),files=out),indent=2)+'\n')
print('Verified',len(out),'original files,',sum(x['size'] for x in out),'bytes,',len({p['sha256'] for p in out}),'unique.')
