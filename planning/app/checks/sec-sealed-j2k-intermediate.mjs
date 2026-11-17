// check: oneoff owner=sec-scratch-intermediates-j2k-wav retire-after=never
// SEC-scratch-intermediates-j2k-wav cp1 in-app check. Run with:
//   $env:MM_TEST_WINDOW_MODE='desktop'; powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/sec-sealed-j2k-intermediate.mjs
// Real app, a protected Library folder. One JPEG 2000 master export of a protected project; a poller looks in the whole staging tree
// (area staging + private job folders) for a plain file: an MP4/MOV 'ftyp' marker, or j2k-intermediate.mov as a plain file.
// Fixtures are copied to a temp folder first (the shared fixtures are never written).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { mkdtempSync, readFileSync, readdirSync, statSync, openSync, readSync, closeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { MAGIC2 } = await import('../../../src/main/chunked.ts')

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const app = await startFresh({ port: 9398, env: { MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })

// The work folder holds staging/ (area + private job folders) and scratch/ (sealed scratch); fmttest-* are the app's own synthetic probes.
const roots = () => readdirSync(tmpdir()).filter((n) => n.startsWith('montage-maker-work')).flatMap((n) => ['staging', 'scratch'].map((s) => path.join(tmpdir(), n, s)))
const files = (dir, hits = []) => {
  let entries = []
  try { entries = readdirSync(dir) } catch { return hits }
  for (const n of entries) {
    const p = path.join(dir, n)
    let st; try { st = statSync(p) } catch { continue }
    if (st.isDirectory()) files(p, hits)
    else hits.push({ p, size: st.size, n })
  }
  return hits
}
const head = (f, len) => {
  let fd
  try { fd = openSync(f, 'r'); const b = Buffer.alloc(len); const got = readSync(fd, b, 0, len, 0); return b.subarray(0, got) } catch { return null } finally { if (fd !== undefined) try { closeSync(fd) } catch {} }
}
const seenPlain = new Set()
const seenNames = new Set()
let sealedSeen = 0
const poller = setInterval(() => {
  for (const r of roots()) for (const f of files(r)) {
    if (f.n === '.montage-maker-output' || f.size === 0) continue
    seenNames.add(f.n)
    const h = head(f.p, 16)
    if (!h) continue
    if (h.subarray(0, MAGIC2.length).equals(MAGIC2)) { sealedSeen++; continue }
    if (h.subarray(4, 8).toString('latin1') === 'ftyp' || f.n === 'j2k-intermediate.mov') seenPlain.add(f.p)
  }
}, 5)
const jobsDone = (ids, ms) => app.ev(`
  const ids = ${JSON.stringify(ids)};
  for (let i = 0; i < ${Math.round(ms / 250)}; i++) {
    const l = (await window.api.jobs.list()).filter((j) => ids.includes(j.id));
    if (l.length === ids.length && l.every((j) => !['queued', 'running'].includes(j.status))) return l.map((j) => ({ status: j.status, error: j.error }));
    await new Promise((r) => setTimeout(r, 250));
  }
  return 'timeout'`, ms + 10000)

try {
  await app.makeLibrary(['videos/clip01.mp4', 'images/photo01.png'])
  const folder = await app.ev(`
    await window.api.library.protectSetup('Testpass-12345', false);
    return await window.api.library.newProtectedFolder('Sealed j2k', null)`, 60000)
  check('a protected folder exists', !!folder, folder)
  // A protected clip: convert the library video into the protected folder; its `mmlib:` source makes the export read protected content.
  const lib = await app.ev(`
    const s = await window.api.library.snapshot();
    const a = s.assets.find((x) => x.kind === 'video');
    const base = { ...(await window.api.getSettings()).convert };
    const info = { path: a.src, root: a.root, kind: a.kind, naturalDuration: a.naturalDuration ?? a.duration ?? null, hasAudio: a.hasAudio !== false, size: a.size, width: a.width, height: a.height };
    const r = await window.api.jobs.addConvert([info], { ...base, op: 'videoToMov', destination: null }, null, { folderId: ${JSON.stringify(folder)}, keepFile: false });
    return r`, 60000)
  const conv = lib.ok ? await jobsDone([lib.id], 120000) : 'no job'
  check('the protected clip was made', Array.isArray(conv) && conv[0].status === 'done', { lib, conv })
  await wait(1500)
  const prot = await app.ev(`const s = await window.api.library.snapshot(); return s.assets.filter((a) => a.folderId === ${JSON.stringify(folder)} && a.kind === 'video').map((a) => ({ id: a.id, src: a.src }))`)
  check('the protected folder lists the clip with a protected source', prot.length === 1 && String(prot[0].src).startsWith('mmlib:'), prot)
  const projFile = await app.makeProject({ name: 'sealed-j2k', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4' }] })
  const project = JSON.parse(readFileSync(projFile, 'utf8'))
  project.render = { ...project.render, format: 'j2k-master' }
  for (const m of project.media) m.path = prot[0]?.src ?? m.path
  await app.ev(`return await window.api.library.protectUnlock('Testpass-12345', null).catch((e) => String(e))`)
  const ex = await app.ev(`
    try { return { id: await window.api.addRenderJob(${JSON.stringify(project)}, [], { scope: 'full', name: 'j2kseal', collision: 'number', j2k: { mode: 'lossless', depth: 8, colour: 'rgb', wrapper: 'mxf', fileType: 'jp2' } }, null, ${JSON.stringify(projFile)}, { folderId: ${JSON.stringify(folder)}, keepFile: false }) } } catch (e) { return { error: String(e.message ?? e) } }`, 60000)
  check('J2K export job accepted', !!ex.id, ex)
  const done = ex.id ? await jobsDone([ex.id], 300000) : 'no job'
  console.log('job', JSON.stringify(done))
  check('J2K export finished', Array.isArray(done) && done[0].status === 'done', done)
  await wait(1000)
  check('sealed scratch/staging files were written during the run', sealedSeen > 0, { sealedSeen, names: [...seenNames].slice(0, 12) })
  const plain = [...seenPlain]
  // cp1: the lossless intermediate is sealed scratch (s-*.mov, MMENC2), never j2k-intermediate.mov nor a plain scratch file.
  check('the J2K intermediate was never a plain file (no j2k-intermediate.mov, no plain scratch file)', !plain.some((p) => /j2k-intermediate\.mov$/.test(p) || p.includes(`${path.sep}scratch${path.sep}`)), plain.filter((p) => /j2k-intermediate|[\\/]scratch[\\/]/.test(p)))
  // cp3b cp2: clip segments, transitions and lanes are sealed scratch; no plain lane_* file may appear. Only background pieces
  // (SECURITY.md exception) and scene composites (cp3 later) may remain plain in the restricted private job folder.
  check('no plain lane_* file (lanes are sealed)', !plain.some((p) => /[\\/]lane_/.test(p)), plain.filter((p) => /[\\/]lane_/.test(p)))
  const expectedCp3 = (p) => /[\\/]staging[\\/]jobs[\\/]job-[0-9a-f]+[\\/]cache[\\/]/.test(p)
  check('every other plain video file is a background piece/composite in the restricted job cache', plain.every(expectedCp3), plain.filter((p) => !expectedCp3(p)))
  console.log('plain files seen (cp3 scope):', JSON.stringify(plain.map((p) => path.relative(tmpdir(), p))))
  await app.shot(path.join(shotsDir, 'sec-sealed-j2k-intermediate.png')).catch(() => {})
} catch (error) {
  check('check ran to completion', false, String(error?.stack ?? error))
} finally {
  clearInterval(poller)
  await app.stop()
}
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
