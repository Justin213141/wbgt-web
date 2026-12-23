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
- The build clears `docs/` before writing (it keeps `cache`, `dev` and `lock`), so hand edits there are lost. Put static files in `public/`, which does not exist at the moment and has to be created.
- `bun run dev` writes to `docs/dev/` because `distDir` is `docs`. It is gitignored, so it is not committed, and `next build` leaves it in place.

## Pitfalls

- The adjustable WBGT assumptions (shade, minimum wind, ground albedo, wind shelter) and their defaults live only in `lib/wbgt-assumptions.ts`; the engine, the About page controls and the custom-assumptions notice read from it. Anything that calls `calculateKongWBGT` for display must pass the value from `useWbgtAssumptions`, or it silently shows the standard estimate. The minimum wind (2.9 m/s) is the owner's easy running pace: it applies to the 2 m wind, after the conversion from 10 m, so neither that conversion nor wind shelter reduces it.
- Always pass direct and diffuse radiation to `calculateKongWBGT` along with the total. Without them it guesses the split from sun height, which moved forecasts by up to 1.5 °C.
- Missing readings stay `NaN` through to the UI (shown as "–", with no WBGT). Do not substitute stand-in values.
- WBGT code expects wind in m/s, and the UI converts to km/h at display time with `msToKmh`. Open-Meteo returns km/h unless the request sets `wind_speed_unit=ms`; the BOM worker already returns m/s. `lib/model-fetcher.ts` omits the parameter and divides ECMWF and ICON by 3.6 in `normalizeModelData`, so adding the parameter there without removing the division double-converts. `lib/observation-fetcher.ts` does the opposite: it sets the parameter and does not convert.
- The WBGT zones (boundaries 20/23/26/29 °C) are defined once, in `WBGT_ZONES` in `lib/weather-utils.ts`; labels, colours, table dots, chart bands and `getWbgtTextColor` all read from it. `scoreHour` in `components/time-range-finder.tsx` repeats the four cut-offs as literals to rank the best and avoid windows, so change it together with the zones (`components/optimal-time-finder.tsx` has the same literals but is not imported anywhere). `categorizeHeatStress` in `lib/kong-wbgt.ts` uses other thresholds (18/23/28/31) and nothing calls it.
- The Cloudflare Worker behind BOM forecasts, BOM observations and NSW sensor solar is a separate repo (`~/projects/bom-forecast/bom-forecast`). BOM's upstream API sometimes rejects it (403 upstream, surfaced as 500), so keep the retry and fallback paths (`fetchModelsWithBomFallback` in `lib/model-fetcher.ts` for forecasts, `fetchObservationsWithFallback` in `lib/observation-fetcher.ts` for observations).
