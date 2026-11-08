// A3 (needs planning/app/t26-3-make.mjs run first): an HLG file's thumbnail is tone-mapped.
// Scan the clip into the Library, ask for its thumbnail, read the centre pixel's luma (SDR mid grey 0x808080 ≈ 128 in sRGB).
const file = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-hdr-a3\\hlg-grey.mp4'
const scanId = await window.api.startScan([file], false)
await new Promise((r) => setTimeout(r, 4000))
const p = await window.api.thumbnail(file)
if (!p) return { thumbnail: null, scanId }
const img = new Image()
img.src = 'file:///' + p.replace(/\\/g, '/')
await img.decode().catch(() => {})
const c = document.createElement('canvas')
c.width = img.naturalWidth
c.height = img.naturalHeight
const g = c.getContext('2d')
g.drawImage(img, 0, 0)
const d = g.getImageData(c.width >> 1, c.height >> 1, 1, 1).data
return { scanId, thumb: p, rgb: [d[0], d[1], d[2]], expect: 'about 128 each (washed-out would be 150+)' }
