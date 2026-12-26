/** DCI artwork in two planes. Cycles supplies a separate 16-bit alpha performance
 * for each frame, including the human operator. Keep the 158 px bars outside art. */
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {format,base,slate,top,red,smoke,paper,newLayer,plus,hair,emblem,type} from './marque.mjs'
const plan=JSON.parse(readFileSync('edit.json'))
const W=plan.width,H=plan.safe,offset=(plan.height-H)/2
const folder=process.env.PRESS||'work/press'
format(W,H)
mkdirSync(folder,{recursive:true})
const png=(ctx,name)=>writeFileSync(folder+'/'+name+'.png',ctx.canvas.toBuffer('image/png'))
const print=(ctx,text,x,y,size,color,face,weight=400,spacing=0)=>{
 ctx.save()
 ctx.font=weight+' '+size+'px "'+face+'"'
 ctx.fillStyle=color;ctx.textBaseline='top'
 ctx.letterSpacing=spacing+'px'
 ctx.fillText(text,x,y)
 ctx.restore()
}
// Directional light falloff leaves a physical switch and both lamps clear
// of type. No borders on the photographed set and no burned-in dialogue.
function cue({name,cue:[step,a,b,line]}){
 const ctx=newLayer(),where=name==='withdraw'?'NORTH HALL':name==='breaker'?'POWER PLANT':'NORTH HALL'
 const g=ctx.createLinearGradient(0,0,1320,0)
 for(const [t,c]of [[0,'#05080beb'],[.34,'#060a0edb'],[.57,'#060a0eb8'],[.83,'#05080b40'],[1,'#05080b00']])g.addColorStop(t,c)
 ctx.fillStyle=g;ctx.fillRect(0,0,1320,1080)
 const glow=ctx.createRadialGradient(38,1174,0,38,1174,823)
 glow.addColorStop(0,'#fb103875');glow.addColorStop(1,'#bf091300')
 ctx.fillStyle=glow;ctx.fillRect(0,0,1000,1080)
 png(ctx,'wash-'+name)
 const title=newLayer(),details=newLayer()
 emblem(details,75,62,54)
 type(details,'KESTREL',147,67,132,17,paper,'chakra-petch',33)
 type(details,'SITE   /   07',149,96,111,12,smoke,'ibm-plex-mono',18)
 const lead=step==='OR'?'OR   /   EMERGENCY':'0'+Number(step)+'   /   CONTAINMENT'
 type(details,lead,147,248,step==='OR'?341:391,25,red,'chakra-petch',36)
 for(let j=0;j<3;j++)hair(details,step==='OR'?520+16*j:571+16*j,248,-8,25,red,7)
 for(const y of [227,771])plus(details,88,y,21,red,3)
 for(const y of [322,679])plus(details,88,y,8,smoke,2)
 for(let j=0;j<15;j++)hair(details,83,415+13*j,j%3?7:15,0,j===6?red:'#bcc1c599',j===6?3:1.7)
 const sizes=name==='carry'?[606,612]:name==='withdraw'?[721,867]:[747,695]
 type(title,a,147,310,sizes[0],165,paper,'anton',4)
 type(title,b,147,498,sizes[1],165,paper,'anton',4)
 const t=title.createLinearGradient(0,310,0,680)
 t.addColorStop(0,'#d1dce7');t.addColorStop(.43,'#fafbfe');t.addColorStop(.61,'#e6e9f1');t.addColorStop(1,'#9fabb9')
 title.globalCompositeOperation='source-atop';title.fillStyle=t;title.fillRect(0,300,1100,380)
 title.globalCompositeOperation='source-over'
 print(details,line,148,720,36,paper,'chakra-petch',400,.17)
 for(let j=0;j<3;j++)plus(details,98+30*j,993,15,red,2.5)
 type(details,where,198,985,194,16,paper,'ibm-plex-mono',32)
 png(title,'type-'+name);png(details,'detail-'+name)
}
if(!process.env.CUES){
 const studio=base()
 png(studio,'stage')
 for(const name of ['ada','atlas','eve','human']){
  const letters=slate(name.toUpperCase())
  const hud=top(name)
  png(letters,'type-'+name)
  png(hud,'detail-'+name)
 }
}
for(const s of plan.shots)if(s.cue)cue(s)
console.log('Layers printed',W,H,offset)
