# UIREVIEW-FEATURE-convolution-reverb

Agent: claude-opus
Result: waiting

## Why waiting
Depends: `FEATURE-convolution-reverb-user-ir` is not done. Its queue file `planning/queue/3591a-FEATURE-convolution-reverb-user-ir.md` is still queued, and `planning/reports/FEATURE-convolution-reverb-user-ir.md` (which lists the evidence shots for this review) does not exist. `git log -15` shows nothing for 3591a; the latest commit is db157fd03 (FEATURE-convolution-reverb cp6), which queued 3591a and this review.

The things this review covers (IR source readout, the import button, user IR files, and the app screenshots) are built by 3591a. Reviewing before they exist would give a false verdict.

## Session 2 (2026-11-14, claude-opus)
Checked again: `planning/queue/3591a-FEATURE-convolution-reverb-user-ir.md` is still queued, `planning/reports/FEATURE-convolution-reverb-user-ir.md` still does not exist, and HEAD is 7aa7fe529 (my previous waiting commit), so nothing from 3591a has landed. This is the second `waiting`; under the 2026-11-10 12:18 rule the runner moves this task to queue-hold until 3591a lands.

## Next
Run this review again after 3591a is done and its report lists the shots. No product code, shots or queue files were changed in this session.
