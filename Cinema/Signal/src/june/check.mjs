// Run after the full sequence is rendered. Checks the open-matte masters
// at source resolution and samples the active 2.22:1 picture for continuity.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {openSync,readSync,closeSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../../../work/signal/',import.meta.url))
const flags=new Set(process.argv.slice(2))
const proxyOption=[...flags].find(flag=>flag.startsWith('--proxy='))
const proxy=flags.delete(proxyOption||'--proxy')
const study=proxyOption?proxyOption.slice('--proxy='.length):'study'
assert.match(study,/^[a-z][a-z0-9-]*$/)
const reel=flags.delete('--reel')
const args=[...flags]
const widths=proxy?[640]:[4096,2048]
const takes={floor:96,call:120,empty:84}
const w=272, h=122, size=w*h*3
const input=name=>proxy?join(root,'june-art/tests/'+study+'-'+name+'-%04d.png'):join(root,'june-'+name,'%04d.png')
const names=args.length?args:Object.keys(takes)
function check(name) {
  const count=takes[name]
  assert.ok(count,'Unknown shot '+name)
  const dir=proxy?join(root,'june-art/tests'):join(root,'june-'+name)
  const prefix=proxy?study+'-'+name+'-':''
  const numbered=readdirSync(dir).filter(f=>f.startsWith(prefix)&&/^\d{4}\.png$/.test(f.slice(prefix.length))).sort()
  assert.equal(numbered.length,count,name+' frame count')
  const meta=Buffer.alloc(32)
  let width,height
  for(const [i,f] of numbered.entries()){
    assert.equal(f,prefix+String(i+1).padStart(4,'0')+'.png')
    const fd=openSync(join(dir,f),'r')
    assert.equal(readSync(fd,meta,0,meta.length,0),meta.length)
    closeSync(fd)
    assert.equal(meta.toString('hex',0,8),'89504e470d0a1a0a')
    width??=meta.readUInt32BE(16)
    height??=meta.readUInt32BE(20)
    assert(widths.includes(width)&&height===Math.round(width*2160/4096))
    assert.deepEqual([meta.readUInt32BE(16),meta.readUInt32BE(20),meta[24],meta[25]],[width,height,16,2],name+' / '+f)
  }
  const strip=execFileSync('ffmpeg',['-v','error','-nostdin','-filter_threads','1','-threads','1',
    '-framerate','24','-start_number','1','-i',input(name),'-frames:v',String(count),
    '-vf','crop=iw:'+Math.round(width*1844/4096)+',scale='+w+':'+h+':flags=area,format=rgb24',
    '-threads','1','-f','rawvideo','pipe:1'],{maxBuffer:count*size+4096})
  assert.equal(strip.length,count*size)
  const means=[],movement=[],red=[]
  for(let i=0;i<count;i++){
    const layer=i*size
    let sum=0,change=0,warning=0
    for(let p=0;p<size;p++){
      sum+=strip[layer+p]
      if(i)change+=Math.abs(strip[layer+p]-strip[layer+p-size])
    }
    for(let y=32;y<84;y++)for(let x=88;x<183;x++){
      const a=layer+3*(y*w+x)
      if(strip[a]>134&&strip[a]>strip[a+1]*1.35&&strip[a]>strip[a+2]*1.19)warning++
    }
    assert(sum/size>6&&sum/size<212,'Blank or overexposed '+name+' '+(i+1))
    means.push(sum/size);red.push(warning)
    if(i){
      assert(change/size>.05,'Static '+name+' '+(i+1))
      movement.push(change/size)
    }
  }
  if(name==='call'){
    const visible=red.findIndex(v=>v>46)+1
    assert.equal(visible,83,'Call failed timing')
    assert(red[109]>46&&red[117]<10,'Call duration and screen fade')
  }
  const range=x=>[Math.min(...x),Math.max(...x)].map(v=>Number(v.toFixed(3)))
  console.log(name,count,'frames',width,'×',height,'RGB16','mean range',range(means),'motion range',range(movement))
}
for(const name of names)check(name)
if(reel){
  const output=join(root,'june-art',proxy?'june-'+study+'.mp4':'june-room.mp4')
  const inputs=names.flatMap(s=>['-threads','1','-framerate','24','-start_number','1','-i',input(s)])
  const sequence=names.map((_,i)=>'['+i+':v]').join('')+'concat=n='+names.length+':v=1:a=0'
  const format='crop=iw:round(iw*1844/4096),scale='+(proxy?'640:288':'2048:922')+
    ':flags=lanczos:out_color_matrix=bt709,setsar=1,format=yuv420p'
  execFileSync('ffmpeg',['-v','error','-nostdin','-y','-filter_complex_threads','1',...inputs,
    '-filter_complex',sequence+','+format,'-an','-c:v','libx264','-preset','fast','-crf','15',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-threads','1',
    '-movflags','+faststart',output])
  const {streams:[stream]}=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0',
    '-show_entries','stream=r_frame_rate,nb_frames,duration,width,height','-of','json',output]))
  assert.equal(Number(stream.nb_frames),names.reduce((total,name)=>total+takes[name],0))
  assert.equal(stream.r_frame_rate,'24/1')
  console.log(output,stream)
}

