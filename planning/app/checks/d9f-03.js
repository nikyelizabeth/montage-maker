const r = await window.api.openRecent('C:/Users/nickh/AppData/Local/Temp/mm-d9f/proj-auto.montage.json')
return { keys: Object.keys(r ?? {}), err: r?.error, media: r?.project?.media?.length }
