import type {LevelIndex} from '../../shared/level.ts'
import type {Room} from '../../shared/site.ts'

// Reflection indices are only valid for the precise physical arrangements
// in the bake. Validate these against the restored set before using them.
export function fixtureStrips(level:LevelIndex):[number,number,number,number]{
  const strips=(room:Room,length:number,x:number[],z:number[],office=false)=>{
   const ls=level.lamps.map((l,i)=>({l,i})).filter(({l})=>
    l.room===room&&l.circuit==='house'&&Math.abs(l.size[1]-length)<.001)
   const aligned=ls.length===x.length*z.length&&ls.every(({l,i},k)=>{
    const col=room==='plant'?k%x.length:Math.floor(k/z.length)
    const row=room==='plant'?Math.floor(k/x.length):k%z.length
    return i===ls[0].i+k&&Math.abs(l.p[0]-x[col])<.32&&Math.abs(l.p[2]-z[row])<.001&&
     l.n[1]<-.999&&(office?l.u[0]>.999:l.u[2]<-.999)
   })
   return aligned?ls[0].i:-1
  }
  return [
   strips('ops',2.651,[-9.64,-5.77,-1.84,1.84,5.77,9.64],[-14.989,-18.402,-22.18]),
   strips('staff',2.182,[-5.54,-9.31,-13.49,-17.59],[2.275,6.58,10.832],true),
   strips('plant',2.42,[5.34,9.82,14.39,18.62],[2.18,5.52,7.69,11.61]),
   strips('lobby',6.466,[0],[18.262,19.812])
  ]
}
