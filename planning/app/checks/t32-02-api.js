const s = await window.api.getSettings()
return { api: Object.keys(window.api).slice(0, 80), recent: s?.ui?.recent ?? null, hasUi: !!s?.ui, keys: s ? Object.keys(s) : null }
