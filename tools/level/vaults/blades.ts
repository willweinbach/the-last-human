import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {flex} from './fabrication.ts'
import {Z} from '../frame.ts'
import {cords} from '../looms.ts'
import {grip,nickel,phosphor,sides,pin,slate} from './common.ts'

// Nine serviceable 5U chassis occupy 2000.25 mm between the sill and the
// control shelf. Separate steel ears carry each chassis onto the rear rails.
const pitch=.04445*5
const h=pitch-.0052
const toolSteel=M.surface('#6e7378',.376,.57,'swirls')
const black=M.surface('#27282d',.48,.196,'machineSatin')
const overmold=M.surface('#34363b',.489,.064,'abs')
const rubber=M.surface('#26272b',.571,.054,'lead')
const block=M.surface('#a5a5a1',.377,.756,'casting')
const red=M.surface('#932e19',.492,.083,'abs')
const blue=M.surface('#1d5e92',.541,.055,'grip')
const spare=[
 M.photograph('vaultGpuA','#f6f6f3',.412,.303),
 M.photograph('vaultGpuB','#e1e5e9',.421,.322)
]
const cache=M.photograph('vaultCache','#faf5ec',.417,.398)
const base=(row:number)=>.178+(row+.5)*pitch
type Roll=()=>number
function chassis(b:Model,y:number,d:number,m:M.Paint,service:boolean){
 b.box([0,y,d*.5-.003],[.487,h,d+.005],black,0,15)
 b.face([0,y,d],.476,h-.003,m)
 b.box([0,y-.5*h+.002,d+.002],[.489,.005,.015],toolSteel)
 for(const t of sides){
  const x=t*.248
  b.box([x,y,.007],[.026,h-.001,.039],slate,.0019)
  if(service){
   b.box([x,y-.011,d/2],[.011,.122,d+.008],M.zinc,.002)
   b.box([x,y-.023,d/2],[.016,.021,d+.005],M.darkSteel)
   b.box([x,y+.073,d/2],[.016,.008,d+.004],pin)
  }
  b.box([x,y,d],[.021,h-.004,.022],toolSteel)
  for(const s of sides){
   b.cylinder([x,y+s*.092,d+.011],[x,y+s*.092,d+.016],.0079,pin,6)
   b.disc([x,y+s*.092,d+.0162],Z,.004,grip,6)
  }
 }
}

/** The second fan module on the withdrawn tray has been removed for
 * inspection. A real intake well and guard sit behind the front plane. */
function openBay(b:Model,y:number,d:number){
 b.box([-.045,y+.021,d+.002],[.135,.138,.014],black,.005)
 b.face([-.045,y+.021,d+.0093],.116,.119,M.fan)
 for(const s of sides){
  b.box([-.045+s*.065,y+.021,d+.021],[.013,.137,.036],toolSteel,.002)
  b.box([-.045,y+.021+s*.063,d+.021],[.126,.012,.036],overmold,.002)
 }
 b.box([-.045,y+.017,d+.019],[.117,.011,.014],slate)
 b.box([-.045,y+.017,d+.019],[.011,.118,.014],slate)
 b.cylinder([-.045,y+.017,d+.023],[-.045,y+.017,d+.032],.017,block,12)
 b.disc([-.045,y+.017,d+.0325],Z,.013,M.spun,12)
 b.box([.006,y-.032,d+.029],[.017,.011,.026],M.ochre,.002)
}
export function gpu(b:Model,rnd:Roll,n:number){
 // The south cabinet beside the console carries its six fan trays above
 // the vented stack. Red boots distinguish its left feed on dark leads.
 const refit=n===12
 const jacket=cords[n%3===0&&!refit?0:4]
 for(let row=0;row<9;row++){
  const y=base(row),open=n===3&&row===5
  const d=open?.098:.026
  const mark=refit?Number(row<3):(row>5?1:0)^(n%2)
  chassis(b,y,d,spare[mark],open)
  for(const s of sides){
   const x=.222*s
   b.box([x,y,d+.026],[.013,.098,.017],toolSteel,.003)
   for(const k of sides)b.box([x,y+.047*k,d+.015],[.017,.018,.037],overmold,.002)
   b.box([x,y-.072,d+.01],[.019,.014,.021],black)
   b.face([x,y-.072,d+.021],.011,.004,rnd()<.095?phosphor:row%4===0?M.pilot:M.status)
  }
  if(open)openBay(b,y,d)
  if(mark===0){
   for(let k=0;k<4;k++){
    const x=(k-1.5)*.105
    if(open&&k===1)continue
    b.box([x,y-.065,d+.004],[.057,.012,.009],black,.0014)
    b.box([x,y-.065,d+.01],[.045,.009,.006],k===2?M.ferrule:grip,.001)
   }
  }else{
   for(const x of [-.027,.184])for(const yy of [.061,.09]){
    b.box([x,y+yy,d+.001],[.021,.018,.004],black)
    b.box([x+.006,y+yy,d+.006],[.006,.017,.011],nickel,.001)
    b.box([x-.075,y+yy-.013,d+.001],[.168,.002,.005],slate)
   }
  }
  // Twin-socket power distribution. The radiused entries land inside the
  // vertical organizers and leave the center unobstructed for removal.
  for(const s of sides){
   const x=.162*s,v=y-.096
   b.box([x,v,d+.012],[.047,.022,.024],slate)
   b.box([x,v,d+.027],[.021,.016,.018],rubber)
   b.cylinder([x,v,d+.033],[x,v,d+.049],.009,refit&&s<0?red:grip,7,false,.006)
   b.box([s*.275,v+.006,.105],[.024,.019,.041],grip)
   // Dress the two facing banks with up to 12 mm more reach between fixed ends.
   const reach=d+((n===6||refit)?.006*(1+Math.sin(row*2.2+s+n)):0)
   b.cable(flex([x,v,d+.047],[x,v-.005,reach+.147],[s*.236,v-.012,reach+.112],[s*.267,v+.006,.111]),.0058,jacket,6)
  }
 }
}

