const s = await window.api.getSettings()
return { outputDir: s.outputDir, folders: s.folders }
