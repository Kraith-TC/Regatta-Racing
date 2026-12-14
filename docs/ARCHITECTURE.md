# Architecture

One page, three roles chosen by the URL (`src/js/main.js`):

- **Host / TV** (`host/index.js`): runs the game. `engine.js` holds the rules and state, `ui.js` draws the HTML overlay
  (question, leaderboard, mini map, banners), `scene/` draws the 3D race, `net.js` talks to phones.
- **Teacher tab** (`?ctl=1`, `host/ctl.js`): sends commands to the TV tab over `BroadcastChannel('answerregatta-ctl')`
  and receives a state snapshot every 0.5 s. Settings are written to `localStorage`; the TV tab hears the `storage` event.
- **Phone** (`?room=CODE`, `phone/phone.js`).

## Data

- `answerregatta_prefs` (localStorage): every setting + the question bank. Kept forever.
- `answerregatta_session`: players, positions, items, current question. Survives a reload (6 h).
- `answerregatta_phone_<ROOM>` on each phone: seat id, so a phone that reloads rejoins as the same boat.
- IndexedDB `answerregatta`: uploaded sound files.

## Network messages

| Phone → host | Host → phone |
|---|---|
| `join {pid,name}` · `rename` · `ans {qi,c\|text}` · `use` | `hello` · `welcome` · `wait` · `q` · `ack` · `pause` · `res` · `pos` · `item` · `hit` · `end` · `reset` · `kicked` · `full` |

Phones never receive which option is correct before the reveal (`opts` are `[id, text]`; id 0 is the right one,
the order is shuffled once per question and shared by the TV and all phones so the letters match).

Transports (`net/transport.js`): PeerJS cloud server (default), Firebase Realtime Database relay (`fbUrl` setting,
phone link gets `&fb=`), and a BroadcastChannel relay (`?net=local`) used by the tests.

## 3D scene (`scene/`)

- `scene.js`: renderer, camera, sky (three.js `Sky`) or night dome, boats, tags. *Light* graphics lowers the
  pixel ratio; *Auto* switches to Light when FPS < 26.
- `water.js`: stylized tropical sea shader (scrolling ripple normals, fresnel sky colour, sun glints), tinted per theme.
- The camera uses `setViewOffset` so the pack is centred in the free area left by the HTML panels, and its
  distance fits both the spread of the boats and the number of lanes.
- `boat.js`: speedboat built from code. `fx.js`: pooled particles + instanced foam (wakes). `course.js`: gates,
  buoys, islands. `items.js`: item box, rocket, sea mine, shield. `textures.js`: all textures drawn on canvas.

## Build

`scripts/build.mjs` bundles `src/js/main.js` with esbuild (three.js tree-shaken), inlines CSS, PeerJS and the QR
library into `dist/index.html`, then adds the brand intro with `scripts/add_brand.py`.
