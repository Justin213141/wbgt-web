# WBGT Web

Static Next.js export showing WBGT heat stress forecasts and observations, served by GitHub Pages.

## Commands

- Install: `bun install`
- Dev server: `bun run dev`, then http://localhost:3000/today
- Typecheck: `bunx tsc --noEmit`. The build does not check types (`ignoreBuildErrors` in `next.config.mjs`), so run this separately.
- Build: `GITHUB_PAGES=true bun run build`
- There are no tests. `bun run lint` fails because ESLint is not installed. Check behaviour changes in the running app.

## Deployment

GitHub Pages serves the committed `docs/` folder on `master` (https://justin213141.github.io/wbgt-web/). There is no CI, so pushing source changes does not update the site. To deploy, on `master`:

```bash
GITHUB_PAGES=true bun run build && git add docs/ && git commit -m "build: update GitHub Pages" && git push
```

- Always set `GITHUB_PAGES=true` when building into `docs/`. Without it, assets load from `/_next/` instead of `/wbgt-web/_next/` and the site breaks.
- Leave `docs/` out of feature branches and rebuild after merging, because the hashed chunk names change with every build.
- The build replaces `docs/`, so hand edits there are lost. Put static files in `public/`.
- `bun run dev` writes to `docs/dev/`, which is not ignored by git. Don't commit it; a build removes it.

## Pitfalls

- WBGT code expects wind in m/s. Open-Meteo returns km/h unless the request sets `wind_speed_unit=ms`; the BOM worker already returns m/s. `lib/model-fetcher.ts` omits the parameter and converts ECMWF and ICON itself, so changing one without the other double-converts.
- The WBGT zones in use are in `lib/weather-utils.ts` (boundaries 20/23/26/29 °C); `getWbgtTextColor` in the same file and the scoring in the time-finder components carry their own cut-offs, so check them when changing zones. `lib/wbgt-utils.ts` and `categorizeHeatStress` in `lib/kong-wbgt.ts` use other thresholds and nothing calls them.
- The Cloudflare Worker behind BOM forecasts, BOM observations and NSW sensor solar is a separate repo (`~/projects/bom-forecast/bom-forecast`). BOM's upstream API sometimes rejects it, so keep the retry and fallback paths.
