// check: oneoff owner=daw-b5-run retire-after=never
// DAW-B5: a real save/reload of a project with a typed music section. Run: node planning/app/checks/daw-b5-run.mjs (after npm run build)
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`) }
const music = {
  version: 1, sampleRate: 48000, tempoMap: [{ tick: 0, bpm: 100 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }],
  tracks: [{ id: 't1', type: 'audio', name: 'Guitar', gainDb: -3, pan: 0, mute: false, solo: false, color: '#abc',
    clips: [{ id: 'c1', media: { kind: 'project', id: 'gone-1' }, sourceStart: 0, length: 96000, start: 0, anchor: 'musical', gainDb: 0, fadeIn: 0, fadeOut: 0, warp: { mode: 'x' } }] }],
  master: { gainDb: 0 }, markers: [{ id: 'k1', sample: 48000, name: 'Verse' }], futureThing: { a: [1, 2] }
}
let app
try {
  app = await startFresh({ port: 9372 })
  rec('fresh instance', true, app.setupLog)
  const file = await app.makeProject({ name: 'daw-b5', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  // add the music section to the open project and save it through the real save path (no dialog)
  const saved = await app.ev(`
const p = JSON.parse(JSON.stringify(window.__mmPreview.project));
p.music = ${JSON.stringify(music)};
const f = await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} });
return f;`)
  rec('saved with a music section', !!saved, saved)
  const onDisk = JSON.parse(readFileSync(file, 'utf8'))
  rec('file holds the section byte-for-byte, kinds derived', JSON.stringify(onDisk.music) === JSON.stringify(music) && JSON.stringify(onDisk.kinds) === JSON.stringify(['video', 'music']), { kinds: onDisk.kinds, same: JSON.stringify(onDisk.music) === JSON.stringify(music) })
  await app.open(file)
  const after = await app.ev(`return window.__mmPreview.project.music ?? null`)
  rec('reopened project carries the section unchanged (missing media does not crash)', JSON.stringify(after) === JSON.stringify(music), { tracks: after?.tracks?.length })
  const again = await app.ev(`
const p = JSON.parse(JSON.stringify(window.__mmPreview.project));
return await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} });`)
  const onDisk2 = JSON.parse(readFileSync(file, 'utf8'))
  rec('second save leaves the section identical', !!again && JSON.stringify(onDisk2.music) === JSON.stringify(music), {})
  await app.shot(path.join(shotsDir, 'daw-b5.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'daw-b5-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
