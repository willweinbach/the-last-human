import {screening,intakeLane} from './screening.ts'
import {waiting} from './waiting.ts'
import {guards} from './guards.ts'
/** Public side. Glazing toward the rain, against the grain of the technical wing. */
import type {Model} from '../geometry.ts'
import {O,X,Z} from '../frame.ts'
import * as K from '../sitekit.ts'
import * as M from '../material.ts'
import {camera,vent} from '../overhead.ts'
import {pair,satin,gun,brass} from './hardware.ts'
import {affidavit,ink,bronze,pewter,birch,walnut} from './affidavit.ts'

function canopy(b:Model){
 b.part('Intake / floating ceiling',()=>b.at([0,3.126,19.037],0,()=>{
  b.box([0,.129,0],[6.984,.192,2.457],ink,.029)
  for(const side of pair){
   b.box([0,.114,side*1.228],[7.009,.206,.048],walnut,.006)
   b.box([side*3.479,.114,0],[.054,.206,2.461],walnut,.006)
   b.box([0,.022,side*1.253],[7.012,.018,.019],bronze,.005)
   for(let i=0;i<5;i++){
    const x=(i-2)*1.513
    b.cylinder([x,.211,side*.928],[x,1.274,side*.928],.015,satin,10)
    b.cylinder([x,.192,side*.928],[x,.281,side*.928],.042,gun,8)
    b.cylinder([x,1.143,side*.928],[x,1.238,side*.928],.027,brass,8)
   }
  }
  for(let i=0;i<73;i++){
   const x=(i-36)*.094
   b.box([x,.012,0],[.054,.103,2.399],i%5?birch:walnut,.003)
  }
  for(const sign of pair){
   b.at([0,-.09,sign*.775],Math.PI/2,()=>{
    K.strip(b,O,6.466,.089,sign<0?'#ffedcf':'#ffe7bf',sign<0?79:59,'house',4.039,4.913)
   })
  }
  for(const x of [-2.744,-1.611,-.693,.693,1.611,2.744]){
   b.cylinder([x,-.067,0],[x,.058,0],.143,ink,64)
   K.can(b,[x,-.083,0],.108,'#ffedd4',x===0?24:13,'work',3.632)
  }
  for(const s of pair){
   b.cylinder([s*2.849,.218,.871],[s*2.849,.264,.871],.036,gun,6)
   b.box([s*2.915,1.247,.924],[.156,.055,.145],pewter,.004)
   b.cylinder([s*2.915,1.18,.924],[s*2.915,1.234,.924],.038,brass,12)
   b.cable([[s*2.849,.2,.871],[s*2.851,.401,.871],[s*2.898,.623,.916],[s*2.915,1.056,.924],[s*2.915,1.275,.924]],.021,M.conduit,12,.119)
  }
 }))
}
function lobbyLights(b:Model){
 b.part('Intake / downlights',()=>{
  for(const z of [14.93,17.844,20.652]){
   for(const x of [-9.417,-6.154,-3.108,0,3.108,6.154,9.417]){
    if(Math.abs(x)<4&&z>16)continue
    const y=z===14.93?3.623:3.444
    b.cylinder([x,y+.152,z],[x,4.398,z],.021,M.patina,10)
    b.cylinder([x,y+.02,z],[x,y+.28,z],.143,ink,64)
    b.cylinder([x,y+.031,z],[x,y+.053,z],.147,bronze,64,false)
    K.can(b,[x,y,z],.14,z===14.93?'#e3f4f6':'#ffdeb6',z===20.652?33:51,'house',6.263)
   }
  }
  vent(b,[0,3.817,15.978],22.497,.541,.393,Math.PI/2)
  vent(b,[0,3.938,21.319],22.497,.496,.316,Math.PI/2)
  camera(b,[-3.994,3.054,19.825],'intake-desk',Math.PI-.772)
  camera(b,[6.403,3.024,14.01],'intake-screen',-.754)
 })
}
export function intake(b:Model){
 b.room='lobby'
 affidavit(b)
 guards(b)
 waiting(b)
 screening(b)
 intakeLane(b)
 canopy(b)
 lobbyLights(b)
 linings(b)
}

