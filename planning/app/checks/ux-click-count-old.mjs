// check: oneoff owner=ux-click-count-old retire-after=never
// Old-flow baseline of the click counter (UX-video-efficiency-measure-c cp3): same jobs, run on the released 1.6.6 dev build.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-click-count-old.mjs
process.env.UX_BASELINE = '1'
await import('./ux-click-count.mjs')
