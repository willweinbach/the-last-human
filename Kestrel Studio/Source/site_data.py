from pathlib import Path
import sys,os,json,numpy as np,collections,csv
home=Path(__file__).resolve().parents[1];D=home/'Work/Site'
doc=json.loads((D/'site.json').read_text());layers=json.loads((D/'layers.json').read_text())
DT=np.dtype([('p','<f4',3),('n','i1',3),('sheet','u1'),('uv','<u2',2),('light','<u2',2),('albedo','u1',4),('pbr','u1',4)])
points=np.memmap(D/'vertices.bin',dtype=DT,mode='r');indices=np.memmap(D/'indices.bin',dtype='<u4',mode='r')
assert len(points)==doc['nVerts'] and len(indices)==doc['nIndices']
def material(ix):
 role=layers['semantic'].get(str(ix),'')
 name=layers['plates'][ix-128] if 128<=ix<1024 else role or layers['sheets'][ix-1024+111 if ix>=1024 else ix-1]
 return name
def use(seg):
 start=seg['start'];i=seg['first'];p=slice(start,start+seg['vertices']);f=slice(i,i+seg['count'])
 return points[p],(indices[f].reshape(-1,3)-start)
def ids(v):return v['sheet'].astype(np.uint16)|((v['pbr'][:,2].astype(np.uint16)&224)<<3)
def survey():
 records=[]
 for i,seg in enumerate(doc['batches']):
  v,f=use(seg)
  mat=ids(v);di=collections.Counter(mat[f[:,0]].tolist())
  center=np.mean(seg['bounds'],axis=0);size=np.diff(seg['bounds'],axis=0)[0]
  mi,ma=seg['bounds']
  principal=[material(k) for k,n in di.most_common(6)]
  uniform=seg['mode'] in ['glass','surface'] and max(size[0],size[2])<.8
  sel=bool(mi[0]<-21.221 or ma[0]>21.221 or mi[2]<-24.225 or ma[2]>22.433)
  records.append(dict(i=i,room=seg['room'],mode=seg['mode'],actor=seg.get('actor'),faces=len(f),materials=principal,ntypes=len(di),bounds=seg['bounds'],offsite=sel))
  if sel:print(i,seg['room'],seg['mode'],len(f),[[round(z,2) for z in p] for p in seg['bounds']],principal[:4])
 (home/'01 Audit'/'Site batches.json').write_text(json.dumps(records,indent=1))
if __name__=='__main__':survey()
