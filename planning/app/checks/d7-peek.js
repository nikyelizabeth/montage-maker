const r = {}
try { const s = await Promise.race([window.api.browser.get(), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 5000))]); r.tabs = s.state.tabs.map(t => [t.id, t.url]); r.locked = s.state.locked } catch (e) { r.err = String(e) }
r.body = document.body.innerText.slice(0, 300)
return r
