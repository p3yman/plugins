---
name: icons
description: Design an app icon in rounds - 4 or 8 drawn ideas side by side on a live HTML page, as iPhone and Android show them and at their smallest size, then takes on the pick, then the finished artwork and every iOS, Android and logo file. Codex draws the pictures, cheaply for ideas and at higher effort for the final. Use when the user wants an app icon or app logo, ideas or variations for one, or to redesign one. Not for UI icons inside an app (tab bar, buttons).
argument-hint: <the app, and what the icon should say or feel like>
---

# /mock:icons

Design an icon for **$ARGUMENTS**. Codex draws, the user picks, and only a picked icon gets finished artwork and app files.

This is `/mock:variants` for app icons. Read `${CLAUDE_SKILL_DIR}/../variants/SKILL.md` first: its loop, rounds, showing, replies and clean-up all apply here. Below is what differs.

## Before the first round

1. **Name the app** you are drawing for, in your first line. With several apps in one repo it is easy to draw a round for the wrong one.
2. **Settle the name and the letter.** An icon that carries a letter depends on what the app is called: a P for an app whose name starts with F is a wasted round. Ask if it isn't clear.
3. **Know who it is for, and why they come.** That gives better worlds than the subject does. Korean learners who come through pop music want a different icon from the craft-museum one the subject suggests.
4. **Ask for pictures they like**, if they gave none. Take the theme, colour and material from them, never the picture itself.
5. **Look at the icon it has**, its sister apps' icons and what was rejected before. A sister icon shows the level to reach, not a style to copy.
6. **Make a picture of the letter**: large, black on white, from a real font in that script, rendered with a small HTML page and Chrome so that joined scripts come out right. Save it as `letter.png` in the mock's `assets/`. Image models get letters wrong without one, above all outside Latin.

## The rounds

**Every round needs the user's go-ahead.** Running this skill is the go-ahead for the first one. After that, draw only when they pick, change or reject something, or ask for more. A question or a remark about cost, tools or anything else is not a go-ahead, and neither is agreeing with how rounds should work: answer it, and draw nothing. Never promise how many rounds it takes.

Go from wide to narrow, one step per round:

1. **Worlds**: 8 ideas, each its own object, material and light. If two could share a name, drop one.
2. **Around the pick**: when one or two work, make the next round all about them. "Only 2 works" means 4 takes on 2, or 8 when they want more.
3. **Setting**: ground, background, angle, light.
4. **Size of the main shape**, last: two or three sizes of the same picture. It nearly always wants to be bigger than it was drawn.

Users mix here too: "the scene of 1 with the letter of 6". Attach both and say what to take from each.

Three rounds without a favourite means the world is wrong, not the polish. Bring a new direction, and say what you are dropping.

## Drawing a round

```bash
node "${CLAUDE_SKILL_DIR}/../variants/scripts/mock.mjs" new app-icon "App icon" --icons
node "${CLAUDE_SKILL_DIR}/scripts/draw.mjs" app-icon        # as a background task: a minute or two
```

Write the ideas in `brief.md` in the round's folder: shared text first, then one `## Name` per idea. The names become the captions. Set `app` in `index.html` to the app's name: it stands under the icon on the home screen. The script adds the technical rules (square, full-bleed, no border or rounding), draws four ideas in one image, cuts that into `icons/1.png`, `2.png` and so on, and reports what is missing. The uncut images stay in `sheets/`. `--dry-run` prints what would be sent, `--only 2,5` draws those two again.

`![what it is and what to take from it](path)` attaches a picture: in the shared text for every idea, under a heading for that idea alone. To change an earlier icon, attach it (`../round-2/icons/6.png`), say that it is the picture to edit, what must stay, and the one thing that changes.

A good brief:

- **One object, one material, one light**, filling the square. Few, big details.
- **List the letter's strokes and where they sit**, and say: never mirror, add, drop or merge. Keep gaps open.
- **One perspective.** A tilted object with a straight letter on it looks like a mistake.
- **Contrast between the shape and its ground**, in brightness and not only in colour.
- **No reflection of a letter** below it. When small, that reads as extra strokes.
- What the user rejected, in words.

### Cost

**Usage goes into the number of images.** Model and effort hardly change it: a lower effort saves close to nothing. One image takes about 0.5% of the 5-hour limit on a Plus plan, and the user needs that limit for other work too.

