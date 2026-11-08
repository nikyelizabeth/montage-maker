// F8b: right-click panel 2 > Media > Change media… : the panel's card opens with the project-media list.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
eng.pause(); await wait(400)
eng.seek(1); await wait(600)
const B = window.__b
B.lh.scrollIntoView({ block: 'center' }); await wait(200)
const item = (t) => [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((e) => e.textContent.trim().startsWith(t))
window.__bmenu = async (path, fx = 0.75, fy = 0.25) => {
  const p = B.at(fx, fy)
  B.lh.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: p.x, clientY: p.y }))
  await wait(400)
  for (const t of path) { const it = item(t); if (!it) return `missing ${t}`; if (it.disabled || it.getAttribute('aria-disabled') === 'true') return `disabled ${t}`; it.click(); await wait(350) }
  return 'ok'
}
const r = await window.__bmenu(['Media', 'Change media'])
return { r, card: document.querySelector('.panel-card-head strong')?.textContent ?? null, list: document.querySelectorAll('.panel-card-list li').length, replaceBox: !!document.querySelector('.panel-card-replace') }