function radiator(b:Model,x:number){
 b.at([x,0,21.771],Math.PI,()=>{
  b.solid([0,.281,0],[2.88,.562,.268])
  b.box([0,.301,0],[2.781,.366,.159],pewter,.009)
  // Light the enamel between the fins, not just at the end caps.
  b.bake(5,()=>b.box([0,.306,.061],[2.761,.348,.064],M.ivory,.007))
  b.top([0,.486,0],2.729,.125,M.vent)
  const rib=M.surface('#cbcbbd',.41,.141,'enamel')
  for(let j=0;j<65;j++){
   const x=(j-32)*.041
   b.box([x,.311,.099],[.019,.312,.012],rib,.003)
   b.box([x,.488,0],[.009,.013,.13],satin,.002)
  }
  for(const s of pair){
   b.box([1.384*s,.308,0],[.031,.379,.198],satin,.007)
   b.box([1.094*s,.094,0],[.051,.181,.146],gun,.004)
   b.box([1.094*s,.008,0],[.136,.016,.187],M.patina,.004)
   b.tube([[1.375*s,.241,0],[1.447*s,.241,0],[1.447*s,.046,0],[1.447*s,0,-.014]],.016,M.brass,28,.031)
   b.cylinder([1.447*s,.145,0],[1.447*s,.191,0],.029,bronze,6)
  }
  // The supply elbow, compression nut and pin put the thermostatic
  // head on the actual return pipe. A collar and arrow carry the setting.
  const shaft=(a:number,c:number,r:number,skin:M.Paint,n=40)=>
   b.cylinder([a,.406,0],[c,.406,0],r,skin,n)
  shaft(1.386,1.461,.018,bronze)
  shaft(1.404,1.427,.027,brass,6)
  b.cylinder([1.447,.241,0],[1.447,.406,0],.014,M.brass,28)
  b.cylinder([1.447,.314,0],[1.447,.346,0],.024,bronze,6)
  b.sphere([1.447,.406,0],[.024,.024,.024],brass,32,16)
  shaft(1.458,1.483,.023,gun)
  shaft(1.466,1.475,.029,satin,12)
  shaft(1.478,1.535,.036,M.putty)
  shaft(1.479,1.486,.037,M.rubber)
  shaft(1.534,1.539,.031,rib)
  for(let j=0;j<24;j++)b.at([1.513,.406,0],0,()=>{
   b.box([0,.036,0],[.033,.004,.004],M.ivory,.0012)
  },j*Math.PI/12)
  for(let i=0;i<=5;i++)b.at([1.491,.406,0],0,()=>{
   b.text([0,0,.0365],.006,.007,String(i),'#192e33','micro')
  },(i-3)*.5236)
  b.box([1.482,.406,.0371],[.006,.003,.001],M.seal,.00041)
  b.at([-1.194,.351,.106],0,()=>{
   b.box(O,[.193,.066,.007],brass,.002)
   b.text([0,.012,.0039],.16,.016,'DISTRICT HEAT','#322820','label')
   b.text([0,-.013,.0039],.147,.009,'K07   /   RETURN','#322820','micro')
  })
 })
}
function linings(b:Model){
 b.part('Intake / glazing detail',()=>{
  // Keep the centre lite clear for the two sealed entrance doors.
  for(const x of [-8.548,-4.974,4.824,8.916])radiator(b,x)
 })
 b.part('Intake / felt returns',()=>{
  // Vertical timber fins on acoustic backing, broken by recessed wall washers.
  b.at([-11.242,0,17.69],Math.PI/2,()=>{
   // Register the slats and each light separately so the gaps remain usable.
   b.solid([0,1.927,.029],[7.957,3.556,.096])
   b.box([0,1.927,-.018],[7.957,3.556,.077],M.baffle,.007)
   b.face([0,1.926,.021],7.913,3.51,M.surface('#c7bbbb',.812,.041,'fabric'))
   for(let j=0;j<92;j++){
    const x=(j-45.5)*.085
    const tone=j%7===2?walnut:birch
    b.at([x,1.899,.051],0,()=>b.box(O,[3.453,.041,.052],tone,.003),0,Math.PI/2)
   }
   for(const x of [-3.376,-.756,1.867,3.32]){
    b.solid([x,1.753,.12],[.113,2.843,.094])
    b.box([x,1.753,.099],[.113,2.843,.057],ink,.007)
    b.box([x,1.767,.137],[.061,2.796,.043],bronze,.008)
    b.box([x,1.769,.159],[.042,2.691,.016],M.bright('#ffedc6',2.875,'house'),.004)
    b.light([x,1.711,.181],Z,'#ffe1b2',17,[.067,2.676],3.407,'house',X)
    for(const s of pair)K.bolt(b,[x,1.763+s*1.376,.161],.006,satin)
   }
  })
  for(const side of pair)b.at([side*4.314,0,13.33],0,()=>{
   b.solid([0,1.494,.021],[4.737,1.776,.087])
   b.box([0,1.494,0],[4.737,1.776,.046],gun,.004)
   const fabric=M.surface('#edebe1',.783,.035,'textileSeat')
   for(let i=0;i<8;i++){
    const x=(i-3.5)*.591
    b.box([x,1.493,.031],[.578,1.765,.047],fabric,.009)
    b.box([x,.601,.032],[.587,.031,.064],bronze,.004)
   }
   // A pair of intake air returns breaks up the blank acoustical panels.
   b.at([side*.8865,1.948,.066],0,()=>{
    b.box(O,[.434,.299,.022],satin,.006)
    b.face([0,0,.0117],.398,.258,M.meshWire)
    for(let k=0;k<11;k++)b.at([0,(k-5)*.0225,.023],0,()=>
     b.box(O,[.396,.004,.024],pewter,.0011),-.54)
    K.rivets(b,[0,0,.012],.411,.277,.004)
    b.text([0,-.18,.001],.22,.021,side>0?'AIR RETURN  02':'AIR RETURN  01','#2c3938','micro')
   })
   b.box([0,2.438,.067],[4.827,.137,.168],walnut,.006)
   b.box([0,2.362,.126],[4.566,.015,.038],M.bright('#ffdda6',2.283,'house'),.004)
   b.light([0,2.341,.132],[0,-1,-.245],'#ffddb2',13,[4.526,.044],2.141,'house',X)
   K.outlet(b,[-1.177,.382,.021])
   K.outlet(b,[1.177,.382,.021])
  })
 })
 b.part('Intake / visitor lamps',()=>{
  for(const [x,z,w] of [[-6.602,19.439,2.907],[-9.407,17.729,1.663],[7.179,18.743,3.624]]){
   b.at([x,2.977,z],x< -8||x>0?0:Math.PI/2,()=>{
    K.strip(b,O,w,.065,x<0?'#ffdfaa':'#eaf5fc',x<0?56:54,'house',4.082)
    for(const s of pair){
     b.cylinder([0,.071,s*w*.432],[0,1.423,s*w*.432],.007,M.darkSteel,8)
     b.cylinder([0,.079,s*w*.432],[0,.108,s*w*.432],.021,bronze,8)
    }
    // The crown of the 65 mm lens housing has 39.8 mm of flat stock
    // either side. A diagonal entry leaves room for the full 20 mm boot.
    const entry=-w*.432+.024
    b.cylinder([.029,.083,entry],[.029,.089,entry],.01,gun,20)
    b.cylinder([.029,.089,entry],[.029,.105,entry],.0091,M.rubber,16)
    b.box([.0175,1.403,-w*.432],[.09,.04,.087],gun,.004)
    b.cylinder([.035,1.351,-w*.432],[.035,1.395,-w*.432],.015,brass,6)
    b.cable([[.029,.09,entry],[.029,.127,entry],[.063,.263,entry],[.047,.594,entry-.01],[.035,1.185,-w*.432],[.035,1.389,-w*.432]],.007,M.rubber,9,.103)
   })
  }
 })
}
