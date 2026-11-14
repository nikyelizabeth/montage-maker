// check: oneoff owner=rename-onboarding-1440x900 retire-after=never
// UX-rename-combined-to-music-video-b CP4: the onboarding walk at 1440x900 (one size only).
// Sets MM_SHOT_SIZE so the shared check does not re-run itself at the other sizes, then runs it.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rename-onboarding-1440x900.mjs
process.env.MM_SHOT_SIZE = '1440x900'
await import('./ux-onboarding-steps-shot.mjs')
