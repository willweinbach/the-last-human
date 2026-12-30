import {SoftwareScene,type Model,type Picture} from './software-scene.ts'

const port=globalThis as unknown as {postMessage:(message:unknown,transfer?:Transferable[])=>void}
let scene:SoftwareScene
self.addEventListener('message',({data}:MessageEvent<Model|Picture>)=>{
  if ('vertices' in data) {
    scene=new SoftwareScene(data)
    return
  }
  scene.draw(data)
  const {width,height,data:pixels}=data
  port.postMessage({width,height,data:pixels},[pixels.buffer])
})
port.postMessage('ready')
