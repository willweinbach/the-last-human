import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'

export const ttl=15*60_000,cookie='__Host-kestrel',liveModel='gpt-live-1.2'
const originalSite='https://the-last-human-sage.vercel.app'
export const gameOrigins=Object.freeze([originalSite,'https://stoptheblackout.com'])
export const maxAge=15_000
export const mac=(secret,text)=>createHmac('sha256',secret).update(text).digest('base64url')
const valid=(sig,expected)=>sig.length===expected.length&&timingSafeEqual(Buffer.from(sig),Buffer.from(expected))
export function address(secret,headers,origin){
  const value=headers.get('x-vercel-forwarded-for')||headers.get('x-forwarded-for')||'unknown'
  const ip=value.split(',')[0].trim()
  // Preserve active shifts on the original site. Bind each other site's
  // sessions and grants to its validated origin as well as the address.
  return mac(secret,origin===originalSite?ip:origin+' '+ip)
}

export function session(secret,headers,ip,now){
  const token=headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)
  if(!token||!/^\d{13}\.\w{24}\.[\w-]{43}$/.test(token))return
  const [until,id,sig]=token.split('.')
  if(+until<=now||+until>now+ttl||!valid(sig,mac(secret,ip+' '+token.slice(0,-44))))return
  return {until:+until,id}
}

// No conversation or provider credential in a ticket. Scope it to the
// updated HttpOnly session, address, robot, kind and either streaming
// voice (bytes = 0) or an exact released recording length.
export function turnRequest(body){
  if(!body||Object.keys(body).length!==3)return false
  const {actor,kind,bytes}=body
  return ['ada','atlas','eve'].includes(actor)&&Number.isInteger(bytes)&&
    (kind==='voice'?bytes===0||bytes>=4800&&bytes<=24*48000&&!(bytes%2):['text','cue'].includes(kind)&&bytes===0)
}

export function issueTurn(secret,ip,s,turn,now){
  const data=[Math.min(s.until,now+maxAge),randomBytes(12).toString('hex'),turn.actor,turn.kind,turn.bytes].join('.')
  return data+'.'+mac(secret,['live',ip,s.id,data].join(' '))
}

export function readTurn(secret,headers,ticket,now){
  if(!secret||secret.length<40||typeof ticket!=='string'||!/^\d{13}\.[a-f0-9]{24}\.\w{3,5}\.\w{3,5}\.\d{1,7}\.[\w-]{43}$/.test(ticket))return
  const ip=address(secret,headers,headers.get('origin')),s=session(secret,headers,ip,now)
  if(!s)return
  const [until,nonce,actor,kind,size,sig]=ticket.split('.')
  if(+until<=now||+until>now+maxAge||+until>s.until)return
  if(!valid(sig,mac(secret,['live',ip,s.id,ticket.slice(0,-44)].join(' '))))return
  const turn={actor,kind,bytes:+size}
  if(turnRequest(turn))return {...turn,nonce,ip,id:s.id,until:+until}
}
