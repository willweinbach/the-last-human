// Prepare a local copy of the monitor stage. The new recording and its
// scrolling peak / RMS display must always be generated together.
import {execFileSync} from 'node:child_process'
import {mkdirSync,copyFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
const here=import.meta.dirname
const stage=resolve(here,'../work/afterlight/replay/intercept')
const source=process.argv[2]||process.env.SRC
if(!source)throw Error('Specify the original Signal Stages directory.')
mkdirSync(stage,{recursive:true})
const name='intercept-v004.blend',trace=join(stage,'trace.json')
copyFileSync(join(source,'intercept',name),join(stage,name))
const run=(file,...args)=>execFileSync(process.execPath,[
 resolve(here,'../Signal/src/dispatch',file),...args
],{stdio:'inherit'})
run('sync.mjs',join(here,'audio/call-041.flac'),'2.16',trace)
run('displays.mjs','--replay',trace,join(stage,'Images-v004'))
