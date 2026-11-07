# Going back to an older Mirage version

- Your projects are never rolled back automatically, and installing an older version does not touch them.
- An older version that meets a project written by a newer format refuses to save over it: it opens read-only or shows a message naming the version you need. Install the newer version again to keep editing.
- Every save by this version stamps `writerVersion` in the project so you can see which version last wrote it.
- Before you downgrade, keep a copy of the project file. Rolling backups (last 10 by default) sit inside your profile; restoring one always creates a new copy and never overwrites the project.
- Disposable caches (thumbnails, proxies) from another version are rebuilt as needed.
- Data written by plugins is stored as-is; an older Mirage leaves it untouched.

Policy details: `docs/policies/data-formats.md`.

Status: the 1.6.6 -> 1.6.7 open test and the simulated older-reader refusal test are still to be written (tracked in CODEX-TASK.md, PQ-2).
