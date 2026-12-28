"""Back the exterior trims that were still separate visible skins.
Keep the animated ripple fields and original profile, material and UV information.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mill import *
import bmesh,collections
from manifold import shape
from seatwork import sockets
def join(bm,A,B,m=0):
 # A and B run in the same direction, matching their source rings.
 for i in range(len(A)):
  j=(i+1)%len(A);f=bm.faces.new((A[i],A[j],B[j],B[i]));f.material_index=m
def augment(obj):
 d=obj.data;n=d.name
 sums,p=shape(d)
 if not sums or not sums.get('open_shells'):return []
 fp,lab,ep,bad,wrong,free,inward,vol=p
 bm=bmesh.new();bm.from_mesh(d);bm.verts.ensure_lookup_table();bm.faces.ensure_lookup_table()
 pts=list(bm.verts);old=list(bm.faces);covered=[]
 for root in np.where(free)[0]:
  v=[pts[i] for i in np.where(lab==root)[0]]
  faces=[old[i] for i in np.where(fp==root)[0]]
  N=len(v);m=faces[0].material_index
  # Each body profile folds back into its substrate. Bridge open inner rings.
  if N==288 and n.startswith('Service fleet · pressed') and ' · boot' in n:join(bm,v[-72:],v[:72],m)
  elif N==192 and ' · gateArm' in n:join(bm,v[-48:],v[:48],m)
  elif N==220 and n.startswith('Service entrance ·'):join(bm,v[-44:],v[:44],m)
  elif N==432 and ' · ceramicCup' in n:
   # Follow the liquid down past the visible meniscus, close the fired foot and the hollow inner bowl.
   K=48;prev=v[-K:];center=sum((u.co for u in v[:K]),Vector())/K
   for height,r in ((.019,.037),(.0094,.0342),(.00491,.0317),(.0044,.0251)):
    step=[bm.verts.new(center+Vector((r*cos(i*pi*2/K),r*sin(i*pi*2/K),height))) for i in range(K)]
    join(bm,prev,step,m);prev=step
   bm.faces.new(prev).material_index=m;bm.faces.new(list(reversed(v[:K]))).material_index=m
  elif N==72 and n.startswith('Intake ·'):
   # Each stripe enters the slope of the enamel on both edges.
   K=36;center=sum((u.co for u in v[:K]),Vector())/K;prev=v[-K:]
   for row in (v[-K:],v[:K]):
    step=[bm.verts.new((center.x+(p.co.x-center.x)*.979,center.y+(p.co.y-center.y)*.979,p.co.z)) for p in row]
    join(bm,prev,step,m);prev=step
   join(bm,prev,v[:K],m)
  elif N==28 and ' · piping' in n:
   # Solid woven ribbon with the original two folds at the clip.
   shadow=[bm.verts.new(u.co-Vector((0,0,.00139))) for u in v]
   for i in range(0,26,2):
    bm.faces.new((shadow[i],shadow[i+1],shadow[i+3],shadow[i+2])).material_index=m
   idx=[*range(0,N,2),*range(N-1,-1,-2)]
   join(bm,[v[i] for i in idx],[shadow[i] for i in idx],m)
  else:
   # A moulded section can carry two coincident perimeter loops from the UV hand-off.
   # Join only spatially matching rims within this connected profile.
   boundary=[t for t in v if t.is_boundary]
   merged=bmesh.ops.find_doubles(bm,verts=boundary,dist=.000004)
   assert boundary and len(merged['targetmap'])*2==len(boundary),(n,N,len(faces),len(boundary),len(merged['targetmap']))
   bmesh.ops.weld_verts(bm,targetmap=merged['targetmap'])
  covered.append((N,len(faces)))
 # Only orient these tiny, independent components. Preserve native smoothing on the larger folded sections.
 for u in np.where(free)[0]:
  sr=old[np.where(fp==u)[0][0]]
  region={sr};visit=[sr]
  for f in visit:
   for edge1 in f.edges:
    for g in edge1.link_faces:
     if g not in region:region.add(g);visit.append(g)
  bmesh.ops.recalc_face_normals(bm,faces=visit)
 bm.normal_update();bm.to_mesh(d);bm.free();d.update()
 return covered

def build():
 b.context.view_layer.update()
 sockets()
 hits=collections.Counter()
 for o in s.objects:
  if o.type!='MESH':continue
  n=o.data.name
  if n.startswith(('Crew bag · stitched piece','Insert · keyPrint','Insert · dial','Insert · pad','Insert · capWear')):
   amount=.00137 if n.startswith('Crew') else .000331 if 'dial' in n else .000237 if 'pad' in n else .000129
   mod=o.modifiers.new('Turned cloth' if n.startswith('Crew') else 'Substrate','SOLIDIFY');mod.thickness=amount;mod.offset=-1.;mod.use_rim=True
   if n.startswith('Crew'):edge(o,.00026,3)
   hits['canvas' if n.startswith('Crew') else 'printed inserts']+=1
  elif n.startswith(('Intake · suspended ceiling','Maintenance · apron kit','Service fleet ·','Service entrance · access','Plant access ·','Service yard ·','South elevation ·','East plant ·','Cantilever ·','Mechanical deck ·')) and n.split(' · ')[-1].split('.')[0] in ('black','rubber','boot','gateArm','piping','ceramicCup','escutcheon','dry_graphite','fleet','safety','iron'):
   covered=augment(o)
   if covered:hits[n.split(' · ')[-1].split('.')[0]]+=len(covered)
 print('RIM WORK',dict(hits),flush=True)


if __name__=='__main__':
 build()
 from manifold import shape
 bad=[]
 for d in D.meshes:
  if d.name.startswith(('Intake · suspended ceiling','Maintenance · apron kit','Service fleet · pressed','Service entrance · access')):
   q,_=shape(d)
   if any(q.get(key) for key in ['open_shells','winding_shells','inward_closed','zero_volume']):bad.append((d.name,q))
 print('RIM ISSUES',len(bad),bad[:3],flush=True)
 assert not bad

