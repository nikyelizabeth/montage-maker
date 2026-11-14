// check: oneoff owner=codex-project-lifetime retire-after=never
import {startFresh,wait,shotsDir} from './lib/fresh.mjs'
import {mkdtempSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const scratch=mkdtempSync(path.join(os.tmpdir(),'mm-lifetime-harness-')),spawnLog=path.join(scratch,'audio-spawns.txt')
const app=await startFresh({port:9399,env:{MM_FLAG_MUSIC_STUDIO:'0',MM_ENABLE_LOCK:'1',MM_TEST_WINDOW_SIZE:'1280x800',MM_TEST_SPAWN_LOG:spawnLog}})
const results=[],check=(name,pass,detail)=>{results.push({name,pass:!!pass,detail});console.log(pass?'PASS':'FAIL',name,JSON.stringify(detail??''))}
const adopt=async(serial,protectionId,reuse)=>app.ev(`return await window.api.project.adopt(${JSON.stringify({serial,protectionId,...(reuse?{reuse}:{})})})`)
try{
  const file=await app.makeProject({name:'lifetime-video',panels:[{rect:{x:0,y:0,w:1,h:1},media:'images/photo01.png'}]});await app.open(file)
  const first=await adopt(900,null)
  check('actual editor adopts a process-local video document',first?.ok&&/^[a-f0-9]{32}$/.test(first.lifetime.id),first)
  if(!first?.ok)throw Error('first adoption failed')
  check('token returns only opaque id and generation',JSON.stringify(Object.keys(first.lifetime).sort())===JSON.stringify(['generation','id']))
  check('same document can reuse its current token',(await adopt(900,null,first.lifetime))?.lifetime?.id===first.lifetime.id)
  check('video-only adoption starts zero audio processes',!existsSync(spawnLog)||readFileSync(spawnLog,'utf8').trim()==='')
  check('profile lock configured',(await app.ev(`return await window.api.security.setPrimary('','pin','7391')`))?.ok)
  await app.ev(`return await window.api.security.lock()`)
  check('locked editor cannot adopt a document',await app.ev(`try{await window.api.project.adopt({serial:900,protectionId:null});return false}catch{return true}`))
  check('explicit profile unlock succeeds',(await app.ev(`return await window.api.security.unlock('primary','7391')`))?.ok)
  const unlocked=await adopt(900,null,first.lifetime)
  check('unlock requires a fresh grant rather than resurrecting old token',unlocked?.ok&&unlocked.lifetime.id!==first.lifetime.id)
  check('encryption enabled',(await app.ev(`return await window.api.security.setEncrypted('7391',true)`))?.ok)
  const encrypted=await adopt(900,null,unlocked.lifetime)
  check('profile encryption change invalidates old effective protection grant',encrypted?.ok&&encrypted.lifetime.id!==unlocked.lifetime.id)
  const made=await app.ev(`return await window.api.project.protect('Isolated-lifetime-password-7391!',false,${JSON.stringify(file)})`)
  check('actual protected project mutation returns project-kind key record',made?.record?.kind==='project')
  if(!made?.record?.id)throw Error('project protection failed')
  check('completed protection forbids re-adopting old plain descriptor',(await adopt(900,null,encrypted.lifetime))?.ok===false)
  const protectedGrant=await adopt(901,made.record.id)
  check('entered project-kind key permits explicit new protected boundary',protectedGrant?.ok)
  await app.ev(`return await window.api.project.lock(${JSON.stringify(made.record.id)})`)
  check('project-key revocation denies old or fresh adoption',(await adopt(901,made.record.id,protectedGrant.lifetime))?.ok===false)
  const opened=await app.ev(`await window.api.openRecent(${JSON.stringify(file)});return await window.api.project.unlockFile(${JSON.stringify(file)},'Isolated-lifetime-password-7391!')`)
  check('original protected project explicitly unlocks',opened?.protection?.id===made.record.id)
  const reopened=await adopt(902,made.record.id)
  check('explicit unlock and fresh adoption produce a new protected grant',reopened?.ok&&reopened.lifetime.id!==protectedGrant.lifetime.id)
  await app.ev(`location.reload();return true`).catch(()=>{})
  await wait(1800)
  const reloaded=await adopt(902,made.record.id,reopened.lifetime)
  check('same-webContents renderer reload cannot reuse its old capability',reloaded?.ok&&reloaded.lifetime.id!==reopened.lifetime.id)
  check('malformed raw path descriptor receives only generic refusal',(await adopt(903,'C:\\secret-project')).ok===false)
  check('all lifecycle/key checks still start zero audio processes',!existsSync(spawnLog)||readFileSync(spawnLog,'utf8').trim()==='')
  await app.shot(path.join(shotsDir,'codex-project-lifetime.png'))
}catch(error){check('harness completed',false,String(error));await app.shot(path.join(shotsDir,'codex-project-lifetime-failure.png')).catch(()=>{})}
finally{await app.stop()}
writeFileSync('planning/reports/DAW-D3i-harness.json',JSON.stringify({results},null,2));console.log(`${results.filter(r=>r.pass).length}/${results.length} passed`);process.exit(results.every(r=>r.pass)?0:1)
