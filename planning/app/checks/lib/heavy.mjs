// Heavy-project builder for editing-performance checks (PERF-editing-performance).
// buildHeavy(app, { scenes: 100, panels: 12, kfClips: 8, texts: 3 }) -> absolute path of a saved project:
//   makeProject() writes a small 12-panel project through the app (no native dialog); the file is plain JSON, so
//   the scene is cloned here and keyframes and text layers are added before the file is opened again.
import { readFileSync, writeFileSync } from 'node:fs'

const STYLE = { font: 'sans-serif', weight: 700, size: 64, color: '#ffffff', align: 'center', valign: 'middle', lineHeight: 1.2, outline: { color: '#000000', width: 4 }, shadow: null, box: null }
const KEYS = (a, b) => [{ t: 0, v: a, e: { k: 'inOut' } }, { t: 1, v: b, e: { k: 'linear' } }, { t: 2, v: a, e: { k: 'linear' } }]

export async function buildHeavy(app, opts = {}) {
  const scenes = opts.scenes ?? 100
  const panels = opts.panels ?? 12
  const kfClips = opts.kfClips ?? 8
  const texts = opts.texts ?? 3
  const sceneLen = 2
  const cols = 4
  const rows = Math.ceil(panels / cols)
  const spec = {
    name: opts.name ?? 'perf-heavy', resolution: '1920x1080', fps: 30, sceneLength: sceneLen,
    panels: Array.from({ length: panels }, (_, i) => ({
      rect: { x: (i % cols) / cols, y: Math.floor(i / cols) / rows, w: 1 / cols, h: 1 / rows },
      media: `videos/clip${String((i % 12) + 1).padStart(2, '0')}.mp4`,
      mediaInfo: { kind: 'video', width: 1920, height: 1080, naturalDuration: 3 }
    }))
  }
  const small = await app.makeProject(spec)
  const p = JSON.parse(readFileSync(small, 'utf8'))
  const proto = p.arrangement.scenes[0]
  p.arrangement.scenes = Array.from({ length: scenes }, (_, s) => {
    const c = JSON.parse(JSON.stringify(proto))
    c.id = `${proto.id}-s${s}`
    c.start = s * sceneLen
    c.fixed = false // a fixed scene's end edge can't be dragged (stretch is locked)
    c.panels.forEach((q) => {
      q.id = `${q.id}-s${s}`
      q.clips.forEach((k, j) => { k.id = `${k.id}-s${s}`; if (s < 1 && j === 0) k.kf = undefined })
    })
    return c
  })
  // Keyframes on the first `kfClips` clips of scene 0 (x, scale, opacity)
  const kfd = []
  for (let i = 0; i < kfClips; i++) {
    const clip = p.arrangement.scenes[Math.floor(i / panels)].panels[i % panels].clips[0]
    clip.kf = { x: KEYS(0, 0.02), scale: KEYS(1, 1.1), opacity: KEYS(1, 0.8) }
    kfd.push(clip.id)
  }
  p.arrangement.duration = scenes * sceneLen
  p.arrangement.mediaDuration = scenes * sceneLen
  p.arrangement.texts = Array.from({ length: texts }, (_, i) => ({
    id: `perf-text-${i}`, name: `Title ${i + 1}`, kind: 'title', target: 'frame', start: i * 20, span: 10, x: 0.1, y: 0.05 + i * 0.1, w: 0.8, h: 0.1,
    blocks: [{ id: `perf-text-${i}-b0`, text: `Heavy project title ${i + 1}` }], perBlock: 3, gap: 0, style: STYLE
  }))
  const out = small.replace(/\.montage\.json$/, '-heavy.montage.json')
  writeFileSync(out, JSON.stringify(p))
  return { file: out, keyframedClips: kfd, scenes, panels, texts }
}
