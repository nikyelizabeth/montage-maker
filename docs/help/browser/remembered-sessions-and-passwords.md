# Remembered sign-ins and saved passwords

The Browser can stay signed in to websites between visits, and it can offer to save a password you type on a sign-in page. Saved passwords are filled into the page only when you click them, and they are kept on this computer, sealed with your Windows account and, when you have set one, your app lock.

Staying signed in and saving a password are two separate settings. Turning one on does not turn on the other.

> **Shared computers:** Do not save passwords on a computer other people can use. Anyone who can use your Windows account while the app is unlocked can open the Browser and use saved passwords. Lock the app when you step away, and delete saved passwords you no longer need.

## Use it

### Stay signed in to websites
1. Click **Settings** in the Browser toolbar.
2. Under **History and sign-ins**, leave **Stay signed in to websites (keep cookies and site data)** ticked. It is on by default.
3. To see which websites remember you, click **Show websites that remember me**. Click **Sign out of this site** next to a website to remove its sign-in. Clearing cookies and site data under **Clear** usually signs you out of websites.

With the box unticked, the Browser uses a temporary session that is wiped when you close the app. Open tabs reload when you change this setting.

### Save a password
1. Sign in to a website in the Browser as you normally would.
2. A bar above the page asks **Save password for <site> (<user name>)?** Choose one of:
   - **Save** (or **Update**, if a password is already saved for that user name on that site).
   - **Never for this site**, so the Browser stops offering to save on that site.
   - **Not now**, to dismiss the question for this sign-in.
3. The Browser only asks on secure (https) sites, and on this computer's own addresses (localhost).

To turn offers off completely, untick **Offer to save passwords when I sign in to a website** under **Settings** > **Saved passwords**.

### Fill a saved password
1. Open the website's sign-in page.
2. A bar above the page shows **Saved password for <site>** with a **Fill <user name>** button for each saved user name on that exact website.
3. Click **Fill <user name>**. The user name and password are typed into the sign-in form. Nothing is filled until you click.

Saved passwords are offered only on the exact website they were saved for. They are not filled into other websites, into frames embedded inside a page, or while a page is still loading.

### Manage saved passwords
1. Click **Settings** in the Browser toolbar and scroll to **Saved passwords**.
2. The list shows each website and user name. The password itself is hidden.
3. To see or copy a password, use the **PIN or password (to reveal or copy)** box if your app has a lock, then:
   - **Reveal** shows the password on the screen for 10 seconds.
   - **Copy password** copies it to the clipboard. Montage Maker clears the clipboard 30 seconds later, if it still holds that password.
4. Use **Edit** to change the user name or to type a new password. Leave the new password box empty to keep the current one.
5. Use **Delete** to remove one saved password. Use **Delete all saved passwords** to remove them all; it needs a second click to confirm.
6. Under **Never offered for**, press **Remove** to allow offers again for a site.

Without an app lock, **Reveal** and **Copy password** need only a click, and the Browser shows a note telling you so.

Each successful Reveal or Copy is added to the **Activity** tab of **Security** as "Saved Browser password shown or copied". The entry does not name the website or the password.

Deleting saved passwords does not clear cookies or history, and clearing cookies or history does not delete saved passwords.

### What happens when you lock
- **Lock Browser** closes all Browser pages and drops any pending "Save password?" question. Saved passwords stay on the computer and can be used again after you unlock.
- **Locking the whole app** (the app lock) makes saved passwords unavailable. You cannot save, fill, reveal or copy one until you unlock the app. The Browser shows **Unlock the app to use saved passwords.**
- When the app is locked, the saved password store cannot be read, so nothing from it appears on the page.

## Shortcuts

No keyboard shortcut is assigned to saved passwords. The buttons above can be reached with the Tab key and pressed with Enter or Space.

## Limits and troubleshooting

### Not available yet
These are not supported in this version. Do not expect them to work:
- **Two-step sign-ins** (for example, a sign-in that asks for a code from your phone after the password): the Browser does not save or fill the second step.
- **Sign-in forms inside frames** (a login form embedded in another part of a page): saving and filling work only on the top page.

### Limits that apply
- **Malware**: software running as your Windows user on this computer, while the app is unlocked, can read saved passwords, as it can with other browsers.
- **Websites**: after you fill a password, the website's own scripts can read the field, as they can with any sign-in you type yourself.
- **Windows account**: saved passwords can only be opened by the same Windows account on the same computer. Another account or another PC cannot open them.
- **Separate from the Browser lock**: the Browser lock keeps the Browser's screens hidden. The app lock is what keeps saved passwords sealed while the app is locked.

### Troubleshooting
- **No "Save password?" bar appears**: check that **Offer to save passwords when I sign in to a website** is ticked. The site must use https (or be a localhost address).
- **"Unlock the app to use saved passwords."**: unlock the app with your PIN or password, then try again.
- **"Windows data protection is not available, so passwords cannot be saved safely."**: the Browser refuses to save passwords rather than store them unprotected. Existing passwords stay untouched.
- **"The saved passwords cannot be opened with this Windows account or lock."**: the store was saved by another Windows account, or under an app lock that has since been replaced. It is kept untouched. To start again, press **Reset saved passwords**. This deletes all saved passwords and cannot be undone.
- **Fill button does nothing**: the page may still be loading, or the form is not on the exact website the password was saved for. Reload the page and try again.
- **Website still asks you to sign in after you restart**: keep **Stay signed in to websites** ticked, and check that the website does not expire its own sessions.

## Interface levels

Quick, Standard, and Pro do not change the saved passwords or sign-in settings. The same controls appear in every mode.

## Evidence

Screenshots: pending
