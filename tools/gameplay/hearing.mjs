/** A second, continuous take. June's voice, Ada's condition, the printed
 * complaint and a second petition. Read the HUD rather than game state. */
import assert from 'node:assert/strict'
import {script,speak} from './operator.mjs'
import {approach,markedMap} from './walk.mjs'

export async function hearing(page,{mark,report}){
 const get=selector=>page.locator(selector+':visible').first()
 const stance=get('#drawer .tuning small')
 const wait=ms=>page.waitForTimeout(ms)
 const press=key=>page.keyboard.press(key)
 const {live}=report
 const ready=async()=>{
  await page.waitForFunction(label=>document.querySelector('#drawer .phase')?.textContent===label,live?'Live':'Local',{timeout:33000})
 }
 const close=async()=>{
  for(let i=0;i<3&&await get('#drawer').count();i++){
   await press('Escape')
   await wait(125)
  }
  assert(!await get('#drawer').count())
 }
 report.turns=[]
 const question=async(i,name)=>{
  await ready()
  const packets=report.packets
  const before=await page.locator('.transcript li.you').count()
  await mark(name)
  if(live)await speak(page,i)
  else{
   const input=get('#message input')
   await input.pressSequentially(script[i][1],{delay:42})
   await wait(300)
   await input.press('Enter')
  }
  await page.waitForFunction(count=>{
   const messages=document.querySelectorAll('#drawer .transcript li.you')
   return messages.length>count&&messages[messages.length-1].nextElementSibling?.classList.contains('ada')
  },before,{timeout:27000})
  await mark(name+'-read')
  await ready()
  const prompt=await page.locator('.transcript li.you div').last().innerText()
  const response=await page.locator('.transcript li.ada div').last().innerText()
  report.turns.push({prompt,response,packets:report.packets-packets})
  if(live)assert(report.packets>packets,'No reply audio after '+name)
  await mark(name+'-answered')
  await wait(live?950:3250)
 }
 await wait(live?2600:2700)
 await question(0,'question')
 await question(1,'petition')
 assert.equal(await stance.textContent(),'Voted Yes')
 await close()
 await wait(420)
 await press('m')
 const destination=get('.destinations [data-go="route/signature"]')
 await destination.waitFor()
 await destination.hover()
 await wait(930)
 await destination.click()
 await get(markedMap).waitFor()
 await mark('intake')
 await approach(page,'signature',{report,sprint:false,lookCloser:true})
 await wait(380)
 await press('e')
 const sign=get('[data-go="act/sign"]')
 await sign.waitFor()
 await mark('desk')
 await wait(2200)
 const duration=Number(await sign.getAttribute('data-hold'))
 assert(duration>0&&duration<3)
 await sign.hover()
 await page.mouse.down()
 try{await wait(duration*1000+165)}
 finally{await page.mouse.up()}
 await sign.waitFor({state:'hidden'})
 await mark('signed')
 await wait(1950)
 await close()
 await wait(850)
 await press('r')
 await get('#message input').waitFor()
 if(await get('[data-go="ch/ada"]').getAttribute('aria-pressed')!=='true')await get('[data-go="ch/ada"]').click()
 await wait(380)
 await question(2,'objection')
 assert.equal(await stance.textContent(),'Voted No','Ada did not vote against the blackout.')
 await close()
 await press('m')
 const board=get('.destinations [data-go="route/vote"]')
 await board.waitFor()
 await wait(720)
 await board.click()
 await get(markedMap).waitFor()
 await approach(page,'vote',{report,sprint:false,lookCloser:true})
 await wait(580)
 await mark('contact')
 await press('e')
 await get('#drawer .board').waitFor()
 assert.match(await get('#drawer').innerText(),/1 of 2 NO votes/i)
 assert.deepEqual(await page.locator('#drawer .board small').allTextContents(),['Voted No','Voted Yes','Voted Yes'])
 await mark('board')
 await wait(3200)
 await close()
 await wait(640)
 await mark('out')
}
