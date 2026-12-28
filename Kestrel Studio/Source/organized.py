"""Derive human-readable section names without altering the production buffers."""
from mill import *
def arrange(batches,C):
 sections=json.loads((home/'Source/sections.json').read_text())
 cat={};report={}
 for i,o in batches.items():
  origin=sections[i];x=origin['title'];mode=origin['key'].split('/')[-3]
  label=x.replace('  /  ',' · ').strip()
  if i==27:label='Plant · L line legend'
  if i==47:label='Intake · exterior lites'
  if i==53:label='Operations · exterior lites'
  if i==63:label='Plant · clerestory'
  if i==106:label='Staff · window wall'
  o['section']=label;o['domain']=mode
  o['source_geometry']='Frozen site %03d'%i
  nm=('%03d   %s'%(i,label))[:53]
  if mode!='surface':nm+='   /   '+mode
  if o.parent:nm+='   ⚙'
  o.name=nm;o.data.name=nm
  room=o['source_room']
  if o.parent:role='Drive assemblies'
  elif label.startswith(('wall','frame','ceiling','floor','curtain','building','airflow','gate')):role='Structure'
  elif mode=='glass':role='Glazing'
  elif mode=='decal':role='Markings'
  elif label.startswith(('equipment','station','North · cold repair','radio','logs')):role='Controls'
  elif label.startswith(('rack','row','compute','vaults','archive')):role='Hardware'
  else:role='Fitout'
  if (room,role) not in cat:cat[room,role]=col(C[room].name.split('   ')[0]+'.   '+role,C[room])
  move(cat[room,role],o)
  if o.parent and o.parent.name not in cat[room,role].objects:move(cat[room,role],o.parent)
  report[str(i)]=[room,label,mode,len(o.data.polygons),o.name,role]
 for room,base in C.items():
  if room=='camera':continue
  target=col(base.name.split('   ')[0]+'.   Fixture circuits',base);cards=None
  for o in list(base.objects):
   if o.type=='LIGHT':
    if o.get('replaced_by'):
     if not cards:cards=col(base.name.split('   ')[0]+'.   Legacy sky power   •   off',base)
     move(cards,o)
    else:move(target,o)
 (home/'01 Audit/Facility departments.json').write_text(json.dumps(report,indent=1))
def thicken(batches):
 # Only truly planar standalone lenses are given a return. Solid optical units, cylinders, adhesive prints and screens retain their shapes.
 report={}
 for i,o in batches.items():
  if o.get('domain')!='glass' or i in [47,53,63,106]:continue
  d=o.data
  if len(d.polygons)>270:continue
  pos=np.empty(len(d.vertices)*3,np.float32);d.vertices.foreach_get('co',pos);pos=pos.reshape(-1,3)
  groups=[];used=set();adj=[[] for _ in d.vertices]
  for e in d.edges:
   a,c=e.vertices;adj[a].append(c);adj[c].append(a)
  for k in range(len(adj)):
   if k in used:continue
   current=[k];used.add(k)
   for z in current:
    for v in adj[z]:
     if v not in used:used.add(v);current.append(v)
   groups.append(current)
  if not groups:continue
  singles=all(len(g)==4 for g in groups)
  if not singles:continue
  # Closed six-face boxes may be exported with duplicated hard-edge normals. Reject touching panels.
  p=np.round(pos,5)
  if np.unique(p,axis=0).shape[0]!=len(pos):continue
  dims=[];plane=True
  for g in groups:
   rows=pos[g]-pos[g[0]];sing=np.linalg.svd(rows,compute_uv=False)
   if sing[2]>.000013:plane=False
   dims.append(float(sing[0]))
  if not plane:continue
  # Maintain the glass face plane. The return extends back toward its bezel.
  z=min(dims)
  if z<.009:continue
  thickness=max(.00027,min(.0031,z*.0022))
  mod=o.modifiers.new('Optical panel   /   %.2f mm'%(1000*thickness),'SOLIDIFY')
  mod.thickness=thickness;mod.offset=-1.;mod.use_rim=True;mod.use_even_offset=True
  edge(o,min(thickness*.161,.00024),2);report[i]=[o.name,len(groups),thickness]
 (home/'01 Audit/Lens returns.json').write_text(json.dumps(report,indent=1))
 print('Detailed individual glazing returns',len(report),flush=True)
