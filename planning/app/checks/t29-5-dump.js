// Numbers for the timeline in whatever window this runs in.
const c = document.querySelector('.tl-canvas'), s = document.querySelector('.tl-scroll')
if (!c || !s) return { error: 'no timeline here', url: location.href }
return { url: location.href.slice(-60), dpr: devicePixelRatio, inner: [innerWidth, innerHeight], canvas: [c.width, c.height], css: [c.style.width, c.style.height], scroller: [s.clientWidth, s.clientHeight], paints: Number(c.dataset.paints) || 0, scrollTop: s.scrollTop, scrollLeft: s.scrollLeft }
