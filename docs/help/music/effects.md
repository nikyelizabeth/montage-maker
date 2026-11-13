# Built-in effects: editors, presets and A/B

Every built-in effect on a mixer strip (EQ, parametric EQ, high-pass, low-pass, compressor, limiter, gate, delay, reverb, chorus, flanger, saturation, utility) has an editor. It opens under the effect in **Effects on <track>**, the dialog a strip's effect rows open (see [mixer basics](basics.md)). One editor is open at a time.

![The parametric EQ editor: response curve with six band nodes and the high-/low-pass handles, then one row per band (shape, frequency, gain, Q)](images/fx-editor-eq.png)

## Open an editor

- Click a built-in effect row on a mixer strip (for example **EQ** or **Comp**): the dialog opens with that effect's editor open.
- In the dialog, click an effect's name to open or close its editor. **+ Insert** adds an effect or a factory preset and opens its editor.
- Ctrl K **Open effect editor** (also **Edit › Mixer**) opens the editor of the effect you are editing, or else of the first built-in effect on the selected track. **Edit › Mixer** also has **Effects and sends…**, **Bypass effect**, **Save effect preset…** and **Compare A/B**.

## Change settings

- **Knobs**: drag up/down (hold Shift for fine moves), or focus a knob and press the arrow keys (Page Up/Down for bigger steps, Home/End for the lowest/highest value, Enter for the default). Frequencies and times move on a log scale, the same way their automation lane does. Double-click a knob to reset it.
- **Lists and buttons**: shapes, slopes, note values and modes are lists or segmented buttons; on/off settings are switches.
- **Dry/wet** mixes the processed sound with the original.
- Each knob gesture (one drag, one held key, one wheel run) or each pick is **one Undo step**.
- The header has **Presets ▾**, **A**/**B** and **Reset** (every setting of this effect back to its default).
- Bypass an effect with its **●** button in the effect row, or Ctrl K **Bypass effect** (one Undo step).

## The parametric EQ curve

The curve shows the EQ's response (its settled shape; there is no live spectrum).

- Drag a numbered node to change that band's frequency (left/right) and gain (up/down). Alt-drag or the wheel changes its Q (width).
- Focus a node with Tab and use the arrow keys: Left/Right = frequency, Up/Down = gain, Page Up/Page Down = Q (Shift for fine steps), Home = that band's default frequency, gain and Q.
- The triangles at the left and right edges are the high-pass and low-pass filters: drag them, or use Left/Right.
- A band's **shape** list (Off, Bell, Low shelf, High shelf, Notch) switches it on or off; the high-/low-pass **slope** list does the same for the filters.

## Presets

**Presets ▾** lists the factory presets for this effect type, then your own presets.

- Pick one to load it (one Undo step).
- **Save as preset…** asks for a name and saves the current settings to your profile (Ctrl K **Save effect preset…** does the same for the effect you are editing).
- **Import preset file…** adds a preset file to your presets.
- **Rename preset…**, **Export preset file…** and **Delete preset…** appear when you have presets of your own for this effect type. Each opens a small form under the header: pick the preset in **My preset**, then **Rename** (type the new name), **Export…** (choose where to save the file) or **Delete** (the form asks first; deleting cannot be undone). Factory presets cannot be renamed or deleted. Export is refused on a protected profile.

## Compare A/B

**A**/**B** keeps two versions of the settings while the editor is open. The first press makes **B** a copy of **A**; change B, then press again to hear A. Each switch is one Undo step ("Compare A/B"). The second version is not saved with the project: closing the editor keeps only the settings you are hearing. Ctrl K **Compare A/B** does the same for the effect you are editing.

![The compressor editor in the Light theme: transfer curve, gain-reduction meter, knobs, key input and detector buttons](images/fx-editor-compressor.png)

## Automation lanes

Right-click a knob (or focus it and press **Shift+F10** or the Menu key; the first entry then has the focus, arrows move between entries and Escape closes just the menu) for:

- **Show automation lane**: adds that parameter's lane to the track at the current value. It reads **Automation lane shown** when the lane already exists, and is not offered for mode switches (they cannot change while playing). Dry/wet has a lane too.
- **Reset to default**: that one parameter.

See [automation](automation.md) for drawing and recording moves.

## Limits

- The compressor, limiter and gate meters show no live gain reduction yet: the engine does not send that reading to the screen.
- With an editor open at 1366 x 768 the whole dialog scrolls; a fix that keeps the dialog's buttons in view is planned.
- Music Studio is behind the development `musicStudio` flag.
