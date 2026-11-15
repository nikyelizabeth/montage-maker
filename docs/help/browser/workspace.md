# Browser workspace

The Browser workspace provides an isolated web browser inside Montage Maker for researching assets, previewing web content, and collecting media. Web pages run in a sandboxed session separated from the application, keeping your projects and system files safe.

## Use it

### Open the Browser and navigate
1. Switch to the Browser workspace by clicking **Browser** in the top navigation bar, or choose **Tools** > **Browser**.
2. Type a website address or search term into the address bar and press **Enter**. Bare domain names automatically load over HTTPS; search terms open your chosen search engine.
3. Use the navigation buttons in the toolbar: **Back** (◀), **Forward** (▶), **Reload** / **Stop** (⟳ / ✕), and **Home** (house icon, opens your Browser homepage).
4. If a website requires passkeys or blocks embedded browsers, choose **Open externally** from the **⋯** menu to open the current page in your operating system's default browser.

![Browser with the bookmarks bar and the Media box listing the pictures on the page, Mirage theme](images/browser-media-mirage.png)

### Media on this page / Save to Library / Send to project
1. Click **Media** in the toolbar (or search **Media on this page** with **Ctrl+K**, or choose **Tools** > **Browser** > **Media on this page**). The number on the button is how many video, audio and image items were found on the page.
2. To save page media to the Library with **Add to the Library** already on, click **Save to Library** in the toolbar (or **Ctrl+K** then **Save to Library**, or **Tools** > **Browser** > **Save to Library**). That opens the same Media box and turns Library on if you had turned it off.
3. To save page media to the Library and add it to the open project, click **Send to project** in the toolbar (or **Ctrl+K** then **Send to project**, or **Tools** > **Browser** > **Send to project**). Tick items and use **Send to project N**. The download runs through Jobs; when Library delivery finishes, the items are added to the project (one undo step). You can also right-click an image, video or audio on the page and choose **Send to project…**.
4. Pick **All**, **Video**, **Audio** or **Images** in the filter row. The round-arrow button next to it is **Scan again**, for media the page loads later. **Hide small images** hides icons, spacers and tracking pixels.
5. The Media box lists each item as a card: the title on one line (hover it for the full title and address), the kind and size below, and a preview. When a preview can't be made (for example a streamed video), the item shows an icon for its kind; hover it to see why ("No preview: …"). An item never shows an empty box.
6. Use the download arrow on a card to save or download that item, or the open-in-tab button to play or look at it. To save several, tick them (or click **Select all**): **Send to project N** (when you opened Send to project), **Save to Library N** (when Library is on) or **Download N**, plus **Extract & Convert…**, then appear above the list. **Download options** holds where the files go (Library and/or the Downloads folder) and the optional range. Click **Media** again or the **×** to close the box. Saved items then show under **Captures**.

![Media box with one item ticked: the bulk Save to Library and Extract & Convert buttons show, Mirage theme](images/browser-media-selected-mirage.png)

![Save to Library opens Media with Add to the Library on, Mirage theme](images/browser-save-to-library-mirage.png)

![Send to project opens Media with Add to the Library on, Mirage theme](images/browser-send-to-project-mirage.png)

### Bookmarks, History, Downloads, Captures and Browser settings boxes
Bookmarks, History, Downloads, Captures, Media and Browser settings each open in their own box on the right, with their own close button. While a box is open, its toolbar button (or the **⋯** button for Browser settings) is shown pressed. Click **Media**, **Downloads**, **Captures**, **Bookmarks** or **History** again to close its box; Browser settings closes with its **×**. **Delete all bookmarks** in Browser settings is red and asks you to click again to confirm.
- **Bookmarks** (toolbar button): the list comes first, each bookmark a card with edit (pencil) and delete (bin) buttons. The folder button in the box header reveals the **New folder** name field. The **i** next to the heading explains the bookmarks bar.
- **Downloads** (toolbar button, **Tools** > **Browser** > **Browser downloads**, or **Ctrl+K** then **Browser downloads**): media downloads from this Browser (started from Media on this page or a right-click). Each row shows the title with a right-aligned percent, a thin progress bar, and a one-line status; Pause, Resume, Cancel, Retry, **Send to project** (when finished) and Open folder are compact icon buttons when they apply. The **?** next to the heading explains Jobs, locking and Private windows. A badge on the toolbar button counts downloads still in progress. **Open Jobs…** opens the Jobs tab for archive and bulk actions.
- **Captures** (toolbar button, **Tools** > **Browser** > **Browser captures**, or **Ctrl+K** then **Browser captures**): Library items saved from this Browser (the same set as **Captures (Browser)** in the Library). Each row shows the title, a short provenance line, **Send to project** (adds that Library item to the open project) and **Show in Library**. Right-click a row for the same actions. The **?** next to the heading explains Library and Private windows. **Open Library…** opens the Library.
- **History** (toolbar button or **Ctrl+H**): search, then the list by day; each entry shows the site and time, with a bin button to delete it. **Clear history…** in the box header deletes the last hour, 24 hours, 7 days or all time, after you confirm. The same clearing is in **Settings** > **Security** > **Browser**.
- **Browser settings…** (in the **⋯** menu): homepage, what opens first, search engine, bookmarks bar, popups and media extraction, one field under the other. The explanations sit behind the **i** buttons. Privacy and lock settings are in **Settings** > **Security** > **Browser**; the box has a **Security settings…** button.

