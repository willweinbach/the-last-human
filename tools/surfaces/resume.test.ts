/**
 * Full native interrupted bake, isolated from the live publication directory.
 * Run from the project root. Uses one CPU worker and never touches a GPU.
 *   nice -n 15 node --test tools/surfaces/resume.test.ts
 */
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {spawn,spawnSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'

const script=resolve('tools/surfaces.ts')
const audit=resolve('tools/surfaces/audit.ts')
// This fitted face has varying PNG alpha. Its resident proxy must be
// checked against the same unassociated RGB as the native page samples.
const plate='vaultGpuA',sheet='groundSlate'
const env={...process.env,UV_THREADPOOL_SIZE:'1'}
test('resume a forced stop, detect corrupt cache and keep incomplete groups unpublished',async t=>{
 const cwd=mkdtempSync(resolve('tools/surfaces/.recovery-'))
 t.after(()=>rmSync(cwd,{recursive:true,force:true}))
 for(const file of ['design/native/verified.json',...([plate,sheet].map(id=>'output/imagegen/'+id+'.png'))]){
  const dest=join(cwd,file)
  mkdirSync(resolve(dest,'..'),{recursive:true})
  copyFileSync(file,dest)
 }
 const pub=join(cwd,'public/surfaces'),dir=join(pub,plate)
 const manifest=join(pub,'manifest.json'),lease=join(cwd,'tools/surfaces/.bake.pid')
 const read=()=>JSON.parse(readFileSync(manifest,'utf8')).entries
 const run=(cmd=script)=>spawnSync(process.execPath,[cmd,plate,sheet],{cwd,env,encoding:'utf8'})
 const interrupted=spawn(process.execPath,[script,plate,sheet],{cwd,env,stdio:['ignore','pipe','inherit']})
 const first=await new Promise<NodeJS.Signals|null>((accept,reject)=>{
  interrupted.once('error',reject)
  interrupted.stdout.once('data',()=>interrupted.kill('SIGKILL'))
  interrupted.once('exit',(_,signal)=>accept(signal))
 })
 assert.equal(first,'SIGKILL')
 assert.deepEqual(Object.keys(read()),[plate])
 assert.ok(existsSync(lease))
 const original=read()[plate].outputDigest
 const firstFile=join(dir,'0.bin')
 const firstInode=statSync(firstFile).ino
 const start=run()
 assert.equal(start.status,0,start.stderr)
 assert.match(start.stdout,/Baked 1 verified cached 1/)
 assert.equal(statSync(firstFile).ino,firstInode)
 assert.equal(read()[plate].outputDigest,original)
 assert.ok(!existsSync(lease))
 // A live owner must be respected, even when all assets are cached.
 writeFileSync(lease,String(process.pid))
 assert.match(run().stderr,/Another surface writer is running/)
 assert.equal(readFileSync(lease,'utf8'),String(process.pid))
 rmSync(lease)
 // Change only bytes, not the size. Force a write failure after three
 // successful renames, while another group remains available.
 const before=readFileSync(firstFile)
 const changed=Buffer.from(before)
 changed[100]^=15;writeFileSync(firstFile,changed)
 const fixed=run()
 assert.equal(fixed.status,0,fixed.stderr)
 assert.match(fixed.stdout,/Baked 1 verified cached 1/)
 assert.deepEqual(readFileSync(firstFile),before)
 const broken=join(dir,'3.bin')
 rmSync(broken);mkdirSync(broken)
 const obstructed=run()
 assert.notEqual(obstructed.status,0)
 assert.ok(!existsSync(lease))
 assert.deepEqual(Object.keys(read()),[sheet])
 // A torn temporary file must not be accepted as the advertised result.
 rmSync(broken,{recursive:true})
 writeFileSync(firstFile+'.part','stale')
 writeFileSync(manifest+'.part','stale')
 const repaired=run()
 assert.equal(repaired.status,0,repaired.stderr)
 assert.match(repaired.stdout,/Baked 1 verified cached 1/)
 assert.equal(read()[plate].outputDigest,original)
 assert.deepEqual(readFileSync(firstFile),before)
 assert.ok(!existsSync(manifest+'.part'))
 assert.ok(!readdirSync(dir).some(f=>f.endsWith('.part')))
 const checks=run(audit)
 assert.equal(checks.status,0,checks.stderr)
 assert.match(checks.stdout,/48 page pairs/)
 const final=run()
 assert.equal(final.status,0,final.stderr)
 assert.match(final.stdout,/Baked 0 verified cached 2/)
})
