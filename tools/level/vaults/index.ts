import {repairCart} from './service.ts'
import {cartArchive} from './cart.ts'
import {compact} from './compact.ts'
import {library} from './library.ts'
import {cooling} from './cooling.ts'
import {machines} from './compute.ts'
import {echo} from './echo.ts'
import {consent} from './consent.ts'
import {type Model} from '../geometry.ts'
import {utilities} from './utilities.ts'
import {writer} from './consoles.ts'

export function vaults(b:Model){
 const before=b.room
 utilities(b,'archive')
 writer(b,'recorder')
 consent(b)
 compact(b)
 cartArchive(b)
 for(const s of [-1,1])library(b,s)
 utilities(b,'compute')
 writer(b,'cradle')
 echo(b)
 machines(b)
 cooling(b)
 repairCart(b)
 b.room=before
}
