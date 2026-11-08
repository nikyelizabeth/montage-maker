// Reload the window so the recent list (already written by t29-5-open-p16) is read, then open p16 via Project -> recent.
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-3\\p16.montage.json'
const s = await window.api.getSettings()
return { recent: s.ui?.recent, hasOpenRecent: typeof window.api.openRecent }
