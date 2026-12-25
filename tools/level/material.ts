import { LETTERS, DISPLAY, AMBIENT, SKY, WINDOW, ACTOR, TAPE, sheets } from '../../shared/level.ts'
import { scans } from '../../shared/library.ts'
import type { Circuit, Sheet } from '../../shared/level.ts'
export type Coating='surface'|'glass'|'void'|'decal'
export type Paint = {
  color:string; rough:number; metal:number; sheet:number; circuit:Circuit; emit:number; repeat:number;
  mode: Coating; uv?: [number,number,number,number]; local?:boolean
}
export type Mat = Paint | string
export const surface=(color:string,rough=.6,metal=0,sheet:Sheet='abs',repeat=1/scans[sheet][0]):Paint=>({
 color,rough,metal,sheet:sheets.indexOf(sheet)+1,circuit:'always',emit:0,repeat,mode:'surface'
})
export const area=(sheet:Sheet,color='#ffffff',rough=.5,metal=.36):Paint=>({...surface(color,rough,metal,sheet),local:true})
export const tint=(m:Paint,color:string):Paint=>({...m,color})
export const bright=(color:string,emit=1,circuit:Circuit='always'):Paint=>({
 ...surface(color,.34,.1,'frost'),emit,circuit})
export const portion=(m:Paint,u:number,v:number,w:number,h:number):Paint=>({...m,uv:[u,v,w,h],local:true})
export const badge=(color='#ffffff',illum=0,circuit:Circuit='always'):Paint=>({...bright(color,illum,circuit),mode:'decal',sheet:LETTERS,local:true})
export const video=(x:number,y:number,w:number,h:number,light=1.15,bank:number=DISPLAY):Paint=>({...portion(bright('#ffffff',light,'read'),x,y,w,h),sheet:bank})
export const activePanel=(n:number,light=1.15)=>video((n%4)/4,Math.floor(n/4)/4,1/4,1/4,light)
export const screens=(n:number,light=1.15)=>video((n%4)/4,Math.floor(n/4)/4,1/4,1/4,light,AMBIENT)
export const identity=(n:number)=>video(0,n/3,1,1,1.32,ACTOR)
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
export const spun=area('induction','#c1c4c8',.31,.85)
export const optic=surface('#08121a',.105,.54,'optical')
export const monitor=surface('#090c11',.165,.31,'screen')
export const conduit=surface('#2a2b2f',.65,.13,'conduit')
export const brass=surface('#efddbf',.46,.69,'copperPipe')
export const esd=surface('#fafafa',.365,.09,'pebble')
export const service=surface('#ecf0f5',.49,.4,'servicemetal')
export const carton=surface('#dfd1bf',.74,.02,'packing')
export const blackInk=surface('#171a21',.49,.01,'pigment')
export const navyInk=surface('#1c3a4c',.58,.02,'pigment')
