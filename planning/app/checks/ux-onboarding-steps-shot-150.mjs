// check: oneoff owner=ux-onboarding-steps-shot-150 retire-after=never
// UX-onboarding-6-steps-c CP2: the 6-step onboarding walk at 150% interface scale (1366x768 window). Shots: planning/app/shots/onboarding-1366x768-150/
process.env.MM_SHOT_SCALE = '1.5'
await import('./ux-onboarding-steps-shot.mjs')
