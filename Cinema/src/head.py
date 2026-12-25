from pathlib import Path
import numpy as np, gzip
base=Path('assets/vendor/mpfb/src/mpfb/data')
def head(sculpt='eve'):
 raw=(base/'3dobjs/base.obj').read_text().splitlines()
 a=np.array([line.split()[1:4] for line in raw if line.startswith('v ')],float)
 groups={}
 for l in raw:
  if l.startswith('g '):name=l.split(' ')[1];groups.setdefault(name,[])
  if l.startswith('f '):groups[name].append([int(n.split('/')[0])-1 for n in l.split()[1:]])
 def apply(target,mix):
  deltas=np.loadtxt(base/'targets'/(target+'.target.gz'))
  a[deltas[:,0].astype(int)]+=deltas[:,1:4]*mix
 isMale = sculpt=='atlas'
 sex='male' if isMale else 'female'
 ancestry={'atlas':(.48,.14,.38),'eve':(.08,.52,.40),'ada':(.32,.07,.61)}[sculpt]
 aging={'atlas':.35,'eve':.045,'ada':.42}[sculpt]
 for race,amount in zip(['african','asian','caucasian'],ancestry):
  for age,f in [('young',1-aging),('old',aging)]:
   apply(f'macrodetails/{race}-{sex}-{age}',amount*f)
  for side in ['left','right']:
   apply(f'expression/units/{race}/eye-{side}-closure',amount*1.025)
   apply(f'expression/units/{race}/eyebrows-{side}-inner-up',amount*(.26 if sculpt=='eve' else -.08))
 apply('head/head-square' if isMale else 'head/head-oval',.32)
 apply('head/head-age-incr',aging*.24)
 if sculpt=='eve':
  apply('head/head-scale-horiz-decr',.12)
  apply('nose/nose-curve-concave',.32)
 eyes=a[np.ravel(groups['joint-l-eye'])].mean(0)
 def norm(arr):return ((arr - [0,eyes[1],eyes[2]-.52])[:,[0,2,1]]*[1,-1,1])
 a=norm(a);verts=a;faces=groups['body']
 if __name__=='__main__':
  print(sculpt,a[np.unique(faces)].max(0))
  for i in ['joint-l-eye','joint-head','joint-neck','joint-jaw','joint-head-2','helper-l-eye']:
   loc=a[np.ravel(groups[i])];print(i,loc.mean(0).round(3),np.ptp(loc,0).round(3))
 filtered=[f for f in faces if a[f,2].max()>-1.85 and abs(a[f,0]).max()<1.8]
 keep=np.unique(filtered);reindex=np.full(len(a),-1,int);reindex[keep]=np.arange(len(keep))
 return a[keep],reindex[np.array(filtered)],a[np.ravel(groups['joint-l-eye'])].mean(0)
if __name__=='__main__':
 for name in ['ada','atlas','eve']:print(head(name)[0].shape)
