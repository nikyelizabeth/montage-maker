// E6: Remove duplicates dialog on a project without media (no media files could be created in this run).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Remove duplicates'))
out.button = !!b
out.disabled = b ? b.disabled : null
if (b && !b.disabled) { b.click(); await sleep(1200) }
const dlg = document.querySelector('[role=dialog], .modal, .dialog')
out.dialog = dlg ? dlg.textContent.trim().replace(/\s+/g, ' ').slice(0, 300) : null
out.sortControls = [...document.querySelectorAll('select')].map((s) => s.title || s.getAttribute('aria-label') || [...s.options].map((o) => o.text).slice(0, 4).join('|')).slice(0, 8)
return out
