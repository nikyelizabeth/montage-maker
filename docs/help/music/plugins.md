# Plug-ins (VST3)

Music Studio can **find and list** your VST3 plug-ins. It does **not yet load them into tracks**: inserting a VST3 instrument or effect, its editor window and project recall are later work (DAW-E3/E4). Built-in Music Studio processors (EQ, Comp and the other insert chips in the mixer) are separate and work as before.

## Use it

1. In Music or Music Video Studio, open **Tools › Plugins…** (or search "Plugins" with Ctrl K).
2. Press **Scan**. Montage Mirage reads the standard VST3 folders (`C:\Program Files\Common Files\VST3` and your own `AppData\Local\Programs\Common\VST3`) plus any folders you added.
3. The list shows each plug-in's name, vendor, type (Instrument or Effect) and status: **Found** (scanned and listed; not usable in tracks yet) or **Quarantined**. With many plug-ins only the list scrolls; search, the filters, the folder list and Close stay in view. Type in the search box to filter by name, vendor or file; use **All / Instruments / Effects / Quarantined** to narrow the list.
4. **Add folder…** picks another plug-in folder on a local drive. **Remove** takes it off the list; its plug-ins disappear at the next scan. The standard folders are marked **Standard** (point at it for the full name).

Scanning only happens when you press Scan: never when the app starts, never in Video Studio. Files that did not change since the last scan are not read again, so later scans are quick.

## Quarantine

Each plug-in file is opened in a **separate, short-lived scanner program**, one file at a time (two at once at most). If a plug-in crashes the scanner, does not answer within 30 seconds, returns an invalid description or contains no plug-in, that file is **quarantined**: it stays in the list with a **Quarantined** badge and the reason (technical detail, such as an exit code, in small text below), and it is not read again. The app and the rest of the scan carry on.

- **Try again** on a quarantined row makes the next scan read that file again (screen readers hear "Try again:" plus the file name). If it still fails, it goes straight back into quarantine.
- Updating a quarantined plug-in (a new file size or date) also lets the next scan try it again.

![Plugins dialog with two quarantined test files and their reasons](images/plugins-quarantine.png)

The picture comes from a test run: the folder shown (`C:\Users\Public\Documents\MM Test VST3`) is a test folder standing in for the standard folders, not the real standard VST3 folder on your computer.

## Scan as Trusted

Some plug-ins cannot be read inside the sandbox (copy protection, licence helpers, or the current sandbox limit). They are quarantined with **"could not be read inside the plugin sandbox"** or **"took too long"**, and only those rows offer **Scan as Trusted…**.

1. Press **Scan as Trusted…** on the row.
2. Read the question. It names the plug-in file and the start of its SHA-256 fingerprint, the vendor the plug-in **claims** (or that it names none), and says what Trusted means: the plug-in runs **outside the sandbox for up to 30 seconds and can read your files and use the network**. Montage Mirage cannot see other windows or profiles that are unlocked.
3. **Scan as Trusted** reads that one file once; **Cancel** changes nothing.

![Scan as Trusted question for a quarantined test plug-in](images/plugins-trusted-scan.png)

- Only do this for plug-ins from vendors you trust. The scan still runs in its own short-lived program (one process, at most 1 GB of memory, no clipboard or other windows, no Montage Mirage keys or settings) and is stopped after 30 seconds.
- **Not available** while this profile has encryption on, while any protected Library folder or project is unlocked, in a guest session, or while a scan runs. Lock them (or use a profile without protection) first.
- A plug-in found this way shows **Found · Trusted scan**. It only means the plug-in was listed; it does not make it Trusted for use in tracks.
- If the file changes (an update), the next scan reads it **inside the sandbox** again; choose Scan as Trusted again if it still needs it.
- When Montage Mirage's scanner itself is updated, plug-ins quarantined with "could not be read inside the plugin sandbox" are read once more automatically at the next scan, in the sandbox.

## Shortcuts

None of its own. **Tools › Plugins…** and Ctrl K reach it; **Stop** cancels a running scan.

## Limits and troubleshooting

- "Listed" does **not** mean the plug-in runs. Hosting comes in a later release; until then nothing in a project uses a VST3 plug-in.
- The scanner runs **inside the plug-in sandbox**: it reads a temporary copy of the plug-in (kept in Montage Mirage's own data folder and deleted after each file), cannot open your other files, cannot use the network or start other programs, and gets no Montage Mirage keys, passwords or project paths.
- Plug-ins larger than 512 MB, or plug-in folders that contain links, are not scanned ("too large to scan" / "contains links").
- Many plug-ins cannot yet be read inside the sandbox. They show as quarantined with "could not be read inside the plugin sandbox" (or "took too long"); see [Scan as Trusted](#scan-as-trusted) for plug-ins you trust.
- Folders on network shares, whole drives, and folders inside Montage Mirage data, the Library or a project are refused.
- The plug-in list is stored per profile. On a profile with encryption on it is stored encrypted; while the profile is locked nothing is read or shown.
- If the saved list cannot be read (for example a damaged file), it starts empty with a notice; press Scan to fill it again.
- Some plug-ins only report their channel layout when loaded; those show no layout detail yet.
- Do not install a Steinberg licence or SDK for Mirage: the app does not ask you to. ASIO device drivers are a separate topic ([audio devices](devices.md)).
- VST is a registered trademark of Steinberg Media Technologies GmbH. The VST 3 SDK licence (MIT) is listed in About › Licences and third-party software; see also [VST3 notices](../../legal/VST3-NOTICES.md).

## Interface levels

Quick / Standard / Pro show the same Plugins dialog; it is an Advanced-tier command (Tools menu and Ctrl K), hidden while Music Studio is off in this build.
