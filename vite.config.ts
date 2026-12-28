import {defineConfig} from 'vite'
export default defineConfig({
 base:'/',
 assetsInclude:['**/*.lh'],
 clearScreen:false,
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
