"""Reconcile the three checked standalone inventories with the reopened film.
Stage-local Blender name suffixes can change upon appending a scene.
Keep ambiguous correspondences explicitly separate from identity proofs.
"""
from pathlib import Path
from collections import Counter,defaultdict
import re, math, csv, json
root=Path(__file__).resolve().parents[1]/'01 Audit'
now=root/'Delivery'
old=root/'Release'
def get(p):return json.loads(p.read_text())
def groups(rows,f):
 d=defaultdict(list)
 for a in rows:d[f(a)].append(a)
 return d
def stem(n):
 if not n:return ''
 return re.sub(r'\.\d+$','',n.replace('F07–F012','F07–F12'))
def norm(v):return tuple(round(x,5) for x in v)
def physical(q):return q['kind'],stem(q['name'])
def anchor(q):return physical(q),norm(q['pos'])
def form(q):return anchor(q),norm(q['size']),stem(q['asset']),stem(q['parent']),tuple(q['scale']),q.get('text','')
def extent(q):return form(q),tuple(norm(p) for p in q.get('bounds',[])),q.get('points'),q.get('radius')
def names(q):return extent(q),q['name']
def row(q):return q['kind'],q['name']
def assembly(q):return physical(q),stem(q['parent']),tuple(stem(x) for x in q['groups'])
def bind(org,fin):
 # Match a one-to-one key only when it occurs exactly once on each side.
 o={v['name']:v for v in org};f={v['name']:v for v in fin}
 by={};changed=Counter()
 for func in [names,extent,form,anchor,row,assembly,physical]:
  co=groups(o.values(),func);cf=groups(f.values(),func)
  for key in co.keys()&cf.keys():
   if len(co[key])!=1 or len(cf[key])!=1:continue
   a=co[key][0];b=cf[key][0]
   assert physical(a)==physical(b)
   by[b['name']]=(a,func.__name__);del f[b['name']];del o[a['name']]
 co=groups(o.values(),physical);cf=groups(f.values(),physical)
 if co.keys()!=cf.keys():print('inconsistent',list(co.keys()-cf.keys())[:14],list(cf.keys()-co.keys())[:14])
 assert co.keys()==cf.keys()
 # Do not assign a specific drawing to lookalikes unless a unique match can be made.
 for key,items in co.items():
  assert len(items)==len(cf[key])
  for b in cf[key]:by[b['name']]=(None,'family only')
  changed[key]=len(items)
 if changed:print('ambiguous',changed.most_common(12))
 return by
summary=get(root/'Release.json')
entry,=get(now/'index.json')['assets'];final=get(now/entry['record'])
mesh={a['name']:a for a in final['meshes']};ma={a['name']:a for a in final['materials']}
objects={v['name']:v for v in final['objects']}
assert len(objects)==entry['objects']==summary['objects']
assert not entry['missing']
stages={}
register={}
for i in get(old/'index.json')['assets']:
 a=get(old/i['record']);role=Path(i['source']).stem.split()[0]
 target=[v for v in objects.values() if v['scene']==a['scene']]
 assert len(a['objects'])==len(target)==summary['scenes'][role]['objects']
 mapped=bind(a['objects'],target)
 print(role,Counter(val[1] for val in mapped.values()),'renamed',sum(1 for k,(j,kind) in mapped.items() if j and j['name']!=k))
 for k,info in mapped.items():register[k]=(role,*info)
 stages[a['scene']]=role
