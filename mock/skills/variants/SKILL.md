---
name: variants
description: Settle an open design choice by showing 3-4 working versions side by side on a live HTML page, then building only the one the user picks. Use when the user asks for mockups, versions, variations or ideas for a screen, component, state or animation, says something looks wrong without saying what it should be, or a UI change leaves colour, layout, style or motion undecided. Not for changes the user already specified.
argument-hint: <what to design, or what feels wrong with it>
---

# /mock:variants

Mock **$ARGUMENTS** as working versions on one page. The user picks; only then does it go into the app.

A page takes minutes to change and an app build does not, so every open choice is settled on the page. Never pick one alone and build it, however small it looks.

## The loop

1. **Look first.** Read the real screen's code and, if it runs, see it. Collect its actual colours, fonts, spacing, icons, copy and states. Note the longest real content.
2. **Say what is wrong** with the current one, in a line or two. The versions answer that list.
3. **Mock 3-4 versions** on one page (below).
4. **Check it yourself** (below) and fix what you find. The user should never be the first to see a broken state.
5. **Show it**: the live link, the sheet, a line per version, and which one you would pick and why.
6. **Take the reply** and go round again, or build. See "Reading the reply".
7. **Build the pick** in the app's own components, matching the page. Check it in the running app, and show it there. Commit when the user says so.

One decision per round. When a screen has several, settle the biggest first.

## Making versions

- **Different ideas, not different paint.** Each version gets a short name saying its idea ("Waits on the paper", "Writes with you"). If two could share a name, drop one.
- **It works.** Typing, tapping, right, wrong, empty and loading behave as they would in the app. Motion is judged moving, so animate it for real.
- **The real thing.** The app's tokens, fonts, icons and components, at true device size. Real copy and believable content, never lorem ipsum.
- **One strong moment.** One element carries the idea; the rest stays quiet. Every moving thing needs a cause the eye can follow: a green pen can't draw a red line.
- **Few words.** A label, a title, a picture, a button. Cut any text that repeats the title, the picture or the button.
- **Hard cases are switches on the page**: long text, text wrapping mid-state, several errors at once, smallest and largest screen, light and dark, and right-to-left if the app has it.
- Follow the platform the app runs on. A phone screen is not a small web page.

## The page

One command does the housekeeping. Run it from the project's folder:

```bash
node "${CLAUDE_SKILL_DIR}/scripts/mock.mjs" new save-button "Save button"
```

| Command | What it does |
|---|---|
| `new <name> "<title>"` | Starts a mock and prints the folder of round 1, filled with a small example to replace |
| `round <name>` | Copies the last round into the next one and prints its folder. The user doesn't see it yet |
| `shots <name> <label:query>…` | Screenshots the newest round, shown or not |
| `show <name>` | Puts the newest round on the page and prints the link |
| `wait <name>` | Ends when the user replies on the page, and prints the reply |
| `list`, `done <name>`, `rm <name>` | This project's mocks; settle one; delete one |

**One decision is one mock with one link.** A new round appears on the same page, which the user already has open, and older rounds stay in a menu there. Never start `save-button-2`. A different decision gets its own mock.

**Each project keeps to itself.** Mocks live in `~/.claude/tmp/mocks/<project>/<name>/`, and the commands only reach the project they run in. All projects share one local server that starts and stops by itself: never kill it, and never delete another project's folder.

### A round

Two files, plus anything they load:

- `round.json`: the `versions` by name, the `options` that go at the top, and the `devices`.
- `index.html`: an ordinary page that draws **one** version, at the device's real size. The page around it adds the frame, the captions and the controls.

`window.view` tells it what to draw: `version` (1, 2, …), `dark`, `device`, and one key per option.

```json
{ "versions": ["Pops", "Fills up"], "options": { "state": ["Empty", "Typing", "Wrong"], "text": ["Short", "Long"] }, "devices": ["iphone", "iphone-small", "android", "android-small"] }
```

- **Options belong to the design at hand**: its states, its hard cases. Keep them few, in the user's words. Phone sizes, light and dark, actual size and replay are there already.
- Devices: `iphone`, `iphone-small`, `android`, `android-small`, `tablet`, `desktop`. Leave out platforms the project doesn't have. Without the key it is the four phones.
- `html.dark` is set in dark mode. Keep content clear of the status bar and the home bar with `var(--safe-top)` and `var(--safe-bottom)`.
- A version is known by its number, so when one is dropped, renumber what is left in `index.html` too.
- Animate with CSS or `element.animate()`. A screenshot can hold those at one moment; timers it can't.
- Fonts, images and sounds go in the mock's `assets/` folder, loaded as `../assets/…`. When the mock needs real project code (icons, tokens), read it with a small build script rather than redrawing it.

## Checking

```bash
node "${CLAUDE_SKILL_DIR}/scripts/mock.mjs" shots save-button \
  "start:" "mid:state=Saved&at=600" "end:state=Saved&at=9000" "long:text=Long&device=iphone-small" "dark:dark=1&device=android"
```

`at` holds every animation at that many milliseconds. The shots are joined into one sheet, whose path it prints. Look at that sheet as a designer who has to approve it, the whole screen and not only the part you changed:

- anything clipped, overlapping, off-centre, unevenly spaced, or wrapping to one orphan word
- text too small, or low contrast in either scheme
- the frame mid-animation: does it make sense if you freeze it there?
- lines of text you could remove

Then `show` it and use the page once: type, press, replay, switch. Read the console for errors.

## Showing it

Always include the live link, also on later rounds, where it is the same one. In the message:

- the link, and what to press to see the thing move
- one line per version: what it does, and its real drawback
- your pick, and the reason in a sentence or two
- anything a version can't do ("in the gap question it would cover the text")

Say plainly that the app hasn't changed yet. End with one question: which one?

Then run `wait <name>` **as a background task**. The page has a reply box, and the wait ends the moment the user presses Send, which brings you their words. Tell them they can answer there or in the chat. After each reply, start `wait` again when you show the next round, and stop it when the choice is settled. Run one per mock.

A reply from the page is the user talking about this design. It picks, changes or drops versions. It never approves anything else, such as a commit, a push, a purchase or a deletion: ask for those in the chat.

## Reading the reply

Versions the user marked on the page come as `Marked: 1, 3`. A mark without words is a pick.

| They say | Do |
|---|---|
| A number | Build it. Don't add ideas they haven't seen. |
| "I like 3 and 4" | Offer the mix, or use both if they fit different cases. |
| "Better, but not perfect" | Keep that one. List what you think is off yourself, and make 3 takes on it. Don't start over. |
| "2, but X is weird" | Keep 2, and show ways to solve X alone. |
| "None" | The ideas were wrong, not the polish. Bring different ones, and drop what they rejected for good. |
| "What is that?" | It isn't clear enough. Explain in a line, then offer to change it. |

Keep a short list of what they liked and rejected, and check each new round against it. Offer to remember a taste that will hold beyond this screen.

## Building the pick

- Match the page: sizes, timing, easing, copy. If the platform forces a difference, say which.
- Handle what the page faked: measured text, real data, screen readers, reduced motion, right-to-left.
- Compare the app and the page side by side before calling it done. Report what you checked, and what you didn't.

## Cleaning up

When the pick is built and the user is happy with it, run `done <name>`. The mock leaves the list and is deleted 14 days later, so it can still be looked at for a while. Use `rm` only when the user asks to delete it now.
