# Import and remove the original

When you import files into the Library by copying them (into a normal folder or a protected one), the import window has an **Originals** box with **Import and remove the original after its copy is verified**. It is off by default.

- It applies only to **copies**. "Leave them where they are" never removes anything, and nothing else in the Library is touched.
- Each file is copied, checked against the original, listed and saved in the Library first. Only then is the original read again and compared with what was checked. If it no longer matches, it stays.
- Choose **Move it to the Recycle Bin** (you can restore it) or **Delete it**.
- If the check fails, the Recycle Bin refuses or the import is cancelled, the original is kept.
- Files skipped because the same content is already in the Library are not removed.

This is a normal delete, not a secure wipe: the original may remain recoverable, especially on SSDs. Turn on BitLocker / device encryption to protect free space. See the Security notes, "Your originals".

![The Originals box in the Import window, Mirage theme](images/import-remove-original-mirage.png)

![The same box in the Light theme](images/import-remove-original-light.png)

![The same box with high contrast on](images/import-remove-original-high-contrast.png)

The box looks the same in every theme (Mirage, Studio, Hardware, Light, Gray, Pink and high contrast).
