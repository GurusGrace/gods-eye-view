# CareGap — Sarbat da Bhala Disaster Care Intelligence

A golden MapLibre globe that shows live disasters and the distance to care, with every fact traced to its source — and a **Verify with Telegraph** button that buys ranked route and weather intelligence through the [Telegraph](https://docs.telegraphprotocol.com/) network (testnet).

Built on **[God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) by Bilawal Sidhu** (MIT License, © 2026 Bilawal Sidhu). The original README is kept at [`docs/UPSTREAM-README.md`](docs/UPSTREAM-README.md).

> Telegraph Hackathon Season II — Track: Apps & Agents — Mission 06 Resources and Agriculture (site-level, geolocated hazard decisions).
> Network: **Telegraph testnet only** (x402 on Base Sepolia / Ethereum Sepolia). No production or paying-customer use is claimed.

## What it does
- **Markers & icons:** approved 3D CareGap icons (hospitals, fires, hazards, ships, aircraft, network towers) with 3D cluster badges below zoom 9 and compact, consistent icons at zoom 9+, plus 128×128 3D-shaded procedural glyphs and animated 2-layer jetstream wind lines.
- **Universal left-side briefing panel:** click any fire, health facility (Overture / Nepal HDX-OSM), earthquake, GDACS alert, Gurdwara, aircraft, ship, satellite, or infrastructure feature—or use the **Golden-Hour Triage** tray (`Top Facilities`, `Earthquakes`, `Cyclones/Floods`, `Fire & Smoke`, `Global Satellites`, and `Heli & Drone Medevac` airbridge candidates with quick-filter presets and Auto-Tour)—to open its category/severity card, dynamic **Heli & Drone Medevac Airbridge** advisory, live Open-Meteo/CAMS smoke plume, Open-Meteo + `adsb.lol` air/medevac weather, **ADS-B NACp GPS/GNSS navigation quality**, **Global Pulse** (NOAA SWPC Kp space weather, NASA EONET, UN OCHA ReliefWeb), on-demand **N2YO** overhead satellites, **Copernicus Sentinel-2 & Planet** scenes, Copy SitRep, and a 27-layer plain-English hover glossary (`ⓘ`).
- **Nearest care:** the 3 closest health facilities within 250 km, each with *Drive there — Google Maps*, *Route on map* and OSM directions.
- **Verify with Telegraph (testnet):** buys `WEATHER_FORECAST_GENERAL` at the fire and `ROUTE_ETA_GENERAL` to the 2 nearest facilities from ranked Telegraph miners; shows the bought drive time, the fastest facility, and for every call the **miner id, cost and `signal_hash` receipt** (verifiable at `https://devnode.telegraphprotocol.com/engine/v1/signal/<hash>`). Failures show **Not reported**.
- **Smooth Vega-8-tuned engine:** zero-clone Web Worker (`blob:` URL) GeoJSONL pipeline, lock-step Google Photorealistic 3D Tiles sync, smooth satellite tile cross-fade, and graceful WebGL context recovery.
- **Satellites:** CelesTrak OMM data with client-side SGP4 next passes; disaster Earth-observation passes over a hazard.
- **Imagery:** NASA GIBS WMTS layers (optional, drawn under labels and markers).
- **Sri Harmandir Sahib & Global Langar (`info.html`):** worldwide OSM Gurdwara counts, 3D Sri Harmandir Sahib landmark, and 20 authentic documentary photographs celebrating over 500 years of Langar and global disaster relief.
- **On-device import:** load your own GeoJSON/KML/KMZ/GPX; it never leaves the browser.
- **Honesty rules:** unknowns show "Not reported"; no estimate is presented as fact.

## Prerequisites
- Node.js 24 (see `engines` in `package.json`) and npm
- Keys in `.env` (copy `.env.example`; `.env*` is gitignored — never commit it):
  - `FIRMS_MAP_KEY` — free NASA FIRMS map key (active fires)
  - `GOOGLE_MAPS_SERVER_API_KEY` — optional, hospital search
  - `TELEGRAPH_TESTNET_PRIVATE_KEY` — a **throwaway testnet** wallet (never one holding real funds)

Create a throwaway wallet (prints only the public address):
```bash
node --input-type=module -e "import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts';import fs from 'node:fs';const k=generatePrivateKey();fs.appendFileSync('.env','\nTELEGRAPH_TESTNET_PRIVATE_KEY='+k+'\n');console.log(privateKeyToAccount(k).address)"
```
Fund it with free **Base Sepolia test USDC** from the Circle faucet (https://faucet.circle.com, network *Base Sepolia*). x402 "exact" payments are signed USDC transfers (EIP-3009), so no ETH for gas is needed. Ethereum Sepolia test USDC (`0xcc194e…Ae17`, Anjoman faucet) is also accepted by the client if the node offers it.

## Run it
```bash
git clone https://github.com/GurusGrace/gods-eye-view.git -b caregap-hackathon
cd gods-eye-view
npm ci
cp .env.example .env    # add the keys above
npx vite --host 127.0.0.1 --port 4173
# open http://127.0.0.1:4173/globe-maplibre.html

# Separate Telegraph Hackathon Season II port (4175):
npm run dev:hackathon
# open http://127.0.0.1:4175/hackathon.html
```

## Try the Telegraph flow
1. Turn on **Active fires**, zoom past level 9 over a fire region, click a fire icon.
2. In the left panel press **Verify with Telegraph**.
3. Expected: "Weather at the fire" and "Route to …" rows, each with `miner …`, `cost $0.01`-ish and a receipt link; a "Fastest by bought drive time" row with a Google Maps button. Unfunded wallet → each row says *Not reported (Telegraph: payment_not_accepted …)* and nothing is charged.

API (same thing without the UI):
```bash
curl http://127.0.0.1:4173/api/telegraph/status
curl -X POST http://127.0.0.1:4173/api/telegraph/verify-fire -H "Content-Type: application/json" \
  -d '{"fire":{"lat":34.0522,"lon":-118.2437},"hospitals":[{"lat":34.0658,"lon":-118.4452}]}'
```
The server sends Telegraph only rounded public coordinates (4 decimals). Telegraph requests are public on its Daemon feed.

## Spending limits
Per payment $0.015, per click $0.05, per day $0.50 (testnet USDC), one click per 10 s. Env vars `TELEGRAPH_MAX_*_MICRO_USDC` can lower these; hard ceilings in `server/providers/telegraph.js` cannot be raised by env. Spend and receipts are logged in `.gev-cache/` (gitignored).

## Tests
```bash
node --test scripts/telegraph/telegraph.test.mjs   # request building, caps, receipts (mocked fetch, no network)
```

## Hosting
`render.yaml` deploys the Vite server on Render (free web service) so the `/api/*` routes work. Set `GEV_ALLOWED_HOSTS` to your Render hostname and only the keys listed in `render.yaml`. A static host cannot serve `/api/*`.

## Known limitations
- Telegraph is testnet only; miner answers can be missing or wrong — a person should confirm before acting.
- The very large CareGap datasets (`data/`, most of `src/data/local_data/`) are not in this branch; layers that need them show "Not reported" or stay empty. Live FIRMS fires, routing and Telegraph work with keys.
- Facility coverage varies by country; operation, capacity and safe access are not verified.
- Imagery layers show night areas and gaps between passes as black — that is the source data.

## Data sources
See [`DATA_SOURCES.md`](DATA_SOURCES.md) (NASA FIRMS, NASA GIBS, CelesTrak, USGS, GDACS, NHC, OpenStreetMap/Overpass, Telegraph).

## License & credits
MIT — see [`LICENSE`](LICENSE). Original God's Eye View © 2026 Bilawal Sidhu. CareGap / Sarbat da Bhala additions by JS Singh Jasdeep (GurusGrace).
