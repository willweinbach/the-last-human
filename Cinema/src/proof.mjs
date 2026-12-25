import sharp from 'sharp'
const images=['human','ada','atlas','eve']
const cuts=await Promise.all(images.map(async (id,k)=>({left:(k%2)*1208,top:(k>>1)*548,input:await sharp('looks/'+id+'.png').resize(1200,540).toBuffer()})))
await sharp({create:{width:2408,height:1088,channels:3,background:'#060710'}}).composite(cuts).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('looks/Identity.jpg')
