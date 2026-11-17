# Accessibility settings

Open **Edit → Preferences** and scroll to **Accessibility**. Each profile keeps its own choices. The Preview and your exports are never changed by these settings.

## Reduce motion

**Follow Windows** (default) uses the Windows animation setting. **Always reduce** turns animations off; **Never reduce** keeps them on whatever Windows says.

## UI scale

Pick 80% to 200% to make the whole app smaller or larger. Dialogs and menus stay inside the visible window, so nothing slides under the Windows taskbar, and long dialogs scroll. Your video is not affected.

| 80% | 150% | 200% |
|---|---|---|
| ![Accessibility at 80%](images/accessibility-80.png) | ![Accessibility at 150%](images/accessibility-150.png) | ![Accessibility at 200%](images/accessibility-200.png) |

## Colour-blind-safe track colours

Turn on **Colour-blind-safe track colours** to colour tracks from the Okabe-Ito palette plus white, chosen so neighbouring tracks stay distinguishable with the common kinds of red-green colour blindness. Track names stay visible, so colour is never the only cue.

## High contrast and the counter font

**High contrast** raises text and border contrast on dark themes and on Light (black text, dark borders on white). **Plain counter font** replaces the stylised time counter font with a plain one.

## Keyboard

- **Tab** and **Shift+Tab** move through every control; the focused control has a visible outline.
- In a dialog, Tab stays inside the dialog, **Esc** closes it (except confirmations that need a choice), and focus returns to the button that opened it.
- Icon-only buttons have a name that screen readers read out, and errors on the unlock screen are announced.
- Unlocking a PIN profile: a row of dots fills as you type each digit. Type digits on the keyboard or click the keypad; **Backspace** (or ⌫) removes the last digit, **Enter** (or ✓) unlocks. Screen readers hear how many digits are entered ("2 of 4 to 8 digits entered"). Every key, "Sign in a different way" and "Switch user / Home" is a real button you can reach with Tab, with a visible focus ring; with reduced motion on, the shake is switched off. A wrong PIN shakes the dots, clears them and counts as one failed attempt.
- **Unlock automatically when the PIN is complete** (Settings › Security › Lock, under *PIN keypad*; on by default): the lock screen and the Browser unlock as soon as the last digit is typed, without pressing ✓. The dots then show how many digits your PIN has. It is one try, exactly like pressing Enter, so a wrong PIN counts once. Turn it off to unlock only with **Enter** or ✓. The ✓ key is always on the keypad. A PIN set with an older version unlocks this way after you have unlocked with it once; until then press ✓. If you set a decoy PIN with a different number of digits, the keypad always waits for ✓. Both settings on this tab (*Lock when the window is minimized* and this one) are switches that save at once; hover or Tab to a switch to see what it does.

![Settings › Security › Lock: "Lock when the window is minimized" and "Unlock automatically when the PIN is complete" switches](images/security-lock-pin-keypad.png)

![PIN keypad with auto-unlock off: all four dots filled, the ✓ key on the keypad](images/unlock-pin-auto-off.png)

![Unlock screen for a PIN profile: avatar and name, two of four dots filled, round keypad and pill buttons](images/unlock-pin-keypad.png)

## Empty screens

When there is nothing to show yet, the screen says so and offers the next step: **Recent** on Home (New project, Open), the **Library**, and **Jobs**.

![Home with no recent projects](images/empty-home-recent.png)

![Library with nothing in it](images/empty-library.png)

![Jobs with nothing yet](images/empty-jobs.png)

Screenshots are real captures from the app at 1280x800 (the three scale shots show the Preferences dialog at that window size).
