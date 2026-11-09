# Browser workspace

The Browser workspace provides an isolated web browser inside Montage Maker for researching assets, previewing web content, and collecting media. Web pages run in a sandboxed session separated from the application, keeping your projects and system files safe.

## Use it

### Open the Browser and navigate
1. Switch to the Browser workspace by clicking **Browser** in the top navigation bar, or choose **Tools** > **Browser**.
2. Type a website address or search term into the address bar and press **Enter**. Bare domain names automatically load over HTTPS; search terms open your chosen search engine.
3. Use the navigation buttons in the toolbar: **Back** (◀), **Forward** (▶), **Reload** / **Stop** (⟳ / ✕), and **Home** (house icon, opens your Browser homepage).
4. If a website requires passkeys or blocks embedded browsers, choose **Open externally** from the **⋯** menu to open the current page in your operating system's default browser.

![Browser with the bookmarks bar and the Media box listing the pictures on the page, Mirage theme](images/browser-media-mirage.png)

### Media on this page
1. Click **Media** in the toolbar. The number on the button is how many video, audio and image items were found on the page.
2. The Media box lists each item with a preview. When a preview can't be made (for example a streamed video), the item shows an icon for its kind; hover it to see why ("No preview: …"). An item never shows an empty box.
3. Click **Download** or **Open** on an item, or select several and use **Download selected** or **Extract & Convert selected**. Click **Media** again or the **×** to close the box.

### Bookmarks, History and Browser settings boxes
Bookmarks, History, Media and Browser settings each open in their own box on the right, with their own close button:
- **Bookmarks** (toolbar button): search, folders, edit and delete.
- **History** (toolbar button or **Ctrl+H**): search, delete entries, clear by time range.
- **Browser settings…** (in the **⋯** menu): homepage, search engine, what opens first, bookmarks bar, popups and media extraction. Privacy and lock settings are in **Settings** > **Security** > **Browser**; the box has a **Security settings…** link.

![Browser settings box, Mirage theme](images/browser-settings-mirage.png)

### Homepage and search settings
1. Choose **Browser settings…** from the **⋯** menu to open the settings box.
2. Under **Homepage**, enter an address and click **Save homepage**, or use **Use current page**, **Use Google**, or **Use blank page**.
3. Under **Search engine**, select Google, Bing, DuckDuckGo, Brave Search, or Custom. For a custom search, enter an HTTPS template with `%s` where the query goes and click **Use custom search**.
4. Under **When the Browser opens**, choose **Open the homepage**, **Open a blank tab**, or **Restore the previous tabs**.

### Manage bookmarks and the bookmarks bar
1. Click the star icon (**☆**) in the toolbar to bookmark the current page. The star turns filled (**★**).
2. Click **Bookmarks** in the toolbar to search bookmarks, organize folders, or edit entries.
3. Right-click any bookmark in the panel to choose **Show on bookmarks bar** or **Move to bookmarks list only**.
4. The bookmarks bar appears directly beneath the address bar whenever you have at least one bookmark (unless you hid it). Show or hide it with **Ctrl+Shift+B**, **Show/Hide bookmarks bar** in the **⋯** menu, or the checkbox in the Bookmarks box. Bookmarks kept in the list only appear under the bar's **All bookmarks** menu.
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
2. Right-click an image, video, or audio element to **Open media in new tab**, **Download media**, **Download to Library…**, **Extract & Convert…**, or **Copy media address**.
3. Right-click an empty area of the page to navigate back/forward, reload, move the tab to a new window, or bookmark the page.

### Browser lock
1. If an app lock (PIN or password) is configured in Security, click the padlock (**Lock Browser**) in the toolbar to lock browsing immediately.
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

Screenshots: real app harness shots at 1440x900 (planning/app/checks/fix-browser-boxes-shot.mjs), 2026-11-08.
