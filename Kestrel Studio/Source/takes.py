"""Place native action slots on the editorial timeline. No drivers or hooks are required on file open."""
from mill import *
base=home/'00 Original v001/Cinema/work/stages'
timing=json.loads((home/'Source/timing.json').read_text())
def channels(a):
 for layer in a.layers:
  for strip in layer.strips:
   for bag in strip.channelbags:
    for fc in bag.fcurves:yield fc
def strip(target,action,start,end,track,label=None,extrapolation='NOTHING',first=1):
 data=target.animation_data_create()
 tr=data.nla_tracks.get(track) or data.nla_tracks.new();tr.name=track
 st=tr.strips.new(label or action.name,start,action)
 st.action_slot=next(q for q in action.slots if q.target_id_type==target.id_type)
 st.action_frame_start=first;st.action_frame_end=first+(end-start)
 st.frame_start=start;st.frame_end=end;st.scale=1.
 st.extrapolation=extrapolation;st.blend_type='REPLACE'
 assert abs(st.frame_start-start)<.001 and abs(st.frame_end-end)<.001,(st.frame_start,st.frame_end,start,end)
 return st
def rest(target,key,values):
 # NLA gaps otherwise fall back to Blender defaults, which puts travelling mechanisms at the origin.
 for k,y in values:
  setattr(target,key,y);target.keyframe_insert(data_path=key,frame=k)
 data=target.animation_data;a=data.action
 a.name='Rest   /   '+target.name
 data.action=None
 for fc in channels(a):
  for pt in fc.keyframe_points:pt.interpolation='LINEAR'
 return strip(target,a,1,s.frame_end,'01   /   Continuous service',extrapolation='HOLD')
def ease(x):
 t=max(0.,min(1.,x));return t*t*(3-2*t)
def rig(reg,doc,active):
 for j,target in reg.items():
  if target not in active:continue
  q=doc['actors'][j]['spec'];kind=q['type'];part=q.get('part');code=q['id']
  step=4 if kind in ('droid','camera') else s.frame_end
  path='location' if kind in ['uplink','droid'] else 'rotation_euler'
  origin=target.location.copy();values=[]
  for k in list(range(1,s.frame_end,step))+[s.frame_end]:
   t=(k-1)/24;xyz=Vector((0.,0.,0.))
   if path=='location':xyz=origin.copy()
   if kind=='droid':
    north=code.endswith('north');g=t*(.239 if north else .182)+(.2 if north else 2.2)
    xyz.x+=1.614*(ease(.5+.69*sin(g))*2-1)
    if part!='chassis':xyz.z+=.627*(ease(.5+.69*sin(g*1.87+.49))*2-1)
   if kind=='camera':xyz.z=sin(t*.3+j*.784)*.51
   if kind=='fan':
    if q['axis']=='x':xyz.x=t*q['rate']
    elif q['axis']=='z':xyz.y=-t*q['rate']
    else:xyz.z=t*q['rate']
   if kind=='beacon':xyz.z=t*q['rate']+(j%20)*1.7
   if kind=='station' and part=='needle':xyz.x=-.94
   values.append((k,xyz))
  rest(target,path,values)
