/** A small contact sheet of the protected (2.22:1) area in each camera's dailies. */
import sharp from 'sharp'
import { readFileSync } from 'node:fs'
const dir=process.argv[2]||'.local/film/blocking'
const shots=JSON.parse(readFileSync(dir+'/camera.json')),protectedH=1844
const entries=Object.entries(shots),cols=Object.values(shots).filter(x=>x.name===entries[0][1].name).length
const w=+process.env.CELL||320,h=Math.round(w*protectedH/4096)
const total=Math.ceil(entries.length/cols),pagesize=Number(process.env.ROWS||5)
for(let base=0;base<total;base+=pagesize){
 const exposed=[]
 for(const [id,shot] of entries.slice(base*cols,(base+pagesize)*cols)){
  const i=exposed.length
  const image=await sharp(dir+'/'+id+'.png').resize(w,h,{fit:'cover'}).png().toBuffer()
  exposed.push({input:image,left:i%cols*(w+3),top:Math.floor(i/cols)*(h+17)+16})
 }
 const rows=Math.min(pagesize,total-base)
 const labels=Array.from({length:rows},(_,i)=>'<text x="1" y="'+(i*(h+17)+12)+'" fill="#cad6dc" font-size="12" font-family="sans-serif">'+(1+i+base)+'  '+entries[(i+base)*cols][1].name+'</text>').join('')
 exposed.push({input:Buffer.from('<svg width="'+w+'" height="'+rows*(h+17)+'" xmlns="http://www.w3.org/2000/svg">'+labels+'</svg>'),left:0,top:0})
 await sharp({create:{width:cols*(w+3),height:rows*(h+17),channels:3,background:'#131a21'}}).composite(exposed).jpeg({quality:95}).toFile(dir+'/strip'+(1+base/pagesize)+'.jpg')
}
