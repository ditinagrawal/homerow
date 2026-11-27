# homerow

A complete touch-typing course that runs in the browser. You learn one key pair at a time, read short illustrated theory chapters, and have to win a game before moving on.

Built with React 19, TypeScript and Vite (with the React Compiler). No backend: progress is saved in the browser's `localStorage`.

## What's inside

- **161 lessons in 7 units**: home row, top row, bottom row, capitals, numbers, punctuation, speed.
- **Staged learning**: every new key pair goes *Theory → Basic → Medium → Hard → Gate game*. Basic, Medium and Hard each need 2 clean runs (runs that meet the accuracy and speed bar).
- **13 theory chapters** with animated explainers and a quiz you must get fully right: posture, home row, eyes on the screen, accuracy vs speed, reaching, finger zones, the Shift rule, numbers, symbols, rhythm, and healthy typing habits.
- **Revision built in**: review lessons weighted toward your most-missed keys, a unit test and a boss race at the end of each unit, and a "Revise weak keys" drill you can open at any time.
- **Four games**: Balloon Pop, Meteor Shield, Mole Patrol and Rival Race. Wrong keys cost half a heart, so you can't win by mashing.
- **Motivation**: XP, a daily goal, a day streak, stars, and a progress page with a speed chart and a heatmap of the keys you miss.

## Run it locally

```sh
bun install
bun run dev        # http://localhost:5173
```

npm works too (`npm install`, `npm run dev`).

| Script | What it does |
| --- | --- |
| `bun run dev` | Dev server with hot reload |
| `bun run build` | Type-check (`tsc -b`) and build to `dist/` |
| `bun run preview` | Serve the production build locally |
| `bun run lint` | ESLint (including React Compiler / hooks rules) |

## Deploy

`bun run build` produces a static site in `dist/`. Upload that folder to any static host.

The app uses clean URLs (`/games`, `/progress`, `/lesson/<id>`, `/play/<game>`), so refreshing a deep link needs the host to hand that path back to the app. Two ways this works:

1. **`public/404.html` (works out of the box)**: hosts that serve `404.html` for missing paths (GitHub Pages, Netlify, Cloudflare Pages) load it, it remembers the route, jumps to the app, and the app puts the clean URL back.
2. **A SPA rewrite (cleaner, no bounce)**: tell the host to serve `index.html` for every path.

Per host:

- **Netlify**: build command `bun run build` (or `npm run build`), publish directory `dist`. Optional rewrite: a `public/_redirects` file containing `/*  /index.html  200`.
- **Vercel**: framework preset *Vite*, output directory `dist`. Add a `vercel.json` with `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` so deep links work.
- **Cloudflare Pages**: build command `bun run build`, output directory `dist`. Optional rewrite: the same `public/_redirects` as Netlify.
- **GitHub Pages**: nothing extra; `404.html` handles deep links. If the site lives under a sub-path (e.g. `https://<user>.github.io/homerow/`), build with that base:

  ```sh
  bun run build -- --base=/homerow/
  ```

  Then publish `dist/` (for example with the `actions/deploy-pages` workflow, or by pushing `dist/` to a `gh-pages` branch).

The fonts (Plus Jakarta Sans, JetBrains Mono) load from Google Fonts. Everything else, including all sounds (synthesised with the Web Audio API), is bundled.

## Project layout

```
index.html               entry point (fonts, favicon, #app mount)
public/
  favicon.svg
  404.html               sends deep links on static hosts back to the app
src/
  main.tsx               boot: restores deep links, mounts <App>
  App.tsx                picks the screen for the current route
  styles/                tokens.css (design tokens) + app.css (all component styles)
  screens/               Home (lessons / games / progress tabs), Settings, Lesson, Theory, Game, Race
  components/            Keyboard + hand guide, Link, icons, shared UI (count-up, result stars, overlay)
  lib/
    curriculum.ts        units, stages, pass rules, text generation
    store.ts             progress, XP, streak, settings (localStorage)
    sound.ts             Web Audio sound effects + music
    words.ts             practice words, sentences, paragraphs
    keyboard.ts          layout, finger map, key info
    anim.ts              animated explainer scenes for theory chapters
    router.ts            clean-URL router (base-path aware)
    hooks.ts, util.ts, icons.tsx
  content/theory.ts      theory chapters: slides + quizzes
  games/                 canvas game engine + balloon, meteor, mole scenes
```

## Notes

- Progress is stored under the `homerow:v1` key in `localStorage`. It stays in one browser on one device; clearing site data resets it. "Reset progress" in Settings does the same from inside the app.
- `src/lib/anim.ts` is an imperative SVG animation engine and is excluded from type checking (`@ts-nocheck`); its public API is typed.
