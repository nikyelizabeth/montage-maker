// check: oneoff owner=ux-click-count-old-scratch retire-after=never
// Re-measures the 1.6.6 baseline (UX_BASELINE=1) into a scratch results file, never over ux-click-count-results-old.json.
// Only job 9 is meaningful for the baseline re-measure (jobs 6, 7, 10 use commands that 1.6.6 does not have).
process.env.UX_BASELINE = '1'
process.env.UX_RESULTS_FILE = 'ux-click-count-results-old-scratch.json'
await import('./ux-click-count.mjs')
