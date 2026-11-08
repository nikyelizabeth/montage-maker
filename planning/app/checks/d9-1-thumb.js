// Custom thumbnail round trip through the app's own API: automatic -> captured frame -> reset.
const file = 'C:/Users/nickh/AppData/Local/Temp/mmt/a.png'
const mk = (c) => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 640, 360); return cv }
const png = new Uint8Array(await (await new Promise((r) => mk('#e02020').toBlob(r, 'image/png'))).arrayBuffer())
const px = async (p) => { const rs = await fetch('media://local/' + encodeURIComponent(p)); const bl = await rs.blob(); const b = await createImageBitmap(bl).catch((e) => { throw new Error(p + " " + rs.status + " " + bl.type + " " + bl.size) }); const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d'); g.drawImage(b, 0, 0); return Array.from(g.getImageData(b.width / 2, b.height / 2, 1, 1).data.slice(0, 3)) }
const auto = await window.api.thumbnail(file)
const set = await window.api.setThumbnail(file, png, false)
const again = await window.api.thumbnail(file)
const pAuto = await px(auto)
const pCustom = await px(again)
let refused = null
try { await window.api.setThumbnail(file, png, true) } catch (e) { refused = String(e.message).slice(0, 80) }
await window.api.resetThumbnail(file)
const back = await window.api.thumbnail(file)
return { auto: pAuto, custom: pCustom, samePath: set === again, refused, resetEqualsAuto: back === auto, back: await px(back) }
