# Owner proposals (UX audit 2026-11)

**Owner decisions 2026-11-09 04:46:** OP-1 yes (queued 3510, 1.6.10), OP-2 yes (queued 3511, 1.6.10), OP-3 keep folders for now.

These are the "approval required" items from planning/reports/ux/UX-AUDIT-2026-11.md. Each has one recommendation and a one-line reason. Nothing here blocks other work; the Flexible fixes in the audit go ahead without these.

## OP-1: Ctrl K opens Command Search everywhere (audit F1)
- **Today:**
  - The app says "Ctrl K" for Command Search in five places, and your boards show it too.
  - Pressing Ctrl K does nothing on most screens. Command Search is really on Ctrl+Shift+P.
  - In the Video timeline, Ctrl K cuts the selected clips at the playhead ("Blade at playhead").
- **Recommendation:**
  - Ctrl K opens Command Search on every screen.
  - The timeline cut moves to **Ctrl+B** ("B" for blade). No command in the registry uses it; the implementing task must also check the per-component keys.
  - Ctrl+Shift+P keeps working as a second key for search.
- **Why:** a key the app advertises must work. Ctrl K is the search key people know from other apps, and Ctrl+B keeps the cut one key-press away for editors.
- **Gate:** this is a shortcut change, so the manager's G4 gate applies after your yes.

## OP-2: "Player" opens a real page (audit F12)
- **Today:**
  - Choosing Player in the page selector, or Home's Player tab, opens a small floating Media Player card over whatever page you were on.
  - The page selector keeps naming the old page, e.g. "Browser".
  - The card then follows you to Jobs, Split, Convert and Home.
- **Recommendation:**
  - Player from the page selector or Home opens the Player page, with its own empty state (Open file, From Library, Recent), and the selector says "Player".
  - The small floating player stays only for "play next / add to queue" from other pages, and is closed with its ✕.
- **Why:** every other entry in that list is a full page. One entry that behaves differently teaches people the wrong thing about where they are.

## OP-3: Default output folders and the old product name (audit F25)
- **Today:** Convert's default save folder is shown as `Videos\Montage Maker Dev\Converted\…`. That uses the old product name; the dev build adds "Dev".
- **Recommendation:** keep today's folders for now; do not rename them.
  - New installs and new profiles get `Videos\Montage Mirage\…` only after you approve it, as one batched change covering exports, conversions and captures.
  - Existing users keep their folder.
  - Settings shows the folder as a choice: "Save to … (change)".
- **Why:** renaming silently would scatter people's files across two folders. A brand fix to a default path is worth doing once, deliberately, with your OK.
