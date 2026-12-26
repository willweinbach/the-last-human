/** Each room gets two ordinary eye positions, a close walk-up and an
 * inspection lens. Player images use the same deep focus, head height
 * and 66-degree vertical field of view as a new game. The separate insert
 * can approach the surface, using a 50 to 85 mm full-frame perspective. */
import {locations,rooms,roomAt,type Room,type Vec} from '../shared/site.ts'
import {HEIGHT,type Walking} from '../shared/walk.ts'
import assert from 'node:assert/strict'

type Player=[number,number,number,number,number]
type Insert=[number,number,number,number,number,number,number]
type StationSet={
 labels:[string,string,string,string]
 entrance:Player
 task:Player
 close:Player
 insert:Insert
}
export const study:Record<Room,StationSet>={
 spine:{
  labels:['Cold aisle from the entrance','Service and patch bays','Port and cable dressing','Witness capsule catch'],
  entrance:[0,11.62,0,1.625,-8.2],
  task:[.52,4.78,-1.21,1.52,1.52],
  close:[-1.055,9.16,-1.69,1.55,8.73],
  insert:[-1.014,1.345,2.22,-1.462,1.317,2.026,65]
 },
 lobby:{
  labels:['Front desk and waiting area','Intake workstations','Affidavit terminal','Affidavit stock and printer'],
  entrance:[1.43,14.65,-1.06,1.4,19.56],
  task:[-4.5,16.6,1.1,1.18,19.22],
  close:[.18,17.67,-.08,1.01,18.99],
  insert:[.804,1.389,19.422,.491,1.04,19.032,51]
 },
 compute:{
  labels:['Compute access aisle','Continuity equipment','Earlier build console','Continuity selector and contacts'],
  entrance:[4.26,-6.36,12.8,1.46,-6.6],
  task:[10.84,-6.88,13.37,1.3,-6.72],
  close:[6.84,-9.61,6.57,1.02,-10.78],
  insert:[12.666,1.134,-6.618,13.188,1.003,-6.253,61]
 },
 staff:{
  labels:['Inside the shift office','The recording desk','Call 041 and the handset','Tape hub and brushed frame'],
  entrance:[-4.74,6.25,-11.68,1.26,6.86],
  task:[-8.31,7.02,-10.24,1.04,6.38],
  close:[-8.88,5.96,-10.04,.93,6.15],
  insert:[-9.55,1.14,6.78,-10.04,1.16,6.81,65]
 },
 plant:{
  labels:['Electrical room from the access door','Transfer cabinet and services','Shutdown guard','Return spring and fasteners'],
  entrance:[4.17,6.37,10.28,1.41,6.27],
  task:[12.4,5.74,19.48,1.49,7.27],
  close:[18.74,6.89,19.82,1.37,6.6],
  insert:[19.23,1.74,6.28,19.87,1.66,6.43,54]
 },
 archive:{
  labels:['Archive access aisle','The case recorder','Consent ledger','Binder and paper edge'],
  entrance:[-4.23,-6.72,-13.1,1.4,-6.71],
  task:[-10.76,-6.34,-13.18,1.29,-6.72],
  close:[-6.59,-9.68,-6.68,.97,-10.7],
  insert:[-6.82,1.26,-10.01,-6.76,1.07,-10.73,55]
 },
 ops:{
  labels:['Night dispatch from North Hall','Dispatch and standby routing','Map and route terminal','Route selector keycaps'],
  entrance:[1.83,-14.28,-1.35,1.34,-19.58],
  task:[-.37,-17.12,.05,1.07,-19.29],
  close:[-7.7,-18.15,-7.72,1.05,-19.39],
  insert:[-.287,1.029,-18.771,-.084,.858,-19.056,54]
 }
}
export const distances=['entrance','task','close','insert'] as const
export function fieldViews(width=3840,height=2160){
 return locations.flatMap(room=>{
  const group=study[room]
  return distances.map((distance,index)=>{
   const [x,y,z,a,b,c,mm]=group.insert
   const player=(p:Player)=>[p[0],HEIGHT,p[1],p[2],p[3],p[4],66]
   const vfov=360/Math.PI*Math.atan(18*height/(width*mm))
   const camera=distance==='insert'?[x,y,z,a,b,c,vfov]:player(group[distance])
   return {room,name:'field-'+room+'-'+distance,place:rooms[room].name,subject:group.labels[index],distance,camera}
  })
 })
}

export function verifyField(w:Walking){
 const errors:string[]=[]
 for(const view of fieldViews()){
  const {camera:[x,y,z,tx,ty,tz,fov],room,name,distance}=view
  assert(roomAt(x,z)===room&&roomAt(tx,tz)===room,name)
  assert(y>.3&&ty>.3&&fov>0&&fov<90,name)
  if(distance==='insert')continue
  assert(y===HEIGHT&&fov===66,name)
  if(!w.clear(x,z))errors.push(name+' blocks a player')
  const sight:Vec=[tx,ty,tz]
  const far=Math.hypot(x-tx,y-ty,z-tz)
  if(far<.3)errors.push(name+' is too close')
  else if(w.occluded([x,y,z],[x+(sight[0]-x)*.55,y+(sight[1]-y)*.55,z+(sight[2]-z)*.55]))errors.push(name+' has a partly hidden view')
 }
 return errors
}
