"""Final revision of the reopened assembly. Stage revisions use the same operations.
Keeps all source objects editable. Run via Blender --python-exit-code 1.
"""
from pathlib import Path
import sys,os,json,hashlib,numpy as np
import bpy as b
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mill import home,save
import benchwork,light_seat,seats,clear_rack,runoff,confirm_release as audit
D=b.data
def fuse(scene):
 left,right=sorted((o for o in scene.objects if o.type=='FONT' and o.data.body.startswith('FUSES    /    F')),key=lambda x:x.data.body)
 old=right.data.body
 assert left.data.body.endswith('F01–F06') and old.endswith('F07–F012'),(left.data.body,old)
 right.data.body=old.replace('F07–F012','F07–F12')
 assert not right.animation_data and len(right.constraints)==0
 right.name=right.data.body;right.data.name=right.data.body
 # Preserve the same type size as the matching first bank.
 right.scale=left.scale.copy()
 print('FUSE',old,right.data.body,tuple(right.scale),flush=True)
 return dict(old=old,new=right.name,text=right.data.body)
def geometry(scene):
 # Validate every changed vertex and point on reopen, not only object counts.
 rows={}
 for o in scene.objects:
  if o.get('source_room')=='spine' and o.get('batch') in range(372,380):
   d=o.data
   values=[]
   for name in ('Instrument','Reflectance'):
    col=np.empty(len(d.vertices)*4,'f')
    d.color_attributes[name].data.foreach_get('color',col)
    values.append(hashlib.sha256(col.tobytes()).hexdigest())
   rows[o.name]=values
  if (o.name.startswith(('Overhead drop  /  cast boot','Strut hangers and cross rails','Fire stair   /   cradles and ventilation','Air inlet   /   pluggable ','HV   /   Spun inlets and square spigots'))
      or '· ceramicCup' in o.name or ('Intake · suspended ceiling' in o.name and 'escutcheon.001' in o.name) or (o.name.startswith('Landing ') and 'Guard rails' in o.name)):
   d=o.data
   if o.type=='MESH':
    v=np.empty(len(d.vertices)*3,'f');d.vertices.foreach_get('co',v)
    assert np.isfinite(v).all()
    a=[len(d.vertices),len(d.polygons),hashlib.sha256(v.tobytes()).hexdigest()]
   elif o.type=='CURVE':
    pts=[[list(p.co) for p in s.points]for s in d.splines]
    a=[d.bevel_depth,d.bevel_resolution,audit.digest(pts)]
   else:continue
   rows[o.name]=[list(o.scale),a]
 return rows
def witness():
 out={}
 for s in D.scenes:
  role=s.get('kestrel_scene',s.name)
  out[role]={'geometry':geometry(s),
    'light':[[o.name,bool(o.visible_transmission)] for o in sorted(s.objects,key=lambda x:x.name) if o.name in ('plant · work · 207','plant · work · 208')],
    'label':sorted([o.name,o.data.body] for o in s.objects if o.type=='FONT' and o.data.body.startswith('FUSES    /    F'))}
 out['metals']={m.name:float(benchwork.bsdf(m).inputs['Anisotropic'].default_value) for m in D.materials if m.get('surface_class') in ('Instrument metalwork','Formed metal')}
 out['surveys']={m.name:sorted(n.node_tree.name for n in m.node_tree.nodes if n.type=='GROUP' and n.node_tree and n.node_tree.name.startswith('Runoff   /   ')) for m in D.materials if m.get('continuous runoff')}
 return out
def apply(s,role,with_fans):
 res={}
 if role=='Incident':
  res['overhead']=clear_rack.apply(s)
  assert res['overhead']['drops_adjusted']==144 and res['overhead']['hanger_vertices_moved']==760
  print('Overheads',res['overhead'],flush=True)
  import direction
  res['arrow']=direction.apply(s)
  s['edition']='v041';s['release']='v041'
 elif role=='Approach':
  res['cup']=benchwork.cup(s)
  import porcelain
  res['porcelain']=porcelain.apply(s)
 elif role=='Campus':
  res['metals']=benchwork.metals()
  res['air']=benchwork.inlets(s)
  res['breaker']=light_seat.apply(s)
  import floor_backs
  res['register_bores']=floor_backs.apply(s)
  assert res['register_bores']==4608 and floor_backs.apply(s)==0
  res['fuses']=fuse(s)
  print('PRACTICALS',res['breaker'],flush=True)
 else:raise ValueError(role)
 if role in ('Campus','Approach'):
  res['hinge']=seats.apply(s)
  if with_fans:
   import fan_seat
   res['fans']=fan_seat.apply(s)
   print('MOUNTS',role,res['fans'],flush=True)
 return res
def main():
 item=Path(D.filepath).resolve()
 scenes={s.get('kestrel_scene') or item.stem.split()[0]:s for s in D.scenes}
 master=len(scenes)==3;with_fans=not os.getenv('K_SKIP_FANS')
 if master:
  unit=scenes['Incident']
  manifest=json.loads(unit['kestrel_assembly'])
  assert manifest['before']==audit.snapshot()
  assert set(scenes)=={'Campus','Approach','Incident'}
  assert with_fans
  target=home/'Kestrel 07.blend'
  report=home/'01 Audit'/'Finishing.json'
 else:
  assert len(scenes)==1
  dest=sys.argv[sys.argv.index('--')+1].replace('_',' ')
  target=home/'02 Stages'/(dest+'.blend')
  assert target!=item
  report=home/'Work'/(dest+'-finish.json')
 notes={'file':target.name,'source':item.name,'adjustments':{}}
 for role,s in scenes.items():
  notes['adjustments'][role]=apply(s,role,with_fans)
  s['studio_revision']='assembly 03' if master else target.stem
 if 'Approach' in scenes or 'Campus' in scenes:notes['weathering']=runoff.apply()
 b.context.view_layer.update()
 expected=witness()
 if master:
  after=audit.snapshot();before=manifest['before']
  assert all(after[k]==before[k] for k in ['objects','materials','cameras','lights','actions','action_sha256','keyframes'])
  for key,state in after['scenes'].items():
   assert [k for k in state if k!='hierarchy_sha256' and state[k]!=before['scenes'][key][k]]==[],key
  assert len(expected['metals'])==37 and len(expected['surveys'])==10
  assert all(len(lst)==3 for lst in expected['surveys'].values())
  notes['original']=before
  manifest['before']=after
  manifest['finish_digest']=audit.digest(expected)
  unit['kestrel_assembly']=json.dumps(manifest,ensure_ascii=False,separators=(',',':'))
 notes['snapshot']=expected
 report.write_text(json.dumps(notes,ensure_ascii=False,indent=1,default=str))
 print('WITNESS',audit.digest(expected),flush=True)
 save(target,orphans=False)
 print('CLOSED',target,target.stat().st_size,flush=True)
if __name__=='__main__':main()
