import {isPrint,sheetIndex,surfaceID} from '../../shared/surface-id.ts'
import {plates,PRINT,type Plate} from '../../shared/plates.ts'
import {sheets,type Sheet} from '../../shared/library.ts'
import {STRIDE} from '../../shared/level.ts'
import {unit,cross} from './frame.ts'
import type {Chart,Segment} from './geometry.ts'

/** Millimetre-scale contact lighting for broad, cluttered receivers. The
 * allocations refer to the stock, so a new desk still receives the same
 * detail when moved. The reference pitch across the building is 30/m. */
export function contactPitch(stock:Sheet|Plate,base:number,y:number,up:number){
 if(Math.abs(up)<.035){
  if(stock==='officeCork')return 216
  if(base>=6&&(stock==='wallGuard'||stock==='serviceKick'))return 204
 }
 if(up<.966||y<.65||y>1.29)return 0
 switch(stock){
  case 'deskWear':case 'beechDesk':return 340
  case 'wood':return base>1.4?228:0 // table tops, not inside cabinets
  case 'intakeStone':return y>.95?240:0 // exposed upper slab
  case 'counterTop':return 210
  case 'vaultPad':case 'hide':case 'grip':case 'repairBlue':case 'rubberWear':return 510
  case 'mouse':case 'keycap':return 390
  case 'paper':case 'cleanPad':case 'repairCloth':return 214
  default:return 0
 }
}

export function closeSurface(source:Pick<Segment,'data'>,item:Chart){
 const k=item.v*STRIDE
 const id=surfaceID(source.data.getUint8(k+15),source.data.getUint8(k+30))
 const stock=isPrint(id)?plates[id-PRINT]:sheets[sheetIndex(id)]
 return contactPitch(stock,item.density,item.p[1],unit(cross(item.u,item.t))[1])
}
