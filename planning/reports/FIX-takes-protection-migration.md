Task: FIX-takes-protection-migration
Result: blocked

Planner step 1 cannot be applied to all existing recordings. TakeJournal has no project owner, Project has no stable project ID, and audio:rec:start does not pass a project identity. An interrupted or unattached pre-upgrade take can have no surviving project reference. Assigning such a take to the currently open project or moving all unknown takes would violate project isolation. Adding an ID fixes new recordings only.

Planner step 3 also assumes music sources already reference take IDs. MusicSource.ref is a WAV path or Library reference. exportTakes writes separate plaintext WAVs, and keep also exports WAVs. Encrypting only the raw track files leaves plaintext, while deleting referenced WAVs breaks playback. The design needs an explicit legacy-ownership policy and a protected resolver or atomic reference rewrite for WAV derivatives. Include both classes of WAV in the disk scan.

Checks: source inspection. Commits: none. Journal rebuild and migration tests remain open. QA gate remains failed. Stopped at this task per its planner rule.
