// check: oneoff owner=codex-instrument-picker retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
// DAW-D9 6b: instrument picker in the piano roll toolbar: pick a preset, save, reopen, identity kept; unknown id kept.
const size = '1280x800', scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-picker-ui-')), file = path.join(scratch, 'picker.montage.json')
const app = await startFresh({ port: 9411, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_SAVEAS_PATH: file } })
const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const poll = async body => { for (let n = 0; n < 60; n++) { const v = await app.ev(body); if (v) return v; await wait(150) } return null }
const click = async t => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(150) }
const focus = t => app.ev(`document.querySelector('[data-testid="${t}"]').focus();return true`)
const key = (k, extra = {}) => app.ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true,...${JSON.stringify(extra)}}));return true`)
const save = async () => { await focus('piano-scroll'); await key('s', { ctrlKey: true }); await wait(1200) }
const selectValue = () => app.ev(`return document.querySelector('[data-testid="instrument-select"]')?.value ?? null`)
const instruments = () => (JSON.parse(readFileSync(file, 'utf8')).music?.tracks ?? []).map(t => t.instrument?.preset ?? null)
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(300); await click('nm-create'); await wait(1000)
  await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`)
  await click('midi-new-clip'); await click('midi-add-note')
  check('picker is mounted in the piano roll toolbar', await poll(`return !!document.querySelector('[data-testid="instrument-select"]')`))
  const ids = await app.ev(`return [...document.querySelectorAll('[data-testid="instrument-select"] option')].map(o=>o.value).filter(Boolean)`)
  check('built-in presets are listed', ids.length >= 2, ids)
  const pick = ids.find(i => i.includes('bass')) ?? ids[0]
  await app.ev(`const s=document.querySelector('[data-testid="instrument-select"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,${JSON.stringify(pick)});s.dispatchEvent(new Event('change',{bubbles:true}));return true`); await wait(200)
  check('choosing a preset shows it', (await selectValue()) === pick, await selectValue())
  await app.ev(`const i=document.querySelector('[data-testid="instrument-search"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'zzzz-nomatch');i.dispatchEvent(new Event('input',{bubbles:true}));return true`); await wait(150)
  check('search filters the list but keeps the current choice', await app.ev(`return [...document.querySelectorAll('[data-testid="instrument-select"] option')].map(o=>o.value).filter(Boolean).join()===${JSON.stringify(pick)}`))
  await app.ev(`const i=document.querySelector('[data-testid="instrument-search"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'');i.dispatchEvent(new Event('input',{bubbles:true}));return true`)
  await focus('piano-scroll'); await key('z', { ctrlKey: true }); await wait(150)
  check('one Undo reverts the preset choice', (await selectValue()) === '', await selectValue())
  await key('y', { ctrlKey: true }); await wait(150)
  check('Redo restores the preset', (await selectValue()) === pick, await selectValue())
  await save()
  check('Save writes the project', existsSync(file))
  check('saved project holds the preset id', instruments().includes(pick), instruments())
  // Unknown (future) preset id survives open/edit/save untouched.
  const plain = JSON.parse(readFileSync(file, 'utf8'))
  const tr = plain.music.tracks.find(t => t.instrument?.preset === pick); tr.instrument.preset = 'future.vendor.pad'
  writeFileSync(file, JSON.stringify(plain)); await app.open(file, { music: true })
  await poll(`return !!document.querySelector('[data-testid="instrument-select"]')`)
  check('reopen shows the unknown id as custom, kept', (await selectValue()) === 'future.vendor.pad', await selectValue())
  await click('midi-add-note'); await save()
  check('edit and save keeps the unknown preset id', instruments().includes('future.vendor.pad'), instruments())
  await app.ev(`document.querySelector('[data-testid="instrument-picker"]').scrollIntoView({block:'center'});return true`)
  await app.shot(path.join(shotsDir, 'codex-instrument-picker-1280x800.png'))
} catch (error) { check('harness completed', false, { error: String(error) }); await app.shot(path.join(shotsDir, 'codex-instrument-picker-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1)
