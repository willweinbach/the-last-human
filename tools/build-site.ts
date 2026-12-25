import {backbone} from './level/hall.ts'
import {Model} from './level/geometry.ts'
import {skin} from './level/envelope.ts'
import {exportSite} from './level/export.ts'
const b=new Model()
console.time('Set construction')
skin(b)
backbone(b)
console.timeEnd('Set construction')
console.time('Development')
await exportSite(b)
console.timeEnd('Development')
