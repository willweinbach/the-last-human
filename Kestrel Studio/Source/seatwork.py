"""Machine tamper-resistant socket recesses and seat the dark inserts.
Retain the factory datum, head, socket, tamper pin, material and motion parents.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mill import *
import bmesh,collections
from manifold import attr,islands
def units(d,counts):
 n=len(d.vertices);lab=islands(n,attr(d.edges,'vertices',2))
 sizes=np.bincount(lab,minlength=n)
 pieces=np.flatnonzero(np.isin(sizes,counts))
 if not len(pieces):return
 values=attr(d.vertices,'co',3,np.float32).astype('d')
 groups=np.argsort(lab,kind='stable');ends=sizes.cumsum()
 for i in pieces:
  g=groups[ends[i]-sizes[i]:ends[i]]
  yield g,values[g]
group=('Cantilever ·','South elevation ·','Plant access ·','Service yard ·','Service entrance ·','Service fleet ·','East plant ·','Maintenance ·')
def sockets(test=False):
 entries=collections.defaultdict(lambda:collections.defaultdict(list));seen=set()
 for o in s.objects:
  if o.type!='MESH' or o.data in seen:continue
  if not o.data.name.startswith(group):continue
  seen.add(o.data);head,_,key=o.data.name.rpartition(' · ')
  key=key.split('.')[0]
  if key not in ['black','chrome','steel']:continue
  sizes={'black':[36],'chrome':[20],'steel':[120]}[key]
  T=np.asarray(o.matrix_world)
  for g,v in units(o.data,sizes):
   pts=v@T[:3,:3].T+T[:3,3]
   top=pts[-{'black':36,'chrome':10,'steel':24}[key]:]
   c=np.mean(top,axis=0)
   r=np.linalg.norm(top-c,axis=1)
   if key=='black':
    if not (.519<r.min()/r.max()<.617):continue
    if not (.00048<r.max()<.0082):continue
   entries[head][key].append((o,g,pts,c,float(r.max())))
 failures=[];matched=[];fixed=collections.Counter()
 for kind,tables in entries.items():
  for record in tables['black']:
   ob,g,pts,c,maxr=record;r=maxr/.439
   pairs=[];errors=[]
   for key,rho in [('steel',.48),('chrome',.079)]:
    options=tables[key]
    if not options:errors.append((key,'missing'));continue
    cost=np.linalg.norm(np.asarray([a[3] for a in options])-c,axis=1)/r
    record2=options[int(cost.argmin())];error=abs(record2[-1]/r-rho)
    if min(cost)>.073 or error>.011:errors.append((key,round(float(min(cost)),4),round(error,5)))
    pairs.append(record2)
   if errors:
    failures.append([ob.name,c.round(4).tolist(),round(r,5),errors]);continue
   fixed[kind]+=1;matched.append((record,*pairs,r))
 print('LOBE FIT',len(matched),dict(fixed),'misses',len(failures),failures[:4],flush=True)
 if test:return
 if failures:raise AssertionError(failures[:3])
 machine(matched)



def machine(matched):
 models={};before={};frames={}
 def access(o):
  d=o.data
  if d not in models:
   bm=bmesh.new();bm.from_mesh(d);bm.verts.ensure_lookup_table();bm.faces.ensure_lookup_table()
   models[d]=bm;before[d]=list(bm.verts)
  if o not in frames:frames[o]=o.matrix_world.inverted()
  return models[d],before[d],frames[o]
 def centered(p,n):return p-np.expand_dims((p-p.mean(0))@n,1)*n
 def oriented(links,n):
  normal=np.cross(links[1]-links[0],links[2]-links[0])
  return normal.dot(n)>=0
 def face(bm,vertices,material=0,smooth=False):
  f=bm.faces.new(vertices);f.material_index=material;f.smooth=smooth
  return f
 def join(bm,outer,inner,mat,rounds=False):
  for j in range(len(outer)):
   i=(j+1)%len(outer)
   face(bm,[outer[j],outer[i],inner[i],inner[j]],mat,rounds)
 def bridge(bm,big,small,mat):
  # Join a 24 point rim to the 36 point drive. Both contours face outwards.
  L=len(big);N=len(small)
  a=b=0
  while a<L or b<N:
   row=[big[a%L]];v=small[b%N]
   if (a+1)*N<(b+1)*L:
    a+=1;row.append(big[a%L])
   elif (a+1)*N>(b+1)*L:
    b+=1;row.append(small[b%N])
   else:
    a+=1;b+=1;row.extend([big[a%L],small[b%N]])
   face(bm,[*row,v],mat)
 def cap(vertices):
  f=[q for q in vertices[0].link_faces if len(q.verts)==len(vertices) and set(q.verts)==set(vertices)]
  assert len(f)==1
  return f[0]
 scaled=[];registered=[]
 for (bo,bix,bp,bc,_),(so,six,sp,sc,_),(co,cix,cp,cc,_),r in matched:
  # New pressed head, six driving flanks and axial pin. Work in double precision around the face.
  head,bases,tr=access(so)
  outer=[bases[i] for i in six[-24:]]
  top=cap(outer);m=top.material_index
  outer=list(top.verts)
  lookup={bases[j]:p for j,p in zip(six,sp)}
  x=np.asarray([lookup[q] for q in outer])-sc
  axis=np.cross(x,np.roll(x,-1,axis=0)).mean(0);axis/=np.linalg.norm(axis)
  assert axis.dot(cc-sc)>0,(so.name,sc,axis,cc)
  head.faces.remove(top)
  raw=bp-bc;raw=raw-(raw@axis)[:,None]*axis
  flip=np.cross(raw,np.roll(raw,-1,axis=0)).mean(0).dot(axis)<0
  if flip:raw=raw[::-1]
  start=np.argmax(raw@x[0]/np.linalg.norm(raw,axis=1))
  raw=np.roll(raw,-start,axis=0)
  rows=[outer]
  for depth,frac in [(0,1.031),(.033,1.),(.265,.949),(.288,.91)]:
   proj=sc+frac*raw-depth*axis*r
   verts=[head.verts.new(tr@Vector(q)) for q in proj]
   if len(rows)==1:bridge(head,rows[-1],verts,m)
   else:join(head,rows[-1],verts,m)
   rows.append(verts)
  face(head,rows[-1],m)
  # A dark oxide layer follows the base of the drive. Its underside is seated on the steel.
  black,old,inv=access(bo);prev=[old[j] for j in bix];lid=cap(prev);mat=lid.material_index
  black.faces.remove(lid)
  if flip:prev=prev[::-1]
  prev=prev[start:]+prev[:start]
  # Preserve all original face coordinates tangentially on the newly recessed floor.
  for q,v in zip(prev,sc+.909*raw-.251*axis*r):q.co=inv@Vector(v)
  back=[black.verts.new(inv@Vector(v)) for v in sc+.906*raw-.2882*axis*r]
  face(black,prev,mat);join(black,back,prev,mat);face(black,list(reversed(back)),mat)
  # The same ten-sided stud remains centered with its base let into the socket floor.
  chrome,pins,ip=access(co)
  for j,v in zip(cix[:10],cp[:10]):
   pins[j].co=ip@Vector(v-(np.dot(v-sc,axis)+.291*r)*axis)
  scaled.append(r);registered.append(dict(base=bo.name,point=sc.tolist(),normal=axis.tolist(),radius=r))
 for d,bm in models.items():
  bm.normal_update();bm.to_mesh(d);d.update();bm.free()
 if not os.getenv('K_STAGE'):
  (home/'Work'/'Socket map.json').write_text(json.dumps(registered,ensure_ascii=False,indent=1))
 print('SOCKETS',len(scaled),'across',len(models),'meshes. Radii',min(scaled),max(scaled),flush=True)


if __name__=='__main__':
 import manifold
 sockets()
 failures=[]
 for d in D.meshes:
  if not d.name.startswith(group) or d.name.split(' · ')[-1].split('.')[0] not in ('chrome','black','steel'):continue
  q,_=manifold.shape(d)
  if q and (q['inward_closed'] or q['winding_shells'] or q['zero_volume']):failures.append((d.name,q))
 print('SOCKET ERRORS',len(failures),failures[:3],flush=True)
 assert not failures

