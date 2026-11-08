// D5: Storyboard Outline: switch, rows, expand a scene, select, Duplicate, Show in Timeline.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (label, root = document) => [...root.querySelectorAll('button')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(label))
const scenes = () => window.__mmPreview.project.arrangement.scenes.map((s) => s.id)
const out = { before: scenes() }
btn('Outline')?.click()
await sleep(700)
const root = document.querySelector('.sb-outline, [class*=outline]')
out.rootClass = root?.className ?? null
out.rows = root ? root.querySelectorAll('[class*=row], [class*=scene]').length : 0
out.outlineText = root ? root.textContent.slice(0, 400) : null
return out