export function cacheStack(b:Model,rnd:Roll,n:number){
 for(const s of sides){
  const x=s*.275
  b.cylinder([x,.165,.08],[x,2.299,.08],.0168,s<0?M.brass:M.ferrule,12)
  for(const y of [.209,.844,1.543,2.144]){
   b.cylinder([x,y-.014,.08],[x,y+.014,.08],.024,slate,10,false)
   b.box([x,y,.035],[.033,.028,.058],M.darkSteel)
  }
 }
 for(let row=0;row<9;row++){
  const y=base(row)
  const d=.022
  chassis(b,y,d,cache,false)
  for(const s of sides){
   const x=.205*s,v=y-.065
   const color=s<0?red:blue
   const mount:Vec=[x,v,.084],port:Vec=[.275*s,y-.017,.117]
   b.cylinder([x,v,.019],mount,.014,block,10)
   b.cylinder([x,v,.033],[x,v,.048],.018,nickel,6)
   b.lathe([x,v,.055],[x,v,.071],[
    [0,.01365],[.12,.016],[.88,.016],[1,.01365]
   ],color,10,false)
   b.cylinder([port[0],port[1],.078],[port[0],port[1],.109],.014,M.brass,8)
   b.cable(flex(mount,[x,v,.214],[port[0],port[1],.181+.032*rnd()],port),.0081,M.braid,7)
   b.cylinder([port[0],port[1],.106],[port[0],port[1],.121],.012,color,8)
   b.box([x,y+.046,.033],[.037,.013,.022],black)
   if(row%2===1)K.bolt(b,[x,y+.048,.0445],.0055,pin,false)
  }
  for(const s of sides){
   const k=(n+row+(s>0?1:0))%3
   const x=s*(.179-.0513*k)
   b.box([x,y,d+.008],[.033,.021,.017],toolSteel)
   b.box([x,y,d+.024],[.024,.017,.017],rubber)
   b.cylinder([x,y,d+.025],[x,y,d+.052],.0076,grip,7,false,.0059)
   b.box([s*.306,y+.041,.101],[.018,.02,.039],rubber)
   b.cable(flex([x,y,d+.048],[x,y,.185],[s*.277,y+.067,.137],[s*.299,y+.041,.113]),.0048,cords[(row+n)%3?4:6],6)
   b.face([x-.009,y+.0064,d+.03298],.006,.003,k===2?phosphor:M.status)
  }
  b.disc([-.13,y+.031,d+.00046],Z,.0034,rnd()<.79?M.status:M.pilot,8)
 }
}

