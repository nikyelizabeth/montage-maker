// check: oneoff owner=mx1b2-strip-features-4k retire-after=never
// MX-1b2 4K pass: the same check as mx1b2-strip-features.mjs at 3840x2160, DPR 1.5. Only sets the size, then runs the main check.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/mx1b2-strip-features-4k.mjs
process.env.MX_SIZE ??= '3840x2160'
process.env.MX_DPR ??= '1.5'
await import('./mx1b2-strip-features.mjs')
