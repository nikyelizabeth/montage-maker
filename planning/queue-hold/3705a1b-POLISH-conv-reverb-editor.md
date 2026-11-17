# Task

Status: queued
Model: sonnet
Agents: claude
Id: POLISH-conv-reverb-editor
Release: 1.6.12
Lane: A
Size: small
Depends: FIX-FEATURE-convolution-reverb-review
Owns: src/renderer/src/components/music/fx/FxVisual.tsx, src/renderer/src/components/music/insertStrip.css, planning/app/shots/conv-ir-*
Must-not-touch: native/, src/shared/audioInserts.ts, project format, baselines
Patent: none known

# Goal
Low polish left over from UIREVIEW-FEATURE-convolution-reverb (review-loop cap: no review round for this).

# Checkpoints
1. Decay drawing (`.fx-decay`) may span the editor width like the EQ curve. Done when: the conv-ir-import harness shot shows it full width and the check still passes.
2. Refusal text contrast: axe reports `color-contrast` (serious) on `output[data-testid="conv-ir-refused"]` in the mirage theme (var(--danger) on the editor panel). The fix is probably a shared text-safe danger token used by every error text, which is a design-token change: check docs/design-system first. Done when: axe in conv-ir-import.mjs reports no serious violation on the refusal.

# Manager decisions
- Polish only; never hide the refusal or change its wording.
