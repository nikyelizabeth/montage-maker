// check: oneoff owner=daw-lower-panel retire-after=never
// DAW-UI-polish cp4 in-app check: double-click a clip -> Clip editor tab opens; collapse -> arrangement/timeline area is taller.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/daw-lower-panel.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-dawlower')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const size = '1280x800'
const out = { size }
const app = await startFresh({ port: 9383, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const q = (sel, prop) => `(() => { const e = document.querySelector('${sel}'); return e ? e.${prop} : null })()`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.before = await app.ev(`return { tab: ${q('[data-testid="lower-panel"]', 'dataset.tab')}, open: ${q('[data-testid="lower-panel"]', 'dataset.open')}, lowerH: ${q('.lower-body', 'offsetHeight')}, arrH: ${q('.arr-scroll', 'clientHeight')} }`)
  await app.ev(`document.querySelector('[data-testid="lower-tab-song"]').click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="music-clip"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.afterDblClick = await app.ev(`return { tab: ${q('[data-testid="lower-panel"]', 'dataset.tab')}, open: ${q('[data-testid="lower-panel"]', 'dataset.open')} }`)
  await app.shot(path.join(shotsDir, `daw-lower-open-${size}.png`))
  await app.ev(`document.querySelector('[data-testid="lower-collapse"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.collapsed = await app.ev(`return { open: ${q('[data-testid="lower-panel"]', 'dataset.open')}, lowerH: ${q('.lower-body', 'offsetHeight')}, arrH: ${q('.arr-scroll', 'clientHeight')}, split: ${q('.split-arr', 'offsetHeight')} }`)
  await app.shot(path.join(shotsDir, `daw-lower-collapsed-${size}.png`))
  out.pass = { dblclickOpensClipTab: out.afterDblClick?.tab === 'clip' && out.afterDblClick?.open === 'true', collapseHides: out.collapsed?.open === 'false' && out.collapsed?.lowerH === 0 }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
