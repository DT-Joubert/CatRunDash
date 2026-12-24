# Cat Run Dash

A one-button rhythm platformer starring a cat. Play it at https://cat-run-dash.web.app

Tap, click or press Space to jump. Hold to keep jumping. P pauses and M mutes.

It has eight levels, original music made in the browser, a practice mode, and a grid level creator with diggable ground, ramps and shareable level codes.

## Run it yourself

Open `index.html` in a browser. There is nothing to install or build.

- `core.js`: levels and physics
- `music.js`: songs and sound effects
- `game.js`: drawing, screens and the level creator
- `firebase.json`: web hosting settings (`npm run deploy` updates the site)
- `test.js`: checks that every level can be finished (`node test.js`)
