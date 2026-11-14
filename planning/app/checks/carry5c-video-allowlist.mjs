// check: oneoff owner=carry5c-video-allowlist retire-after=never
// DAW-CARRY-5c CP2: the D3 video pop-outs (Timeline, Properties, Library, Mixer, Jobs) still edit what their own components edit,
// and a patch outside their allowlist (shared/viewIntentPolicy VIDEO_PANEL_ROOTS) is refused through main's real panel registry.
// Real UI edit: typing in the Notes section pop-out reaches the editor; the Timeline pop-out's Undo takes it back.
// Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9394, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isView = (panel) => (t) => new RegExp(`[?&]view=${panel}(&|$)`).test(t.url)
const project = async () => (await app.ev(`return (await window.api.getSession()).project`))
// Sends one raw intent from the window `pick` at the editor's current revision; returns the editor's answer.
const raw = (pick, intent) => app.evOn(pick, `
  const api = window.api.replica
  const rev = await new Promise((resolve) => { const off = api.onMessage((m) => { if (m.kind === 'snapshot') { off(); resolve(m.rev) } }); api.request() })
  return await new Promise((resolve) => { const off = api.onResult((r) => { off(); resolve(r) }); api.sendIntent({ id: 900100 + Math.floor(Math.random() * 1000), baseRev: rev, ...${JSON.stringify(intent)} }); setTimeout(() => resolve('no answer'), 4000) })`)
const edit = (patches) => ({ kind: 'edit', label: 'Harness', patches })
const pop = async (key) => { const ok = await app.ev(`return await window.api.workspace.popOut(${JSON.stringify(key)})`); await wait(2500); return ok }
const close = async (pick) => { await app.evOn(pick, `setTimeout(() => window.close(), 50); return true`).catch(() => {}); await wait(1200) }
const otherRes = (r) => (r === '1280x720' ? '1920x1080' : '1280x720')
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2500)
  const p0 = await project()
  const seed0 = p0.seed

  // Timeline: render is in scope (backgrounds, panel removal write it); seed and notes are not.
  check('timeline pop-out opened', (await pop('timeline')) && (await app.targets()).some(isView('timeline')))
  const tRes = otherRes(p0.render.resolution)
  const tOk = await raw(isView('timeline'), edit([{ op: 'replace', path: ['render', 'resolution'], value: tRes }]))
  let tGot = null
  for (let i = 0; i < 20 && tGot !== tRes; i++) { await wait(250); tGot = (await project()).render.resolution }
  check('timeline: a render patch is accepted and reaches the editor', tOk?.ok === true && tGot === tRes, { tOk, tGot, tRes })
  const tNo = await raw(isView('timeline'), edit([{ op: 'replace', path: ['seed'], value: seed0 + 1 }]))
  const tNo2 = await raw(isView('timeline'), edit([{ op: 'add', path: ['notes'], value: 'from timeline' }]))
  await wait(500)
  const pT = await project()
  check('timeline: seed and notes patches are refused and change nothing', tNo?.ok === false && tNo2?.ok === false && pT.seed === seed0 && !pT.notes, { tNo, tNo2, seed: pT.seed, notes: pT.notes })

  // Properties › Notes section on its own: a real UI edit.
  check('properties:notes pop-out opened', (await pop('properties:notes')) && (await app.targets()).some(isView('properties')))
  const typed = await app.evOn(isView('properties'), `
    for (let i = 0; i < 30 && !document.querySelector('textarea[aria-label="Project notes"]'); i++) await new Promise((r) => setTimeout(r, 100))
    const t = document.querySelector('textarea[aria-label="Project notes"]'); if (!t) return 'no textarea'
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, 'Shot list from the pop-out')
    t.dispatchEvent(new Event('input', { bubbles: true })); return 'typed'`)
  await wait(1500)
  check('properties: typing in the Notes pop-out reaches the editor project', typed === 'typed' && (await project()).notes === 'Shot list from the pop-out', { typed, notes: (await project()).notes })
  const prNo = await raw(isView('properties'), edit([{ op: 'replace', path: ['seed'], value: seed0 + 2 }]))
  const prNo2 = await raw(isView('properties'), edit([{ op: 'add', path: ['music', 'harness'], value: 1 }]))
  await wait(500)
  const pP = await project()
  check('properties: seed and music patches are refused and change nothing', prNo?.ok === false && prNo2?.ok === false && pP.seed === seed0 && pP.music?.harness === undefined, { prNo, prNo2 })
  await app.shotOf(isView('properties'), path.join(shotsDir, 'carry5c-properties-notes-popout.png'))
  // The Timeline pop-out's Undo (an undo intent from a video panel) takes the notes edit back on the editor's one history.
  await app.evOn(isView('timeline'), `for (let i = 0; i < 20 && document.querySelector('[data-testid="view-undo"]').disabled; i++) await new Promise((r) => setTimeout(r, 100)); document.querySelector('[data-testid="view-undo"]').click(); return true`)
  await wait(1500)
  check('timeline pop-out Undo takes back the notes edit (one history)', !(await project()).notes, (await project()).notes)
  await close(isView('properties'))
  await close(isView('timeline'))

  // Library: media / audio lists (and arrangement for merged duplicates); render is out of scope.
  check('library pop-out opened', (await pop('library')) && (await app.targets()).some(isView('library')))
  const lOk = await raw(isView('library'), edit([{ op: 'replace', path: ['audio'], value: p0.audio }]))
  const lRes = (await project()).render.resolution
  const lNo = await raw(isView('library'), edit([{ op: 'replace', path: ['render', 'resolution'], value: otherRes(lRes) }]))
  await wait(500)
  check('library: an audio-list patch is accepted, a render patch refused', lOk?.ok === true && lNo?.ok === false && (await project()).render.resolution === lRes, { lOk, lNo })
  await close(isView('library'))

  // Mixer: render.audioMix / panels / audio / arrangement; notes and seed are out of scope.
  check('mixer pop-out opened', (await pop('mixer')) && (await app.targets()).some(isView('mixer')))
  const mRes = otherRes((await project()).render.resolution)
  const mOk = await raw(isView('mixer'), edit([{ op: 'replace', path: ['render', 'resolution'], value: mRes }]))
  await wait(800)
  const mNo = await raw(isView('mixer'), edit([{ op: 'add', path: ['notes'], value: 'from mixer' }]))
  await wait(500)
  const pM = await project()
  check('mixer: a render patch is accepted, a notes patch refused', mOk?.ok === true && pM.render.resolution === mRes && mNo?.ok === false && !pM.notes, { mOk, mNo, notes: pM.notes })
  await close(isView('mixer'))

  // Jobs: no project edits at all, not even Undo.
  check('jobs pop-out opened', (await pop('jobs')) && (await app.targets()).some(isView('jobs')))
  const jRes = (await project()).render.resolution
  const jNo = await raw(isView('jobs'), edit([{ op: 'replace', path: ['render', 'resolution'], value: otherRes(jRes) }]))
  const jUndo = await raw(isView('jobs'), { kind: 'undo' })
  await wait(500)
  check('jobs: a render patch and an Undo are refused and change nothing', jNo?.ok === false && jUndo?.ok === false && (await project()).render.resolution === jRes, { jNo, jUndo })
  await close(isView('jobs'))
  check('no pop-out left open', !(await app.targets()).some((t) => /[?&]view=/.test(t.url)))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5c-video-allowlist-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
