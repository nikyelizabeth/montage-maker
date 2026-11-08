const sel = [...document.querySelectorAll('select')].map((s) => s.getAttribute('aria-label') + '=' + s.value)
const v = document.querySelector('.preview-view')
const st = document.querySelector('.preview-stage')
const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }
return { sel, win: [innerWidth, innerHeight], view: v && r(v), stage: st && r(st), keys: Object.keys(window.__mmPreview || {}), headings: [...document.querySelectorAll('h2,h3,summary')].map((h) => h.textContent.trim()).slice(0, 30) }
