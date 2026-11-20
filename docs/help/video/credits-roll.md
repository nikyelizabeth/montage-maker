# Credits roll and crawl

A **Credits** generator is a built-in timeline clip with **no media file**. It scrolls title, role/name and name rows as a vertical **roll** or a horizontal **crawl**. Place it from Library › **Generators** → **Credits roll**, Media › **Insert credits roll**, or Ctrl K (*Insert credits roll*).

## Use it

1. Insert a credits clip at the playhead (default length 12 s).
2. Select the clip. In the inspector, edit rows (title, role/name, name, spacer), or open **Paste from text…**.
3. Choose **Roll (vertical)** or **Crawl (horizontal)**.
4. Timing: **Fit to duration** finishes the scroll over the clip length; **Speed** advances at a fixed pixel rate and holds at the end.
5. Optional: background colour, fade edges, and role/name columns.

Paste rules: blank line = spacer; `Role` then Tab then `Name`, or `Role — Name`, = credit; `TITLE: …` or a short ALL CAPS line = title; other lines = name.

## Preview and export

The scroll position is a **deterministic function of the frame index** at the project frame rate (same math as scrolling titles). Preview and export share that offset, so the roll matches frame for frame. Credits use soft fade edges on the picture; they are silent.

## Older builds

Projects that use credits stamp `requires: core-edit-credits` (and `core-edit-generators`). Older builds open the file but refuse to save over it.

## Screenshots

Credits roll on the Video timeline (Mirage, Light, High contrast).

![Credits roll — Mirage](images/ce-credits-mirage-1366x768.png)

![Credits roll — Light](images/ce-credits-light-1366x768.png)

![Credits roll — High contrast](images/ce-credits-hc-1366x768.png)

## Limits

- Built on the existing title text path (no new layout engine). Very long pastes are capped at 500 rows.
- Sub-pixel positioning is used for generator frames so rolls look smooth; whole-pixel offsets match the title scroll formula for tests.
- Scrolling **Text** panels (Still / Up / Left) remain available separately for freeform scripts.
