import {sheetID,FIRST_EXTRA_TILE} from '../../shared/surface-id.ts'
import { LETTERS, DISPLAY, AMBIENT, SKY, WINDOW, ACTOR, TAPE, sheets } from '../../shared/level.ts'
import {plates,PRINT,type Plate} from '../../shared/plates.ts'
import { scans } from '../../shared/library.ts'
import type { Circuit, Sheet } from '../../shared/level.ts'
export type Coating='surface'|'glass'|'void'|'decal'
export type Paint = {
  color:string; rough:number; metal:number; sheet:number; circuit:Circuit; emit:number; repeat:number;
  // Pin a metric finish to a specific center of its source photograph.
 centerUV?:[number,number];
 mode: Coating; uv?: [number,number,number,number]; local?:boolean; tile?:number
}
export type Mat = Paint | string
export const surface=(color:string,rough=.6,metal=0,sheet:Sheet='abs',repeat=1/scans[sheet][0]):Paint=>({
 color,rough,metal,sheet:sheetID(sheets.indexOf(sheet)),circuit:'always',emit:0,repeat,mode:'surface'
})
export const area=(sheet:Sheet,color='#ffffff',rough=.5,metal=.36):Paint=>({...surface(color,rough,metal,sheet),local:true})
export function photograph(id:Plate,color='#ffffff',rough=.53,metal=.18):Paint{
 const ix=plates.indexOf(id)
 if(ix+PRINT>=FIRST_EXTRA_TILE)throw Error('Photograph registry is full')
 if(ix===-1)throw Error('No plate '+id)
 return {...surface(color,rough,metal,'enamel'),sheet:PRINT+ix,local:true}
}
export const tint=(m:Paint,color:string):Paint=>({...m,color})
export const bright=(color:string,emit=1,circuit:Circuit='always'):Paint=>({
 ...surface(color,.34,.1,'frost'),emit,circuit})
