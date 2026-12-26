import {humans} from './level/humans/index.ts'
import {services} from './level/services/index.ts'
import {vaults} from './level/vaults/index.ts'
import {backbone} from './level/hall.ts'
import {Model} from './level/geometry.ts'
import {skin} from './level/envelope.ts'
import {exportSite} from './level/export.ts'
const b=new Model()
console.time('Set construction')
skin(b)
backbone(b)
if(!process.env.NORTH_ONLY){humans(b);services(b);vaults(b)}
console.timeEnd('Set construction')
console.time('Development')
await exportSite(b)
console.timeEnd('Development')
