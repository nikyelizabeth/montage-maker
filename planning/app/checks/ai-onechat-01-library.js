// AI-ONECHAT: create the Library through the API and import the test videos (fast, no OS dialog).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
try { out.created = (await window.api.library.create()).exists } catch (e) { out.createErr = String(e.message) }
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
try { out.videos = await window.api.library.import([base + 'videos'], 'reference', null, true, 'keep') } catch (e) { out.err = 'ERR ' + e.message }
await wait(8000)
const snap = await window.api.library.snapshot()
out.assets = snap.assets?.length
return out