![Downloads box with progress rows (title, %, thin bar, icon actions) and in-flight count, Mirage theme](images/browser-downloads-mirage.png)

![Captures box listing Library items saved from the Browser, Mirage theme](images/browser-captures-mirage.png)

![History box with entries as cards and the Clear history menu, Mirage theme](images/browser-history-mirage.png)

![Browser settings box, Mirage theme](images/browser-settings-mirage.png)

### Homepage and search settings
1. Choose **Browser settings…** from the **⋯** menu to open the settings box.
2. Under **Homepage**, enter an address in **Homepage address** and click **Save**, or click **Use…** and pick **Use current page**, **Use Google**, or **Use blank page**. **Tools** > **Browser** > **Browser home page** (also in **Ctrl+K**) opens the homepage in the current tab.
3. Under **When the Browser opens**, choose **Open the homepage**, **Open a blank tab**, or **Restore the previous tabs**.
4. Under **Search engine**, select Google, Bing, DuckDuckGo, Brave Search, or Custom. For a custom search, enter an HTTPS template with `%s` where the query goes and click **Use custom search**.

### Manage bookmarks and the bookmarks bar
1. Click the star at the end of the address field to bookmark the current page. The star turns yellow and filled.
2. Click **Bookmarks** in the toolbar to search bookmarks, organize folders, or edit entries.
3. Right-click any bookmark in the box to choose **Show on bookmarks bar** or **Move to bookmarks list only**. Bookmarks on the bar say "On the bar" under their title.
4. The bookmarks bar appears directly beneath the address bar whenever you have at least one bookmark (unless you hid it). Show or hide it with **Ctrl+Shift+B**, **Show/Hide bookmarks bar** in the **⋯** menu, or the checkbox in **Browser settings**.

![Bookmarks box: the list first, edit and delete buttons on each card, Mirage theme](images/browser-bookmarks-mirage.png) Bookmarks kept in the list only appear under the bar's **All bookmarks** menu.
5. Drag bookmark chips horizontally to reorder them on the bar. Excess bookmarks collapse behind the overflow menu (**»**). Right-click any bar bookmark for **Open**, **Open in new tab**, **Edit…**, **Move to bookmarks list only**, or **Delete**.

### Popup blocking
1. The Browser blocks unauthorized popups automatically unless opened within 1.2 seconds of a mouse click or key press.
2. When a popup is blocked, a status bar appears listing the address with buttons for **Allow once**, **Always allow <site>**, and **Dismiss**.
3. Allowed popups open as new tabs within the current session. Manage site exceptions under **Settings** > **Popups**.

### Several Browser windows
1. Open a new window by clicking **+ window** in the tab strip, pressing **Ctrl+N** while focused in the Browser, or selecting **Tools** > **Browser** > **New Browser window**.
2. Up to 8 Browser windows can be open at once, with up to 12 tabs per window and 40 tabs total across all windows. All windows share cookies, bookmarks, and preferences.
3. To open a Private window, press **Ctrl+Shift+N** or choose **New private window** from the **Windows** menu. Private windows operate in an isolated in-memory session that keeps no history and wipes site data when closed. The Private window shows a **Private** badge beside the address bar.

![Private Browser window with the Private badge, Mirage theme](images/private-window-mirage.png)

![Private Browser window with the Private badge, Light theme](images/private-window-light.png)
4. Drag a tab out of the tab strip into empty space to tear it off into a new window, or drop a tab onto another window's tab strip to transfer it.
5. Right-click a tab for **Move to new window**, **Move to window**, or **Close tab**. To consolidate windows, choose **Windows** > **Merge all windows into this one**.

### Browser right-click menu
1. Right-click any link to open it in a new tab or window, copy the address, set it as your homepage, bookmark it, or choose **Download linked file**.
2. Right-click an image, video, or audio element to **Open media in new tab**, **Download media**, **Download to Library…**, **Send to project…**, **Extract & Convert…**, or **Copy media address**.
3. Right-click an empty area of the page to navigate back/forward, reload, move the tab to a new window, or bookmark the page.

