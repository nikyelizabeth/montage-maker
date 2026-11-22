// check: regression owner=TL-compound-b retire-after=never
// Compound clips: group two clips, open the compound as a sequence (tab), see the Parent crumb, edit a child,
// return with the Parent crumb (host selected), trim the host, undo, ungroup, save/reopen.
// After `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/tl-compound-ui.mjs 1280x800
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1280x800'
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500))
}
mkdirSync(shotsDir, { recursive: true })

const tabs = `[...document.querySelectorAll('[role="tablist"][aria-label="Sequences"] [role="tab"]')]`
const crumb = `document.querySelector('.tl-seq-crumb-up')`
const arrOf = `(window.__mmPreview?.project?.arrangement)`
const ops = (label, op, args) => `
  const r = await window.__mmOps.apply({ v: 1, label: ${JSON.stringify(label)}, ops: [{ id: 'o', op: ${JSON.stringify(op)}, args: ${JSON.stringify(args)} }] }, 'user');
  await new Promise((x) => setTimeout(x, 1500));
`

const app = await startFresh({ port: 9542, env: { MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1200)
  const file = app.path('tl-compound.montage.json')
  const plain = existsSync('planning/spikes/tm/f1.montage.json') ? 'planning/spikes/tm/f1.montage.json' : 'planning/spikes/tm/f1-project.json'
  copyFileSync(plain, file)
  try {
    await app.open(file)
  } catch (e) {
    console.log('WARN open', String(e).slice(0, 200))
  }
  await wait(2000)
  const toVideo = () =>
    app.ev(`
      const pill = document.querySelector('[data-studio="video"]') || [...document.querySelectorAll('button')].find((b) => /Video Studio|^Video\\s*▾?$/.test(b.textContent.trim()));
      pill?.click();
      await new Promise((r) => setTimeout(r, 600));
      return true;
    `)
  await toVideo()

  // Find a lane with at least two back-to-back clips.
  const lane = await app.ev(`
    for (const s of ${arrOf}?.scenes ?? []) for (const p of s.panels) {
      if (p.mirrorOf !== null || p.clips.length < 2) continue;
      return { scene: s.id, panel: p.id, ids: p.clips.slice(0, 2).map((c) => c.id), n: p.clips.length, starts: p.clips.slice(0, 2).map((c) => c.start), durs: p.clips.slice(0, 2).map((c) => c.duration) };
    }
    return null;
  `)
  check('fixture-has-two-clips-in-a-lane', !!lane, lane)
  if (!lane) throw new Error('no lane')

  // H1: refusals are shown, not swallowed (empty selection -> Group / Ungroup / Open / Parent each toast their reason).
  const refusals = await app.ev(`
    window.__mmSel.set([]);
    for (const id of ['timeline.groupCompound', 'timeline.ungroupCompound', 'timeline.openCompound', 'timeline.parentSequence']) {
      window.__mmCompound.run(id);
      await new Promise((x) => setTimeout(x, 200));
    }
    return { all: window.__mmCompound.toasts() };
  `)
  check('refusal-group-visible', refusals.all.some((t) => /Select two or more clips/.test(t)), refusals.all)
  check('refusal-ungroup-visible', refusals.all.some((t) => /Select one compound clip to ungroup/.test(t)), refusals.all)
  check('refusal-open-visible', refusals.all.some((t) => /Select one compound clip to open/.test(t)), refusals.all)
  check('refusal-parent-visible', refusals.all.some((t) => /main sequence/.test(t)), refusals.all)
  await app.shot(path.join(shotsDir, `tl-compound-refusal-${size}.png`))

  // Locked lane: the op refuses and the real reason is toasted.
  const locked = await app.ev(`
    const keys = ${JSON.stringify(lane.ids)}.map((c) => ${JSON.stringify(lane.scene + '/' + lane.panel + '/')} + c);
    window.__mmSel.set(keys);
    ${ops('Lock lane', 'lane.lock', { sceneId: lane.scene, panelId: lane.panel, locked: true })}
    const lockOk = r?.ok !== false;
    window.__mmCompound.run('timeline.groupCompound');
    const t = window.__mmCompound.toasts();
    await window.__mmOps.apply({ v: 1, label: 'Unlock lane', ops: [{ id: 'o', op: 'lane.lock', args: ${JSON.stringify({ sceneId: lane.scene, panelId: lane.panel, locked: false })} }] }, 'user');
    return { lockOk, t };
  `)
  check('refusal-locked-lane-visible', locked.lockOk && locked.t.some((x) => /not done|locked/i.test(x)), locked)

  const g = await app.ev(`
    window.__mmSel.set([]);
    ${ops('Group into compound clip', 'compound.group', { scene: lane.scene, panel: lane.panel, clips: lane.ids })}
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true }));
    await new Promise((x) => setTimeout(x, 2500));
    return { ok: r?.ok !== false, n: ${tabs}.length, msg: r?.error ?? r?.message ?? r?.refusals ?? null };
  `)
  // The saved file is the reliable read of the canonical project (the preview engine's snapshot lags edits).
  const disk = () => JSON.parse(readFileSync(file, 'utf8'))
  g.clips = disk()
    .arrangement.scenes.find((s) => s.id === lane.scene)
    .panels.find((p) => p.id === lane.panel)
    .clips.map((c) => ({ id: c.id, ref: c.sequenceRef ?? null }))
  const host = g.clips?.find((c) => c.ref)
  check('group-makes-host-and-tab', g.ok && !!host && g.n === 2 && g.clips.length === lane.n - 1, g)

  // Open the compound: its tab; the Parent crumb appears.
  const open = await app.ev(`
    ${tabs}.find((t) => t.textContent.trim() === ${JSON.stringify(host?.ref ? 'Compound ' + host.ref.slice(3) : '')})?.click();
    await new Promise((x) => setTimeout(x, 1500));
    return { crumb: !!${crumb}, text: document.querySelector('.tl-seq-crumbs')?.textContent ?? null, kids: ${arrOf}.scenes[0].panels[0].clips.length };
  `)
  check('open-shows-parent-crumb', open.crumb && open.kids === 2, open)
  await app.shot(path.join(shotsDir, `tl-compound-open-${size}.png`))
  // M1: the Parent crumb in Light and High contrast (then back to Mirage).
  const setTheme = (t) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return !!document.querySelector('.tl-seq-crumb-up')`)
  for (const t of [{ name: 'light', skin: 'light' }, { name: 'hc', skin: 'mirage', contrast: true }]) {
    const seen = await setTheme(t)
    check(`crumb-visible-${t.name}`, seen)
    await app.shot(path.join(shotsDir, `tl-compound-open-${t.name}-${size}.png`))
  }
  await setTheme({ skin: 'mirage' })

  // Edit a child (marker in the compound) then return with the crumb: parent shown, host selected.
  const edit = await app.ev(`
    ${ops('Marker inside compound', 'marker.add', { t: 0.25, name: 'IN', color: '#3b82f6' })}
    ${crumb}?.click();
    await new Promise((x) => setTimeout(x, 1500));
    const sel = window.__mmSel.get();
    return { ok: r?.ok !== false, crumb: !!${crumb}, sel, sels: ${tabs}.map((t) => t.getAttribute('aria-selected')) };
  `)
  check('return-selects-host-in-parent', edit.ok && !edit.crumb && edit.sel.length === 1 && edit.sel[0].endsWith('/' + host.id) && edit.sels[0] === 'true', edit)
  await app.shot(path.join(shotsDir, `tl-compound-returned-${size}.png`))

  // Trim the host (shorten by 0.2 s), then undo.
  const save = () => app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); await new Promise((x) => setTimeout(x, 2500)); return true`)
  const hostDur = () => disk().arrangement.scenes.find((s) => s.id === lane.scene).panels.find((p) => p.id === lane.panel).clips.find((c) => c.id === host.id)?.duration
  const before = hostDur()
  const trimOp = await app.ev(`
    ${ops('Trim compound clip', 'clip.trim', { ref: { scene: lane.scene, panel: lane.panel, clip: host.id }, durationBy: -0.2 })}
    return { ok: r?.ok !== false, msg: r?.error ?? r?.message ?? r?.refusals ?? null };
  `)
  await save()
  const after = hostDur()
  check('trim-parent-host', trimOp.ok && typeof after === 'number' && after < before, { before, after, trimOp })
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((x) => setTimeout(x, 800)); return true`)
  await save()
  const undone = hostDur()
  check('undo-trim', Math.abs((undone ?? -1) - before) < 1e-6, { undone, before })

  // Save, reopen: compound survives.
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); await new Promise((x) => setTimeout(x, 2500)); return true`)
  const onDisk = JSON.parse(readFileSync(file, 'utf8'))
  check('saved-has-compound-sequence', onDisk.sequences?.some((s) => s.compound === true), { seqs: onDisk.sequences?.map((s) => s.id) })
  await app.open(file)
  await wait(2000)
  await toVideo()
  const re = await app.ev(`return { n: ${tabs}.length }`)
  const hostOnDisk = disk().arrangement.scenes.some((s) => s.panels.some((p) => p.clips.some((c) => c.sequenceRef === host.ref)))
  await app.shot(path.join(shotsDir, `tl-compound-reopen-${size}.png`))
  check('reopen-keeps-compound', re.n === 2 && hostOnDisk, { re, hostOnDisk })

  // Ungroup through the op (the same op the command runs): children come back, tab goes away.
  const un = await app.ev(`
    ${ops('Ungroup compound clip', 'compound.ungroup', { scene: lane.scene, panel: lane.panel, clip: host.id })}
    return { ok: r?.ok !== false, tabs: ${tabs}.length };
  `)
  await save()
  const clips = disk().arrangement.scenes.find((s) => s.id === lane.scene).panels.find((p) => p.id === lane.panel).clips
  check('ungroup-restores-clips', un.ok && clips.length === lane.n && !clips.some((c) => c.sequenceRef) && un.tabs <= 1, { un, n: clips.length })
} finally {
  await app.stop().catch(() => {})
}

const failed = results.filter((r) => !r.pass)
console.log(failed.length ? `tl-compound-ui FAIL ${failed.map((f) => f.name).join(', ')}` : 'tl-compound-ui ok')
if (failed.length) process.exit(1)
