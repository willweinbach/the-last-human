// Published proofs are always real frame buffer reads or real scene renders.
// These crops contain no independently lit or revised geometry.
import {mkdirSync,copyFileSync,existsSync} from 'node:fs'
import sharp from 'sharp'
const folder=process.argv[2]||'02',tag=process.argv[3]||'signoff'
const root='.local/reviews/'+folder
const gl='.local/scout/'+tag+'-chromium',cy='Cinema/work/compare/'+(process.env.SETNAME||tag)
mkdirSync(root,{recursive:true})
function keeper(src,name){
 if(existsSync(src))copyFileSync(src,root+'/'+name+'.png')
}
keeper(gl+'/hall.png','Browser')
keeper(cy+'/hall.png','Blender')
keeper(gl+'/door.png','Door')
const pair=async(files,cells,h,w,cols,file,offset=12)=>{
 const tiles=await Promise.all(files.map(async(src,i)=>{
  const [x,y,a,d]=cells[i%cells.length]
  const image=sharp(src),{width}=await image.metadata(),scale=width/2400
  const dims=[x,y,a,d].map(x=>Math.round(x*scale))
  const input=await image.extract({left:dims[0],top:dims[1],width:dims[2],height:dims[3]}).resize(w,h,{fit:'contain',background:'#0a1013'}).png().toBuffer()
  return {input,left:i%cols*(w+offset),top:Math.floor(i/cols)*(h+offset)}
 }))
 const ac=Math.ceil(tiles.length/cols)
 await sharp({create:{width:(w+offset)*cols-offset,height:(h+offset)*ac-offset,channels:3,background:'#11161d'}}).composite(tiles).png().toFile(root+'/'+file+'.png')
}
if(folder==='02'){
 const files=['.local/reviews/01/Browser.png',gl+'/hall.png']
 await pair([files[0],files[1],files[0],files[1],files[0],files[1]],[[545,372,408,506],[545,372,408,506],[758,0,884,515],[758,0,884,515],[73,0,580,342],[73,0,580,342]],572,928,2,'Before-and-after')
 const arr=['endcap','signs','numbering','clock']
 for(const [src,name] of [[gl,'Detail'],[cy,'Set']]){
  const files=arr.map(k=>src+'/'+k+'.png')
  if(files.every(existsSync))await pair(files,[[348,2,1696,1078],[390,96,1620,801],[221,4,1250,841],[417,238,1566,818]],770,1360,2,name)
 }
}
