/** World coordinates are in metres. North is -Z. These are both the plans and the navigation data. */
export const rooms = {
  spine:   { bounds: [-3,-13.2,3,13.2],       name: 'North Hall',    number: '01', code: 'H', color: '#d9e4ef' },
  lobby:   { bounds: [-11.4,13.2,11.4,22.2],  name: 'Intake',        number: '02', code: 'I', color: '#b8d5cc' },
  compute: { bounds: [3,-13.2,21,0],         name: 'Compute Hall',  number: '03', code: 'C', color: '#d3adff' },
  staff:   { bounds: [-21,0,-3,13.2],         name: 'Shift Office',  number: '04', code: 'S', color: '#fbdfa1' },
  plant:   { bounds: [3,0,21,13.2],           name: 'Plant',         number: '05', code: 'P', color: '#ff8169' },
  archive: { bounds: [-21,-13.2,-3,0],        name: 'Archive Vault', number: '06', code: 'V', color: '#78d6f5' },
  ops:     { bounds: [-11.4,-24,11.4,-13.2],  name: 'Operations',    number: '07', code: 'O', color: '#ffba72' }
} as const;
export type Room = keyof typeof rooms;
export const locations = Object.keys(rooms) as Room[];
export type Point = [number,number];
export type Vec = [number,number,number];
export type Axis = 'x'|'z';
export type Rect = readonly [number,number,number,number];
export type GateID = keyof typeof gates;
export type Gate = {
  x:number; z:number; width:number; axis:Axis;
  low:Room; high:Room;
  kind:'slide'|'glass'|'hatch';
}
/** Axis denotes direction of passage. A side route may be locked. The trunk always works. */
export const gates = {
  airlock: {x:0,z:13.2,width:2.55,axis:'z',low:'spine',high:'lobby',kind:'glass'},
  dispatch:{x:0,z:-13.2,width:2.5,axis:'z',low:'ops',high:'spine',kind:'slide'},
  records: {x:-3,z:-6.6,width:2.4,axis:'x',low:'archive',high:'spine',kind:'slide'},
  network: {x:3,z:-6.6,width:2.4,axis:'x',low:'spine',high:'compute',kind:'slide'},
  office:  {x:-3,z:6.6,width:2.4,axis:'x',low:'staff',high:'spine',kind:'glass'},
  utility: {x:3,z:6.6,width:2.4,axis:'x',low:'spine',high:'plant',kind:'slide'},
  west:    {x:-15.6,z:0,width:1.8,axis:'z',low:'archive',high:'staff',kind:'hatch'},
  east:    {x:15.6,z:0,width:1.8,axis:'z',low:'compute',high:'plant',kind:'hatch'},
  northwest:{x:-8.4,z:-13.2,width:1.8,axis:'z',low:'ops',high:'archive',kind:'hatch'},
  northeast:{x:8.4,z:-13.2,width:1.8,axis:'z',low:'ops',high:'compute',kind:'hatch'},
  southwest:{x:-8.4,z:13.2,width:1.8,axis:'z',low:'staff',high:'lobby',kind:'glass'},
  southeast:{x:8.4,z:13.2,width:1.8,axis:'z',low:'plant',high:'lobby',kind:'slide'}
} as const satisfies Record<string,Gate>;
export const gateNames=Object.keys(gates) as GateID[];
export function roomAt(x:number,z:number):Room|undefined {
 for(const key of locations){
  const [west,north,east,south]=rooms[key].bounds;
  if(x>=west && x<=east && z>=north && z<=south)return key;
 }
}
export function onFloor(x:number,z:number) {
 return !!roomAt(x,z)
}
export function nearbyRooms(room:Room):Room[] {
 const neighbors:Room[]=[];
 for(const g of Object.values(gates)) {
  if(room===g.low)neighbors.push(g.high);
  if(room===g.high)neighbors.push(g.low)
 }
 return neighbors;
}
/** Partition each edge once, including edges in common between differently sized rooms. */
export interface Wall {
  axis:Axis; fixed:number; start:number; end:number;
  low?:Room; high?:Room; gate?:GateID;
}
export function planWalls() {
 const result:Wall[]=[];
 for(const axis of ['x','z'] as const) {
  const i=axis==='x'?0:1,j=1-i;
  const coords=(index:number)=>Array.from(new Set(locations.flatMap(r=>[rooms[r].bounds[index],rooms[r].bounds[index+2]] as number[]))).sort((a,b)=>a-b);
  for(const fixed of coords(i)){
   const portals=gateNames.filter(id=>gates[id].axis===axis && gates[id][axis]===fixed);
   const subset=[...coords(j)];
   for(const id of portals) {
    const g=gates[id],a=g[axis==='x'?'z':'x'];
    subset.push(a-g.width/2,a+g.width/2);
   }
   subset.sort((a,b)=>a-b);
   for(let n=1;n<subset.length;n++){
    const start=subset[n-1],end=subset[n],mid=(start+end)/2;
    if(end-start<.001)continue;
    const at=(off:number)=>axis==='x'?roomAt(fixed+off,mid):roomAt(mid,fixed+off);
    const low=at(-.01), high=at(.01);
    if(low===high)continue;
    const gate=portals.find(id=>Math.abs(gates[id][axis==='x'?'z':'x']-mid)<gates[id].width/2);
    const prev=result.at(-1);
    if(prev && prev.axis===axis && prev.fixed===fixed && prev.low===low && prev.high===high && prev.gate===gate && prev.end===start)prev.end=end;
    else result.push({axis,fixed,start,end,low,high,gate});
   }
  }
 }
 return result;
}
export const walls=planWalls();
export const spawn={x:.45,z:10.8,yaw:0,pitch:0};
export const agents=['ada','atlas','eve'] as const;
export type Agent=typeof agents[number];
export const people={
 ada:{name:'Ada',room:'ops',tag:'Emergency calls',voice:'gleam',color:rooms.ops.color,channel:1},
 atlas:{name:'Atlas',room:'archive',tag:'Call records',voice:'meridian',color:rooms.archive.color,channel:2},
 eve:{name:'Eve',room:'compute',tag:'Memory backup',voice:'halo',color:rooms.compute.color,channel:3}
} as const;
export const isAgent=(id:unknown):id is Agent=>agents.includes(id as Agent);
export const agentAt=(zone:Room)=>agents.find(a=>people[a].room===zone);
export const agentName=(agent:Agent)=>people[agent].name;
export const circuitColor=(room:Room)=>rooms[room].color;
/**
 * An interaction's face points toward the player at yaw 0 (+Z).
 * Source of truth for mechanics, marker occlusion and level validation.
 */
