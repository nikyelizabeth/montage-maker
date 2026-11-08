const s = await window.api.getSettings()
return { recent: s.ui.recent }
