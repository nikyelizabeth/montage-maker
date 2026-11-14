// check: oneoff owner=mx1c-strip-entry-4k retire-after=never
// MX-1c: the same strip-entry check at 3840x2160 (DPR 1), since env vars cannot be set on the allowed command line.
process.env.MX_SIZE = '3840x2160'
process.env.MX_DPR = '1'
await import('./mx1c-strip-entry.mjs')