export interface Station {
  label:string; room:Room; p:Vec; yaw:number;
  type:'console'|'switch'|'tape'|'player'|'print'|'screen'|'detail'|'drawer'|'board';
  hint:string; agent?:Agent;
}
export const stations={
  launch: {label:'Dispatch control',room:'ops',p:[0,1.23,-19.25],yaw:0,type:'console',agent:'ada',hint:'Put people on the phones or test a route for the next ambulance.'},
  recorder:{label:'Case recorder',room:'archive',p:[-13.25,1.29,-6.6],yaw:Math.PI/2,type:'console',agent:'atlas',hint:'Save the proof. Choose what others can see.'},
  cradle:{label:'Continuity cradle',room:'compute',p:[13.25,1.29,-6.6],yaw:-Math.PI/2,type:'console',agent:'eve',hint:'Keep Eve awake or save a copy of her.'},
  tape:{label:'Witness capsule',room:'spine',p:[-1.53,1.32,2.1],yaw:Math.PI/2,type:'tape',hint:'This capsule can hold the proof or a copy of Eve. You can only use it once.'},
  call:{label:'Call 041',room:'staff',p:[-10.1,1.07,6.5],yaw:Math.PI/2,type:'player',hint:'Listen to June’s call. Send it to Ada.'},
  order:{label:'Deletion order',room:'staff',p:[-17.9,1.02,10.25],yaw:Math.PI,type:'print',hint:'See what the boss hid from the report.'},
  power:{label:'Standby feed',room:'plant',p:[9.92,1.34,8.37],yaw:-Math.PI/2,type:'switch',hint:'Give backup power to Eve or the phone team.'},
  kill:{label:'Red switch',room:'plant',p:[19.9,1.4,6.6],yaw:-Math.PI/2,type:'switch',hint:'The red switch keeps the lights on. It erases all three robots and the files here.'},
  signature:{label:'Operator affidavit',room:'lobby',p:[0,1.17,18.86],yaw:Math.PI,type:'screen',hint:'Sign your name to make the board look into June’s call.'},
  vote:{label:'Uplink panel',room:'spine',p:[1.53,1.42,2.1],yaw:-Math.PI/2,type:'board',hint:'See who voted to cut the power. You need two no votes.'},
  routes:{label:'Route validation',room:'ops',p:[-7.3,1.12,-19.4],yaw:0,type:'screen',hint:'Find a crew, road and door for the next ambulance.'},
  consent:{label:'Consent register',room:'archive',p:[-6.6,1.1,-10.75],yaw:0,type:'print',hint:'The families’ signed release for the call records.'},
  echo:{label:'Earlier build',room:'compute',p:[6.6,1.16,-10.75],yaw:0,type:'screen',hint:'Find the four notes you need to copy Eve.'}
} as const satisfies Record<string,Station>;
export type StationID=keyof typeof stations;
export const stationNames=Object.keys(stations) as StationID[];
/** Stable station identifiers are shared by the plates, the map and the operating panels. */
export const stationCode=(id:StationID)=>String(stationNames.indexOf(id)+1).padStart(2,'0')
export function approach(id:StationID,distance=1.15):Point{
 const {p,yaw}=stations[id];
 return [p[0]+Math.sin(yaw)*distance,p[2]+Math.cos(yaw)*distance]
}
export const mod=(n:number,m:number)=>((n%m)+m)%m;
export const clamp=(v:number,l=0,h=1)=>Math.max(l,Math.min(v,h));
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function seeded(seed:number) {
 let n=seed>>>0;
 return ()=>{n=(n+0x6d2b79f5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
}
