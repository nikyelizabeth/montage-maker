// check: oneoff owner=codex-instrument-freeze retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
// DAW-D9 7b-iii: Bounce to audio / Freeze track on an instrument track. Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-instrument-freeze.mjs (npm run build first)
const size = '1280x800', scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-freeze-ui-')), file = path.join(scratch, 'freeze.montage.json')
const app = await startFresh({ port: 9412, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_SAVEAS_PATH: file } })
const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const poll = async (body, n = 60) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(150) } return null }
const click = async t => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(150) }
const focus = t => app.ev(`document.querySelector('[data-testid="${t}"]').focus();return true`)
const key = (k, extra = {}) => app.ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true,...${JSON.stringify(extra)}}));return true`)
const save = async () => { await focus('piano-scroll'); await key('s', { ctrlKey: true }); await wait(1200) }
const tracks = () => JSON.parse(readFileSync(file, 'utf8')).music?.tracks ?? []
const kinds = () => tracks().map(t => t.type + (t.mute ? ':muted' : ''))
const mark = async name => { await app.ev(`document.querySelector('[data-testid="instrument-freeze"]')?.scrollIntoView({block:'center'});return true`); await app.shot(path.join(shotsDir, name)) }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(300); await click('nm-create'); await wait(1000)
  await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`)
  await click('midi-new-clip'); await click('midi-add-note'); await click('midi-add-note')
  check('Freeze and Bounce buttons are mounted', await poll(`return !!document.querySelector('[data-testid="instrument-freeze-btn"]') && !!document.querySelector('[data-testid="instrument-bounce-btn"]')`))
  await save()
  const before = kinds()
  check('baseline project saved', existsSync(file), before)
  // Bounce: a new audio track, instrument unchanged.
  await click('instrument-bounce-btn')
  const bounced = await poll(`return !document.querySelector('[data-testid="instrument-bounce-btn"]').disabled`, 200)
  await wait(500); await save()
  console.log('bounce notice:', JSON.stringify(await app.ev(`return [...document.querySelectorAll('[role="alert"],[role="status"],.error,.problem')].map(e=>e.textContent).join(' | ')`)))
  const afterBounce = kinds()
  check('Bounce adds exactly one track', afterBounce.length === before.length + 1, afterBounce)
  check('Bounce adds an audio track', afterBounce.filter(k => k.startsWith('audio')).length === before.filter(k => k.startsWith('audio')).length + 1, afterBounce)
  check('Bounce leaves the instrument track unmuted', afterBounce.filter(k => k.startsWith('midi')).every(k => !k.endsWith(':muted')), afterBounce)
  check('no error is shown after Bounce', !(await app.ev(`return document.querySelector('[data-testid="piano-roll"] [role="alert"]')?.textContent ?? null`)), bounced)
  await mark('codex-instrument-bounce-1280x800.png')
  await focus('piano-scroll'); await key('z', { ctrlKey: true }); await wait(300); await save()
  check('one Undo removes the bounced track', kinds().length === before.length, kinds())
  // Freeze: new audio track and the instrument is muted.
  await wait(3000)
  await click('instrument-freeze-btn')
  await wait(4000)
  await wait(500); await save()
  console.log('freeze notice:', JSON.stringify(await app.ev(`return [...document.querySelectorAll('[role="alert"],[role="status"],.error,.problem')].map(e=>e.textContent).join(' | ')`)))
  const afterFreeze = kinds()
  check('Freeze adds an audio track', afterFreeze.length === before.length + 1, afterFreeze)
  check('Freeze mutes the instrument track', afterFreeze.some(k => k.startsWith('midi') && k.endsWith(':muted')), afterFreeze)
  await mark('codex-instrument-freeze-1280x800.png')
  await focus('piano-scroll'); await key('z', { ctrlKey: true }); await wait(300); await save()
  check('one Undo reverts Freeze (track removed, instrument unmuted)', JSON.stringify(kinds()) === JSON.stringify(before), kinds())
  // Redo then reopen: the frozen state and its audio reference survive.
  await key('y', { ctrlKey: true }); await wait(300); await save()
  const saved = tracks()
  await app.open(file, { music: true })
  await poll(`return !!document.querySelector('[data-testid="instrument-freeze-btn"]')`)
  await save()
  check('save/reopen keeps the frozen project (same tracks)', JSON.stringify(tracks().map(t => t.id)) === JSON.stringify(saved.map(t => t.id)), tracks().map(t => t.id))
} catch (error) { check('harness completed', false, { error: String(error) }); await app.shot(path.join(shotsDir, 'codex-instrument-freeze-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1)
