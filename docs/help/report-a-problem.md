# Report a problem
Build a small diagnostics report on your own computer, look at everything in it, and save it as a .zip. Nothing is sent anywhere. You decide whether to share the file.

## Use it
1. Choose **Help > Report a problem…**. After an unexpected exit, the calm notice on the next start offers the same review and save steps.
2. Select **Review diagnostics report**. The list shows every file that will be in the zip (app and system versions, hardware summary, recent logs). Open any entry to read its text.
3. Select **Save diagnostics report…** and pick where to save it. Attach that file if you contact support.

## What is left out
- No media, file contents, project text, stream keys, API keys or tokens. Logs are redacted before they are written and again before they are shown.
- Protected profile, user, account and vault identifiers are not logged.
- Raw crash dumps are not included for protected profiles. The audio service writes a short text record instead (error code, module name and offset, process and thread ids).
- Private Browsing writes nothing that identifies visited pages or media.

## Shortcuts
None. The command is in the Help menu and in command search.

## Limits and troubleshooting
- If "The report could not be prepared" or "could not be saved" appears, choose another folder and try again. Your projects and recordings are not touched.
- There is no upload button. A send option, if added, would be a separate owner decision.
- Main-process and renderer crashes are logged locally. A native crash dump of the main process is only collected for non-protected profiles.

## Interface levels
The command and dialog are the same in every mode. No data is hidden by a level.

## Evidence
Release 1.6.7 (PQ-1), unit tests: diagnosticsLog, diagnosticsBundle, diagnosticsSafety, crashNotice, crashSetup. Real app run (isolated data, test hooks): a forced renderer crash and a forced main-process crash each left a local log line and a crash dump in the app data folder; nothing was sent anywhere. The dialog below was captured from the real app (the review list and save step are covered by unit tests).

![Report a problem dialog](images/report-a-problem.png)
