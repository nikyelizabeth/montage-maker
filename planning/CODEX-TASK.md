# Task

Status: done
Kind: review
Id: REVIEW-1.8.3
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: FIX-CA-boards-review, UIREVIEW-CA-boards-fix, CA-take-stacks-ui, FIX-CA-podcast-review, UIREVIEW-CA-podcast-fix, FIX-CA-take-stacks-review, UIREVIEW-CA-take-stacks-fix, UIREVIEW-CA-text-edit-fix, FIX-CA-text-edit-review, CA-contract, CA-caption-polish, CA-text-edit, UIREVIEW-CA-text-edit, CA-podcast, UIREVIEW-CA-podcast, CA-take-stacks, UIREVIEW-CA-take-stacks, CA-boards, UIREVIEW-CA-boards, CA-help-tutorials
Owns: planning/reports/REVIEW-1.8.3.md; small FIX commits only inside 1.8.3 Owns; FIX-REVIEW-1.8.3-ml queue file name if needed (manager places)
Must-not-touch: stable checkout/data; runner/release scripts; queues except naming FIX follow-up; docs/automation/exposed-commands.json; weakening security/encryption/protected-media tests
Tests: npm run typecheck; relevant captions/text/podcast/takes/board tests; security-sensitive paths sonnet review; full suite only if FIX touches broad surface
Patent: none

# Goal
Review every 1.8.3 activation commit since previous release cut against this pack: security first (opt-in, keys, protected STT fail-closed, no exposed-commands creep), then correctness of captions/text-edit/podcast/takes/boards. Fix small; follow-up the rest.

# Acceptance
- Report: critical/high/medium/low with evidence; 0 critical/high open or FIX-REVIEW-ml queued.
- Confirm translation/rough-cut/publish not falsely advertised; no GPL/paid slipped in.
- UIREVIEW verdicts considered; review-loop cap respected.

# Done when
REVIEW report committed; Status readyâ†’done (or blocked with FIX Id).

# Manager rules (1.8.3 Captions / text / podcast / takes)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- User opt-in before network/model/font download; keys only in secure storage; no paid/GPL/AGPL deps.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.3.
