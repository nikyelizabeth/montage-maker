# Alternates on a clip

Keep other shots (or takes) stacked on one clip and switch between them without changing the clip's place, length, effects or transitions.

## Add and switch

1. Select one or more clips in the timeline.
2. In the Properties panel open **Alternates**, choose a media item and press **Add alternate**. The clip keeps showing its current choice.
3. Press **Alt+]** (next) or **Alt+[** (previous) to cycle. This works while the preview plays. A clip with alternates shows a small `3▤` chip at its left end (how many choices it holds) and stacked edges near its right end. Both are drawn over the clip's thumbnails; on short rows only the edges show.
4. When you are happy, press **Pick final** (Edit > Timeline > Pick final alternate). The shown choice stays and the others are dropped.

Every step is one undo step, including Pick final, which brings the stack back when undone.

## Good to know

- A clip holds up to 12 alternates.
- Cycling never loses a choice; the one you left moves to the other end of the stack.
- Projects that use alternates open in older versions but those versions will not save over them, so nothing is dropped silently.
- All the commands are in Command Search (Ctrl K) as "Next alternate", "Previous alternate" and "Pick final alternate".
- A music piece on the timeline's music row can also hold alternate takes. Select the piece (with no clip selected) and press **Alt+]** or **Alt+[**, or use "Next music alternate" / "Previous music alternate" in Command Search. Each switch is one undo step.
- To group Library takes by name and confirm one choice, see [Take stacks](take-stacks.md) (same underlying stack; different inspector tools).
