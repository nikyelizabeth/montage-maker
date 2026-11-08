// T22: open the T22 project's panel 2 card in the preview and open "Add files to panel 2…".
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const proj = () => eng().project
for (let i = 0; i < 20 && !(eng() && proj()?.media?.length); i++) await wait(500)
const discard = [...document.querySelectorAll('button')].find((b) => /^Keep changes/.test(b.textContent.trim()))
if (discard) discard.click()
const p0 = proj()
const lane = (p, i) => p.arrangement.scenes[0].panels[i].clips.map((c) => c.sourceId)
window.__t22 = { before: { p1: lane(p0, 0), p2: lane(p0, 1), len2: p0.arrangement.scenes[0].panels[1].length, dur: p0.arrangement.duration } }
eng().pause()
eng().seek(1)
await wait(500)
const at = (fx, fy) => { const r = document.querySelector('.layer-handles').getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } }
const ptr = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))
const q = at(0.75, 0.5)
const el = document.elementFromPoint(q.x, q.y)
ptr(el, 'pointerdown', q.x, q.y)
ptr(el, 'pointerup', q.x, q.y)
await wait(400)
const card = document.querySelector('.panel-card')
const btn = card && [...card.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Add files to panel'))
const head = card?.querySelector('.panel-card-head')?.textContent
btn?.click()
await wait(400)
const dlg = document.querySelector('.panel-add')
return {
  pass: !!btn && /Panel 2/.test(head ?? '') && btn.textContent.trim() === 'Add files to panel 2…' && !!dlg && /Add files to panel 2/.test(dlg.querySelector('h2')?.textContent ?? ''),
  layout: p0.render.layout,
  media: p0.media.length,
  head,
  button: btn?.textContent.trim(),
  dialog: dlg ? { title: dlg.querySelector('h2').textContent, items: dlg.querySelectorAll('.panel-card-list li').length, modes: [...dlg.querySelectorAll('.mode strong')].map((s) => s.textContent) } : null,
  before: window.__t22.before
}
