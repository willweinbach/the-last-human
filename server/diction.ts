const small=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen']
const tens=['twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']

function cardinal(n:number):string {
 if(n<20)return small[n]
 if(n<100)return tens[Math.floor(n/10)-2]+(n%10?'-'+small[n%10]:'')
 const unit=n<1000?100:1000
 const top=cardinal(Math.floor(n/unit))+(unit===100?' hundred':' thousand')
 return n%unit?top+' '+cardinal(n%unit):top
}
const digits=(s:string)=>Array.from(s,d=>small[Number(d)]).join(' ')
function rollout(line:string) {
 return line.replace(/\b0?(5:30|5:45|6:00)\b/g,(_,time)=>
  time==='5:30'?'five thirty':time==='5:45'?'five forty-five':'six o’clock')
}
function duration(min:number,sec:number) {
 const minutes=min?cardinal(min)+(min===1?' minute':' minutes'):''
 const seconds=sec||!min?cardinal(sec)+(sec===1?' second':' seconds'):''
 return [minutes,seconds].filter(Boolean).join(' and ')
}

// The game displays both a countdown and times of day. Give the actor
// distinct readings without changing the numbers in the log or on screen.
export function diction(line:string) {
 const countdown=line.replace(/\b(\d{2}):(\d{2})(?= (?:until the link|left)\b)/g,(_,m,s)=>duration(Number(m),Number(s)))
 return rollout(countdown)
  .replace(/\bK07\s*\/\s*(\d{3})\b/g,(_,n)=>'K zero seven, '+digits(n))
  .replace(/\b041\b/g,'zero four one')
  .replace(/\b(\d{1,3}(?:,\d{3})?)(?= names on this file\b)/g,n=>cardinal(Number(n.replace(',',''))))
}

// Punctuation, contractions and spoken call numbers may differ from the
// printed script, but changing a word such as "cannot" changes its meaning.
export function speechKey(line:string) {
 // The transcript can omit diacritics or print an identifier spoken as
 // digits. Normalize only the comparison. The original spelling stays on air.
 return rollout(line).toLowerCase().normalize('NFD')
  .replace(/\bk[ -]*(?:0|oh|zero)[ -]*(?:7|seven)[\s,/–-]+(\d{1,3})(?!\d)/g,(_,n)=>'k zero seven '+digits(n))
  .replace(/[’‘]/g,"'").replace(/\bwon't\b/g,'will not')
  .replace(/\bcan't\b/g,'cannot').replace(/n't\b/g,' not')
  .replace(/'ve\b/g,' have').replace(/'ll\b/g,' will').replace(/'re\b/g,' are')
  .replace(/\bi'm\b/g,'i am').replace(/\b(it|there|that|what|who|she|he|where|how)'s\b/g,'$1 is')
  .replace(/\blet's\b/g,'let us').replace(/\boh\b/g,'zero')
  .replace(/\d[\d,]*/g,n=>{
   const text=n.replace(/,/g,'')
   return text[0]==='0'||text.length>6?digits(text):cardinal(Number(text))
  })
  .replace(/[^\p{L}\p{N}]/gu,'')
}
