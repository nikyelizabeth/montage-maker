# Sleep, hibernation and drive encryption

Open **Edit → Preferences → Privacy & security → Overview**.

## What happens when the PC sleeps

When Windows is about to sleep or hibernate, the app erases its encryption keys from memory first, then locks the app and pauses playback. After waking up, unlock again as usual. Your files stay encrypted on disk the whole time.

Locking the Windows screen (Win+L) does not sleep the PC, so it only locks the app; folders follow your "lock folders when the computer sleeps" choice.

## Windows drive encryption

The Overview shows **Windows drive encryption** as on, off or unknown, with an **Open Windows setting** button. This is read-only: Montage Mirage never changes BitLocker, device encryption or hibernation.

![The Windows drive encryption row in Privacy & security → Overview](images/drive-encryption-row.png)

Why it matters: Windows may copy memory to a hibernation file and to the pagefile on your drive. Only drive encryption protects those files, so turn it on if your PC is portable or shared. "Unknown" means Windows did not answer without administrator rights; check the Windows setting yourself.

The key wipe narrows the window but is not a guarantee. See `docs/SECURITY.md`.
