// check: oneoff owner=daw-surfaces-themes retire-after=never
// DAW-UI-polish cp3 in-app check: music surfaces in dark and light themes, section headers present, surface colours differ.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/daw-surfaces-themes.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-dawsurf')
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
const out = { size, themes: {} }
const app = await startFresh({ port: 9382, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const bg = (sel) => `(() => { const e = document.querySelector('${sel}'); return e ? getComputedStyle(e).backgroundColor : null })()`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  for (const theme of ['dark', 'light']) {
    await app.ev(`await window.api.appearance.apply({ theme: ${JSON.stringify(theme)}, accent: 'purple' }); await new Promise((r) => setTimeout(r, 900)); return true`)
    out.themes[theme] = await app.ev(`return {
      theme: document.documentElement.dataset.theme,
      transport: ${bg('.music-transport')},
      arrange: ${bg('.arr-scroll')},
      mixer: ${bg('.mixer')},
      status: ${bg('.music-status')},
      headers: document.querySelectorAll('.music-section-title').length
    }`)
    await app.shot(path.join(shotsDir, `daw-surfaces-${theme}-${size}.png`))
  }
  const ok = (t) => !!t && t.headers >= 3 && new Set([t.transport, t.arrange, t.mixer]).size >= 2
  out.pass = { dark: ok(out.themes.dark), light: ok(out.themes.light), themesDiffer: out.themes.dark?.arrange !== out.themes.light?.arrange }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
