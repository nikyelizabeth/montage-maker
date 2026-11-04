# AI features: release notes entry (draft for the next feature release)

Draft written at plan task Z1. The version number and the release steps are the owner's call (`docs/RELEASING.md`); fold this into that release's `RELEASE-x.y.z.md`.

## What's new

### Smart Library (optional, off until you switch it on)
- **Search by meaning:** find media by describing it ("a dog on a beach"), in the Library and in the Media tab. Analysis runs on this PC with a downloaded search model; pictures and videos never leave it.
- **Smart collections, folder and title suggestions, and optional automatic sorting of new items.** Everything is a suggestion you accept; automatic sorting is off by default, moves only newly imported items, never across protected folders, and can be undone.

### Assistant (optional, off until you switch it on)
- **One assistant chat** that answers questions about your project and about the app, and proposes changes you approve ("make scene 1 longer"). Several chats, kept per profile on this PC (encrypted when the app is encrypted).
- **Guided creation** ("Make a montage") and **pre-export checks** ("Ready to export?").
- **Runs on this PC** with a downloaded language model. Nothing is applied without your approval, except small, safe, non-destructive changes if you turn that option on. Removing or merging always needs your click.
- **Optional online assistant** (off by default): only text is sent, never media or protected items, and only after you see the exact text and press Send each time.

### Models are downloaded by the app, once
- Models and runtimes are not part of the installer. The app downloads them from fixed addresses and installs a file only if its size and SHA-256 match values built into the app. Only the single-user owner or an administrator profile can download or remove them. Removing them leaves everything else working.

## Security
- See `docs/SECURITY.md` ("Downloadable models" to "AI activity in the security log"). Summary: every lock, decoy start and quit stops the language-model server, the analysis helper, downloads, any online request and the conversation; a locked area is invisible to the AI; changes proposed by the assistant need a one-time approval token bound to the exact plan.
- Not an OS sandbox: AI helper processes run as your Windows user and are limited by what the app passes them.

## Known limitations
- Smart features need the one-time model downloads (the language model is large) and a PC that can run them on the CPU; answers from the local model can be wrong, which is why changes need approval.
- Online assistant: the provider receives the text you approve and keeps it under its own terms.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
