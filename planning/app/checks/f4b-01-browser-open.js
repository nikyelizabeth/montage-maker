const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const s = await window.api.browser.get()
return { state: s.state, tabs: (s.state.tabs ?? []).map((t) => ({ id: t.id, url: t.url, title: t.title, err: t.error })), active: s.state.active, home: s.data.prefs.homepage, notice: s.data.prefs.extractNotice }
