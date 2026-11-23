# Branches: try a different cut without risk
A branch is a separate copy of your cut inside the same project. Use one to try a different order, other clips or another look, and keep the cut you have. Your media is never copied or changed: every branch uses the same files. Every branch action (new, show, rename, delete, merge) is one undo step.

The first branch is called **main**. It cannot be deleted.

## Tutorial: try an alternative cut and keep the best part
1. Open a project and choose File → Branches → New branch… (or press Ctrl K and type "new branch"). Name it, for example "Alt cut", and choose Create. The new branch starts as a copy of what you see now.
   ![New branch form with the name field](images/branches-create.png)
2. Choose the branch next to the project title in the studio bar ("Branch main ▾") and pick "Alt cut". The preview and timeline now show the Alt cut branch. Edit it as usual.
   ![Branch switcher in the studio bar with main and Alt cut](images/branches-switcher.png)
3. Go back to main the same way (or File → Branches → Next branch).
4. Choose File → Branches → Compare branches…. Pick the other branch. The list shows what changed in that branch since it started. Nothing changes until you merge. "Show this branch" shows the picked branch in the preview.
   ![Compare branches list with one change that can merge and one conflict](images/branches-compare.png)
5. Choose "Merge…". Tick the changes you want to bring into the branch you are viewing. A change made in both branches is a conflict: choose "Keep mine" (leave it as it is here) or "Take theirs" (use the other branch's version). Nothing is chosen for you; a conflict you leave unchosen stays as it is. Choose "Merge N selected".
   ![Merge branch with a ticked change and Take theirs chosen for a conflict](images/branches-merge.png)
6. A note in the Branches list says how many changes were merged. Press Ctrl Z to undo the whole merge in one step.

## The Branches list
File → Branches → Branches… lists every branch. "Showing" marks the one in the preview.
- Select a branch, then **Show this branch**, **Compare…** or **Merge…**.
- **Rename "…"**: type a new name for the selected branch and choose Rename.
- **Delete branch…** sits apart from the other actions and asks you to confirm. Only that branch is deleted; main, the branch you are viewing and all media stay. When Delete is not possible the reason is shown next to it (main can never be deleted; show another branch before deleting the one you are viewing).
- **History** lists when branches were created, shown, renamed, deleted and merged.

![Branches list with the rename group and Delete apart](images/branches-manager.png)

## Shortcuts
None by default. Ctrl K finds every branch command: Branches…, New branch…, Next branch, Rename branch…, Delete branch…, Compare branches…, Merge branch… and Resolve merge conflicts…. The File → Branches menu lists the five most used.

## Limits and troubleshooting
- Up to 16 branches per project.
- Some items cannot be merged yet (music/instrument data and the arrangement structure, and a change whose clip, track or source is missing in the branch you are viewing); they are listed with "Cannot merge" and the reason.
- There is no side-by-side playback of two branches: compare is a list of changes, and you show one branch at a time.
- Branches live inside the project file: saving the project saves all its branches.
- Projects without branches look and work exactly as before; the studio-bar switcher only appears once a project has a second branch.

## Interface levels
The dialogs are the same in Quick and Advanced.

## Evidence
Release 1.8.4 development: `test/branchesUi.test.ts` (6), harness check `planning/app/checks/branch-ui.mjs` at 1366×768 in all 7 themes (create, switcher, compare, merge with a conflict, manager, history, delete confirm, File → Branches).
