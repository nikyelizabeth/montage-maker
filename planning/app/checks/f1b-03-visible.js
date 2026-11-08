// F1b: scroll the Preview card to its top as a user would, then check both buttons sit inside the visible area; report banner text.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const card = document.querySelector('.preview')
let sc = card.parentElement
while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement
const hdr = [...document.querySelectorAll('.step-card, section, .card')].find((e) => e.contains(card))
;(hdr ?? card).scrollIntoView({ block: 'start' })
await wait(500)
const clip = sc ? sc.getBoundingClientRect().bottom : window.innerHeight
const vis = (el) => { const r = el?.getBoundingClientRect(); return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), clipBottom: Math.round(clip), fullyVisible: r.bottom <= clip && r.top >= 0 } : null }
const add = document.querySelector('.preview-tools .add-panel button')
const draw = [...document.querySelectorAll('.preview-tools button')].find((b) => b.textContent.trim() === 'Draw panel')
const bar = document.querySelector('.preview .transport[aria-label="Playback"]')
return { add: vis(add), draw: vis(draw), transport: vis(bar), bannerInTimeline: /Library or settings changed/.test(document.body.innerText) }
