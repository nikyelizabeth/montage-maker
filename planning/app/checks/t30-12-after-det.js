const e = () => window.__mmPreview
const s = e().getState()
return { time: +e().now().toFixed(3), dir: s.dir, playing: s.playing, skipped: s.skipped, wantPlaying: e().wantPlaying, stalled: e().stalled, clockPlaying: e().clock.isPlaying, rate: s.rate }
