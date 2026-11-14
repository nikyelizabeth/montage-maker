// check: oneoff owner=codex-music-visibility retire-after=never
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import '../../../test/ts-hooks.mjs' // hw.ps1 runs plain node; the hooks make .ts imports load as ES modules
const { newInsert } = await import('../../../src/shared/audioInserts.ts')
const app = await startFresh({ port: 9386, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '') }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2200)
  check('finished audio mixer controls remain present', await app.ev(`return document.querySelectorAll('[data-testid="mixer-mute"]').length === 4 && !!document.querySelector('[data-testid="mixer-master"]')`))
  check('unwired insert strip and folder creation are absent; wired group/return controls (1.6.7) are present', await app.ev(`return !document.querySelector('[data-testid="insert-strip"], [data-testid="mixer-add-folder"]') && !!document.querySelector('[data-testid="mixer-add-group"]') && !!document.querySelector('[data-testid="mixer-add-return"]')`))
  const detached = await app.ev(`const values = {}; for (const key of ['pluginBrowser','pluginEditor','arrangement','musicMixer','transport']) values[key] = await window.api.workspace.popOut(key); await window.api.workspace.dock('transport'); await window.api.workspace.dock('musicMixer'); return values`)
  // DAW-CARRY-5: the music mixer has a real pop-out body now; plugins and the arrangement still cannot open.
  check('plugins and unfinished panels cannot open; working transport and music mixer can', detached.pluginBrowser === false && detached.pluginEditor === false && detached.arrangement === false && detached.musicMixer === true && detached.transport === true, detached)
  const session = await app.ev(`return await window.api.getSession()`)
  const music = session.project.music
  const file = app.path('saved-unavailable-music.montage.json')
  const project = session.project
  music.tracks[0].inserts = [newInsert('saved-eq', 'eq')]
  music.tracks.push({ id: 'saved-folder', name: 'Saved folder', type: 'folder', gainDb: 0, pan: 0, mute: false, solo: false })
  project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) b.click(); else { const menu = document.querySelector('button[aria-label="Studio"]'); if (menu) { menu.click(); await new Promise((resolve) => setTimeout(resolve, 200)); [...document.querySelectorAll('[role="menuitem"]')].find((item) => item.textContent.includes('Music Studio'))?.click(); } } return true`)
  await wait(1500)
  check('saved unsupported settings have a clear notice', await app.ev(`return document.querySelector('[data-testid="music-feature-notice"]')?.textContent.includes('Saved insert effects')`))
  check('saved non-audio tracks have no dead mixer controls', await app.ev(`const item = document.querySelector('[data-testid="mixer-pending-track"]'); return item?.textContent.includes('Saved folder') && !item.querySelector('button:not([data-testid="mixer-folder-toggle"]):not([data-testid="mixer-hide"]),input,select')`))  // folder collapse and Hide strip (MX-1c, 8c3001f1) are live view state, not dead controls
  const refusal = await app.ev(`return await window.api.audio.render.start((await window.api.getSession()).project.music, {}, { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' })`)
  check('main refuses to export a mix that omits saved effects', refusal?.ok === false && /Saved insert effects/.test(refusal.error), refusal?.error)
  await app.ev(`const file = [...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'File'); file.click(); await new Promise((resolve) => setTimeout(resolve, 200)); const submenu = [...document.querySelectorAll('[role="menuitem"][aria-haspopup]')].find((button) => button.textContent.trim().startsWith('Export')); if (submenu) { submenu.click(); await new Promise((resolve) => setTimeout(resolve, 200)); } const item = [...document.querySelectorAll('[role="menuitem"]')].find((button) => button.textContent.includes('Mix as WAV')); if (!item) throw Error('Mix menu item missing: ' + [...document.querySelectorAll('[role="menuitem"]')].map((entry) => entry.textContent.trim()).join(' | ')); item.click(); return true`)
  await wait(400)
  check('mix dialog explains its disabled render action', await app.ev(`return !!document.querySelector('[data-testid="render-feature-notice"]') && document.querySelector('[data-testid="render-start"]')?.disabled === true`))
  await app.shot(path.join(shotsDir, 'codex-music-visibility.png'))
  await app.ev(`[...document.querySelectorAll('[data-testid="render-mix-dialog"] button')].find((button) => button.textContent.trim() === 'Cancel')?.click(); return true`)
  await app.ev(`return await window.api.saveProject((await window.api.getSession()).project, { filePath: ${JSON.stringify(file)} })`)
  const saved = JSON.parse(readFileSync(file, 'utf8'))
  check('saving preserves hidden effect and non-audio track data', saved.music.tracks[0].inserts[0].id === 'saved-eq' && saved.music.tracks.some((track) => track.id === 'saved-folder'))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'codex-music-visibility-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((result) => result.pass).length}/${results.length} passed`)
process.exit(results.every((result) => result.pass) ? 0 : 1)
