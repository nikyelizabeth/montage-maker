const c = document.querySelector('.tl-canvas'), s = document.querySelector('.tl-scroll')
if (!c || !s) return { error: 'no timeline in this window', url: location.href }
return { url: location.href, dpr: devicePixelRatio, inner: [innerWidth, innerHeight], canvas: [c.width, c.height], canvasCss: [c.style.width, c.style.height], scroller: [s.clientWidth, s.clientHeight], paints: Number(c.dataset.paints) || 0 }
