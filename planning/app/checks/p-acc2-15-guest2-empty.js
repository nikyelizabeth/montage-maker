const p = window.__mmPreview?.project
const s = await window.api.getSettings()
const sess = await window.api.getSession()
const info = await window.api.setup.info()
return { media: p?.media?.length ?? null, header: document.querySelector('.panel-header h2')?.innerText ?? null, recoverPrompt: /Discard and open|Restore|recover/i.test(document.body.innerText), settingsZoom: s?.ui?.zoom ?? null, session: sess ? 'present' : null, libraryDir: info.libraryDir }
