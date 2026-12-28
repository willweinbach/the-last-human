"""Substitute reviewed photographic masters and preserve the prior images with their capture records."""
import sys,subprocess,json,os,struct,shutil,hashlib
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
src=root/'Work'/sys.argv[1]
dst=root/'03 Photography'/sys.argv[2]
def index(folder):
 return {x['name']:x for line in (folder/'render.jsonl').read_text().splitlines() if (x:=json.loads(line))}
def write(folder,data):
 p=folder/'render.jsonl'
 tmp=folder/f'.slate-{os.getpid()}'
 tmp.write_text(''.join(json.dumps(x,ensure_ascii=False)+'\n' for x in data.values()))
 tmp.replace(p)
of=index(dst);nf=index(src)
for key in sys.argv[3:]:
 name,=[n for n in nf if n.split()[0]==key]
 source=src/(name+'.png');target=dst/source.name
 assert source.is_file() and target.is_file()
 before,after=of[name],nf[name]
 if before==after:continue
 for attr in ('origin','rotation','lens','width','frame','scene'):
  assert before[attr]==after[attr],(attr,before[attr],after[attr])
 for path in [source,target]:
  with Image.open(path) as im:
   assert im.size==(after['width'],2160)
   im.verify()
 hold=root/'Work'/'Earlier photos'/Path(before['file']).stem
 hold.mkdir(parents=True,exist_ok=True)
 prior=index(hold) if (hold/'render.jsonl').is_file() else {}
 if name not in prior:
  shutil.copy2(target,hold/target.name)
  prior[name]=before
  write(hold,prior)
 tmp=dst/f'.master-{os.getpid()}'
 shutil.copy2(source,tmp)
 assert hashlib.sha256(tmp.read_bytes()).digest()==hashlib.sha256(source.read_bytes()).digest()
 tmp.replace(target);of[name]=after
 write(dst,of)
 print(name,Path(after['file']).stem,after['width'],after['samples'],flush=True)
