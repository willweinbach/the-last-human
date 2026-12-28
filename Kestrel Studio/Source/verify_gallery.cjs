// Exercise the exported local files without a server or network.
const { chromium } = require("playwright");
const fs=require("node:fs"), path=require("node:path"), {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const site=process.argv[2]?path.resolve(process.argv[2]):root;
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--disable-gpu"]});
 try {
 const page=await browser.newPage({viewport:{width:1440,height:880},reducedMotion:"reduce",offline:true});
 page.setDefaultTimeout(20000);
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("requestfailed",r=>{if(r.failure()?.errorText!=="net::ERR_ABORTED")errors.push([r.url(),r.failure()]);});
 const location=pathToFileURL(path.join(site,"Review.html")).href;
 await page.goto(location+"#E33/compare");
 await page.waitForSelector("#view.loaded[data-mode=split]");
 const counts=await page.evaluate(()=>{const a=JSON.parse(document.getElementById('stills').textContent);return [a.length,a.filter(x=>x.before).length,a.filter(x=>x.group==='Details').length];});
 assert.equal(counts[2],8);
 assert.equal(await page.locator("#shotcode").innerText(),"E33");
 await page.locator("#slider").focus();
 await page.keyboard.press("ArrowLeft");
 assert(+await page.locator("#slider").inputValue()<500);
 const checks=[];
 for(const [width,height] of [[1440,880],[1180,720],[1080,810],[1024,768],[840,690],[800,768],[765,905],[680,820],[591,330],[510,321],[430,880],[390,840],[375,667],[360,760],[320,665]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const failures=await page.evaluate(()=>{
   const f=[], b=q=>document.querySelector(q).getBoundingClientRect();
   for(const selector of ["header","#sections",".tools",".brand","#shotname","#meta",".right","#actual","#open","#film","#stage","#next","#compare","#rtag","#ltag"]){
    const e=document.querySelector(selector),r=b(selector);
    if(!r.width||!r.height)continue;
    if(r.right>innerWidth+1||r.left< -1||r.bottom>innerHeight+1||r.top< -1)f.push([selector,Math.round(r.left),Math.round(r.right),"viewport"]);
    if(["header","#sections","#meta"].includes(selector)&&e.scrollWidth>e.clientWidth+2)f.push([selector,e.scrollWidth-e.clientWidth,"inside"]);
   }
   for(const [l,r] of [[".brand","#sections"],["#sections",".tools"],["#meta",".right"],["#meta","#open"],["#compare","#actual"]]){
    const a=b(l),d=b(r);
    if(a.width&&d.width&&a.right>d.left+1&&a.top<d.bottom-1&&a.bottom>d.top+1)f.push([l,r,"overlap"]);
   }
   if(b("#rtag").width && (b("#rtag").left<innerWidth/2 || Math.abs(b("#ltag").top-b("#rtag").top)>1))f.push(["after label"]);
   return f;
  });
  checks.push([width,height,failures]);
  if(failures.length)console.log("layout",width,height,failures);
  if(width===1440||width===375)await page.screenshot({path:path.join(root,"Work","Export "+width+".png")});
 }
 await page.setViewportSize({width:1280,height:820});
 await page.locator("#sections button[data-group=Details]").click();
 await page.waitForSelector("#view.loaded[data-mode=final]");
 assert.equal(await page.locator("#shotcode").innerText(),"M01");
 assert.equal(await page.locator("#after").evaluate(n=>n.naturalWidth),2048);
 await page.locator("#actual").click();
 assert.equal(await page.locator("#actual").getAttribute("aria-pressed"),"true");
 await page.locator("#plate-M07").click();
 await page.waitForSelector("#view.loaded");
 assert.equal(await page.locator("#shotname").innerText(),"Fuse bank");
 await page.locator("#pairs").click();
 assert.equal(await page.locator("#film button").count(),counts[1]);
 await page.locator("#plate-G17").click();
 await page.locator("#compare").click();
 await page.waitForSelector("#view.loaded[data-mode=split]");
 assert.equal(await page.locator("#before").evaluate(n=>n.naturalWidth),3840);
 await page.locator("a[href='Materials.html']").click();
 await page.waitForSelector("#chart");
 const result={counts,checks,errors,extracted:site!==root};
 fs.writeFileSync(path.join(root,"01 Audit",site!==root?"Gallery transport.json":"Gallery.json"),JSON.stringify(result,null,1)+"\n");
 assert.deepEqual(errors,[]);assert.equal(checks.filter(x=>x[2].length>0).length,0);
 console.log("PASS",counts,checks.length,"layouts, local file comparison, zoom, filters, materials");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
