"""Extract the release and exercise both local viewers against only the shipped files."""
from pathlib import Path
import zipfile,tempfile,subprocess,json,re,hashlib,csv,os
from urllib.parse import unquote
root=Path(__file__).resolve().parents[1]
release=json.loads((root/'01 Audit/Photography.json').read_text())
archive=root/release['name']
with tempfile.TemporaryDirectory(dir=root/'Work',prefix='Print transfer ') as scratch:
 dest=Path(scratch)
 with zipfile.ZipFile(archive) as z:
  for n in z.namelist():assert not Path(n).is_absolute() and '..' not in Path(n).parts
  z.extractall(dest)
 rows=list(csv.DictReader(open(dest/'Photographs.csv',encoding='utf-8-sig')))
 assert len(rows)==release['frames']+release['components']==34
 for f in ('Review.html','Materials.html','Kestrel 07 Comparisons.pdf'):
  assert (dest/f).read_bytes()==(root/f).read_bytes(),f
 for i in rows:
  for field in ('File','Reference'):
   if i[field]:
    p=dest/i[field];orig=root/i[field];assert p.is_file() and p.stat().st_size==orig.stat().st_size
 assert len([i for i in rows if i['Reference']])==release['pairs']
 os.environ['PLAYWRIGHT_BROWSERS_PATH']=str(root.parent/'.local/playwright')
 subprocess.run(['node',str(root/'Source/verify_gallery.cjs'),str(dest)],check=True,timeout=65)
 print('EXTRACTED VIEWERS VERIFIED',release['sha256'])

