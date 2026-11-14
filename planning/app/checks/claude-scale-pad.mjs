// check: oneoff owner=claude-scale-pad retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
// DAW-D7: scale lock on note entry, scale lock apply (one undo), chord pad insert (three notes, one undo). Isolated TEMP data via startFresh.
const app = await startFresh({ port: 9438, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const poll = async body => { for (let n = 0; n < 60; n++) { const v = await app.ev(body); if (v) return v; await wait(150) } return null }
const click = async t => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(150) }
const clickPad = async i => { await app.ev(`const el=[...document.querySelectorAll('[data-testid="midi-chord-pad"]')][${i}];if(!el)throw Error('missing pad ${i}');el.click();return true`); await wait(200) }
const snap = () => app.ev(`return [...document.querySelectorAll('[data-testid="piano-note"]')].map(e=>e.getAttribute('aria-label'))`)
const status = () => app.ev(`return document.querySelector('[data-testid="midi-scale-status"]')?.textContent ?? ''`)
const setField = async (t, v) => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(String(v))});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));return true`); await wait(150) }
const undo = async () => { await app.ev(`document.querySelector('[data-testid="piano-scroll"]').focus();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true}));return true`); await wait(200) }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(300); await click('nm-create'); await wait(1000)
  await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`)
  await click('midi-new-clip')
  await click('midi-scale-open')
  await setField('midi-scale-root', 2); await setField('midi-scale-name', 'major')
  await click('midi-scale-lock-input')
  await click('midi-add-note')
  const locked = await snap()
  check('scale lock on entry moves C4 to B3 in D major', locked.length === 1 && /Pitch 59,/.test(locked[0]), locked)
  await click('midi-scale-lock-input')
  await click('midi-add-note')
  const unlocked = await snap()
  check('note entry without lock keeps pitch 60', unlocked.length === 2 && /Pitch 60,/.test(unlocked[1]), unlocked)
  await click('midi-scale-lock-apply')
  const applied = await snap()
  check('lock apply folds every note into D major (one step)', applied.every(l => !/Pitch 60,/.test(l)), applied)
  await undo()
  const afterUndo = await snap()
  check('one Undo restores the pre-lock notes', JSON.stringify(afterUndo) === JSON.stringify(unlocked), afterUndo)
  await setField('midi-scale-root', 0); await setField('midi-scale-name', 'major')
  const before = (await snap()).length
  await clickPad(0)
  const withChord = await snap()
  check('chord pad inserts three notes', withChord.length === before + 3, { before, after: withChord.length })
  check('chord status reports one undo step', /Inserted C/.test(await status()), await status())
  await undo()
  check('one Undo removes the whole chord', (await snap()).length === before, await snap())
  // DAW-D7b: scale-locked arrow step, arpeggio from the selected note, progression; each is one undo step.
  const press = async key => { await app.ev(`document.querySelector('[data-testid="piano-scroll"]').focus();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(key)},bubbles:true,cancelable:true}));return true`); await wait(200) }
  await setField('midi-scale-root', 2); await setField('midi-scale-name', 'major')
  await click('midi-add-note')
  await click('midi-scale-lock-input')
  const lockedOn = await app.ev(`return document.querySelector('[data-testid="midi-scale-lock-input"]').checked`)
  check('scale lock toggled on for the arrow test', lockedOn === true, lockedOn)
  const beforeArrow = await snap()
  await press('ArrowUp')
  const afterArrow = await snap()
  const up = afterArrow.filter(l => !beforeArrow.includes(l))
  check('arrow up with scale lock steps to the next D-major pitch (60 to 61)', up.length === 1 && /Pitch 61,/.test(up[0]) && beforeArrow.some(l => /Pitch 60,/.test(l)), { beforeArrow, afterArrow })
  await undo()
  check('one Undo reverts the arrow step', JSON.stringify(await snap()) === JSON.stringify(beforeArrow), await snap())
  await setField('midi-arp-steps', 4)
  const beforeArp = (await snap()).length
  await click('midi-arp-insert')
  check('arpeggio from the selected note adds four notes', (await snap()).length === beforeArp + 4, { beforeArp, after: (await snap()).length })
  await undo()
  check('one Undo removes the arpeggio', (await snap()).length === beforeArp, await snap())
  await setField('midi-progression-input', 'I V vi IV')
  await setField('midi-chord-start', 0)
  const beforeProg = (await snap()).length
  await click('midi-progression-insert')
  // snap() lists only notes in the visible grid window; chords two to four start past it, so the status line is the evidence.
  check('progression I V vi IV reports four chords in one step', /Inserted 4 chords/.test(await status()) && (await snap()).length >= beforeProg + 3, { beforeProg, visibleAfter: (await snap()).length, status: await status() })
  await undo()
  check('one Undo removes the progression', (await snap()).length === beforeProg, await snap())
  await app.ev(`document.querySelector('[data-testid="midi-scale-panel"]').scrollIntoView({block:'center'});return true`); await wait(300)
  await app.shot(path.join(shotsDir, 'claude-scale-pad.png'))
} catch (error) { check('harness completed', false, String(error)); await app.shot(path.join(shotsDir, 'claude-scale-pad-failure.png')).catch(() => {}) }
finally { await app.stop() }
writeFileSync('planning/reports/DAW-D7b-harness.json',JSON.stringify({ results }, null, 2)); console.log(`${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1)
