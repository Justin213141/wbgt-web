# Project Index: WBGT Weather Dashboard

Commands, deployment and pitfalls are in `CLAUDE.md`. This file lists the external services the app calls from the browser.

| Service | Used for |
|---------|----------|
| `bom-forecast.justin213141.workers.dev` | BOM ACCESS-G forecast, BOM observations (`/observations`), NSW sensor solar (`/solar/nsw`) |
| `api.open-meteo.com` | ECMWF IFS and ICON forecasts; solar, UV, cloud and observation fallbacks |
| `satellite-api.open-meteo.com` | Observed solar radiation |
| `archive-api.open-meteo.com` | Historical weather and solar |
| `air-quality-api.open-meteo.com` | Air quality |
| `uvdata.arpansa.gov.au` | Current UV index |
| `wbgt-mcp-server.justin213141.workers.dev` | Legacy fallback when the observation fetcher fails |
