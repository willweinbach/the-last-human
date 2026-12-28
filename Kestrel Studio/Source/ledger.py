from pathlib import Path
import csv,json,hashlib,re,os,subprocess,sys,collections
base=Path(__file__).resolve().parents[1];repo=base.parent;out=base/'01 Audit'
role={'MESH':'physical geometry','EMPTY':'pivot or rig','LIGHT':'illumination','FONT':'marking','CAMERA':'camera','CURVE':'sweep'}
def register(stage='Original'):
 source=out/stage
 d=json.load(open(source/'index.json'))
 assert not d['failed']
 book=csv.writer(open(out/(stage+' objects.csv'),'w',newline=''));book.writerow('File|Object|Type|Primary collection|Asset|Parent|Width|Depth|Height|In render|Faces|Materials|Action|Modifiers|Findings|Disposition'.split('|'))
 mats=csv.writer(open(out/(stage+' materials.csv'),'w',newline=''));mats.writerow('File|Material|Users|Image inputs|Base|Metallic|Roughness|Normal|Potential review'.split('|'))
 tally=collections.Counter();issues=collections.Counter()
 for item in d['assets']:
  if 'duplicate' in item:continue
  data=json.load(open(source/item['record']));path=item['source'];mesh={i['name']:i for i in data['meshes']}
  for m in data['materials']:
   c=m.get('channel',{})
   mats.writerow([path,m['name'],m.get('users',''),', '.join(str(t) for t in m.get('maps',{}).values()),*(c.get(x) for x in ['Base Color','Metallic','Roughness','Normal']),'Uniform or emission' if m['flat'] else 'Graph inspected'])
  for a in data['objects']:
   k=a['kind'];n=a['name'];q=mesh.get(a['asset'],{}) if k=='MESH' else {};find=[]
   if q and q['vertices'] and not q['faces'] and any(x['type']=='NODES' and x['enabled'] for x in a['modifiers']):
    find.append('procedural distribution')
    if q['invalid_xyz']:find.append('invalid placement point')
   elif q:
    if q['invalid_xyz'] or q['zero_normals'] or q['degenerate']:find.append('check area and normals')
    if q['loose_vertices'] or q['loose_edges']:find.append('loose geometry')
    if q['shared_over_two']:find.append('shared edge')
    if q['edge_boundaries']:find.append('open surfaces')
    if q['faces']<7 and not a['modifiers']:find.append('simple form')
    if not q['materials']:find.append('no material')
   if k=='CURVE' and not a['caps']:find.append('uncapped spline')
   if min(a['scale'])<0:find.append('mirrored')
   if k=='LIGHT' and not a['shadow']:find.append('shadow disabled')
   if k=='CAMERA' and not 16<a['lens']<135:find.append('special lens')
   if k=='FONT' and not a.get('extrude'):find.append('printed type')
   if path=='Intro/Kestrel.blend':
    change={'01':'cold aisle reconstruction','02':'evidence map','03':'optical signal','04':'fibre paths','05':'disconnect hardware','07':'hold animation'}[a['groups'][0][:2]]
   elif path=='Cinema/Kestrel Exterior.blend':change='South approach'
   elif path.startswith('Cinema/work/stages/') and not 'operator' in path:change='site geometry and camera comparison'
   else:change='separate film source retained'
   itemrole=role.get(k,k)
   book.writerow([path,n,k,' / '.join(a['groups']),a.get('asset'),a.get('parent'),*a['size'],a['visible'],q.get('faces'),'; '.join(x or '?' for x in a.get('slots',[])),a.get('action') or a.get('data_action'),'; '.join(x['type'] for x in a['modifiers']),', '.join(find) or 'checked',change if stage=='Original' else 'reopened and measured'])
   tally[k]+=1;issues.update(find)
 print('Totals',tally,issues)
def deps():
 root=base/'00 Original v001';sub=out/'Original';d=json.load(open(sub/'index.json'));files={};special=[]
 for entry in d['assets']:
  for i in json.load(open(sub/entry['record']))['dependencies']:
   if i['packed'] or not i['path']:continue
   path=i['path'];where=repo/entry['source'];a=(where.parent/path[2:]).resolve() if path.startswith('//') else Path(path)
   orig=a
   if '/System/Library/Fonts/' in str(a):a=Path('/System/Library/Fonts/Supplemental')/a.name
   if not a.exists() and a.name in ['briefing.mp4','blackout.flac']:a=(repo/('public/film/briefing.mp4' if a.name=='briefing.mp4' else 'Cinema/sound/blackout.flac'))
   if not a.exists() and a.name=='print.flac':a=repo/'Cinema/sound/print.flac'
   if not a.exists() and a.name=='night-0001.png':a=repo/'Cinema/work/signal/intercept/art/night-0001.png'
   if a!=orig or not a.exists() or not a.is_relative_to(repo):special.append([entry['source'],str(orig),str(a),a.exists()])
   if not a.is_relative_to(repo) or not a.is_file():continue
   files[a]=i['source']
   if i['source']=='SEQUENCE':
    for f in a.parent.glob('*'+a.suffix):
     if re.sub(r'\d+$','',f.stem)==re.sub(r'\d+$','',a.stem) and f.stem[-1:].isdigit():files[f]='SEQUENCE'
 print(len(files),'external files',sum(a.stat().st_size for a in files),'bytes',len(special),'path overrides',sum(not i[3] for i in special),'unresolved',flush=True)
 (out/'Source path exceptions.json').write_text(json.dumps(sorted(set(tuple(x) for x in special)),indent=2))
 def sha(p):
  with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
 rec=[]
 for p,kind in sorted(files.items()):
  dest=root/p.relative_to(repo)
  if not dest.exists():
   dest.parent.mkdir(parents=True,exist_ok=True);subprocess.run(['cp','-cp',str(p),str(dest)],check=True)
  digest=sha(dest)
  assert digest==sha(p),p
  rec.append([str(p.relative_to(repo)),kind,p.stat().st_size,digest])
 (root/'external.json').write_text(json.dumps(rec,indent=1))
 print('Backed up external inputs',len(rec))
if __name__=='__main__':
 if len(sys.argv)==1:register();deps()
 else:register(sys.argv[1])