orb={(q['Stage'],q['Object ID']):(i,q) for i,q in enumerate(csv.DictReader(open(old/'Orbit.csv')),2)}
w=get(root/'Finishing.json')['snapshot']
print('witness',list(w))
def inspect(q):
 issues=[];notes=[]
 m=mesh.get(q['asset']) if q['kind']=='MESH' else None
 if not all(math.isfinite(a) for a in q['pos']+q['scale']+q['size']):issues.append('nonfinite transform')
 if q['parent'] and (q['parent'] not in objects or objects[q['parent']]['scene']!=q['scene']):issues.append('invalid parent')
 if not q['groups']:issues.append('no collection')
 if m is not None:
  if not m['faces']:
   if m['vertices'] and any(d['enabled'] and d['type']=='NODES' for d in q['modifiers']):notes.append('procedural distribution')
   else:issues.append('no surface or generator')
  else:
   if any(m[key] for key in ['invalid_xyz','degenerate','zero_normals','loose_edges','loose_vertices','shared_over_two']):issues.append('mesh condition')
   if any(u and u[2] for u in m['uv'].values()):issues.append('nonfinite UV')
   if any(f and (k>=len(q['slots']) or not q['slots'][k]) for k,f in enumerate(m['slot_faces'])):issues.append('unset material')
   if m['edge_boundaries']:
    if any(x['type']=='SOLIDIFY' and x['enabled'] for x in q['modifiers']):notes.append('thickness modifier')
    elif q['name'].startswith('Rain'):notes.append('rain')
    else:notes.append('open input')
   if not notes:notes.append('closed input')
   if m['faces']<7 and not q['modifiers']:notes.append('simple surface')
 if q['kind']=='MESH' and not m:issues.append('missing mesh data')
 for name in q.get('slots',[]):
  if name and (name not in ma or not ma[name].get('out')):issues.append('no shader output')
 if q['kind']=='LIGHT':
  if not all(map(math.isfinite,[q['watts'],*q['rgb']])) or q['watts']<0:issues.append('light setting')
  if not q['shadow']:issues.append('shadow setting')
  notes.append(q['type']+' light')
 if q['kind']=='CAMERA':
  if q['lens']<=0 or not 0<q['clipping'][0]<q['clipping'][1]:issues.append('lens or clip')
  notes.append(q['camera_type']+' camera')
 if q['kind']=='FONT':
  if not q['text'].strip():notes.append('empty text')
  notes.append('type')
 if q['kind']=='CURVE':
  if not q['paths'] or not q['points']:issues.append('empty sweep')
  notes.append('sweep')
 if q['kind']=='EMPTY':notes.append('rig or helper')
 return issues,notes
flags=Counter();classes=Counter();updates=Counter();defects=[];matches=Counter()
with open(now/'Crosswalk.csv','w',newline='') as dest:
 book=csv.writer(dest)
 book.writerow(['Stage','Assembled ID','Type','Frame','Inspection class','Input flags','Geometry witness','Standalone ID','Match basis','Standalone checklist row','Orbit row','Final record','Collections','Object data','Material slots','Modifier types','Parent','Render flag'])
 for i,q in enumerate(final['objects']):
  name=q['name'];role,orig,method=register[name]
  assert role==stages[q['scene']]
  x,notes=inspect(q);flags.update(x);classes.update(notes);matches[method]+=1
  if x:defects.append([name,x])
  link,meta=orb[(role,orig['name'])] if orig else ('',{})
  revised=name in w[role]['geometry']
  if revised:updates[role]+=1
  book.writerow([role,name,q['kind'],q['frame'],' + '.join(notes),', '.join(x) or 'clear','reopen digest' if revised else '',orig['name'] if orig else '',method,meta.get('Checklist row',''),link,entry['record']+'#/objects/'+str(i),' | '.join(q['groups']),q['asset'],' | '.join(x or '' for x in q.get('slots',[])),', '.join(m['type'] for m in q['modifiers']),q['parent'],q['visible']])
assert sum(matches.values())==len(objects)==len(register)
print('Classes',classes,'flags',flags,defects[:3],'geometry',updates)
r=dict(count=len(objects),collections=len(final['collections']),modifiers=sum(len(q['modifiers']) for q in objects.values()),classes=classes,observations=flags,flags=defects,correspondence=matches,geometry=updates,flat=[v['name'] for v in ma.values() if v['flat']],unconnected=[v['name'] for v in ma.values() if not v.get('out')],bad_links=[v['name'] for v in final['dependencies'] if not v['exists']])
(now/'Findings.json').write_text(json.dumps(r,ensure_ascii=False,indent=1)+'\n')

