const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const sel = [...document.querySelectorAll('select')].find((s) => /How much the Library prepares/.test(s.title))
const opts = [...sel.options].map((o) => ({ v: o.value, t: o.textContent.trim() }))
return { opts, cur: sel.value, title: sel.title }
