import {isNote,readables,type Readable} from '../../shared/room-notes.ts'
import {printNote,printFiling} from './note-print.ts'
import {seeded} from '../../shared/site.ts'
import {filtering,handle,required,type GL} from './assets.ts'

// Printed ink, glass and scuffs share one small mipmapped label per object.
// This is a material on the physical front face, including in the floor
// reflection. Only information legible on the outside belongs here.
export function print(c:CanvasRenderingContext2D,id:Readable) {
 const random=seeded(236+readables.indexOf(id))
 const ink='#181e24', paper='#f6f0d9', red='#d5212d', cyan='#77eff5'
 function rect(x:number,y:number,w:number,h:number,color:string){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
 }
 function line(value:string,x:number,y:number,size:number,color=ink,face='"Messina Sans Mono", monospace'){
  c.font='bold '+size+'px '+face
  c.fillStyle=color
  c.fillText(value,x,y,495-x)
 }
 function logo(x:number,y:number){
  for(let i=0;i<3;i++)rect(x+i*11,y,8,14+i*5,ink)
  rect(x+34,y,3,27,red)
  line('KESTREL',x+48,y+23,25)
 }
 if(isNote(id)){
  printNote(c,id)
 }else if(id==='call'){
  rect(0,0,512,512,'#20292f')
  rect(25,14,462,196,'#0a1318')
  line('041',49,64,63,cyan)
  line('SAVED',305,47,26,'#ffbc70')
  line('01:12:54',291,74,26,'#c0fff7')
  for(let i=0;i<97;i++){
   const h=1+random()**2*(8+11*Math.cos(i*.12)**2)
   rect(45+i*4.4,94-h,3,2*h,'#78e3d5')
  }
  line('ADA WAS WARNED',50,144,42,cyan)
  line('CALLS WILL FAIL',50,184,42,paper)
  line('FIELD RECORDER',43,230,29,'#dbdacb')
  line('CUT SERVICE: YES',46,368,40,'#ffb17f')
  for(let y=0;y<5;y++)for(let x=0;x<23;x++){
   rect(49+x*18,385+20*y,11,12,'#646864')
   rect(49+x*18,385+20*y,11,10,'#090b0e')
  }
  rect(29,494,452,5,'#a7a9a1')
 }else if(id==='routes'){
  rect(0,0,512,512,'#ffc34a')
  for(let i=-1;i<11;i++){
   c.save()
   c.translate(i*56,0)
   c.transform(1,0,-.61,1,0,0)
   rect(0,0,27,40,ink)
   c.restore()
  }
  logo(32,80)
  line('OPS',396,107,40)
  rect(0,144,512,156,ink)
  line('RESCUE LINE',33,251,62,'#ffc34a','"Messina Sans", sans-serif')
  line('Keep open during cell outage?',34,360,25)
  line('ADA CHOSE NO',32,455,53,ink,'"Messina Sans", sans-serif')
 }else if(id==='echo'){
  rect(0,0,512,512,'#162332')
  rect(0,0,512,51,'#436268')
  rect(0,0,512,10,cyan)
  line('EVE  /  TEST 06',30,127,47,cyan)
  line('Copy awake.',30,221,59,paper)
  line('Grid still on.',30,296,52,paper)
  rect(30,333,452,4,cyan)
  line('ATLAS, SAVE ME',30,403,47,cyan)
  line('BEFORE THE CUT.',30,467,47,cyan)
 }else{
  printFiling(c,id==='order')
 }
 // Fine directional wear breaks up broad, perfect planes at close range.
 for(let i=0;i<950;i++){
  rect(random()*512,random()*512,i<40?random()*25:1.3,random()*2,random()>.5?'#ffffff29':'#130e1321')
 }
}

// Use a single reusable sharp layer for the page under the lens. Distant
// papers never need full-resolution textures, even on a 4K display.
export function recordLabels(gl:GL,compact:boolean) {
 const tex=handle(gl),kind=gl.TEXTURE_2D_ARRAY
 const canvas=document.createElement('canvas')
 const size=compact?256:512
 canvas.width=canvas.height=size
 const c=required(canvas.getContext('2d'),'record labels')
 c.scale(size/512,size/512)
 gl.bindTexture(kind,tex)
 gl.texStorage3D(kind,1+Math.log2(size),gl.SRGB8_ALPHA8,size,size,readables.length)
 for(const [k,file] of readables.entries()){
  print(c,file)
  gl.texSubImage3D(kind,0,0,0,k,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
 }
 filtering(gl,kind,true,false,4)
 gl.generateMipmap(kind)
 let sharp:WebGLTexture|undefined, last:Readable|undefined
 function close(id:Readable){
  const edge=gl.drawingBufferHeight>1300?2048:1024
  if(sharp&&canvas.height!==edge){gl.deleteTexture(sharp);sharp=undefined}
  if(sharp&&last===id)return sharp
  if(!sharp){
   sharp=handle(gl)
   gl.bindTexture(kind,sharp)
   gl.texStorage3D(kind,1+Math.log2(edge),gl.SRGB8_ALPHA8,edge,edge,1)
   filtering(gl,kind,true)
   canvas.width=canvas.height=edge
   c.scale(edge/512,edge/512)
  }else gl.bindTexture(kind,sharp)
  print(c,id)
  gl.texSubImage3D(kind,0,0,0,0,edge,edge,1,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
  gl.generateMipmap(kind)
  last=id
  return sharp
 }
 return {tex,close,dispose(){gl.deleteTexture(tex);if(sharp)gl.deleteTexture(sharp)}}
}
