# CareGap Nepal — phone-queryable stack (minimal)

Status: Phase 1 built (local API, loopback only). Nothing is exposed to the internet yet.
Audience: local health workers and district disaster offices in Nepal, using a phone browser.

## 1. Architecture

```
phone (PWA / browser)
   │  HTTPS + bearer token        (Phase 2 only)
   ▼
Cloudflare Tunnel (cloudflared, outbound-only; no inbound port opened on the router)
   │  [optional] Cloudflare Access: email OTP / service token in front
   ▼
caregap-phone-api  127.0.0.1:8787   (Node 24, server/caregap-phone-api.mjs, GET only)
   ├── OSRM 127.0.0.1:5000  (Nepal MLD, v26.10)       → /route, /check drive time
   ├── facility-network-context-NPL.geojsonl (7,267)   → /nearby
   ├── access-gap-NPL-pop.geojsonl (0.05° pop cells)   → /gap
   └── .gev-cache/firms.json (filtered to Nepal bbox ±1°) → /fires
```

OSRM and the God's Eye UI (:4173) are never exposed directly. Only the API is.

## 2. Options ranked by speed to a demo

| Rank | Option | Time | Notes |
|---|---|---|---|
| 1 | **A. Tunnel + read-only API** (built) | ~30 min after Phase 1 | `cloudflared tunnel` gives a stable HTTPS hostname and handles TLS. ngrok works too, but on the free tier the URL keeps changing. |
| 2 | **C. One-page PWA** calling the API | ~1–2 h | One HTML file served by the API at `/` (Phase 2). Uses `navigator.geolocation` and a "Check here" button, and caches the last result so it still shows with a weak signal. |
| 3 | B. Telegram bot | ~half a day | Uses the Bot API with long-polling, so it's outbound-only and needs no tunnel. The user sends a location pin and the bot replies with `/check`. Out of scope for now. WhatsApp needs the Meta Business API and approval, so it's not trivial. |

## 3. API (Phase 1, implemented)

All endpoints are GET and return JSON. Coordinates are `lon,lat` and must fall inside Nepal (lon 79–89, lat 26–31); anything else gets a 400.

| Endpoint | Purpose |
|---|---|
| `/health` | Load stats, whether OSRM is reachable, RSS memory. No token needed. |
| `/route?from=lon,lat&to=lon,lat[&geom=1]` | Proxies to OSRM and returns km and minutes. |
| `/nearby?lon=&lat=&km=10&limit=10` | Nearest facilities, using straight-line (haversine) distance. |
| `/fires?lon=&lat=&km=25` | FIRMS hotspots near the point, with the feed timestamp. |
| `/gap?lon=&lat=` | Access-gap / population cell. |
| `/check?lon=&lat=&km=15` | **Phone one-shot**: 3 nearest facilities, drive time to the closest, fire count and max FRP, gap cell. |

Memory: all the data is streamed line by line into a 0.1° grid index. The 27 MB global FIRMS file is parsed once, filtered to Nepal, and the rest is thrown away. Measured RSS is in §7.

## 4. Security / token plan (mandatory before any exposure)

Risks of opening this without auth: anyone could pull the full facility list by sweeping coordinates, use OSRM for free compute or DoS, and track it as an extra attack surface on the home PC. The data itself is open (OSM/PeeringDB/FIRMS/WorldPop), but the PC is not.

Controls (✔ already in the code):
- ✔ Binds to `127.0.0.1` by default. **The server refuses to start on a non-loopback host unless `CAREGAP_TOKEN` is set and at least 24 characters.**
- ✔ When `CAREGAP_TOKEN` is set, every endpoint except `/health` needs `Authorization: Bearer <token>` (`?token=` also works for a quick phone test, but it leaks into logs and history, so rotate the token after a demo).
- ✔ GET only. No writes, no file paths taken from the request, inputs clamped (km ≤ 100, limit ≤ 50, Nepal bbox).
- ✔ Naive per-IP rate limit of 60/min (reads `cf-connecting-ip` behind the tunnel).
- ✔ OSRM calls time out (3–10 s). OSRM stays on loopback.
- Phase 2: cloudflared points only at `http://127.0.0.1:8787`. Put **Cloudflare Access** (email OTP for named health workers, or a service token for the PWA) in front, as a second layer on top of the bearer token. Set the CORS origin to the PWA hostname instead of `*`.
- Generate the token with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`, keep it in `D:\Tools\repos\gods-eye-view\.env` (already gitignored), and rotate it per demo or per partner.
- Out of scope / refused: no scanning or probing of hospitals or their networks. The network-context data comes from registry aggregates only.

## 5. Phase 2 — expose via tunnel (documented, NOT done)

```powershell
# install cloudflared to D: (not C:)
winget install --id Cloudflare.cloudflared --location D:\Tools\cloudflared   # or download the exe to D:\Tools\cloudflared
$env:CAREGAP_TOKEN = '<32-byte token>'
node D:\Tools\repos\gods-eye-view\server\caregap-phone-api.mjs        # still 127.0.0.1
# Quick demo (random trycloudflare URL; token still enforced by the API):
D:\Tools\cloudflared\cloudflared.exe tunnel --url http://127.0.0.1:8787
# Stable: cloudflared tunnel login; tunnel create caregap; route dns caregap caregap.<yourdomain>; + Access policy
```
Note: the token is enforced by the app no matter what the bind address is. The tunnel connects to loopback, so a host bind is never needed.

## 6. Phase 3 — PWA
Add `public/caregap.html`, served at `/` with a manifest and service worker: a "Use my location" button that calls `/check` and shows a big readable card (nearest facility, drive minutes, fires nearby, access band), plus a link to open the route in OSM. It caches the last 20 results offline. The token goes in once and is stored in localStorage.

## 7. Caveats for field use
- Drive times use the OSRM car profile on the OSM road network. They don't account for monsoon landslides, road closures, or trails, so treat them as a lower bound.
- Facility status is mostly "unknown" (OSM). Call ahead.
- FIRMS is satellite hotspot data with roughly a 3 h lag. It isn't ground-truth fire perimeters.
- The gap layer is straight-line distance + WorldPop 2020, not travel time.
