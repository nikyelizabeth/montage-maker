// D3.2: the handlers that now key state by window still answer for the editor.
const out = {}
out.playingOn = await window.api.library.setPlaying(true).then(() => 'ok', (e) => 'ERR ' + e.message)
out.playingOff = await window.api.library.setPlaying(false).then(() => 'ok', (e) => 'ERR ' + e.message)
const reqs = [{ path: 'C:\does-not-exist.mp4', kind: 'video' }]
const call = window.api.preview.proxies
out.proxiesBackground = typeof call === 'function' ? await call(reqs, 'background').then((r) => typeof r, (e) => 'ERR ' + e.message) : 'no api'
out.settings = await window.api.getSettings().then((s) => (s ? 'object' : 'null'), (e) => 'ERR ' + e.message)
return out
