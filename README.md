# Lantern Drift

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/lhj289902417-glitch/lantern-drift-balloon/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/lhj289902417-glitch/lantern-drift-balloon/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A hot-air balloon festival courier game. You cannot steer a balloon —
there is no engine and no rudder. The wind carries you, and the wind
blows different ways at different heights: gold layers push east, blue
layers push west. Climb with the burner, sink with the vent, and choose
the layer that takes you to the next glowing delivery pad. Collect gold
sky lanterns on the way, mind your propane, dodge the gulls, ride the
thermals, and settle each parcel onto its pad as gently as you can.

Everything is drawn with Canvas 2D at run time: no image files, no
fonts, no network requests, just code. Sound is synthesized with
WebAudio — burner roar, wind, lantern chimes and delivery fanfares.

![Dawn over Willowmere, riding an eastbound layer](screenshots/01-dawn.jpg)

## The routes

| # | Route | Sky | The catch |
|---|-------|-----|-----------|
| 1 | Dawn Meadow Post | dawn | Gentle bands, kind thermals |
| 2 | Harbour Lights Run | midday | Contrary sea-air layers, gulls |
| 3 | Canyon Fair Courier | dusk | Thermals boiling off the rock |
| 4 | Rain Market Relay | overcast | Gusts, wet canvas cools fast |
| 5 | Midnight Lantern Post | night | Fly by lanterns and wind ribbons |
| 6 | Aurora Finale | aurora | Snowfields under a burning sky |

Each route pays festival coins. Spend them at the balloon stalls on
envelope, burner and basket upgrades (three levels each), and pick an
envelope colourway. Routes unlock in order; stars, best scores and
coins are saved in `localStorage`.

![Midnight lantern post over Lumen Vale](screenshots/02-night.jpg)

## How to fly

- **Burner** — hold to heat the envelope and climb. Burning costs propane.
- **Vent** — hold to dump hot air from the crown and sink, fast.
- **Wind bands** — altitude layers alternate east/west and strengthen
  with height. The forecast column (left) shows every layer; your layer
  is outlined. Steering is altitude choice.
- **Parcels** — land gently on the glowing pad: slow sink, slow drift,
  inside the rings. Softer touchdowns earn bigger bonuses, and pads
  refill your propane.
- **Sky lanterns** — worth 150 points, more in a quick combo chain.
- **Hazards** — bird strikes tear canvas; thermals give free lift;
  water is a slow, wet embarrassment you can burn your way out of.
- **Propane** — run dry in a field with a cold envelope and the
  festival sends a cart. The run ends, kindly.

### Controls

| Input | Action |
|-------|--------|
| `W` / `↑` / `Space` (hold) | Burner — climb |
| `S` / `↓` (hold) | Vent — sink |
| `A` / `D` or `←` / `→` | Fan trim (a nudge; the wind does the work) |
| Mouse / touch hold, top half | Burner |
| Mouse / touch hold, bottom half | Vent |
| Mouse / touch hold far left/right | Fan trim |
| `P` or `Esc` | Pause |
| `M` | Mute |
| `1`–`6` (festival grounds) | Select route |
| `Enter` | Launch selected route |

The HUD carries the wind-band forecast, an envelope thermometer with a
neutral-buoyancy notch, a propane gauge, canvas integrity pips, an
altimeter and variometer, a target pointer, and a route strip showing
every pad and remaining lantern.

![The festival grounds: route cards and balloon stalls](screenshots/03-grounds.jpg)

## Running it

The game is static. Either open `game/index.html` directly in a
browser, or serve the folder:

```sh
cd game
python3 -m http.server 8000
# then visit http://localhost:8000
```

For the make.fun bundle, `main.ts` copies `game/` and `screenshots/`
into the output directory (`$MAKEFUN_OUTPUT_DIR`, else `/output`) and
writes `dossier.json` there with `buildDossier` from the vendored
make.fun library, with normalised permissions and timestamps:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

### Demo / screenshot staging

URL parameters stage deterministic states (used for the screenshots
above; the game is fully playable without them):

- `?shot=dawn` — dawn route, riding an eastbound layer
- `?shot=night` — midnight lantern post
- `?shot=grounds` — route cards and the balloon stalls
- `?shot=landing` — settling onto the Lighthouse Steps pad
- `?shot=title`, `?route=N` — title screen, grounds on route N
- `&freeze=1` — hold the staged state still for a screenshot

## Project layout

```
main.ts                  make.fun program/v1 bundler (Node standard library)
vendor/makefun-game.ts   make.fun kit library, unchanged (builds dossier.json)
game/index.html          entry page
game/src/config.js       routes, palettes, upgrades, saved progress
game/src/world.js        island terrain, wind bands, pads, lanterns, birds
game/src/render.js       sky, ridges, clouds and the striped balloon
game/src/render2.js      terrain, festival dressing, pads, wind ribbons
game/src/hud.js          flight scene composition and instruments
game/src/screens.js      title, festival grounds, help, pause, results
game/src/audio.js        synthesized WebAudio burner, wind and chimes
game/src/game.js         flight model, input, scoring, main loop
screenshots/             1280x720 renders of the real game
```

![Settling onto the Lighthouse Steps pad](screenshots/04-landing.jpg)

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