### Browser lock
1. If an app lock (PIN or password) is configured in Security, click **Lock Browser** in the Browser toolbar (a page with a padlock; wide windows also show the words) to lock browsing immediately. This locks only the Browser. The **Lock** button at the top right of the window locks the whole app.
2. Locking immediately closes all active web pages, terminates background audio and network scripts, closes all secondary Browser windows, and hides open URLs, history, and bookmarks.
3. While locked, opening the Browser shows the unlock card and nothing else: the PIN pad for PIN profiles (type your PIN and press the tick or Enter), or a password field. Each try counts as one attempt against the app lock. Tabs and extra windows reload their previous addresses after unlocking, and a page you asked for while locked opens then.
4. Browser privacy and lock settings are in **Settings** > **Security** > **Browser**: **Browser starts locked**, sign-ins kept between runs, browsing history and its retention, saved passwords, and clearing data. These can't be changed while the Browser is locked.

![Settings > Security > Browser tab, Mirage theme](images/browser-security-mirage.png)

![Locked Browser showing the unlock card with the PIN pad, Mirage theme](images/browser-locked-mirage.png)

![Locked Browser, Light theme](images/browser-locked-light.png)

## Shortcuts

- **Ctrl+N**: Open a new Browser window (when the Browser has focus; registered as **New Browser window** under Tools > Browser).
- **Ctrl+Shift+N**: Open a new private window (registered as **New private window** under File).
- **Ctrl+H**: Open or close the History box (registered as **Browser history** under Tools).
- **Ctrl+Shift+B**: Show or hide the bookmarks bar.
- **Ctrl+K**, then **Media on this page**, **Save to Library**, **Send to project**, **Browser downloads**, **Browser captures** or **Browser home page**: open the Media (with Library on for Save to Library / Send to project), Downloads or Captures box, or go to the homepage.
- The **Private Browsing** toolbar button (an eye with a line through it) opens a private window, like **Ctrl+Shift+N**.
- **Enter**: Navigate to the typed address or search query in the address bar.
- Standard clipboard shortcuts (**Ctrl+C**, **Ctrl+V**, **Ctrl+A**) function in address inputs and editable page fields.

## Limits and troubleshooting

### Limits and deferred items
- **Isolation boundaries**: Web pages cannot access local files, project contents, internal media protocols (`media://`), or Node.js APIs. Addresses with embedded user credentials (`user:password@`) are blocked.
- **Site permissions**: All website permission requests (such as camera, microphone, geolocation, and notifications) are refused automatically. Per-site permission prompts and granular permission grants are not available.
- **History viewer**: Browsing history is stored with configurable retention (7, 30, 90, 365 days, or until cleared) and can be searched, deleted per entry, or cleared by time range in the sidebar. A dedicated full-page history viewer is not available.
- **Authentication**: HTTP basic and digest authentication modal prompts are not supported. Popup-based sign-in flows (such as OAuth dialogs expecting direct opener communication) do not communicate back to the originating tab because popups open as new tabs; use **Open externally** to authenticate such services in your system browser.
- **Developer tools and inspection**: In-page developer tools and "Inspect element" context menu items are disabled.
- **Page zoom and page search**: In-page text search (find on page) and dedicated page zoom controls are not available.
- **Tab reordering**: Dragging tabs to rearrange their order within the same tab strip is not supported; dragging a tab only tears it off into a new window or moves it to another window.

### Troubleshooting
- **Page fails to load or shows an error**: Verify your internet connection and address spelling. Click **Try again** to reload the page. If the destination rejects embedded browsing or requires external authentication hardware/passkeys, click **Open in external browser**.
- **Popups do not appear**: Popups opened without a recent user click or key press are blocked. Check the blocked popup banner below the toolbar and click **Allow once** or **Always allow <site>**.
- **Audio continues after switching workspaces**: Navigating away from the Browser tab leaves web pages running in memory. Click **Lock Browser** in the toolbar to destroy page views and stop audio playback instantly.
- **Window or tab limits reached**: If the app refuses a new tab or window, you have reached the capacity limit (8 windows, 12 tabs per window, or 40 total tabs). Close unneeded tabs or extra windows before opening more.
- **Bookmarks bar is hidden**: The bar shows when you have at least one bookmark. If you hid it, press **Ctrl+Shift+B** or choose **Show bookmarks bar** in the **⋯** menu.
- **A media item has no picture**: Some items can't be previewed (streamed or protected video, audio, files the site refuses). They show an icon for their kind; hover it for the reason. You can still download them.
- **Access lock vs encryption**: Browser lock prevents unauthorized viewing while the app remains open. Saved sign-in cookies and site data are stored in your profile's data folder and are not encrypted by the Browser lock; use your operating system user account protections and app lock policies to secure device storage.

## Interface levels and evidence

Quick, Standard, and Pro interface levels do not alter the Browser workspace controls. The same toolbar, panels, right-click actions, and window limits apply across all modes.

Screenshots: real app harness shots at 1440x900 (planning/app/checks/fix-browser-boxes-shot.mjs; the same check also shoots 1366x768), 2026-11-08, refreshed for the side-box layout (3451yi1a).
