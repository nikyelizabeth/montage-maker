// check: oneoff owner=codex-recording-start-lock retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import path from 'node:path'
import { writeFileSync } from 'node:fs'
const app=await startFresh({port:9396,env:{MM_FLAG_MUSIC_STUDIO:'1',MM_ENABLE_LOCK:'1',MM_TEST_WINDOW_SIZE:'1280x800'}})
const results=[]
const check=(name,pass,detail)=>{results.push({name,pass:!!pass,detail});console.log(pass?'PASS':'FAIL',name,JSON.stringify(detail??''))}
try{
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`);await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`);await wait(2200)
  check('lock configured',(await app.ev(`return await window.api.security.setPrimary('','pin','7391')`))?.ok)
  check('profile encryption enabled',(await app.ev(`return await window.api.security.setEncrypted('7391',true)`))?.ok)
  for(let cycle=0;cycle<3;cycle++){
    const setup=await app.ev(`await window.api.audio.close(); const device=await window.api.audio.debugNull(2); const config=await window.api.audio.rec.configure([[0,1]]); const arm=await window.api.audio.rec.track(0,{armed:true}); return {device,config,arm}`)
    check(`cycle${cycle} native input ready`,setup.device?.ok&&setup.config?.ok&&setup.arm?.ok,setup)
    if(!setup.device?.ok||!setup.config?.ok||!setup.arm?.ok)throw Error('native fixture setup failed')
    const race=await app.ev(`const starting=window.api.audio.rec.start({play:false}); const locking=window.api.security.lock(); const result=await starting; await locking; return {result,security:await window.api.security.get()}`)
    check(`cycle${cycle} immediate lock cancels admitted start`,race.result?.ok===false&&race.security?.locked,race)
    check(`cycle${cycle} locked recovery denied`,await app.ev(`try{const result=await window.api.audio.rec.recoverable(); return result?.ok===false||result?.takes?.length===0}catch{return true}`))
    await wait(900)
    check(`cycle${cycle} explicit unlock succeeds`,(await app.ev(`return await window.api.security.unlock('primary','7391')`))?.ok)
    await wait(400)
    const status=await app.ev(`await window.api.audio.debugNull(2); return await window.api.audio.rec.status()`)
    check(`cycle${cycle} capture never resumes after unlock`,status?.status?.recording===false,status)
    const recovery=await app.ev(`return await window.api.audio.rec.recoverable()`)
    check(`cycle${cycle} cancelled take bytes remain recoverable`,recovery?.ok&&recovery.takes?.length===cycle+1&&recovery.takes.every(t=>!t.locked),recovery)
  }
  await app.ev(`document.querySelector('[data-testid="rec-recover"]')?.scrollIntoView({block:'center'}); return true`)
  await app.shot(path.join(shotsDir,'codex-recording-start-lock.png'))
}catch(error){check('harness completed',false,String(error));await app.shot(path.join(shotsDir,'codex-recording-start-lock-failure.png')).catch(()=>{})}
finally{await app.stop()}
writeFileSync('planning/reports/DAW-D3g-harness.json',JSON.stringify({results},null,2))
console.log(`${results.filter(r=>r.pass).length}/${results.length} passed`)
process.exit(results.every(r=>r.pass)?0:1)
