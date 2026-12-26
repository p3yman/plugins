# mock

A Claude Code plugin. Settles design choices on a live HTML page before anything is built:
3-4 working versions side by side, a recommendation, your pick, then the build.

## Install

```
claude plugin marketplace add p3yman/plugins
claude plugin install mock@p3yman
```

## Skills

### `/mock:variants <what to design, or what feels wrong with it>`

Reads the real screen, says what is wrong with it, and mocks different ideas with the
project's own colours, fonts and copy. The versions work: you can type, tap and replay them.
At the top are the options that matter for that design, plus big and small iPhone and Android
(or tablet and desktop), light and dark, and actual size. Claude checks its own screenshots
first, then sends the link and its pick.

You answer in the box on the page or in the chat: a number, a mix ("3 and 4"), or what still
feels off. The next round appears on the same page. The app is only touched once you have
picked.

Claude also starts it by itself when a UI change leaves a design choice open.

### `/mock:screenshots <the app, and what the screenshots should say>`

The same loop for store screenshots. Each version is a whole set in a row, so you can see how
5, 6, 7 or 8 look next to each other, with different text styles and languages, and how the
first three look at the size search shows them. It finds the look. It doesn't capture the app
or export the final files.

### `/mock:icons <the app, and what the icon should say or feel like>`

The same loop for app icons, drawn by Codex. A round shows 4 or 8 ideas side by side, with the
iPhone or Android shape, at their smallest sizes and on a real-looking home screen: among real
apps and a widget, shuffled every time. Those app icons come from the App Store and stay on
your computer. Four ideas share one image,
which keeps a round cheap. Once you have picked one and its size, the finished artwork is drawn at
high effort (or extra high), and a script builds the iOS, Android, Google Play and logo files.

### Where things are

Mocks live in `~/.claude/tmp/mocks/<project>/<mock>/`, outside your repo. Every worktree of a
repo is the same project. Commands only reach the project they run in, so projects can't
clean up each other's work. A settled mock is deleted after 14 days.

One local server (port 4747, or the next free one) serves them all, on this computer only.
It starts when needed and stops after 8 hours without a visitor. Its front page lists the
mocks of every project.

Needs Node, and Chrome for the screenshots. Icons also need Codex (logged in) and ImageMagick 7.
