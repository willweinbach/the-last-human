"""Join native audits to inspection slates with actual Cycles render-pass counts.
Review is entered separately, only after looking at the photographs. A visible variant
does not imply that every instance was seen at its final location, or was free of issues.
"""
import sys,json,csv,re,collections,hashlib
from pathlib import Path
base=Path(__file__).resolve().parents[1];audit=base/'01 Audit';work=base/'Work'
roles=['Incident','Approach','Campus']
def read(x):return json.loads(x.read_text())
def loadtag(r,folder,tag,imgs):
 if not (folder/'Indices/Map.json').exists():return
 names=read(folder/'Indices/Map.json')
 for f in (folder/'Indices').glob('*.json'):
  image=folder/(f.stem+'.png')
  if f.stem=='Map' or not image.exists():continue
  v=read(f);shot=f.stem
  if tag in ('part','detail'):key=tag+'/'+shot;part,sub=shot.split(' ');ok=int(part)<=imgs.get(sub,0)
  else:key=tag+'/'+shot;ok=any(shot.split(' ')[0] in expand(comp) for comp in imgs)
  if ok:
   r['stills'].append([str(image.relative_to(base)),v['pixels'],len(v['objects'])-1,len(v['materials'])-1,hashlib.sha256(image.read_bytes()).hexdigest()])
  if ok and tag in ('part','detail'):
   for n,x in v.get('isolatedNodesByMaterial',{}).items():
    if x>0:r['objects'][n][key+' (GN cell)']=x
  for kind in ['objects','materials']:
   for num,x in v[kind].items():
    if int(num)==0:continue
    n=names[kind][int(num)]
    if ok:r[kind][n][key]=x
def expand(comp):
 if comp=='*':return set()
 if '-' not in comp:return {comp}
 k,n=comp.split('-')
 return {k[0]+('%02d'%i) for i in range(int(k[1:]),int(n.lstrip(k[0]))+1)}
def slate():
 return dict(stills=[],objects=collections.defaultdict(dict),materials=collections.defaultdict(dict))
def high(q):
 if not q:return ('',0,0)
 k=max(q,key=lambda x:q[x]);return k,q[k],len(q)
def run(cycle):
 d=work/cycle;dest=audit/'Review'/cycle;dest.mkdir(parents=True,exist_ok=True)
 what=read(audit/'Review'/(cycle+'.json'))
 w={}
 def create(file,labels):
  f=open(dest/(file+'.csv'),'w',newline='');a=csv.writer(f);a.writerow(labels.split('|'));w[file]=a.writerow
 create('Objects','Stage|Name|Collection|Type|Object data|Enabled at audit|Instances of variant|Proof page|Row|Column|Strongest specimen|Max sampled pixels|Views|Strongest in scene|Max sampled pixels|Views|Evidence')
 create('Materials','Stage|Name|Assigned|Image nodes|Strongest specimen|Max sampled pixels|Views|Strongest in scene|Max sampled pixels|Views|Evidence')
 create('Images','File|Image pixels|IDs seen|Materials seen|SHA256')
 summary={}
 for role in roles:
  if not (d/'Parts'/role/'Register.json').exists():continue
  fact=what[role];reg=read(d/'Parts'/role/'Register.json');f=next((audit/cycle).glob('*__'+Path(reg['file']).name+'.json'));inv=read(f)
  pieces=slate();real=slate()
  loadtag(pieces,d/'Parts'/role,'part',fact['parts'])
  if fact.get('detail'):
   detail=slate();sub=d/'Detail'/role
   loadtag(detail,sub,'detail',fact['detail'])
   part_name={p['master']:p['proof'] for p in reg['parts']}
   for p in read(sub/'Register.json')['parts']:
    pieces['objects'][part_name[p['master']]].update(detail['objects'][p['proof']])
   for n,views in detail['materials'].items():pieces['materials'][n].update(views)
   pieces['stills'].extend(detail['stills'])
  for x,keys in fact['set'].items():
   src=d/x
   if (src/'render.jsonl').exists():
    for t in (src/'render.jsonl').read_text().splitlines():assert Path(json.loads(t)['file']).name==Path(reg['file']).name,(x,reg['file'])
   loadtag(real,src,x,keys.split())
  for r in sorted(pieces['stills']+real['stills']):w['Images'](r)
  look={n:t for t in reg['parts'] for n in t['placed']}
  stats=collections.Counter();picks={}
  stats['objects']=len(inv['objects']);stats['materials']=len(inv['materials']);stats['variants']=len(reg['parts'])
  stats['set photos reviewed']=len(real['stills']);stats['part sheets reviewed']=len(pieces['stills'])
  for a in inv['objects']:
   n=a['name'];k=a['kind'];p=look.get(n,{});e=high(pieces['objects'].get(p.get('proof'),{}));r=high(real['objects'][n])
   if n in look:
    stats['drawable']+=1
    if r[1]:stats['directly indexed in scene']+=1
    if e[1]:stats['indexed in isolation']+=1
    if e[1]<18 and r[1]<18:picks[p['master']]=[p['page'],p['line'],p['column'],e[1],r[1]]
    if r[1] and e[1]:note='in scene and part'
    elif r[1]:note='in scene'
    elif e[1]:note='part' if len(p['placed'])==1 else 'linked part'
    elif p.get('page',0)>max(fact['parts'].values(),default=0):note='pending page'
    elif any('water' in (t or '').lower() or 'exhaust' in (t or '').lower() for t in p['materials']):note='volume or water scattering'
    else:note='inspect sparse projection'
   else:note={'LIGHT':'source and scene relight','EMPTY':'transform or rig','CAMERA':'lens or shot path'}.get(k,'inspect excluded data')
   stats[note]+=1
   w['Objects']([role,n,' / '.join(a['groups']),k,a['asset'],a['visible'],len(p.get('placed',[])),p.get('page',''),p.get('line',''),p.get('column',''),*e,*r,note])
  for a in inv['materials']:
   n=a['name'];e=high(pieces['materials'][n]);r=high(real['materials'][n])
   note='in scene' if r[1] else ('part' if e[1] else 'graph only or sparse')
   stats['surfaces '+note]+=1
   w['Materials']([role,n,a['users'],len(a['maps']),*e,*r,note])
  summary[role]=dict(stats)
  (dest/(role+' small.json')).write_text(json.dumps(picks,ensure_ascii=False,indent=1))
  print(role,dict(stats))
 (dest/'Totals.json').write_text(json.dumps(summary,indent=1))
if __name__=='__main__':run(sys.argv[1])
