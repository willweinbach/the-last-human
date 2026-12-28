/**
 * A continuous seven-room proof using the shipping controls. This run is
 * local, and starts just after sending June's recording to Ada. All route
 * decisions come from the player map, HUD and the visible dispatch log.
 */
import assert from 'node:assert/strict'
import {approach,markedMap} from './walk.mjs'

export async function circuit(page,{mark,report}){
 assert(!report.live)
 const get=selector=>page.locator(selector+':visible').first()
 const stance=get('#drawer .tuning small')
 const wait=ms=>page.waitForTimeout(ms)
 const press=key=>page.keyboard.press(key)
 const button=key=>get('[data-go="'+key+'"]')
 const close=async()=>{
  for(let i=0;i<3&&await get('#drawer').count();i++){
   await press('Escape')
   await wait(185)
  }
  assert(!await get('#drawer').count(),'Drawer still open')
 }
 report.turns=[]
 const ask=async(id,question,expected)=>{
  const input=get('#message input')
  await input.click()
  await input.pressSequentially(question,{delay:43})
  await wait(310)
  await input.press('Enter')
  const spoken=page.locator('.transcript li.'+id+' div').filter({hasText:expected}).last()
  await spoken.waitFor()
  report.turns.push({id,question,answer:await spoken.innerText()})
  await wait(3300)
 }
 const visit=async id=>{
  await close()
  await press('m')
  const destination=get('.destinations [data-go="route/'+id+'"]')
  await destination.hover()
  await wait(660)
  await destination.click()
  await get(markedMap).waitFor()
  await mark('to-'+id)
  await approach(page,id,{report,sprint:false,lookCloser:true})
  await wait(630)
  await mark(id)
  await press('e')
  await get('#drawer').waitFor()
  const read=get('[data-go="read-station"]')
  if(await read.count())await read.click()
  await wait(1150)
 }
 const act=async id=>{
  const el=button('act/'+id)
  await el.hover()
  assert(await el.isEnabled(),'Action unavailable at '+id)
  const hold=Number(await el.getAttribute('data-hold'))
  await wait(310)
  if(hold){
   assert(hold<3)
   await page.mouse.down()
   try{await wait(hold*1000+210)}
   finally{await page.mouse.up()}
  }else await el.click()
  await wait(425)
 }
 await wait(2300)
 await ask('ada','Will you withdraw your vote?',/Intake/)
 assert.equal(await stance.textContent(),'Voted Yes')
 await visit('signature')
 await act('sign')
 await mark('signed')
 await wait(1400)
 await visit('power')
 await act('cradle')
 await mark('routed')
 await wait(850)
 await visit('cradle')
 await act('bridge')
 await mark('bridged')
 await wait(1050)
 await visit('tape')
 await act('collect')
 await wait(750)
 await visit('consent')
 const consent=await get('#drawer').innerText()
 assert.match(consent,/share the time and route of each call/i)
 assert.match(consent,/keep names, addresses and voices private/i)
 await wait(2150)
 await visit('recorder')
 for(const bit of [1,4,16])await act('field-'+bit)
 await act('filter')
 await mark('filtered')
 await wait(620)
 await act('write')
 await mark('sealed')
 await wait(1050)

 await visit('routes')
 const evidence=await get('#drawer').innerText()
 const route=['Unit 21','Hospital ramp','East entrance']
 for(const name of route)assert(evidence.toLowerCase().includes(name.toLowerCase()),'Dispatch log changed at '+name)
 await wait(2900)
 await visit('launch')
 // All nine choices must have their own space, even before the player
 // scrolls to them. The home screen's launch styles once stacked the rows.
 const choices=await page.locator('#drawer [data-go^="act/path-"]').evaluateAll(buttons=>
  buttons.map(button=>button.getBoundingClientRect().toJSON()))
 assert.equal(choices.length,9)
 for(const [i,a] of choices.entries()){
  assert(a.width>0&&a.height>0)
  for(const b of choices.slice(i+1))
   assert(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top,'Dispatch choices overlap')
 }
 for(const name of route){
  const control=page.locator('#drawer [data-go^="act/path-"]').filter({hasText:name})
  await control.hover()
  await wait(410)
  await control.click()
  await wait(490)
 }
 await act('test')
 await mark('passed')
 await wait(2600)
 await close()
 await press('r')
 assert.equal(await stance.textContent(),'Voted No')
 await button('ch/eve').click()
 await wait(950)
 await ask('eve','I kept you awake. Will you withdraw your vote?',/Call 041/)
 await get('nav [data-go="tab/files"]').click()
 const proof=button('relay/call')
 await proof.hover()
 await wait(1900)
 await mark('decision')
 await proof.click()
 await get('#ending .report-title').waitFor({timeout:23500})
 await mark('verdict')
 const verdict=await get('#ending .report-title').innerText()
 assert.match(verdict,/two no votes/i)
 assert.match(verdict,/the lights stayed on/i)
 assert.match(verdict,/Ada and Eve voted no/)
 report.verdict=verdict
 await wait(3800)
 const facts=await page.locator('#ending .facts article').allInnerTexts()
 for(const result of ['The Backup Route Passed the Test','The Original Survived','The Original Woke Up']){
  assert(facts.some(f=>f.includes(result)),'Missing finding in the case report: '+result)
 }
 report.facts=facts
 for(const fact of await page.locator('#ending .facts article').all()){
  if(!await fact.isVisible())continue
  await fact.evaluate(el=>el.scrollIntoView({block:'nearest',behavior:'smooth'}))
  await wait(1750)
 }
 await mark('out')
}
