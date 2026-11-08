window.__dropLog = []
for (const t of ['dragenter', 'dragover', 'drop']) window.addEventListener(t, (e) => window.__dropLog.push({ t, files: e.dataTransfer ? e.dataTransfer.files.length : -1, types: e.dataTransfer ? [...e.dataTransfer.types] : null, path: e.dataTransfer && e.dataTransfer.files[0] ? window.api.pathForFile(e.dataTransfer.files[0]) : null, tgt: e.target.className }), true)
return 'listening'
