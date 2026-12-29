# Numbers Go Up

The shared site for eight incremental games: https://nearbycoder.github.io/numbers-go-up/

Plain HTML, CSS and JavaScript with a small Node build. No packages to install. Needs Node 22 or later, ImageMagick, git, the GitHub CLI and, for the check, Google Chrome.

```sh
node tools/sync.mjs          # fetch press/, docs/graphics/ and release sizes from each game's repo
node tools/build.mjs         # write dist/, leaving out whatever a game has not delivered (and listing it)
node tools/check.mjs         # open dist/ at 360, 768, 1440 and 2560 px; errors, overflow, links, screenshots
```

`tools/publish.sh` then puts `dist/` on the `gh-pages` branch. The page can go out before every game is done: its words, the picker and the downloads list follow from which games are live.

- `node tools/build.mjs --strict` fails if anything is still missing. Use it for the final publish.
- `node tools/build.mjs --dev` writes `dist-dev/` with labelled stand-ins, for design work. They cannot end up in `dist/`. Add `--out slug,slug` to see a partial launch.
- `node tools/sync.mjs --local ~/idle8` reads `press/` and `docs/graphics/` from local folders for games that are not pushed yet.
- `node tools/share.mjs` redraws the share picture and touch icon.

Where things are: words and facts in `content/games.mjs`, the drawn scene for each game in `src/scenes.mjs`, look and layout in `src/styles.css`, the counter and everything that moves in `src/main.js`, reasons in `ART_DIRECTION.md`.

**Before/after captures** are matched by name. Any of `07-planar-reflection-on.jpg`, `reflection_after.png` or `on/07.webp`, with a matching off or before file, will be found. **Art**: `art/hero.jpg` and `art/hero-tall.jpg` are bloodshot renders. The clickable objects in them are placed in `src/styles.css` (`.s-barn` and so on), so move those if the picture changes.

Code is MIT. Fonts are under the SIL Open Font Licence, in `src/fonts/`. Made with Claude.
