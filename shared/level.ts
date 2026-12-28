import type {Agent, GateID, Room, StationID, Vec} from './site.ts';
export {sheets, type Sheet} from './library.ts'
// Texture array indices, separate label atlas, and four live screen banks.
export const PLAIN=0, LETTERS=112, DISPLAY=113, AMBIENT=114, WINDOW=115, SKY=116, ACTOR=117, TAPE=118
export const roomIndex={spine:0,lobby:1,compute:2,staff:3,plant:4,archive:5,ops:6} as const
export type Circuit='always'|'house'|'hazard'|'server'|'blink'|'chase'|'standby'|'rada'|'ratlas'|'reve'|'read'|'alert'|'pilot'|'work'|'switch'|'blade'|'outcome'|'idle'|'vada'|'vatlas'|'veve'|'hold'|'alarm'|'restored'
export const circuits:Circuit[]=['always','house','hazard','server','blink','chase','standby','rada','ratlas','reve','read','alert','pilot','work','switch','blade','outcome','idle','vada','vatlas','veve','hold','alarm','restored']
export type Component=
 | {type:'gate'; id:GateID; side:-1|1}
 | {type:'reader';id:GateID}
 | {type:'codeWindow';id:'kill';channel:0|1|2}
 | {type:'beacon'; id:string; rate:number}
 | {type:'fan'; id:string; rate:number; axis:'x'|'y'|'z'}
 | {type:'camera'; id:string; baseAngle:number}
 | {type:'station'; id:StationID; packRadius?:number; part:'lever'|'cover'|'cassette'|'lamp'|'button'|'door'|'toggle'|'paper'|'spool'|'sensor'|'seal'|'needle'}
 | {type:'chair';id:string;angle:number}
 | {type:'key';id:'recorder'|'cradle';index:number}
 | {type:'droid'; id:string; part:'chassis'|'mast'|'light'}
 | {type:'uplink';id:Agent}
 | {type:'rain';id:string}
 | {type:'shutter';id:string}
export type Batch={room:Room; first:number;count:number;start:number;vertices:number;fade:number; bounds:[Vec,Vec];actor?:number;mode:'surface'|'glass'|'void'|'decal'}
export type Solid={x:number;z:number;hw:number;hd:number;angle:number;low:number;high:number;kind?:'glass'|'rail'|'chair'|'trim';object?:string}
export type Light={room:Room;p:Vec;color:Vec;watts:number;size:[number,number];n:Vec;u:Vec;range:number;circuit:Circuit;source?:StationID;liveOnly?:boolean}
export type Entry={p:Vec;room:Room;spec:Component;rest:number}
export type Sign={text:string;face:'number'|'wide'|'micro'|'label'|'display'|'logo'|'arrow'|'symbol'|'barcode';color:string;bg?:string;align?:'left'|'center'|'right';scale?:number;turn?:number}
export type LevelIndex={
 version:number; stride:number; lightWidth:number; lightHeight:number; pitch:number
 nVerts:number;nIndices:number;atlasDim:number;labelDim:number;pages:number
 batches:Batch[];actors:Entry[];solids:Solid[]
 lamps:Light[];schema:string;prints:string;manifest:string;fingerprint?:'stage'
}
// Shared with the light transport baker, the Blender importer and the live renderer.
export const STRIDE=32
export const ATTR={
 position:0, normal:12, layer:15, uv:16, light:20, color:24, properties:28
} as const
export const LEVEL_VERSION=5
// LH71 and LH72 are transport revisions. The in-memory scene stays at v5.
export const LEVEL_BLOCKS=0x3137484c
export const LEVEL_PLANES=0x3237484c
export const VERTICES_PER_BLOCK=65536
export const INDICES_PER_BLOCK=3*65536
export interface LevelHeader{ meta:number; vertices:number; indices:number }
