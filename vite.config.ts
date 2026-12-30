import {defineConfig} from 'vite'
export default defineConfig({
 base:'/',
 assetsInclude:['**/*.lh'],
 clearScreen:false,
 plugins:[{
  name:'phone-scene',apply:'serve',
  config:()=>({define:{__PHONE_SCENE__:JSON.stringify('/assets/phone-dev.bin')}}),
  configureServer(server){
   let pending:Promise<Uint8Array>|undefined
   server.middlewares.use('/assets/phone-dev.bin',async(req,res,next)=>{
    if(req.url!=='/'||req.method!=='GET')return next()
    try{
     const {phoneScene}=await import('./tools/level/phone.ts')
     const file=await (pending??=phoneScene(server.config.publicDir))
     res.setHeader('Content-Type','application/octet-stream')
     res.setHeader('Cache-Control','no-store')
     res.end(file)
    }catch(error){pending=undefined;next(error)}
   })
  }
 }],
 build:{
  target:'es2022',minify:true,chunkSizeWarningLimit:780,
  rolldownOptions:{input:['index.html','landing.html']}
 },
 server:{
  hmr:false,
  host:'127.0.0.1',port:4177,strictPort:true,
  fs:{strict:true,deny:['.env','.env.*','*.pem','**/.git/**','**/.local/**','**/.private/**','**/Cinema/**','**/Intro/**','**/server/**','**/*.dat','**/output/**']},
  watch:{ignored:['**/Intro/**','**/Cinema/**','**/output/**','**/.local/**','**/design/**']}
 }
})
