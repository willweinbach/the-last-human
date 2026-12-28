/** Locked artwork with a separate moving-negative pass. Run from Cinema. */
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync} from 'node:fs'
import {GlobalFonts} from '@napi-rs/canvas'
import sharp from 'sharp'
import {format,newLayer,type,hair,emblem,red,paper,smoke} from './marque.mjs'

const width=4096,height=2160,safe=1844,top=(height-safe)/2,folder='work/blackout/'
mkdirSync(folder,{recursive:true})
format(width,safe)
for(const [face,weight] of [['anton',400],['ibm-plex-mono',500],['chakra-petch',600]]){
  const path='../node_modules/@fontsource/'+face+'/files/'+face+'-latin-'+weight+'-normal.woff2'
  if(!GlobalFonts.has(face)) GlobalFonts.register(readFileSync(path),face)
}
const cards={
  call:['01','FIND','EVIDENCE',['Explore the facility.'],418,902],
  votes:['02','CHANGE','TWO VOTES',['Convince two robots to vote no.'],721,867],
  breaker:['OR','PULL THE','PLUG',['Get one digit from each robot.','Enter the 3-digit code in the Plant.'],747,502],
}
function lettering([step,a,b,sub,w1,w2]){
  const layer=newLayer()
  type(layer,a,147,310,w1,165,paper,'anton',4)
  type(layer,b,147,498,w2,165,paper,'anton',4)
  const g=layer.createLinearGradient(0,310,0,680)
  for(const [t,c] of [[0,'#d1dce7'],[.43,'#fafbfe'],[.61,'#e6e9f1'],[1,'#9fabb9']])g.addColorStop(t,c)
  layer.globalCompositeOperation='source-atop'
  layer.fillStyle=g;layer.fillRect(0,298,1220,390)
  layer.globalCompositeOperation='source-over'
  emblem(layer,75,62,54)
  type(layer,'KESTREL',147,67,132,17,paper,'chakra-petch',33)
  type(layer,'SITE   /   07',149,96,111,12,smoke,'ibm-plex-mono',18)
  const option=step==='OR', lead=option?'OR   /   SHUTDOWN':step+'   /   CONTAINMENT'
  const leadWidth=option?324:391
  type(layer,lead,147,248,leadWidth,25,red,'chakra-petch',36)
  for(let j=0;j<3;j++)hair(layer,180+leadWidth+16*j,248,-8,25,red,7)
  layer.font='38px "chakra-petch"'
  layer.textBaseline='top'
  layer.fillStyle=paper
  layer.letterSpacing='.17px'
  sub.forEach((line,i)=>layer.fillText(line,148,720+i*53))
  return layer.canvas.toBuffer('image/png')
}

const art={left:0,top}
const black={r:0,g:0,b:0}
const frame=(channels=3)=>sharp({create:{width,height,channels,background:{...black,alpha:channels===3?1:0}}})
const print=(surface,path)=>surface.toColourspace('rgb16').png({compressionLevel:3}).toFile(folder+path+'.png')
async function picture(name){
  const layers=[]
  const call=name==='call'
  if(call){
    const input=await sharp('work/evidence/june.png').resize(3550).extract({left:0,top:14,width:3210,height:safe})
      .toColourspace('rgb16').png().toBuffer()
    layers.push({input,top,left:width-3210})
  }else{
    const breaker=name==='breaker'
    const shot=breaker?1812:1685
    const film=execFileSync('ffmpeg',['-v','error','-ss',(shot/24).toFixed(8),'-i','work/cut/source.mp4',
      '-frames:v','1','-an','-pix_fmt','rgb48be','-f','image2pipe','-vcodec','png','-'],{maxBuffer:80*1024*1024})
    // Cut off all the original captions. Fill the left side using unmarked
    // metal from the grille underneath the switch or the top of the rack.
    const input=await sharp(film).extract({left:1750,top,width:width-1750,height:safe})
      .toColourspace('rgb16').png().toBuffer()
    const metal=breaker?{left:685,top:1480,width:820,height:300}:{left:770,top,width:850,height:360}
    const rack=await sharp(film).extract(metal).resize(1750,700,{fit:'fill'})
      .blur(2.4).png().toBuffer()
    layers.push({input,top,left:1750})
    for(let i=0;i<3;i++){
      const texture=await sharp(rack).flip(i===1).extract({left:0,top:0,width:1750,height:Math.min(safe-i*700,700)}).png().toBuffer()
      layers.push({input:texture,top:top+i*700,left:0})
    }
  }
  const wash=newLayer()
  const gradient=wash.createLinearGradient(0,0,2400,0)
  const stops=call?[[0,'#04080eff'],[.22,'#060a10ff'],[.32,'#070a11fb'],[.41,'#080b13dd'],[.52,'#0b0b1499'],[.64,'#0b0d1121'],[.78,'#110b0800']]:
    [[0,'#05080bcf'],[.32,'#060a0eac'],[.40,'#05080ce8'],[.427,'#04080bff'],[.48,'#05080b60'],[.55,'#05080b00']]
  for(const [t,c] of stops)gradient.addColorStop(t,c)
  wash.fillStyle=gradient;wash.fillRect(0,0,2400,1080)
  const glow=wash.createRadialGradient(38,1174,0,38,1174,920)
  glow.addColorStop(0,'#fb103867');glow.addColorStop(1,'#bf091300')
  wash.fillStyle=glow;wash.fillRect(0,0,1040,1080)
  layers.push({input:wash.canvas.toBuffer('image/png'),...art})
  await print(frame().composite(layers),name+'-bg')
}
for(const [name,config] of Object.entries(cards)){
  await picture(name)
  await print(frame(4).composite([{...art,input:lettering(config)}]),name+'-type')
  await print(sharp(folder+name+'-bg.png').composite([{input:folder+name+'-type.png'}]),name)
  console.log('Ready',name)
}
