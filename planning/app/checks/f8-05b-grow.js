// F8: toggle Storyboard on then off so the Timeline pane grows (it asks for 440 px), then report the timeline size.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Storyboard')
btn()?.click(); await wait(700)
btn()?.click(); await wait(700)
const sc = document.querySelector('.tl-scroll')
const r = sc.getBoundingClientRect()
return { top: r.top, h: r.height, scrollH: sc.scrollHeight }
