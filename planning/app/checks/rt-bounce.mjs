import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
// DAW-D16b: real-time bounce in the app (Bounce mode list, Recording + Cancel, cancel keeps nothing, a full real-time bounce adds
// the audio track). Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs (npm run build first)
const size = '1280x800', scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-rtb-ui-')), file = path.join(scratch, 'rtb.montage.json')
const app = await startFresh({ port: 9413, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_SAVEAS_PATH: file } })
const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const poll = async (body, n = 60) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(150) } return null }
const click = async t => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(150) }
const focus = t => app.ev(`document.querySelector('[data-testid="${t}"]').focus();return true`)
const key = (k, extra = {}) => app.ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true,...${JSON.stringify(extra)}}));return true`)
const save = async () => { await focus('piano-scroll'); await key('s', { ctrlKey: true }); await wait(1200) }
const kinds = () => (JSON.parse(readFileSync(file, 'utf8')).music?.tracks ?? []).map(t => t.type + (t.mute ? ':muted' : ''))
const notices = () => app.ev(`return [...document.querySelectorAll('[role="alert"],[role="status"],.error,.problem')].map(e=>e.textContent).join(' | ')`)
const mark = async name => {
  console.log('controls at:', JSON.stringify(await app.ev(`const m=document.querySelector('[data-testid="piano-more"]');if(m&&m.tagName==='DETAILS')m.open=true;else if(m&&!m.querySelector('[data-testid="instrument-freeze"]')?.offsetHeight)(m.querySelector('summary,button')||m).click();await new Promise(r=>setTimeout(r,300));const e=document.querySelector('[data-testid="instrument-freeze"]');e?.scrollIntoView({block:'center'});const r=e?.getBoundingClientRect();const chain=[];for(let p=e;p&&chain.length<8;p=p.parentElement)chain.push((p.dataset.testid||p.className||p.tagName).toString().slice(0,40)+':'+getComputedStyle(p).overflow+':'+Math.round(p.getBoundingClientRect().height));return {r:r&&[r.x,r.y,r.width,r.height].map(Math.round),chain}`)))
  await app.shot(path.join(shotsDir, name))
}
const setMode = v => app.ev(`const s=document.querySelector('[data-testid="instrument-bounce-mode"]');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(s,${JSON.stringify(v)});s.dispatchEvent(new Event('change',{bubbles:true}));return s.value`)
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(300); await click('nm-create'); await wait(1000)
  await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`)
  await click('midi-new-clip'); await click('midi-add-note'); await click('midi-add-note')
  check('Bounce mode list is mounted, Offline by default', (await poll(`return document.querySelector('[data-testid="instrument-bounce-mode"]')?.value`)) === 'offline')
  check('Bounce mode list offers Real-time', (await setMode('realtime')) === 'realtime')
  await save()
  const before = kinds()
  check('baseline project saved', existsSync(file), before)
  // Cancel: Recording in real time + Cancel shown; after Cancel nothing is added.
  await click('instrument-bounce-btn')
  const rec = await poll(`return document.querySelector('[data-testid="instrument-bounce-cancel"]') && document.body.textContent.includes('Recording in real time')`, 40)
  check('real-time bounce shows Recording in real time and Cancel', rec)
  await mark('rt-bounce-recording-1280x800.png')
  if (rec) await click('instrument-bounce-cancel')
  await poll(`return !document.querySelector('[data-testid="instrument-bounce-btn"]').disabled`, 100)
  await wait(500); await save()
  console.log('cancel notice:', JSON.stringify(await notices()))
  check('Cancel adds nothing to the project', JSON.stringify(kinds()) === JSON.stringify(before), kinds())
  // A full real-time bounce: one new audio track, the instrument unchanged.
  await wait(1000)
  await click('instrument-bounce-btn')
  const finished = await poll(`return !document.querySelector('[data-testid="instrument-bounce-btn"]').disabled`, 300)
  await wait(500); await save()
  console.log('bounce notice:', JSON.stringify(await notices()))
  const after = kinds()
  check('real-time Bounce finishes', finished, after)
  check('real-time Bounce adds exactly one audio track', after.length === before.length + 1 && after.filter(k => k.startsWith('audio')).length === before.filter(k => k.startsWith('audio')).length + 1, after)
  await mark('rt-bounce-done-1280x800.png')
} catch (error) { check('harness completed', false, { error: String(error) }); await app.shot(path.join(shotsDir, 'rt-bounce-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1)
