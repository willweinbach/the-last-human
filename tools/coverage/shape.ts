/** Topological signatures of geometry.ts factory patterns. No object names
 * survive the level export, so leave unmatched custom geometry unclassified.
 * Counts correspond to mesh topology, regardless of visibility. */
import {Model} from '../level/geometry.ts'
import * as M from '../level/material.ts'
function signature(m:M.Paint){
 const maker=new Model()
 maker.box([0,0,0],[1,1,1],m,.02)
 const sample=[...maker.sections.values()][0]
 return sample.ids.slice(0,sample.count)
}
// Locally projected panels retain the original 24-vertex bevel net. Stock
// is unfolded into 48 vertices. Recognize both, including older exports.
const local=signature(M.area('abs')),unfolded=signature(M.abs)
function match(ids:Uint32Array,k:number,stop:number){
 const v=ids[k]
 if(k+132>stop)return false
 const template=ids[k+36]-v===local[36]&&ids[k+37]-v===local[37]?local:unfolded
 if(template.length!==132||ids[k+36]-v!==template[36])return false
 for(let j=1;j<template.length;j++)if(ids[k+j]!==template[j]+v)return false
 return true
}
export const patterns=['other','quad','box-plane','bevel-edge','bevel-tip','disc','ring']
export function patternsFor(ids:Uint32Array,k:number,end:number,out:Uint8Array,ring?:(first:number,n:number)=>void){
 while(k<end){
  const a=ids[k],b=ids[k+1],c=ids[k+2]
  if(b===a+1&&c===a+2&&match(ids,k,end)){
   out.fill(2,k/3,k/3+12)
   for(let j=k+36;j<k+132;j+=3){
    const u=Math.floor((ids[j]-a)/8),v=Math.floor((ids[j+1]-a)/8),w=Math.floor((ids[j+2]-a)/8)
    out[j/3]=u!==v&&u!==w&&v!==w?4:3
   }
   k+=132;continue
  }
  if(b===a+1&&c===a+2&&ids[k+3]===a&&ids[k+4]===c){
   let next=k
   while(next<end&&ids[next]===a&&ids[next+1]===a+1+(next-k)/3&&ids[next+2]===ids[next+1]+1)next+=3
   if(next<end&&ids[next]===a&&ids[next+1]===a+1+(next-k)/3&&ids[next+2]===a+1){
    out.fill(5,k/3,next/3+1);k=next+3;continue
   }
  }
  if(b===a+1&&k+6<=end&&ids[k+3]===c&&ids[k+5]===a){
   if(c===a+2&&ids[k+4]===a+3){out[k/3]=out[k/3+1]=1;k+=6;continue}
   if(c>=a+5&&ids[k+4]===c-1){
    const n=c-a-2
    let next=k
    for(let j=0;j<n&&next+6<=end;j++){
     if(ids[next]!==a+j||ids[next+1]!==b+j||ids[next+2]!==c+j||ids[next+3]!==c+j||ids[next+4]!==c+j-1||ids[next+5]!==a+j)break
     next+=6
    }
    if(next===k+n*6){out.fill(6,k/3,next/3);ring?.(a,n);k=next;continue}
   }
  }
  k+=3
 }
}