export const portion=(m:Paint,u:number,v:number,w:number,h:number):Paint=>({...m,uv:[u,v,w,h],local:true})
export const badge=(color='#ffffff',illum=0,circuit:Circuit='always'):Paint=>({...bright(color,illum,circuit),mode:'decal',sheet:LETTERS,local:true})
export const video=(x:number,y:number,w:number,h:number,light=1.15,bank:number=DISPLAY):Paint=>({...portion(bright('#ffffff',light,'read'),x,y,w,h),sheet:bank})
export const activePanel=(n:number,light=1.15)=>video((n%4)/4,Math.floor(n/4)/4,1/4,1/4,light)
export const screens=(n:number,light=1.15)=>video((n%4)/4,Math.floor(n/4)/4,1/4,1/4,light,AMBIENT)
export const identity=(n:number)=>video(.001,(n+.001)/3,.998,.998/3,1.32,ACTOR)
export const patina=surface('#bfc4c7',.57,.19,'steel',1.82)
export const aluminum=surface('#ffffff',.34,.77,'steel',1.33)
export const polished=surface('#c2cbd4',.19,.89,'chrome')
export const darkSteel=surface('#75828f',.36,.78,'steel',1.55)
export const satin=surface('#c5cdd8',.41,.43,'powder',1.3)
export const graphite=surface('#f7f9fe',.54,.4,'powder',1.12)
export const ebony=surface('#888b91',.51,.26,'powder',1.66)
export const iron=surface('#37404a',.47,.51,'iron')
export const abs=surface('#20252c',.47,.12,'abs')
export const rubber=surface('#14161a',.71,0,'lead')
export const obsidian=surface('#08090b',.85,0,'charcoal')
export const voidMat=surface('#030405',.98,0,'charcoal')
export const lens=surface('#0a1322',.085,.63,'plexi')
export const ivory=surface('#e1dfd6',.53,.04,'enamel')
export const putty=surface('#acaeab',.56,.1,'abs')
export const tile=surface('#eff0ee',.245,.11,'porcelain',.78)
export const mat=surface('#e2dfd8',.72,.05,'rubber',1.16)
export const ice=surface('#c0cdd8',.27,.13,'porcelain',.73)
export const epoxy=surface('#ced6ed',.245,.14,'epoxy',.49)
export const concrete=surface('#bfc4c4',.89,0,'concrete',.51)
export const paint=surface('#e3e8ed',.7,.08,'paint',.99)
export const bluePaint=surface('#536879',.68,.09,'paint',1)
export const blueWall=surface('#293749',.59,.12,'paint',.82)
export const wood=surface('#f4eddb',.44,.03,'wood',.72)
export const oak=surface('#b4afa8',.5,.01,'wood',.63)
export const copper=surface('#cb7647',.29,.83,'drawnCopper')
export const ochre=surface('#eea629',.49,.23,'enamel')
export const caution=surface('#f7ba34',.59,.02,'pigment')
export const labelWhite=surface('#efeee4',.59,.09,'vinyl')
export const redPaint=surface('#c42e28',.41,.27,'enamel')
export const seal=surface('#b60a1d',.3,.15,'abs')
export const amber=surface('#ec6024',.43,.28,'enamel')
export const whiteLED=bright('#ddefff',5,'house')
export const faultLED=bright('#ff1b2e',3.9,'hazard')
export const pilot=bright('#4dffb1',2.3,'server')
export const status=bright('#b5f9ff',1.5,'blink')
export const clear:Paint={...surface('#88abbc',.1,.2,'glass'),mode:'glass'}
export const rain:Paint={...clear,sheet:WINDOW}
export const sectorSky:Paint={...bright('#d7e9ff',1.1),local:true,sheet:SKY,mode:'void'}
export function colorInt(v:string){return parseInt(v.replace('#',''),16)}
export function parseMat(m:Mat){return typeof m==='string'?surface(m):m}
export const zinc=surface('#cbd4da',.46,.68,'zinc')
export const baffle=surface('#ced2d9',.95,0,'batt')
export const meshWire=surface('#b5c4d5',.44,.68,'mesh')
export const hepa=surface('#e6e1cc',.82,.02,'filter')
export const spun=portion(area('induction','#c1c4c8',.31,.85),.21875,0,.5625,1)
export const optic=surface('#08121a',.105,.54,'optical')
export const monitor=surface('#090c11',.165,.31,'screen')
export const conduit=surface('#2a2b2f',.65,.13,'conduit')
export const brass=surface('#efddbf',.46,.69,'copperPipe')
export const esd=surface('#fafafa',.365,.09,'pebble')
export const service=surface('#ecf0f5',.49,.4,'servicemetal')
export const carton=surface('#dfd1bf',.74,.02,'packing')
export const blackInk=surface('#171a21',.49,.01,'pigment')
export const ferrule=surface('#c7c9cb',.3,.81,'swirls')
export const cast=surface('#efebe6',.65,.47,'casting')
export const loomTape=surface('#222324',.74,.01,'clothTape')
export const braid=surface('#eee2c8',.39,.85,'copperBraid')
export const boot=surface('#cecece',.76,.04,'rubberBoot')
export const ribbon=surface('#d5d9e5',.45,.06,'ribbon')
export const lacquer=surface('#14161a',.43,.22,'varnish')
export const joist=surface('#d8dee0',.52,.5,'joist')
export const vent=surface('#333535',.7,.39,'ventDust')
export const scratch=surface('#cccccc',.46,.16,'scuff')
export const storage=area('vaultDrives','#ece8e1',.39,.39)
export const fiberShelf=area('patchframe','#d8d9d8',.51,.19)
export const PDU=area('powerShelf','#ebedea',.42,.31)
export const manifold=area('cooling','#d6d5d2',.36,.49)
export const busbar=area('busbar','#e5e8e7',.41,.35)
export const logic=area('circuitBoard','#ebe6db',.39,.19)
export const fan=portion(area('airBank','#d3d4d8',.5,.39),.2411,0,.5181,.9296)
export const ports=area('patchRear','#e0e1e4',.39,.29)
export const coffee=surface('#efefef',.125,.135,'coffee')
export const stoneware=surface('#e9e6df',.235,.025,'mug')
export const workbag=surface('#4c4c42',.78,.041,'mechanic')
export const wipe=surface('#edeff1',.724,0,'repairCloth')
export const tape=surface('#fdf8f0',.61,0,'sticking')
export const keycap=surface('#26282b',.483,0,'keycap')
export const coat=surface('#2a3034',.511,0,'jacket')
export const micfoam=surface('#212123',.84,0,'foam')
export const lanyard=surface('#385687',.6,.024,'carry')
export const foil=surface('#d4d3cc',.48,.75,'foil')
export const walkmat=surface('#eff2f6',.634,.03,'matting')
export const navyInk=surface('#1c3a4c',.58,.02,'pigment')
