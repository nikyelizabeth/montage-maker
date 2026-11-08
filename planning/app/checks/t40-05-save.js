// T40: name the user, save the project inside the data folder and outside it, set the app lock PIN.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const DATA = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\fresh-20261103-003632\\'
const OUTSIDE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\'
const out = {}
out.name = await window.api.profile.set({ displayName: 'Nick' }).then((p) => p.displayName)
await wait(500)
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Continue')?.click()
await wait(500)
const p = window.__mmPreview.project
const proj = { ...p }
try { out.inside = await window.api.saveProject(proj, { filePath: DATA + 'Inside project.montage.json' }) } catch (e) { out.insideErr = String(e) }
try { out.outside = await window.api.saveProject(proj, { filePath: OUTSIDE + 't40-outside.montage.json' }) } catch (e) { out.outsideErr = String(e) }
return out
