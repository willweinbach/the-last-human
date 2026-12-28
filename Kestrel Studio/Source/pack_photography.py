"""Export only referenced PNGs, contact sheets, the two offline viewers and provenance."""
import io,csv,sys,struct,json,hashlib,zipfile,tempfile,os,zlib
from pathlib import Path
from urllib.parse import unquote
root=Path(__file__).resolve().parents[1]
name='Kestrel 07 Photography.zip'
def embedded(page,key):
 html=(root/page).read_text()
 assert '/Users/' not in html and 'file:///' not in html
 return json.loads(html.split(f'<script id="{key}" type="application/json">')[1].split('</script>')[0])
def hashfile(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for buf in iter(lambda:f.read(2**22),b''):h.update(buf)
 return h.hexdigest()
def pngcheck(f):
 # Validate every chunk CRC, including the compressed image and its metadata.
 assert f.read(8)==b'\x89PNG\r\n\x1a\n'
 dims=None
 while True:
  n=struct.unpack('>I',f.read(4))[0]
  k=f.read(4);data=f.read(n)
  assert len(data)==n and zlib.crc32(data,zlib.crc32(k))==struct.unpack('>I',f.read(4))[0]
  if k==b'IHDR':dims=struct.unpack('>IIB',data[:9])
  if k==b'IEND':
   assert not f.read(1)
   return dims
def verify(p):
 with zipfile.ZipFile(p) as z:
  sums={s[66:]:s[:64] for s in z.read('SHA256SUMS').decode().splitlines()}
  assert set(sums)==set(z.namelist())-{'SHA256SUMS'}
  for n,digest in sums.items():
   h=hashlib.sha256()
   with z.open(n) as f:
    for data in iter(lambda:f.read(2**20),b''):h.update(data)
   assert h.hexdigest()==digest,n
   if n.lower().endswith('.png'):
    with z.open(n) as f:w,h,b=pngcheck(f)
    if n.startswith(('03 Photography','04 Comparisons')):assert (w,h,b) in [(3840,2160,16),(4096,2160,16)],(n,w,h,b)
    if n.startswith('Work/FinishDetails/'):assert (w,h,b)==(2048,1152,16)
  print('Verified',len(sums),'payloads against file SHA-256, archive CRC and PNG chunk CRC',flush=True)
def build():
 photos=embedded('Review.html','stills');charts=embedded('Materials.html','index')
 assert len(set(v['id'] for v in photos))==len(photos)
 frames=sum(p['group']!='Details' for p in photos);pairs=sum(bool(p['before']) for p in photos);components=len(photos)-frames
 assert frames==len(list((root/'03 Photography').glob('*/*.png')))
 assert sum(len(r['data']) for r in charts)==993 and components==8
 sources={'Review.html','Materials.html','Kestrel 07 Comparisons.pdf'}
 evidence=['Work/Signed/Day/E44 Rooftop.png','Work/Signed/Day/E65 Ridge.png','Work/Signed/Day/E69 West wing.png','Work/Signed/Registers/F01 North hall.png','Work/Relocated/B18 Closer.png','Work/Relocated/B10 Detent.png']
 sources.update(evidence)
 stream=io.StringIO();writer=csv.writer(stream)
 writer.writerow(['Code','Image','Scene','Capture version','Width','Height','Lens mm','Frame','Original or baseline','Max samples','Maximum texture size during review','Pose control','Lighting','File','Reference'])
 records={}
 for item in photos:
  file=unquote(item['src']);before=unquote(item['before']);p=root/file
  sources.add(file)
  if before:
   assert (item['w'],item['h'])==(item['bw'],item['bh'])
   sources.add(before)
  if item['group']=='Details':
   record=json.loads(p.with_suffix('.json').read_text())
  else:
   if p.parent not in records:
    records[p.parent]={r['name']:r for row in (p.parent/'render.jsonl').read_text().splitlines() if (r:=json.loads(row))}
   record=records[p.parent][p.stem]
   assert item['stage']==Path(record['file']).stem
  assert item['token']==f"v1-{p.stat().st_size:x}-{p.stat().st_mtime_ns:x}",file
  writer.writerow([item['key'],item['name'],item['group'],item['stage'],item['w'],item['h'],item['lens'],item['frame'],item.get('prior',''),record['samples'],record.get('limit') or '',record.get('stage_override',''),record.get('lighting',record.get('condition','scene')),file,before])
 for chart in charts:
  sources.add(unquote(chart['csv']))
  for pair in chart['pages']:
   for src in pair:sources.add(unquote(src))
 guide=f"""# Kestrel 07 · The Last Human

For a quick side-by-side review, open **Kestrel 07 Comparisons.pdf**. For the complete set, extract the folder and open **Review.html** in a browser. No server or connection is required. Keep the subfolders together.

- **{frames} scene photographs** at 3840 or 4096 × 2160, 16-bit RGB. Start with [the north hall](Review.html#F01), [the approach](Review.html#E01), [the pressure gauges](Review.html#E33) and [the service ports](Review.html#A69).
- **{pairs} matched views**. Select Compare or press C and drag the divider. Use P to focus on pairs, Z for actual pixels and the arrow keys to change photographs. See [the shift office](Review.html#F08/compare) and [the wet road](Review.html#E51/compare).
- **{components} isolated studies** at 2048 × 1152 under three studio lights. Open [Details](Review.html#M01) to see the roof guard, porcelain, entry pull, fan, fuse panel and overhead supports.
- **993 material entries**. Open [Materials.html](Materials.html) to search, compare highlights and inspect the shader contacts. These samples use test spheres. Printed, volumetric and attribute-driven effects require in-scene review.

## Additional checks

The **Work** folder also holds six diagnostic renders, separate from the gallery. The [roof](Work/Signed/Day/E44%20Rooftop.png), [tree line](Work/Signed/Day/E65%20Ridge.png) and [concrete](Work/Signed/Day/E69%20West%20wing.png) are 1264-pixel daytime tests of the night set in Approach v045. [Floor grille](Work/Signed/Registers/F01%20North%20hall.png) shows the later metal finish in the assembly. The [stair arrow](Work/Relocated/B18%20Closer.png) and [pilot light](Work/Relocated/B10%20Detent.png) were rendered in a freshly extracted project copy.

The capture register in **Photographs.csv** identifies the exact Blender revision used for each frame. The editable master includes subsequent adjustments. Incident and South approach comparisons use the archived Blender sources. Campus comparisons use the first imported facility build. Each pair matches in camera position, rotation, focal length, animation frame, resolution and color tags. Lighting, sample budgets and exposure can vary. Inspection poses show moving assemblies open. Some inspection renders disable depth of field or motion blur. All images are native Cycles output.
"""
 extras={'Read me.md':guide.encode(),'Photographs.csv':stream.getvalue().encode('utf-8-sig')}
 print(frames,'4K,',pairs,'paired,',components,'component studies,',len(sources),'linked files',flush=True)
 with tempfile.TemporaryDirectory(dir=root/'Work',prefix='Gallery export ') as tmp:
  path=Path(tmp)/name
  sums=[]
  with zipfile.ZipFile(path,'w',zipfile.ZIP_STORED,allowZip64=True) as z:
   for n in sorted(sources):
    assert not Path(n).is_absolute() and '..' not in Path(n).parts and (root/n).is_file() and not (root/n).is_symlink(),n
    z.write(root/n,n);sums.append(hashfile(root/n)+'  '+n)
   for n,data in extras.items():
    z.writestr(n,data);sums.append(hashlib.sha256(data).hexdigest()+'  '+n)
   z.writestr('SHA256SUMS','\n'.join(sums)+'\n')
  verify(path)
  digest=hashfile(path);size=path.stat().st_size
  path.replace(root/name)
  (root/(name+'.sha256')).write_text(digest+'  '+name+'\n')
  (root/'01 Audit'/'Photography.json').write_text(json.dumps(dict(name=name,bytes=size,sha256=digest,frames=frames,pairs=pairs,components=components,materials=993,status='pass',files=sorted(sources)),indent=2,ensure_ascii=False)+'\n')
  print(name,size,digest,flush=True)
if __name__=='__main__':
 if '--verify' in sys.argv:verify(root/name)
 else:build()