def footage(batches,walk):
 caps={}
 for name,item in timing.items():
  for label in ('panels','live'):
   if not label in item:continue
   q=item[label];slot=q.get('slot',q.get('row'));key=(113 if label=='panels' else 117,slot)
   caps.setdefault(key,[]).append((name,label,q,item['shot']))
 for k,o in batches.items():
  seg=walk.doc['batches'][k];start=seg['start'];i=seg['first']
  v=walk.points[start:start+seg['vertices']];triangles=(walk.indices[i:i+seg['count']]-start).reshape(-1,3)
  ids=v['sheet'].astype(np.uint16)|((v['pbr'][:,2].astype(np.uint16)&224)<<3)
  for typ in (113,117):
   mask=ids[triangles[:,0]]==typ
   if not mask.any():continue
   tri_ids=np.flatnonzero(mask);uv=v["uv"][triangles[mask]].mean(axis=1)/65535.
   slots=(np.floor(uv[:,1]*4)*4+np.floor(uv[:,0]*4) if typ==113 else np.floor(uv[:,1]*3)).astype(int)
   for slot in np.unique(slots):
    key=typ,int(slot)
    if key not in caps:continue
    refs=tri_ids[slots==slot];prim=o.data.polygons[int(refs[0])]
    m=o.data.materials[prim.material_index].copy();o.data.materials.append(m)
    role='Feed' if typ==117 else 'Station';m.name='Media   /   '+role+'   /   %02d'%slot
    for face in refs:o.data.polygons[int(face)].material_index=len(o.data.materials)-1
    t=m.node_tree;link=t.links.new
    src=next(n for n in t.nodes if n.type=='TEX_IMAGE' and n.image and n.image.filepath.lower().endswith('studio.webp' if typ==117 else 'displays-0.png'))
    coords=t.nodes.new('ShaderNodeTexCoord');coords.location=(-2950,1211)
    node=t.nodes.new('ShaderNodeVectorMath');node.operation='MULTIPLY_ADD';node.location=(-2643,1227);node.label='Decode original instrument cell'
    node.inputs[1].default_value=(4.,4.,1.) if typ==113 else (1.,3.,1.)
    node.inputs[2].default_value=(-(slot%4),slot//4-3.,0.) if typ==113 else (0.,slot-2.,0.)
    link(coords.outputs['UV'],node.inputs[0])
    dest=[l.to_socket for l in src.outputs[0].links];feed=src.outputs[0]
    for j,(name,label,q,sh) in enumerate(caps[key]):
     p=home/'Media/Playout'/label/name/'0001.png'
     f=sh['start']+1;end=sh['end']
     tex=t.nodes.new('ShaderNodeTexImage');tex.location=(-2293,1572+414*j);tex.extension='EXTEND';tex.label=name+'   /   '+str(f)+'–'+str(end)
     im=D.images.load(str(p),check_existing=False);im.name='Playout   /   '+label+'   /   '+name
     if q['frames']!=1:
      assert q['frames']==end-f+1
      im.source='SEQUENCE';u=tex.image_user
     tex.image=im
     u=tex.image_user
     if q['frames']>1:u.frame_start=f;u.frame_offset=0;u.frame_duration=q['frames'];u.use_auto_refresh=True;u.use_cyclic=False
     link(node.outputs[0],tex.inputs[0])
     mix=t.nodes.new('ShaderNodeMixRGB');mix.location=(-1832+j*235,1589+301*j);mix.label='Cue   /   '+name
     link(feed,mix.inputs[1]);link(tex.outputs[0],mix.inputs[2]);feed=mix.outputs[0]
     for pos,val in [(f-1,0),(f,1),(end,1),(end+1,0)]:
      mix.inputs[0].default_value=val;mix.inputs[0].keyframe_insert(data_path='default_value',frame=pos)
    for dst in dest:link(feed,dst)
    action=t.animation_data.action;action.name='Cue   /   '+role+'   /   %02d'%slot
    for fc in channels(action):
     for p in fc.keyframe_points:p.interpolation='CONSTANT'
    m['source_batch']=int(k);m['source_faces']=len(refs);m['cues']=', '.join(x[0] for x in caps[key])
    print('CUE',key,k,len(refs),m['cues'],flush=True)
    del caps[key]
 assert not caps,caps
def rolling():
 # Original action data are preserved in the separate Approach scene. Repeat five seconds of storms in Campus.
 for a in list(D.actions):
  if a.name.startswith('Roof fan'):
   for fc in channels(a):fc.extrapolation='LINEAR'
  elif a.name.startswith(('Cooling ·','Wind driven','Rain in light','Rain · reflected','EXT · hazard','EXT · Saturated','Roadside flash')):
   for fc in channels(a):
    if any(mod.type=='CYCLES' for mod in fc.modifiers):continue
    mod=fc.modifiers.new('CYCLES');mod.mode_after='REPEAT';mod.mode_before='REPEAT'
def build(s,reg,lights,batches,C,walk,steps):
 unit=link(C['camera'],'Unit B   /   Interior cuts',D.cameras.new('Unit B   /   36 mm'))
 unit.data.sensor_width=36;unit.data.sensor_fit='HORIZONTAL';unit.data.clip_start=.006;unit.data.clip_end=600;unit.data.dof.use_dof=False
 unit.data.display_size=.176
 unit['purpose']='17 original trajectories, with a hold where the edit cuts away. Select this camera to follow the interior film.'
 source=[];active=set();ill=set()
 for n,(name,item) in enumerate(timing.items(),1):
  frame=item['shot']['start']+1;end=item['shot']['end']
  title='G%02d   /   '%n+name
  s.timeline_markers.new(title,frame=frame)
  with D.libraries.load(str(base/(name+'.blend')),link=False) as (f,g):
   names=f.actions[:];g.actions=names[:]
  for raw,a in zip(names,g.actions):
   if raw=='Unit AAction':targets=[unit,unit.data]
   elif raw.startswith('Actuator   /   '):
    actor=int(raw.split('   /   ')[-1].split('Action')[0]);targets=[reg[actor]];active.add(reg[actor])
   elif raw.startswith('house   /   '):
    lx=int(raw.split('   /   ')[-1].split('Action')[0]);targets=[lights[lx].data];ill.add(lx)
   else:raise ValueError((name,raw))
   a['source_take']=name;a['source_action']=raw
   a.name='G%02d   /   '%n+name+'   /   '+raw.replace('Actuator   /   ','').replace('Action','')
   source.append((a,targets,frame,end,title))
  s['source_'+name]=frame
 assert len(source)==205,len(source)
 rolling();rig(reg,walk.doc,active)
 for ix in sorted(ill):
  o=lights[ix];amt=o.data.energy;nom=o['nominal_power']
  if hasattr(o.data,'exposure') and amt>0 and nom>0:o.data.exposure+=math.log2(amt/nom)
  else:
   if nom>0:o.data.color=tuple(c*amt/nom for c in o.data.color)
  rest(o.data,'energy',[(1,nom),(s.frame_end,nom)])
 for a,targets,f,end,title in source:
  for target in targets:
   strip(target,a,f,end,'02   /   Unit B',title,extrapolation='HOLD' if target in [unit,unit.data] else 'NOTHING')
 print('Attached',len(source),'native actions across',len(active),'actuators and',len(ill),'luminaires',flush=True)
 # The original camera track spans just the takes, survey positions remain independent.
 footage(batches,walk)
 for name,item in timing.items():
  sh=item['shot']
  for phase,frame in [('from',sh['start']+1),('to',sh['end'])]:
   s.frame_set(frame);expected=Vector(walk.point(sh[phase][:3]));e=unit.matrix_world.translation-expected
   if e.length>.0002 or abs(unit.data.lens-sh['lens'])>.0005:raise ValueError((name,phase,frame,e[:],unit.data.lens))
 s.frame_set(1)
 print('Validated 34 original camera endpoints',flush=True)
