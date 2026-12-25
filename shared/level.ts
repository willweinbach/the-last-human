import type {Agent, GateID, Room, StationID, Vec} from './site.ts';
export {sheets, type Sheet} from './library.ts'
// Texture array indices, separate label atlas, and four live screen banks.
export const PLAIN=0, LETTERS=64, DISPLAY=65, AMBIENT=66, WINDOW=67, SKY=68, ACTOR=69, TAPE=70
export const roomIndex={spine:0,lobby:1,compute:2,staff:3,plant:4,archive:5,ops:6} as const
export type Circuit='always'|'house'|'hazard'|'server'|'blink'|'chase'|'standby'|'rada'|'ratlas'|'reve'|'read'|'alert'|'pilot'|'work'|'switch'|'blade'|'outcome'|'idle'
export const circuits:Circuit[]=['always','house','hazard','server','blink','chase','standby','rada','ratlas','reve','read','alert','pilot','work','switch','blade','outcome','idle']
export type Component=
 | {type:'gate'; id:GateID; side:-1|1}
 | {type:'beacon'; id:string; rate:number}
 | {type:'fan'; id:string; rate:number; axis:'x'|'y'|'z'}
 | {type:'camera'; id:string; baseAngle:number}
 | {type:'station'; id:StationID; part:'lever'|'cover'|'cassette'|'lamp'|'button'|'door'|'toggle'|'paper'|'spool'|'sensor'|'seal'|'needle'}
 | {type:'droid'; id:string; part:'chassis'|'mast'|'light'}
 | {type:'uplink';id:Agent}
 | {type:'rain';id:string}
 | {type:'shutter';id:string}
export type Batch={room:Room; first:number;count:number;start:number;vertices:number;fade:number; bounds:[Vec,Vec];actor?:number;mode:'surface'|'glass'|'void'|'decal'}
export type Solid={x:number;z:number;hw:number;hd:number;angle:number;low:number;high:number;kind?:'glass'|'rail'|'chair';object?:string}
export type Light={room:Room;p:Vec;color:Vec;watts:number;size:[number,number];n:Vec;u:Vec;range:number;circuit:Circuit;source?:StationID}
export type Entry={p:Vec;room:Room;spec:Component;rest:number}
export type Sign={text:string;face:'number'|'wide'|'micro'|'label'|'display'|'logo'|'arrow'|'symbol'|'barcode';color:string;bg?:string;align?:'left'|'center'|'right';scale?:number;turn?:number}
export type LevelIndex={
 version:number
 nVerts:number;nIndices:number;atlasDim:number
 batches:Batch[];actors:Entry[];solids:Solid[]
 lamps:Light[];schema:string;manifest:string
}
export const meshLayout=[
 ['position',3,'f'],['normal',3,'b'],['uv',2,'f'],['albedo',4,'u'],['surface',4,'u'],['uv2',3,'h']
] as const
export const SKINS={floor:1,wall:2,metal:3,base:4,screen:5,cable:6,glass:7}
