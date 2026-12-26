# How to change things

Run `npm run build` after any change.

## Without programming

| To change | Edit |
|---|---|
| Game name, tagline, organisation, colours | `config/branding.json` |
| Logo | Replace `public/logo.svg`, or add a file to `public/` and name it in `branding.json` |
| Pass mark, category weights, penalties, safe time gaps | `config/scoring.json` |
| Quiz questions | `config/quizzes.json`. The first option is always the correct one; the game shuffles them |

## With a little programming

| To change | Edit |
|---|---|
| Vehicle handling | `src/vehicles/specs.js` |
| Key layout | `src/core/input.js` |
| Road layouts, zones, sign boards | `src/levels/maps.js` |
| Amount of traffic and people | `traffic` and `people` at the top of each level file |
| Order of levels and quizzes | `FLOW` in `src/levels/index.js` |
| Sign drawings | `src/ui/roadSigns.js` |

## How a scene works

Each level file lists its scenes. A scene has:

- `from`, `to`: where it starts and ends, in metres along the route
- `say`: the instructor's message. Use `all`, `lmv` and `bike` for different wording
- `checks`: what is assessed, each with a scoring category and a skill
- `start(c)`, `tick(c, dt)`, `end(c)`: set up the event, watch the driver, and decide

Useful calls: `c.onRoute(...)` and `c.oncoming(...)` add vehicles, `c.person(...)` and `c.cross(...)` direct people, `c.set(id, passed, reason)` records a result, and `c.weather({ rain, fog, night })` changes conditions. Any check left undecided counts as passed.

After changing a scene, run `node tests/run-levels.mjs 3` (for Level 3). A careful test driver must pass, and a reckless one must fail.
