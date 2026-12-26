# Road Safety Game

A defensive driving training game for two-wheelers and cars (LMVs), built from the Road Safety Game storyboard: five levels, two vehicles, three quizzes, scoring and an employee report. It runs in a browser or as a Windows app and needs no internet connection.

## Play it

- **Windows app:** run `Road Safety Game 0.1.0.exe`. It is not code-signed, so Windows SmartScreen may warn you the first time.
- **Browser:** open `dist/index.html` in Chrome, Edge or Firefox.

## Work on it

You need [Node.js](https://nodejs.org) 20 or later.

```
npm install          install the tools (once)
npm run dev          start at http://localhost:5173; refresh after a change
npm run build        rebuild dist/
npm test             build, then drive every level automatically
npm run desktop      open the desktop app
npm run package:win  build the Windows .exe into release/
```

`npm test` needs a browser once: `npx playwright install chromium`.

## Folders

| Folder | What is in it |
|---|---|
| `config/` | Branding, scoring and quiz questions. Edit these without touching code |
| `public/` | Web page, styles, fonts and logo |
| `src/levels/` | The five levels, free practice, and the map descriptions |
| `src/training/` | Rule checks, scoring, scene runner, route, replay, test driver |
| `src/world/` | Roads, junctions, signals, town, signs, weather and lights |
| `src/vehicles/` | Player car and two-wheeler, handling values, vehicle models |
| `src/actors/` | Traffic, pedestrians and animals |
| `src/ui/` | Driving display, menus, quizzes, report, saved results |
| `src/core/`, `src/audio/` | Shared helpers, physics set-up, controls, sound |
| `electron/` | Windows app wrapper |
| `scripts/`, `tests/` | Build scripts and automated level tests |
| `docs/` | Storyboard coverage, and how to change things |
| `dist/` | The built game |

## Technology

JavaScript, three.js 0.160 (3D), cannon-es 0.20 (collisions), esbuild (build), Electron 33 (Windows app). three.js and cannon-es use the MIT licence; the Baloo 2 font uses the SIL Open Font License.
