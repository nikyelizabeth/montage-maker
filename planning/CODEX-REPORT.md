# R14-music-remix-to-length: "Fit to length" engine + apply paths

Agent: claude-opus
Result: partial. The UI, help page and screenshots are in the follow-up planning/queue/0200a6b-R14-fit-to-length-ui.md, and its UI review is queued as planning/queue/0200a6b1-UIREVIEW-R14-fit-to-length-ui.md.
Journey status: no journey stage changed; nothing is visible to users yet. Existing Quick montage preview/export behaviour is unchanged for existing projects (mix/export tests 30/30).

The dependencies are now met (R14-beats-overlay-import and R14-analysis-NF6-ui are done), and lint:boundaries passes again.

Commits:
- ab283f311 cp1: the planner. It follows the phrase-locked rules of PATENT-CHECKLIST section E: no weighted cost and no DP search.
- f30abd6ef cp2: Music Studio apply. A clip is replaced by its pieces in one undo step "Fit to length", joined by equal-power seams.
- d36f7e817 cp3: Quick montage "fit music to video". Seams are equal power in both preview and export (FFmpeg afade curve=qsin, checked against the real binary to within 1e-4).
- b0d15197b cp4a: IPC library:musicFit. It writes nothing and returns positions only.

Tests: 20 new tests, all passing. Full npm test passed before each commit, 0 failures; at the last commit 6047 passed. Typecheck is clean. I appended the method to the lawyer packet.

Full report: planning/reports/R14-music-remix-to-length.md.
