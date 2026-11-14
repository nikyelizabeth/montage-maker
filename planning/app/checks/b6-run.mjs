// check: oneoff owner=b6-run retire-after=never
// DAW-B6 in-app check, flag ON via the dev override: Home tile -> sheet -> workspace with device status -> restart restores Music Studio.
// Run after `npm run build`:  node planning/app/checks/b6-run.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const out = {}
const app = await startFresh({ port: 9373, env: { MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1500)
  out.home = await app.ev(`return { tile: !!document.querySelector('[data-hub="new-music"]'), label: document.querySelector('[data-hub="new-music"]')?.textContent ?? null, video: !!document.querySelector('[data-hub="new-video"]'), hubVisible: !!document.querySelector('.hub-view') }`)
  await app.shot(path.join(shotsDir, '165-b6-home.png'))

  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.sheet = await app.ev(`return { open: !!document.querySelector('[data-testid="new-music-sheet"]'), bpm: document.querySelector('[data-testid="nm-bpm"]')?.value, templates: [...document.querySelectorAll('[data-testid="nm-template"] option')].map((o) => o.textContent) }`)
  await app.shot(path.join(shotsDir, '165-b6-sheet.png'))

  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.workspace = await app.ev(`
    const p = window.__mmPreview?.project
    return {
      musicWorkspace: !!document.querySelector('[data-testid="music-workspace"]'),
      status: document.querySelector('[data-testid="audio-status"]')?.textContent ?? null,
      statusState: document.querySelector('[data-testid="audio-status"]')?.getAttribute('data-state') ?? null,
      song: document.querySelector('[data-testid="song-info"]')?.textContent ?? null,
      empty: document.querySelector('[data-testid="music-empty"]')?.textContent ?? null,
      videoEditorDrawn: !!document.querySelector('.timeline, [data-testid="timeline"]'),
      tracks: (p?.music?.tracks ?? []).map((t) => t.name),
      media: (p?.media ?? []).length
    }`)
  await app.shot(path.join(shotsDir, '165-b6-workspace.png'))

  await app.ev(`document.querySelector('[data-testid="open-device-setup"]').click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
  out.deviceDialog = await app.ev(`return { open: !!document.querySelector('[data-testid="audio-setup-dialog"]') }`)
  await app.shot(path.join(shotsDir, '165-b6-devices.png'))
  await app.ev(`[...document.querySelectorAll('[data-testid="audio-setup-dialog"] button')].find((b) => b.textContent.trim() === 'Close')?.click(); return true`)

  await wait(2500) // session autosave
  await app.restart({ graceful: true })
  await wait(2500)
  out.restored = await app.ev(`return { musicWorkspace: !!document.querySelector('[data-testid="music-workspace"]'), hub: !!document.querySelector('.hub-view'), tracks: (window.__mmPreview?.project?.music?.tracks ?? []).length }`)
  await app.shot(path.join(shotsDir, '165-b6-restored.png'))
} catch (e) {
  out.error = String(e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