- **Four ideas share one image.** Each is still over 600 px, and a phone shows an icon at 180. So make rounds of 4 or 8 ideas: 5 cost as much as 8. When a direction is clear, 4 are enough.
- **No redraws in a round.** A wrong letter costs a new image, so drop the idea, or say what is wrong and offer to draw it again.
- **Only the picked icon is drawn at full size**, one image each, with `--final`.

| Step | Codex | |
|---|---|---|
| Ideas and rounds | Sol, `low` | the script's default |
| Final artwork | Sol, `high` | `--final`; `--final --effort xhigh` when high isn't good enough or the user asks |

Use another model or effort only when the user names it (`--model`, `--effort`). The script runs four at a time at most: don't start a second one beside it. When Codex reaches its limit it stops and says so. Tell the user when it resets and wait; don't switch to another model, and don't draw the icon yourself in SVG.

## Checking

```bash
node "${CLAUDE_SKILL_DIR}/../variants/scripts/mock.mjs" shots app-icon \
  "icon:" "circle:device=icon-android" "home:device=iphone" "dark:device=android&dark=1"
```

The page shows the icon alone in either shape (`icon-iphone`, `icon-android`), and on a full home screen (`iphone`, `android`) among real apps, with a widget. The apps are shuffled each time it draws, the same way for every version, so no version gets easier neighbours. A toggle changes the background: soft (calm, the default), plain, colourful or a photo. The user can shuffle again with the button; `seed=5` holds one order for a screenshot. Judge at least two orders before calling an icon easy to find.

The other apps' icons are their makers' property, fetched from the App Store into the mock for comparison only. Never publish them, or copy them into a project.

Look at each new picture at full size, then at the sheet:

- **The letter, stroke by stroke**, against `letter.png`. A wrong letter is never shown as a finished idea: drop it, or name the fault and offer to draw it again with `--only`.
- At 40 and 29 points: still the same shape, or a blur?
- Anything important in the corners, or cut by the Android circle. A border or rounding drawn into the picture.
- On the home screen: does it stand out, and does it look like an app somebody made with care?

Then show the round as variants does. Say which one you would pick and why.

## The final artwork

When the user has picked a picture **and** its size:

1. Start a last round with `round`. Fill in `final.md`: attach the pick, and list every change the user asked for.
2. `draw.mjs app-icon --final` makes `art/master.png` (the whole icon), `art/background.png` (without the main shape) and `art/subject.png` (the shape alone, transparent). Android moves these layers separately, and the dark and tinted icons need them too.
3. **Check them against the pick at full size**: the same icon, no strokes touching, no trace of the letter in the background, the cutout in the same place.
4. Build the files, and put them on the page:

```bash
cp "${CLAUDE_SKILL_DIR}/assets/make-icons.sh" <where the project keeps scripts>
<that folder>/make-icons.sh <round>/art <output folder>
cp <output folder>/preview/*.png <round>/icons/
```

It writes iOS light, dark and tinted, Android's background, foreground and themed icon, Google Play's icon, a rounded logo, and five previews. For the page, set `versions` to `["iPhone", "iPhone, dark", "iPhone, tinted", "Android", "Android, themed"]`, `devices` to `["icon-iphone", "iphone"]`, and in `index.html` `shapes` to `{ 4: 'circle', 5: 'circle' }`.

Every design needs something of its own: a darker night, a shadow under the letter that travels with Android's front layer, slimmer strokes for the themed icon. Change the copied script, so that the files can be built again. Look at every output at full size: dark mode is where colours break.

5. Show it once more. This is the last look before it goes into the project.

## Into the project

- Keep the three pictures and the script in the project, and point its config at the files. Check the names, sizes and rules in the current docs of its framework (Expo, Xcode, Android), and replace every use of the old icon.
- Logos with the app's name beside or under the icon: set the name in the app's own font, for light and dark backgrounds. Don't let the image model write it.
- An icon in a store listing is a separate upload. Never change a store without the user's approval.
- Say what nobody has seen yet. The tinted and themed icons on the page are simulated; the real ones need a look on a home screen in the next build.
- Before `done`, copy the rounds the user may want back to a folder of their choice: a settled mock is deleted after 14 days.
