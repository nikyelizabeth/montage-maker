// check: oneoff owner=claude-note-transform retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
// DAW-D6b: transform panel Apply then Undo restores notes exactly; a seed repeats. Isolated TEMP data via startFresh.
const app = await startFresh({ port: 9437, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const poll = async body => { for (let n = 0; n < 60; n++) { const v = await app.ev(body); if (v) return v; await wait(150) } return null }
const click = async t => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(150) }
const snap = () => app.ev(`return [...document.querySelectorAll('[data-testid="piano-note"]')].map(e=>e.getAttribute('aria-label'))`)
const setField = async (t, v) => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(String(v))});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));return true`); await wait(150) }
const undo = async () => { await app.ev(`document.querySelector('[data-testid="piano-scroll"]').focus();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true}));return true`); await wait(200) }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(300); await click('nm-create'); await wait(1000)
  await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`)
  await click('midi-new-clip')
  for (let i = 0; i < 3; i++) { await click('midi-add-note') }
  const original = await snap()
  check('three notes added', original.length === 3, original)
  await click('midi-transform-open')
  await setField('midi-transform-kind', 'humanize'); await setField('midi-transform-seed', 7); await setField('midi-transform-timing', 40)
  check('panel shows a preview status', await app.ev(`return /Preview:/.test(document.querySelector('[data-testid="midi-transform-status"]').textContent)`))
  await click('midi-transform-apply')
  const first = await snap()
  check('Apply changes notes', JSON.stringify(first) !== JSON.stringify(original), first)
  await undo()
  const afterUndo = await snap()
  check('one Undo restores the notes exactly', JSON.stringify(afterUndo) === JSON.stringify(original), afterUndo)
  await click('midi-transform-open'); await setField('midi-transform-kind', 'humanize'); await setField('midi-transform-seed', 7); await setField('midi-transform-timing', 40)
  await click('midi-transform-apply')
  const second = await snap()
  check('same seed repeats the exact result', JSON.stringify(second) === JSON.stringify(first), { first, second })
  await undo()
  await click('midi-transform-open'); await click('midi-transform-cancel')
  check('Cancel changes nothing', JSON.stringify(await snap()) === JSON.stringify(original))
  await click('midi-transform-open'); await setField('midi-transform-kind', 'groove')
  await app.ev(`document.querySelector('[data-testid="midi-transform-panel"]').scrollIntoView({block:'center'});return true`); await wait(300)
  await app.shot(path.join(shotsDir, 'claude-note-transform.png'))
} catch (error) { check('harness completed', false, String(error)); await app.shot(path.join(shotsDir, 'claude-note-transform-failure.png')).catch(() => {}) }
finally { await app.stop() }
writeFileSync('planning/reports/DAW-D6b-harness.json', JSON.stringify({ results }, null, 2)); console.log(`${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1)
