const out = { api: Object.keys(window.api.replica ?? {}) }
// No view window exists yet, so the editor sends nothing; a view-only request from the editor is ignored by main.
window.api.replica.request()
out.settings = await window.api.getSettings().then((s) => (s ? 'object' : 'null'), (e) => 'ERR ' + e.message)
return out
