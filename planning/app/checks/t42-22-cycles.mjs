// check: oneoff owner=t42-22-cycles retire-after=never
// W4: repeated pop-out / dock / preset cycles; look for duplicated panels, leftover windows, listener growth.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const app = await startFresh({ port: 9373 })
const out = {}
try {
  const targets = async () => (await (await fetch('http://127.0.0.1:9373/json')).json()).filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
  out.pagesStart = (await targets()).length
  const heap = () => app.ev(`return { dom: document.querySelectorAll('*').length, panes: document.querySelectorAll('[data-panel],[class*="panel"]').length }`)
  out.start = await heap()
  const states = []
  for (let i = 0; i < 6; i++) {
    for (const p of ['browser', 'timeline', 'mixer', 'preview']) await app.ev(`return await window.api.workspace.popOut(${JSON.stringify(p)})`)
    await wait(1200)
    const during = await app.ev(`return await window.api.workspace.state()`)
    await app.ev(`await window.api.workspace.dockAll(); return 1`)
    await wait(1200)
    const after = await app.ev(`return await window.api.workspace.state()`)
    states.push({ i, during: during.length, after: after.length, pages: (await targets()).length })
  }
  out.popCycles = states
  const presets = ['builtin-editing', 'builtin-dual', 'builtin-media', 'builtin-ai', 'builtin-audio']
  out.applyResults = []
  for (let i = 0; i < 3; i++) {
    for (const id of presets) {
      const r = await app.ev(`return await window.api.workspace.presetApply(${JSON.stringify(id)}, true)`)
      if (i === 0) out.applyResults.push({ id, ok: r?.ok ?? null, keys: Object.keys(r ?? {}) })
      await wait(700)
      if (i === 2 && id === 'builtin-dual') out.dualPages = (await targets()).length
    }
    await app.ev(`await window.api.workspace.reset(); return 1`)
    await wait(800)
  }
  out.afterPresets = { state: await app.ev(`return await window.api.workspace.state()`), pages: (await targets()).length }
  out.end = await heap()
  await app.shot(path.join(shotsDir, 't42-22-after-cycles.png'))
} catch (e) {
  out.error = String(e?.message ?? e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
