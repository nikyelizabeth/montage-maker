// T24: Reset layout in the layout editor at 5120×1440 brings back the built-in layout, whose panels fill
// the 32:9 frame (preview boxes span the whole stage); Done closes the mode.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const proj = () => window.__mmPreview.project
document.querySelectorAll('button').forEach((b) => b.textContent.trim() === 'Keep changes' && b.click())
await wait(300)
const barBtn = (t) => [...document.querySelectorAll('.layout-edit-bar button')].find((b) => b.textContent.trim().startsWith(t))
barBtn('Reset layout')?.click()
await wait(300)
const stage = document.querySelector('.preview-stage').getBoundingClientRect()
const boxes = [...document.querySelectorAll('.layout-box')].map((b) => b.getBoundingClientRect())
const span = boxes.length ? [Math.min(...boxes.map((r) => r.left)) - stage.left, Math.max(...boxes.map((r) => r.right)) - stage.left, Math.min(...boxes.map((r) => r.top)) - stage.top, Math.max(...boxes.map((r) => r.bottom)) - stage.top] : null
const layout = proj().arrangement.scenes[0].layout
barBtn('Done')?.click()
await wait(400)
const out = { res: proj().render.resolution, layout, stage: [Math.round(stage.width), Math.round(stage.height)], span: span?.map(Math.round), closed: !document.querySelector('.layout-edit-layer') }
out.pass = out.res === '5120x1440' && layout.kind !== 'custom' && span && Math.abs(span[0]) <= 2 && Math.abs(span[1] - stage.width) <= 2 && Math.abs(span[2]) <= 2 && Math.abs(span[3] - stage.height) <= 2 && out.closed
return out
