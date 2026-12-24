---
name: screenshots
description: Find the look of an app's store screenshots by showing 3-4 whole sets side by side on a live HTML page - how 5, 6, 7 or 8 screenshots look next to each other, different styles, text styles and languages, at full size and at the size search shows them. Use when the user wants ideas, styles or variations for App Store or Google Play screenshots, or to redesign them. Not for capturing the app or making the final files.
argument-hint: <the app, and what the screenshots should say or feel like>
---

# /mock:screenshots

Find the look for **$ARGUMENTS**. One version is a **whole set**, side by side as the store shows it, never a single image.

This is `/mock:variants` for sets. Read `${CLAUDE_SKILL_DIR}/../variants/SKILL.md` first: its loop, rounds, checking, showing, replies and clean-up all apply here. Below is what differs.

## Before the first round

1. **Collect the screens.** Use captures the project already has, at the store's size; ask before taking new ones. Old or unfinished screens are fine: the look can be settled first and the captures swapped later. Say which ones are stand-ins.
2. **Clean the copies**, never the originals: no developer buttons, a full status bar at 9:41, no real person's name or data in anything that will be published.
3. **Collect the app's own art**: colours, fonts, icons, patterns, characters. Read them from the code with a small build script. The set should look like the app.
4. **Look for what is decided**: approved captions, a list of shots, earlier rounds and what the user rejected in them.

## One choice per round

Settle them in this order, and skip what is already decided:

1. **Story**: how many, what each one says, in which order. The first three do the selling.
2. **Style**: ground, phone or no phone, angle, whether the art runs on from one to the next.
3. **Text**: font, size, place, how the key word stands out.
4. **Details**: pieces lifted out of the screen, characters, stickers.

Users mix: "the ground of 2 with the text of 3". Make that the next round.

## Making the sets

- **Different ideas**: another way to use the frame, not the same layout in four colours.
- **One thing per screenshot**, readable at search size. A headline of about five words, and at most one short line under it.
- **Room to breathe.** Art supports the screen; it does not cover the part that proves the headline.
- **Works at every count.** Order the story so that the first 5 stand on their own. Pairs and running art need an answer for an odd count.
- Don't promise what the app can't do. Avoid prices, awards, rankings and other platforms' names.

## The page

```bash
node "${CLAUDE_SKILL_DIR}/../variants/scripts/mock.mjs" new store-screenshots "Store screenshots" --set
```

`round.json` and `index.html` as in variants, except that `index.html` draws the whole row for one version:

- `view.frames` screenshots of `view.w` by `view.h`, `view.gap` apart. All in points, a third of an iPhone's pixels.
- `"count"` in `options` is how many to show; `"frames"` is the number it starts with.
- Devices: `store-iphone` (402 x 874), `store-ipad`, `store-play`. Start with one; add the others once the look is settled.
- **Art that runs on** is drawn once at the width of all frames without the gaps. Each frame shows its own stretch: shift it left by `i * w`. The example does this.
- **Arrows and lines between two screenshots** are drawn over the row with its gaps: shift by `i * (w + gap)`, with `Number(view.gap)`. Let them cross the gap level, or they look broken there. Use them only where one screen leads to the next.
- Good options: `count`, `text` (text styles, when that is open) and `language` (the longest one, and one in another script).
- Shrink headlines to fit by measuring them, after the fonts have loaded.

The page adds **Whole set**, **Store page** and **Search** (the first three, as small as search shows them). There is no dark mode: the images are the same in both.

## Checking

```bash
node "${CLAUDE_SKILL_DIR}/../variants/scripts/mock.mjs" shots store-screenshots \
  "set:count=7" "odd:count=5&language=German" "all:count=8&language=Japanese" "search:size=search"
```

Look at `search` first: if the first three don't say what the app is for, nothing else matters. Then look for headlines that touch the phone, half-cut words in cropped screens, art over the proof, the last frame at an odd count, and two neighbours that say the same.

## After the pick

The pick is a look, not files. If the project draws its store images from HTML, move the look into that renderer and compare the two side by side. If it has none, say so and ask before building one. Final captures, languages and sizes are that step's work, not this one's.
