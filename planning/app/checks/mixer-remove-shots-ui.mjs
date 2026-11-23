// check: oneoff owner=FIX-mixer-remove-shots retire-after=none
// Group + return track: strip menu shows "Delete group track…" (Mirage + Light, 1366x768); confirm counts routed tracks and sends;
// Delete group, then Undo restores the same outputs and sends. Delete return is cancelled and keeps the return.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-remove-shots-ui.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-remove-shots')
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
    const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const out = {}
const app = await startFresh({ port: 9397, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
const click = (sel, ms = 600) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const setSelect = (sel, idx, value) => app.ev(`
  const s = document.querySelectorAll(${JSON.stringify(sel)})[${idx}]
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
  set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('change', { bubbles: true }))
  await new Promise((r) => setTimeout(r, 600)); return true`)
// Opens the strip menu of the named strip (summary aria-label "Strip menu of <name>") and returns the Delete button's text, or null.
const openStripMenu = (name) => app.ev(`
  const s = [...document.querySelectorAll('[data-testid="mixer-menu"] summary, [data-testid="mixer-menu"] .mx-menu-sum')].find((x) => x.getAttribute('aria-label') === ${JSON.stringify(`Strip menu of ${name}`)})
  if (!s) return null
  s.click(); await new Promise((r) => setTimeout(r, 500))
  const b = s.closest('[data-testid="mixer-menu"]')?.querySelector('[data-testid="mixer-delete-track"]')
  return b ? b.textContent.trim() : null`)
const outputs = () => app.ev(`return [...document.querySelectorAll('[data-testid="mixer-output"]')].map((s) => s.value)`)
const dialogMsg = () => app.ev(`const m = document.querySelector('[data-testid="arr-delete-track-msg"]'); return m ? m.textContent : null`)
const themeTo = (skin, theme) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(theme)}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  for (let i = 0; i < 2; i++) await click('[data-testid="music-add-audio"]', 3500)
  await click('[data-testid="mixer-add-group"]')
  await click('[data-testid="mixer-add-return"]')
  const groupId = await app.ev(`return [...document.querySelectorAll('[data-testid="mixer-output"] option')].map((o) => [o.value, o.textContent]).find((o) => o[1].startsWith('Group'))?.[0] ?? null`)
  // Audio 1 plays into the group. (Sends no longer have a mixer-add-send picker: they are added in the strip's slots dialog,
  // so this check leaves the return without sends and asserts the "No track sends" wording.)
  out.found = { groupId }
  await setSelect('[data-testid="mixer-output"]', 0, groupId)
  const before = { outputs: await outputs() }
  out.before = before

  out.groupMenuButton = await openStripMenu('Group 1')
  await themeTo('mirage', 'dark')
  await app.shot(path.join(shotsDir, 'mixer-remove-group-mirage-1366x768.png'))
  await themeTo('light', 'light')
  await app.shot(path.join(shotsDir, 'mixer-remove-group-light-1366x768.png'))

  await click('[data-testid="mixer-delete-track"][aria-label^="Delete group track"]', 700)
  out.confirmMsg = await dialogMsg()
  out.confirmCounts = !!out.confirmMsg && /1 track plays into this group/.test(out.confirmMsg) && /Undo brings it back/.test(out.confirmMsg)
  await click('[data-testid="arr-delete-track-confirm"]', 900)
  const afterDelete = await outputs()
  out.groupGone = !afterDelete.includes(groupId) && (await app.ev(`return !document.querySelector('[data-testid="mixer-delete-track"][aria-label^="Delete group track"]')`))

  await click('[data-testid="header-undo"]', 1000)
  const afterUndo = { outputs: await outputs() }
  out.afterUndo = afterUndo
  out.undoRestored = JSON.stringify(afterUndo.outputs) === JSON.stringify(before.outputs) && afterUndo.outputs.includes(groupId)

  out.returnMenuButton = await openStripMenu('Return 1')
  await click('[data-testid="mixer-delete-track"][aria-label^="Delete return track"]', 700)
  out.returnMsg = await dialogMsg()
  out.returnCounts = !!out.returnMsg && /No track sends to this return/.test(out.returnMsg)
  await click('[data-testid="arr-delete-track-cancel"]', 700)
  out.returnKept = await app.ev(`return !!document.querySelector('[data-testid="mixer-delete-track"][aria-label^="Delete return track"]')`)
  out.pass = { confirmCounts: out.confirmCounts, groupGone: !!out.groupGone, undoRestored: out.undoRestored, returnCounts: out.returnCounts, returnKept: out.returnKept }
} catch (e) {
  out.error = String(e)
} finally {
  console.log(JSON.stringify(out, null, 1))
  await app.stop()
}
