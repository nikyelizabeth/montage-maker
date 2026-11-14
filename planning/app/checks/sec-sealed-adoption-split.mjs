// check: oneoff owner=sec-encrypted-output-pipe-wiring-render retire-after=never
// SEC-encrypted-output-pipe-wiring-render cp1. Run with:
//   $env:MM_TEST_WINDOW_MODE='desktop'; powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/sec-sealed-adoption-split.mjs
// Real app, a protected Library folder. A video convert, a picture convert and a split each write into the folder's staging while a
// poller looks for any plain file there; the Library items play through the media protocol; a lock during a job leaves nothing in
// staging and no half-listed item. Fixtures are copied to a temp folder first (the shared fixtures are never written).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { MAGIC2 } = await import('../../../src/main/chunked.ts')

const tm = path.resolve('planning/spikes/tm')
const fix = mkdtempSync(path.join(tmpdir(), 'mm-sealadopt-'))
for (const f of ['videos/clip01.mp4', 'images/photo01.png']) copyFileSync(path.join(tm, f), path.join(fix, path.basename(f)))
const clip = path.join(fix, 'clip01.mp4')
const photo = path.join(fix, 'photo01.png')

const results = []
let out = { folderId: null, keepFile: false }
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const app = await startFresh({ port: 9397, env: { MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })

/** Every file under an area staging output folder (`out-<16 hex>`): each must be empty (just created) or start with MMENC2. */
// The legacy-role work folder (isolated runs use it) is <tmp>/montage-maker-work; area staging is <that>/staging/<domain>/out-<hex>.
let rootsAt = 0
let rootsCache = []
const stagingRoots = () => {
  if (Date.now() - rootsAt > 400) { rootsAt = Date.now(); rootsCache = readdirSync(tmpdir()).filter((n) => n === 'montage-maker-work-dev').map((n) => path.join(tmpdir(), n, 'staging')) }
  return rootsCache
}
const stagingFiles = (dir, hits = []) => {
  if (dir === undefined) return stagingRoots().flatMap((r) => stagingFiles(r))
  let entries = []
  try { entries = readdirSync(dir) } catch { return hits }
  for (const n of entries) {
    const p = path.join(dir, n)
    let st; try { st = statSync(p) } catch { continue }
    if (st.isDirectory()) stagingFiles(p, hits)
    // `.montage-maker-output` is the app's own folder marker (no media), not an output.
    else if (n !== '.montage-maker-output') hits.push({ p, size: st.size })
  }
  return hits
}
const plainIn = (list) => {
  const bad = []
  for (const f of list) {
    if (f.size === 0) continue
    let head; try { head = readFileSync(f.p).subarray(0, MAGIC2.length) } catch { continue }
    if (!head.equals(MAGIC2)) bad.push(f.p)
  }
  return bad
}
const seenPlain = new Set()
let seenFiles = 0
const poller = setInterval(() => { const l = stagingFiles(); seenFiles = Math.max(seenFiles, l.length); plainIn(l).forEach((x) => seenPlain.add(x)) }, 5)
const jobsDone = (ids, ms = 120000) => app.ev(`
  const ids = ${JSON.stringify(ids)};
  for (let i = 0; i < ${Math.round(ms / 250)}; i++) {
    const l = (await window.api.jobs.list()).filter((j) => ids.includes(j.id));
    if (l.length === ids.length && l.every((j) => !['queued', 'running'].includes(j.status))) return l.map((j) => ({ status: j.status, error: j.error }));
    await new Promise((r) => setTimeout(r, 250));
  }
  return 'timeout'`, ms + 10000)
const play = (assetKind, id, src) => app.ev(`
  const url = 'media://local/' + encodeURIComponent(${JSON.stringify(src ?? '')} || 'mmlib:' + ${JSON.stringify(id)});
  return await new Promise((resolve) => {
    const el = document.createElement(${JSON.stringify(assetKind === 'image' ? 'img' : 'video')});
    const t = setTimeout(() => resolve({ ok: false, why: 'timeout' }), 15000);
    el.onerror = () => { clearTimeout(t); resolve({ ok: false, why: 'error' }) };
    ${assetKind === 'image' ? `el.onload = () => { clearTimeout(t); resolve({ ok: el.naturalWidth > 0, w: el.naturalWidth }) };`
      : `el.muted = true; el.onloadeddata = () => { clearTimeout(t); resolve({ ok: el.duration > 0 && el.videoWidth > 0, d: el.duration, w: el.videoWidth }) };`}
    el.src = url;
  })`, 30000)
const splitCall = (count, name) => `
  const s = await window.api.getSettings();
  const pr = await window.api.split.probe(${JSON.stringify(clip)});
  if (pr.error) return { ok: false, error: pr.error };
  return await window.api.split.add(${JSON.stringify(clip)}, { ...(s.split ?? {}), mode: 'equal', count: ${count}, method: 'precise', output: 'same', name: ${JSON.stringify(name)}, dir: null, within: null, markers: [], ranges: [], keep: pr.source.streams.map((x) => x.index), collision: 'number' }, ${JSON.stringify(out)})`
const items = (folder) => app.ev(`const s = await window.api.library.snapshot(); return s.assets.filter((a) => a.folderId === ${JSON.stringify(folder)}).map((a) => ({ id: a.id, kind: a.kind, src: a.src, name: a.originalName ?? a.name }))`)

try {
  await app.makeLibrary(['videos/clip01.mp4', 'images/photo01.png'])
  const made = await app.ev(`
    await window.api.library.protectSetup('Testpass-12345', false);
    const id = await window.api.library.newProtectedFolder('Sealed out', null);
    const s = await window.api.library.snapshot();
    const pick = (k) => s.assets.find((a) => a.kind === k);
    const info = (a) => a && { path: a.src, root: a.root, kind: a.kind, naturalDuration: a.naturalDuration ?? a.duration ?? null, hasAudio: a.hasAudio !== false, size: a.size, width: a.width, height: a.height };
    return { id, video: info(pick('video')), image: info(pick('image')) }`, 60000)
  check('a protected folder exists and the library has a video and a picture to convert', !!made.id && !!made.video && !!made.image, made)
  const folder = made.id
  const base = await app.ev(`return { ...(await window.api.getSettings()).convert }`)
  out = { folderId: folder, keepFile: false }

  // 1. convert a video (fragmented MOV) and a picture (resize to jpeg) into the protected folder
  const v = await app.ev(`return await window.api.jobs.addConvert([${JSON.stringify(made.video)}], { ...${JSON.stringify(base)}, op: 'videoToMov', destination: null }, null, ${JSON.stringify(out)})`)
  const p = await app.ev(`return await window.api.jobs.addConvert([${JSON.stringify(made.image)}], { ...${JSON.stringify(base)}, op: 'resizeImage', resizeFormat: 'jpeg', maxWidth: 200, maxHeight: 200, destination: null }, null, ${JSON.stringify(out)})`)
  check('convert jobs accepted', v.ok && p.ok, { v, p })
  const done1 = await jobsDone([v.id, p.id])
  check('both convert jobs finished', Array.isArray(done1) && done1.every((j) => j.status === 'done'), done1)
  await wait(1500)
  let inFolder = await items(folder)
  check('the folder lists a converted video and a converted picture', inFolder.some((a) => a.kind === 'video') && inFolder.some((a) => a.kind === 'image'), inFolder)
  for (const a of inFolder.filter((x) => x.kind === 'video' || x.kind === 'image')) check(`Library item plays: ${a.kind} ${a.name}`, (await play(a.kind, a.id, a.src)).ok, await play(a.kind, a.id, a.src))

  // 2. split a video into the folder
  const before = inFolder.length
  seenFiles = 0
  const sp = await app.ev(splitCall(2, ''))
  check('split job accepted', sp.ok, sp)
  const done2 = await jobsDone([sp.id])
  console.log('split outputs', JSON.stringify(await app.ev(`return { out: await window.api.jobs.outputs(${JSON.stringify(sp.id)}), problems: await window.api.jobs.problems(${JSON.stringify(sp.id)}) }`)))
  check('split job finished', Array.isArray(done2) && done2[0].status === 'done', done2)
  await wait(1500)
  inFolder = await items(folder)
  const pieces = inFolder.length - before
  check('the split added two pieces to the folder', pieces === 2, { before, after: inFolder.length })
  for (const a of inFolder.slice(before)) check(`split piece plays: ${a.name}`, (await play(a.kind, a.id, a.src)).ok)

  check('staging held output files during the runs', seenFiles > 0, { seenFiles, roots: stagingRoots() })
  check('no plain file was ever seen in the area staging during convert and split', seenPlain.size === 0, [...seenPlain].slice(0, 5))

  // 2b. export a small project into the folder (render.ts final encode, validate and chapter pass through the sealed path)
  const projFile = await app.makeProject({ name: 'sealed-export', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const projectJson = JSON.parse(readFileSync(projFile, 'utf8'))
  seenFiles = 0
  const unlocked = await app.ev(`const before = await window.api.library.protectUnlock('Testpass-12345', null).catch((e) => String(e)); return before`)
  console.log('unlock before export', JSON.stringify(unlocked))
  const ex = await app.ev(`
    const project = ${JSON.stringify(projectJson)};
    try { return { id: await window.api.addRenderJob(project, [], undefined, null, ${JSON.stringify(projFile)}, ${JSON.stringify(out)}) } } catch (e) { return { error: String(e.message ?? e) } }`, 60000)
  check('export job accepted', !!ex.id, ex)
  const done3 = ex.id ? await jobsDone([ex.id], 240000) : 'no job'
  console.log('export job', JSON.stringify(done3))
  check('export job finished', Array.isArray(done3) && done3[0].status === 'done', done3)
  await wait(1500)
  const afterExport = await items(folder)
  const exported = afterExport.filter((a) => a.kind === 'video' && !inFolder.some((b) => b.id === a.id))
  check('the export became a Library video in the protected folder', exported.length === 1, exported)
  for (const a of exported) check(`exported item plays: ${a.name}`, (await play(a.kind, a.id, a.src)).ok)
  check('staging held sealed export files during the run', seenFiles > 0, { seenFiles })
  check('no plain file was ever seen in the area staging during the export', seenPlain.size === 0, [...seenPlain].slice(0, 5))
  inFolder = afterExport

  // 3. lock while a job runs
  const sp2 = await app.ev(splitCall(4, 'lockrun'))
  let started = false
  for (let i = 0; i < 80 && !started; i++) { started = await app.ev(`return (await window.api.jobs.list()).some((j) => j.id === ${JSON.stringify(sp2.id)} && j.status === 'running')`); if (!started) await wait(50) }
  await app.ev(`return await window.api.library.protectLockAll()`)
  await wait(2500)
  const left = stagingFiles()
  check('after the lock nothing is left in staging', left.length === 0, left.map((f) => f.p).slice(0, 5))
  check('still no plain file seen after the lock run', seenPlain.size === 0, [...seenPlain].slice(0, 5))
  await app.ev(`return await window.api.library.protectUnlock('Testpass-12345', null)`).catch(() => {})
  await wait(1500)
  const fin = await jobsDone([sp2.id], 90000)
  const after = await items(folder)
  const added = after.length - inFolder.length
  check('the interrupted job left no half-listed item (none, or all 4 pieces once it was resumed)', added === 0 || added === 4, { added, fin, startedBeforeLock: started })
  await app.shot(path.join(shotsDir, 'sec-sealed-adoption-split.png')).catch(() => {})
} catch (error) {
  check('check ran to completion', false, String(error?.stack ?? error))
  await app.shot(path.join(shotsDir, 'sec-sealed-adoption-split-failure.png')).catch(() => {})
} finally {
  clearInterval(poller)
  await app.stop()
}
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
