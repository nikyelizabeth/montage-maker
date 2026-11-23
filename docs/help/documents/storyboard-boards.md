# Storyboard boards

A **storyboard board** is an ordered strip of shot cards inside Documents. It lives in the project’s documents block (encrypted when the project is protected). It is not the timeline Storyboard view on the montage.

The brainstorm **mind map** board is unchanged: use **New mind map** for free nodes and links. Use **New storyboard** for an ordered shot list.

![Storyboard strip with linked shots](images/ca-boards-linked.png)

## Create a storyboard

1. Open **Documents** (View › Documents, the page pill, or Ctrl K → **Documents**).
2. Choose **New storyboard** (header or empty state).
3. The strip editor opens. Older boards without a layout still open as brainstorm mind maps.

## Edit shots

1. Type a **Shot title** and choose **Add shot**.
2. Select a card, then **Move earlier** / **Move later** to reorder (button moves only; drag-to-reorder is not built yet).
3. **Link** / **Unlink** connects the selected shot to the next one (arrow in the strip).
4. Rename the selected shot in **Selected shot**, then apply. **Remove** deletes the selected card.
5. Every change is one undo step through the project history.

![Storyboard strip in Mirage](images/ca-boards-strip.png)

## Brainstorm boards

**New mind map** still opens the free-form mind-map editor (add node, link next, X/Y position). See [Script, mind maps and math](script-mind-math.md).

![Brainstorm mind map still available](images/ca-boards-brainstorm.png)

## Limits

- Cards are text shots; sealed thumbnails and asset picking on cards are not in this cut.
- Script-to-rough-cut from a board to the timeline is **not yet** available — do not expect a board to build the montage.
- The document list may still label a storyboard as a mind-map kind; the layout field is what picks the strip editor.
- No separate Ctrl K command for “New storyboard” yet (button only).

## Related

- [Documents workspace](workspace.md)
- [Script, mind maps and math](script-mind-math.md)
- Tutorial: [Plan shots on a storyboard board](../tutorials/storyboard-boards.md)
