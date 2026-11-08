// AI-SUG: finish first-run setup with defaults and report the state.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Use the defaults')?.click()
await wait(800)
const done = [...document.querySelectorAll('button')].find((b) => /^(Apply|Done|Finish|Close)/.test(b.textContent.trim()))
if (document.body.innerText.includes('Set up Montage Maker') && done) { done.click(); await wait(800) }
let st = null
try { st = await window.api.models.status() } catch (e) { st = String(e) }
return { body: document.body.innerText.slice(0, 300), btns: [...document.querySelectorAll('button')].map((b) => (b.textContent || b.title || '').trim()).filter(Boolean).slice(0, 40), models: st && st.models ? st.models.map((m) => `${m.id}:${m.role}:${JSON.stringify(m.state)}`) : st }
