// check: oneoff owner=g6-run retire-after=never
// G6: media scope clarity. Run: node planning/app/checks/g6-run.mjs  (after npm run build)
//  1 panel menu shows the three scopes   2 drop chooser (default Replace this clip)   3 "Add to this scene" changes only this scene's panel
//  4 "Add to the whole panel" changes only the pool   5 menu: Replace with... opens the picker
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
let app
const snap = `(() => { const p = window.__mmPreview.project; const sc = p.arrangement.scenes[0]; return { clips: sc.panels.map((q) => q.clips.map((c) => c.sourceId)), pool: p.media.map((m) => m.id + ':' + m.panels.join('/')), media: p.media.length } })()`
try {
  app = await startFresh({ port: 9371 })
  rec('fresh instance', true, app.setupLog)
  const file = await app.makeProject({ name: 'g6', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(file)
  const ctx = (fx, fy) => `
const el = document.querySelector('.layer-handles'); const r = el.getBoundingClientRect();
el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width * ${fx}, clientY: r.top + r.height * ${fy}, button: 2 }));
await new Promise((r) => setTimeout(r, 400));
const items = [...document.querySelectorAll('[role="menuitem"]:not(.menubar-btn)')];
const media = items.find((b) => b.textContent.trim().startsWith('Media'));
if (media) { media.click(); await new Promise((r) => setTimeout(r, 400)); }
return [...document.querySelectorAll('[role="menuitem"]:not(.menubar-btn)')].map((b) => b.textContent.trim() + (b.disabled ? ' [off]' : ''));`
  const labels = await app.ev(ctx(0.25, 0.5))
  await app.shot(path.join(shotsDir, 'g6-menu.png'))
  const want = ['This clip (at the playhead)', 'Replace with…', 'Remove clip', 'Trim / length…', 'This scene', 'Add media to this panel in this scene only…', 'Whole panel (all scenes)', 'Add to this panel’s media…', 'Panel uses: only its own media', 'Panel uses: its own + shared media', 'Show this panel’s media in the Library', 'Remove from this panel’s media']
  rec('menu: three labelled scopes', want.every((w) => labels.some((l) => l.includes(w))), labels)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  // ---- drop chooser
  const before = await app.ev(`return ${snap}`)
  const dropAt = (fx, fy, ids) => `
const st = document.querySelector('.preview-stage'); const r = st.getBoundingClientRect();
const dt = new DataTransfer(); dt.setData('application/x-mm-media', JSON.stringify(${JSON.stringify(ids)}));
const o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width * ${fx}, clientY: r.top + r.height * ${fy} };
st.dispatchEvent(new DragEvent('drop', o));
await new Promise((r) => setTimeout(r, 500));
return [...document.querySelectorAll('[role="menuitem"]:not(.menubar-btn)')].map((b) => b.textContent.trim() + (b.disabled ? ' [off]' : ''));`
  const ids = (await app.ev(`return window.__mmPreview.project.media.map((m) => m.id)`))
  const ch = await app.ev(dropAt(0.25, 0.5, [ids[1]]))
  await app.shot(path.join(shotsDir, 'g6-chooser.png'))
  rec('drop chooser: three scopes, Replace this clip first', ch.length === 3 && ch[0].startsWith('Replace this clip (default)'), ch)
  // Add to this scene only
  await app.ev(`[...document.querySelectorAll('[role="menuitem"]:not(.menubar-btn)')].find((b) => b.textContent.includes('Add to this scene')).click(); await new Promise((r) => setTimeout(r, 600)); return 1`)
  const afterScene = await app.ev(`return ${snap}`)
  rec('add to this scene: panel 1 gets a clip, panel 2 and the pool unchanged',
    afterScene.clips[0].length === before.clips[0].length + 1 && JSON.stringify(afterScene.clips[1]) === JSON.stringify(before.clips[1]) && JSON.stringify(afterScene.pool) === JSON.stringify(before.pool), { before, afterScene })
  await app.shot(path.join(shotsDir, 'g6-scene-only.png'))
  // Whole panel
  const ch2 = await app.ev(dropAt(0.25, 0.5, [ids[1]]))
  rec('chooser remembers the last choice (Add to this scene first)', ch2[0]?.startsWith('Add to this scene (default)'), ch2)
  await app.ev(`[...document.querySelectorAll('[role="menuitem"]:not(.menubar-btn)')].find((b) => b.textContent.includes('Add to the whole panel')).click(); await new Promise((r) => setTimeout(r, 600)); return 1`)
  const afterPanel = await app.ev(`return ${snap}`)
  rec('add to the whole panel: pool changes, clips stay', JSON.stringify(afterPanel.clips) === JSON.stringify(afterScene.clips) && JSON.stringify(afterPanel.pool) !== JSON.stringify(afterScene.pool), { afterScene: afterScene.pool, afterPanel: afterPanel.pool })
  await app.shot(path.join(shotsDir, 'g6-panel-pool.png'))
  // Rebuild that panel from the menu
  await app.ev(ctx(0.25, 0.5))
  await app.ev(`[...document.querySelectorAll('[role="menuitem"]:not(.menubar-btn)')].find((b) => b.textContent.includes('Rebuild this panel from its media'))?.click(); await new Promise((r) => setTimeout(r, 800)); return 1`)
  const afterRebuild = await app.ev(`return ${snap}`)
  rec('rebuild panel: panel 2 untouched', JSON.stringify(afterRebuild.clips[1]) === JSON.stringify(afterPanel.clips[1]), { clips: afterRebuild.clips })
  // Replace with... opens the picker with the two scope chips
  await app.ev(ctx(0.75, 0.5))
  await app.ev(`[...document.querySelectorAll('[role="menuitem"]:not(.menubar-btn)')].find((b) => b.textContent.includes('Replace with'))?.click(); await new Promise((r) => setTimeout(r, 700)); return 1`)
  const picker = await app.ev(`return [...document.querySelectorAll('.panel-card-replace [role="radio"]')].map((b) => b.textContent.trim() + (b.getAttribute('aria-checked') === 'true' ? ' *' : ''))`)
  await app.shot(path.join(shotsDir, 'g6-replace-picker.png'))
  rec('Replace with…: picker open on Replace this clip', picker[0]?.includes('Replace this clip') && picker[0].endsWith('*'), picker)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'g6-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
