# Production delivery

## itch.io player

The [HTML wrapper](../itch/index.html) loads the canonical HTTPS homepage in a
frame. It follows later website promotions and shares the public arena.
Wrapper-only changes do not need a website or arena deployment.

1. Verify the intended website promotion and public cache checks. Use a
   successful main push **CI** run for the exact wrapper commit.
2. Download its **riftburn-itch** artifact as a ZIP from the run page. The
   Actions archive itself is the game upload. Keep it zipped and check it
   with `python3 scripts/check-itch.py path/to/riftburn-itch.zip` at that commit.
   The only entry must be the reviewed root `index.html`.
3. Keep the itch.io HTML project in Draft during launch preparation. Mark
   only this archive playable in the browser, choose click to launch in
   fullscreen and leave mobile support off. Keep the previous ZIP for rollback.
4. Test desktop input, mouse capture and release, audio, pause, reentry,
   scores and round changes against a second client on the canonical site.
   Capture the whole viewport before cropping screenshots of nested frames.
   Review the warnings, credits, privacy link and listing before publication.

CI only packages the wrapper. Changing visibility or replacing a public
upload requires separate release authorization.

### Launch platform

The wrapper loads `https://riftburn.tsilva.eu/#platform=itch`. The fragment
stays in the browser, so the CDN still receives a request for `/`. Keep the
no-referrer policy. The game records the launch context once per page,
before room links can change the fragment. GA4 and Sentry receive a `platform`
value automatically on the production site.

| Value | Launch |
| --- | --- |
| `website` | Direct visit, including a room invitation |
| `itch` | Embedded game with the exact itch.io marker |
| `embedded` | Other frames, including the previous unmarked wrapper |

For rollout, promote the website and replace the old itch.io ZIP with the
matching CI artifact. In GA4, register **Launch platform** as an
[event-scoped custom dimension](https://support.google.com/analytics/answer/14239696)
for the parameter `platform`. The built-in Platform dimension reports Web
for both paths. In Sentry, filter by `tags[platform]:itch` or
`tags[platform]:website`. The label describes how the page opened and
must never be used for authorization.

## Website release

The pinned broker reads `VERCEL_TOKEN` through GitHub OIDC from the isolated
`riftburn-vercel-broker` Infisical project (`prod`, root). The build receives
only public settings after synchronization. Staging and promotion each verify
the registered function inventory, manifest and exact release revision.

Before dispatching a website build, compare the last verified website promotion
with the intended commit using `git diff --name-only --no-renames <live-sha> <target-sha>`.
For changes confined to `arena/` or `scripts/build-arena.mjs`, release only the
arena. Documentation and tests alone need no runtime release. Keep CI on each
change. Include the website when shared game code changes or the comparison
is incomplete. Batch compatible website edits into one promotion when possible.

Run **Production delivery** on main as the owner after the exact push passes CI.
The separate arena workflow is unnecessary for website-only releases. Select
`full_handoff` for a cold transfer or recovery. A routine dispatch can use a
previous promoted index, but still verifies every public object. Both paths
match early artifact IDs, transfer mode and manifest to the completed stage
before promotion. Failed staging may leave unused immutable assets or maps.

The website rewrites `/stats` to the same entry page with a no-store response. The entry loads the dashboard module on that path and starts the game elsewhere. The lock screen is public. The arena Worker enforces dashboard access on every read, including direct requests to its own hostname. See [Dashboard access](#dashboard-access) before releasing either component.

Only the canonical homepage has a one-day Cloudflare lifetime.
Browsers revalidate it. After promotion or rollback, the isolated purge
clears the website hostname `riftburn.tsilva.eu` so cache entries keyed by
Origin also expire. The asset and arena hosts are separate. Post-promotion
and daily checks verify the expected release both with and without the
explicit site Origin header. Before enrolling a new hostname in the shared
eligibility rule, prove the purge while its pages still bypass caching.
Keep the arena, query strings, cookies, authorization and range
requests outside shared HTML caching. Keep old manifests through the cache
and rollback windows.

Use **Production delivery** with `cache_audit` for the same read-only
check that runs daily. This checks the last real promotion and does not
publish, synchronize settings or purge. Lighthouse scoring remains separate.

Run **Production Lighthouse** after promotion to measure the live desktop
game. The pinned action collects the three reports, redacted traces and
`summary.json` from `.internal/evidence/lighthouse-ci/` on GitHub Actions.
Local runs keep their output in `.local/evidence/lighthouse-ci/`.

Promotion requires the current attempt's successful policy check and a
warm HIT for the existing release. After the targeted purge, prefer a
HIT for the promoted version at the same edge before the old entry expires.
If all locations change, require two consecutive rounds of browser HITs
for the promoted version before expiry. A stale response rules out this
fallback. Verify the manifest digest, all four bypass classes
and actual asset responses. If verification fails after promotion, check
the alias and restore the known-good source via a fresh owner release
with full transfer. Never fall back to an older workflow without a purge.

## Menu and match assets

The menu fetches its confirmation sample on first audible cursor movement or selection. The offline build embeds it.
The menu preloads one WebP cover. The preload and game use the same
800 CSS pixel breakpoint. The game starts with the opening layout and a
small index of the rotation. Opening the map or player setup dialog loads the multiplayer connection code and prepares the weapon
renderer, arsenal, suits, scenery generators, effects, audio and media index. Only visible
character choices need preview canvases. High scores reuse the idle previews
on separate canvases at a minimum of twice their logical resolution. The menu
and HUD adapt to display density independently of the scenery. Resizing can
refresh the cached lettering and scores without another network request.
The local HUD requests one page of four players on selection. The match
audio bundle includes short compressed pilot reactions. Online play decodes
the selected pilot's pain sound and all death cries for nearby opponents.
Offline play prepares both sounds for the four original pilots on rematches. Each player
has four 88 × 80 expressions. The browser uses the original 44 × 40 portraits
until the page arrives. Offline play embeds the first high-resolution page.
Opponents use their
legacy appearance until their directional heads are ready.

With sound enabled, online arena loading mixes both variations of each
monster call before play. The mixer yields after about 3 ms of work per
batch. Each arena uses up to 4 MiB of mixed audio. During a countdown the
next arena has a separate bank so preparing it leaves the current voices
and their playback order intact.

The first snapshot selects an enemy sheet and, when needed, a page of
eight layouts. Both transfers start together. The client waits for a
fresh snapshot before applying the new layout. It decodes the enemy
sheet while preparing textures, lighting, the minimap and cells.
Glory Kills reuse each monster's front hurt frame from that sheet.
Each arena loads its own scene sheet during match preparation. The Crucible
uses `crucible-scene` for the skyline, stained glass, banners, carved masonry
and the carpet that turns at the top of the western stairs.
Frost Vault, Cinder Spire, The Drowned Mint, The Widow’s Orchard and The Last Meridian load their texture generators from
`rotation-art.js` when preparing the first of those maps. Frost Vault loads
`frost-scene` for the panorama, frozen warriors, ice, snow and masonry. Cinder Spire loads
`cinder-scene` for the foundry skyline, furnace stacks, machinery and steel decks. The Mint loads
`mint-scene` for the sunset, suspended die, water and masonry. The Orchard loads
`orchard-scene` for the trees, heart, skyline, bark and fruit stalls. The Last Meridian
loads `meridian-scene` for the sky, masonry, domes, telescope and eclipse.
The first four sheets reserve the top 2048 × 512 pixels for the sky.
The Mint repeats its sunset three times per turn. The Orchard and Meridian
each keep one 1536-pixel-wide quadrant and repeat it four times. Both
renderers filter across the horizontal seam and clamp the vertical edges.
WebGPU projects the sky at weapon resolution behind transparent gaps in
the terrain. Only the animated rows of the aurora, birds and lightning
need fresh uploads. Canvas samples the panorama on the adaptive scenery grid.

Geometry variants share sprites. The first accepted snapshot of a round
also starts loading the current and upcoming arena illustrations. Each
sheet has one reusable 1024 × 1024 gateway image. The results screen blends
the two images at the canvas backing resolution, up to three pixels per
logical pixel on each axis. It draws scores and the countdown separately
and releases the composite at the end of the break.
Play and map rotation continue even if an illustration fails to load.
During the countdown the client prepares the next map without switching
the active level or equipped artwork.
Only two maps retain prepared scenes. The Worker unpacks tiles on demand.
A cold join displays a loading screen until the scene is ready.
The offline download embeds the rotation and prepares its opening map
before play.

On the first active online round, the client loads the countdown clips
separately from shared match audio. Each call follows the accepted seconds
remaining in the current round. Late snapshots skip missed numbers.
The offline race has no time limit and omits the countdown clips.

The minimap, pickup icons, attack chevrons, adaptive resolution and depth lookup
load with the match scenery. Run the package fixture with the CI version of
Node because gzip sizes can differ between versions.
The Crucible and Cinder Spire share one lava texture bake. It yields between
row groups when work exceeds 5 ms. During the first load, the renderer
draws level, upward and downward views offscreen at 30% of each canvas
dimension. It estimates scenery cost from the median of those three passes
and the pixel count at each candidate resolution. It starts at 40% on
coarse pointers and two-thirds elsewhere, stepping down to fit an 8 ms
scenery budget. Two animation intervals under 13 ms before calibration
reduce this budget to 4 ms. The warmup floor is 30%, or 25% when all
three passes exceed 16.7 ms at ordinary refresh rates or 4 ms on a fast
display.
The final offscreen pass in a live match draws the
opening scene through the depth test, including visible poses and badges.
It stops before advancing weapon animations or combat hints. The client
also prepares the clock, score panel and opening monster poses, yielding
between batches of monster poses after 4 ms of work. While scenery and
audio load, it tints every first-person weapon, reload and melee pose for
the assigned suit color. It yields between sprites after 3 ms of work.
The shared arsenal stays ready across maps. Rejoining a cached map with
a different color prepares that color before play and releases the old one.
The offline game prepares all four possible starting colors.
Solo loading primes the clock at zero and prepares the first
wave's walking poses. Healthy monsters skip the hit recovery pose when
their damage timer first goes below zero.

During visible gameplay a 12 ms timer checks for missing animation callbacks.
After 64 ms without a callback, a focused match can draw from the timer for
up to 1.5 seconds from the last callback. Each draw waits for outstanding
WebGPU submissions. The original animation request remains pending.
The optional frame meter and trace recorder load separately on request.

Canvas includes the time spent parsing and applying accepted server
updates since the previous animation callback. Joining the room and
waiting for packets do not count. Above 20% scale, a frame taking over
33.3 ms followed by two more over 16.7 ms lowers scenery resolution
immediately. A normal frame breaks the sequence. On touch screens, three
costly frames in a group of twelve also lower the resolution.
The 10.5 ms work target leaves room for composition and network events.
The renderer can step down to 30%, 25% and 20% if the fight stays busy.
If at least five frames in a twelve-frame window still exceed 12 ms of
work or miss presentation under load at 20%, it can fall back to 15%.
Below 40%, it draws fewer weather particles and trail segments and skips
some cosmetic glow. It keeps projectile positions and collision rules.
Fast devices can restore detail during startup. After a slowdown, touch
screens require ten groups of spare frame time to raise detail one step.
After two intervals under 13 ms in a sample window, the renderer uses
a 7.5 ms work budget above 20% scale for the rest of that window. It
also steps down immediately if two consecutive frames each take more
than a 120 Hz refresh (8.33 ms) and together exceed 2.5 refreshes
(20.83 ms). The pair can span a sample window boundary. The first pair
in a new window keeps the previous fast cadence unless both intervals
are at least 13 ms. A change of scenery resolution clears the previous
frame's work. The renderer
estimates the cost at the next pixel count over the whole window before
increasing detail. At high refresh, moving from 40% to 55% nearly doubles
the pixel count and requires spare time in at least 11 of 12 frames,
so two expensive server updates can prevent a premature increase.
With level aim, the renderer draws consecutive pixels of the same surface
in a single pass down the column. Looking up or down uses the general
projection for each pixel. The renderer reuses screen bearings and sky
rows while pitch and projection stay fixed. Stationary views can reuse
the scenery and its depth buffer until lighting or visible surfaces change.
When detail falls, Canvas reuses the color, depth and projection buffers
at the largest size reached in that viewport. It redraws the active
rectangle with the new row width and samples only that rectangle for
display. Changing the viewport resets the buffer sizes. Scenery
adjustments leave the actor and HUD resolutions unchanged.
The renderer checks wall cover before composing multiplayer sprites.
Adjacent columns with identical depth samples share a visibility test.
With WebGPU, the CPU computes sprite depth on demand. A level view shares
each sampled column and a tilted view shares 16 by 8 tiles until the
camera, geometry or depth grid changes.

Online loading keeps 80 neutral body masks and one original helmet strip.
It prepares the existing 96 body and 32 helmet canvas slots in batches,
reusing the canvases that read the masks. This moves about 9 MiB of pixel
storage into loading without raising the cache limits. One wounded suit
and helmet exercise the damage effects before the first hit.
The renderer caches one badge per seat. Once all 160 pilot poses are in
use, it recycles the least recently drawn canvas. Monster poses share
up to 12 lit source tiles per active
sheet, separate from the 64 final poses. The map title and timer share a
single cached panel that updates when the displayed text, color or pixel
alignment changes.

When measuring startup, record the first 30 seconds separately. Compare
fresh navigations with and without a browser tool actively attached.
Use the same viewport and replay, include slow frames, and report how
many one-second windows exceed 60 FPS.

Regenerate both menu covers from the original artwork with cwebp. Check
the landscape and portrait crops after encoding.

```sh
cwebp -q 79 -m 6 -sharp_yuv -resize 1280 720 image-assets/sources/cover-source.png -o src/cover.webp
cwebp -q 79 -m 6 -sharp_yuv -resize 800 450 image-assets/sources/cover-source.png -o src/cover-small.webp
```

Keep the CI fixture on the same packager revision used by the shared
Riftburn build step. When updating the broker, verify the reader's exact
workflow reference and both registered workflow digests before switching.

Cloudflare caches the sealed Vite modules and the social card. Standalone
WebP and compressed JSON paths returned DYNAMIC on the production asset
host even with immutable browser headers. Keep both covers and individual
songs in separate Vite modules. The independent media packager gives
each self-contained WebP or MP3 module its own
`site-assets/vite/<sha256>/assets/<file>?v=<sha256>` URL. The digest covers
the final module bytes, including any injected debug ID. Executable
chunks that use relative imports still share a versioned directory.
The first switch to independent URLs can cause a cold download. Later
code-only releases reuse the media URLs and incremental uploads skip
those objects after checking the prior manifest and stored bytes.

The HTML preloads only the selected cover using the same URL and CORS
mode as the dynamic import. With music enabled, the title theme loads as soon
as the browser allows audio on the visible menu, either on startup or after
interaction. Each map loads its song when the scene is ready.
The media loader resolves the versioned URL through the import map and
reads the data URL without executing the response. This lets the browser
release large strings when art pages leave the cache. The production build includes each original
MP3's SHA-256 digest. The game stores compressed audio in Cache Storage
under one key per track and verifies the bytes before reuse across releases.
It keeps up to six recordings after successful storage writes.
A separate cache holds up to 16 WebP data URLs for avatar pages, enemy
sheets and gateway illustrations. The media index includes the SHA-256 of each original data URL.
Check the digest before reuse, even across releases. This saves repeat
downloads and potential R2 reads.
It never executes code from that cache. Changing a song replaces only its
slot. Missing, damaged or blocked storage falls back to the lazy module.
The offline download uses its embedded songs. Verify edge HITs on the
published media URLs. New standalone formats still require a reviewed
cache policy and verified HITs before adoption.

The packaging fixture checks both preload URLs against the import map
and verifies the embedded WebP and MP3 bytes. It also packages a second
release with a changed entry and verifies that the publisher reuses all
unchanged media. Keep prior release URLs available for old tabs and
rollback. The gzipped entry must stay below 90,000 bytes. Including the
gzipped CSS and the selected cover, the budget is 175,000 bytes on small
screens and 255,000 elsewhere. Shared match modules have a separate
1,600,000-byte gzip budget before map and optional character media. These figures exclude HTML, icons,
third-party scripts and later requests.

## Search and social previews

Keep the 1200 × 630 share image in `public/og-image.png` separate from
the game covers. Staging publishes it at `<digest>/assets/cover.png`.
Open Graph, X and structured data all use this social cover URL.

The page embeds the small favicon and the web manifest embeds its install
icons. Keep the conventional `/favicon.ico` and `/apple-touch-icon.png` paths
on the proxied site for direct requests. The Apple touch icon link gives
crawlers a stable, fetchable URL. Browsers can reuse both icons and
`/site.webmanifest` for one day before revalidation. Allow this much time
for icon updates. The homepage still revalidates on every browser visit.

Keep the canonical link, title, description and social tags before the
embedded favicon. Slack can stop reading after the first 32 KiB of HTML.
CI checks that byte range in `tests/package.mjs` after the packager adds
the import map and rewrites asset URLs.

After promotion, fetch the canonical homepage as Twitterbot and check that `twitter:image`
and `og:image` resolve to the same public PNG. Verify its digest against the
release inventory before sharing the link.

## Delivery standards

Apply these requirements when setting up or reviewing a site. Check the actual workflow and provider configuration. The scaffold automates a subset of the checks.

- **Capacity.** Target Vercel Hobby and Cloudflare Free even on paid accounts. Verify current eligibility, features, per-project and shared limits. Use Basic with 2 vCPUs on all owned Vercel projects. Favor static pages and avoid duplicate deployments. Measure requests, transfer, compute, retained storage and R2 operations. Report blockers and remedies. Never change billing.
- **Build.** Build every Production artifact in GitHub Actions. Disable automatic Vercel Git deployments and use prebuilt artifacts for both Preview and Production. Pin shared workflows and actions to reviewed full commit SHAs. Keep CI for every change. Skip delivery only for proven non-runtime changes since the last confirmed promotion, checking both sides of renames. Incomplete history requires a full release.
- **Authorization.** Check the installed trigger in `.github/workflows/production-delivery.yml`. Preserve owner-only dispatch and require successful main-push CI for the exact current commit. Synchronize allowlisted settings before Production reads. The caller receives only approved public build settings. Scope deployment access to the steps needing it. Isolate publishers and purge credentials in pinned, least-privilege jobs without caller checkout.
- **Promotion.** Stage without assigning domains. Verify the destination, prebuilt READY output, synchronized settings, required source maps and asset receipts before promoting the same deployment. Bind evidence to the repository, project, commit, run, attempt and manifest. Missing, skipped or conflicting required evidence blocks promotion. Check every alias afterward.
- **Performance.** Overlap independent work and reuse integrity-checked locked tools. Keep synchronization, storage, promotion and purge prerequisites intact. Run lightweight public checks on every release. Score public sites with Lighthouse daily and on demand. Only scheduled checks may skip an unchanged deployment with a successful matching audit.

## Public sites using the R2 profile

The `r2` section in `.github/scripts/production-delivery.json` selects this profile. Without it, the origin-only workflow ends at alias verification. Neither profile provisions provider settings.

- Serve public JS, CSS, fonts, media and data through a separate R2 hostname. Keep private data, source maps and server code out of the public inventory. Use immutable content-addressed paths with a final `?v=<SHA-256>` when supported and cache successful immutable bytes at edge and browser for 31536000 seconds. Version relative Vite dependencies as one graph. Preserve framework-owned hashed paths and deployment IDs where required. Never overwrite an existing key. Never mark errors or arbitrary query strings immutable. Remove redundant origin copies only after proving references, fallback behavior and previous-release lazy imports work.
- Keep a complete canonical `publication.json` for every release with URL, key, SHA-256, size, content type and cache policy. Link its digest to Vercel deployment metadata and the Actions run. Cache reuse is a hint. Only transfer changes incrementally when every reused object passes authenticated checks for SHA-256, size, content type and cache policy before any writes. A missing object requires a full handoff. Retry with full inputs when the previous manifest is unavailable or untrusted.
- Staging overlaps submission and artifact transfers. Deployment verification, source-map upload and storage publication run independently. Start independent public probes only after confirmed storage completion for this attempt. The scaffold runs full CDN verification on both initial and routine releases. A storage receipt alone cannot authorize promotion. If challenged, require successful independent hosted verification for the exact repository, commit, run, attempt and digest or fail. Always run full public CDN checks for first, risky or ambiguous releases. Limit routine verification only with proven change scope, unchanged packaging, routing, cache rules, dependencies and publication, complete storage checks and live bundle verification.
- Emit a single release identity `gha-<run>-<attempt>` on every checked route, including a valid comment for cached robots or sitemap responses. Use the exact absolute manifest URLs for application script, stylesheet and module preload references. The default probe expects a JS or CSS bundle on every HTML route. Review an explicit adapter for different markup or third-party scripts. Reject challenge pages and mixed releases.
- Allowlist anonymous public GET and HEAD routes with explicit bounded edge freshness. Bypass shared caching for private, authenticated or personalized responses, webhooks, provider verification, unsafe methods and unreviewed query, cookie or range variants. Keep APIs uncached unless explicitly reviewed for freshness and privacy. Revalidate mutable pages in the browser. Purge affected keys after promotion and rollback. Use a dedicated hostname purge only if a narrower purge cannot invalidate all variants safely. Keep immutable assets and unrelated sites outside the purge. Never purge the entire zone for a release. Verify the effective cache keys and variants after invalidation. A purge acknowledgement alone is insufficient.
- Verify the exact release and matching bundles over HTTPS on the canonical hostname after each rollout and rollback. Prove a warm anonymous Cloudflare HIT for expected entries and bypass for excluded traffic. The live check requires warm Cloudflare HITs and correct bytes for the manifest and up to 32 assets, or all referenced bundles on larger sites. It checks every configured route, the homepage, anonymous cache age, release identity, query and cookie bypasses. If a fresh HIT lacks an Age header, the page check retries within its four-request limit and still requires an explicit age below the route TTL. Also exercise authentication, range, unsafe methods, personalized routes, API and provider exclusions with safe fixtures before rollout and after policy changes. Check each alias and previous-release lazy imports. Keep browser scoring on the separate daily and manual Lighthouse workflow.

## Release checklist

1. Confirm CI and any required sync, scan, publisher, public CDN and source-map evidence. A failed gate before promotion must leave aliases unchanged. Treat a missing receipt as failure. Confirm the Vercel deployment ID and exact commit independently of the workflow conclusion.
2. Check both the promotion and all subsequent jobs. `Production READY` confirms Vercel aliases only. A failed purge or stale response can leave the new release live. Recheck the original deployment before retrying. Reuse its identity for verification. Avoid duplicate builds. If rollback is authorized, promote the retained known-good deployment with its own manifest, invalidate the same mutable keys and repeat the live checks against its identity.
3. For delivery changes, compare equivalent full and routine releases against a baseline. Measure CI start through the final public check, including queues, manual waits and retries. Record deployment-only time, failures, artifact bytes, reused and uploaded objects and Vercel build usage separately. Check Hobby and Cloudflare Free headroom. Keep failed attempts visible. Speed improvements must preserve release gates.
4. Reconcile R2 locally on demand outside deployment. Build a per-project index of deployment IDs and complete manifests. Protect live, staged, retained and rollback releases, in-flight uploads and a grace window for old tabs. Dry-run the unreferenced set, including orphan manifests. Stop on partial inventory, missing records or changed state. Recheck references immediately before any separately authorized deletion. Keep delete access out of CI.

The [Production Delivery skill](https://github.com/tsilva/private-skills/tree/main/skills/private-skills_production-delivery) maintains this scaffold.

## Dashboard access

Store a random 16-digit `RIFTBURN_STATS_PIN` in the approved Infisical Production project. Keep its value out of Git, build inputs, logs and browser bundles. The Worker accepts 12 to 32 digits and denies login if the secret is missing or malformed. The game remains public.

The arena uploader reads only `RIFTBURN_WORKER_TOKEN` and `RIFTBURN_STATS_PIN` from the root of Riftburn’s `prod` environment. The pinned uploader selects the shared GitHub reader internally. Each read obtains a separate OIDC access token and uses it once. The shared policy allows up to 50 uses in 15 minutes. Keep tokens inside the upload step because the reader has Viewer access to other projects. Only the PIN becomes a `secret_text` binding on `riftburn-arena`. The Worker and its bindings are uploaded together. Unexpected bindings, invalid credentials and missing secrets stop publication.

The versioned uploader in `arena-upload.yml` is a candidate until the trusted identity and the caller both pin its published commit. Keep the existing pin until then. CI tests the candidate with synthetic providers. It accepts a single active version of the existing v1 namespace, checks the exact main CI archive ID and digest, stages the module and rechecks the previous version before promotion. It cannot create or migrate a room namespace.

Retain the candidate receipt, including the module digest, CI run, release attempt and previous version ID. Check the live receipt, split transport health, signed-out stats denial and the WebSocket test before declaring success. On uncertainty, inspect actual traffic and namespace compatibility before an authorized rollback to the recorded version. Verify the old service again before retrying.

Before either login, the uploader checks the GitHub identity against the immutable Riftburn Production subject, main commit, caller and reusable workflow revision. Infisical verifies the signature and the approved revision. A claim mismatch reports only the field name. An HTTP rejection reports the status and whether the login response was JSON. Keep response bodies and credentials out of logs. Run `python3 tests/arena-upload.py` to exercise this path with synthetic endpoints.

When updating the uploader, commit its reviewed source first. Pin `arena-delivery.yml` to that full commit and include that exact revision in the shared reader’s `job_workflow_ref` allowlist. Include only the main-branch Arena caller in the additional `workflow_ref` entry. Preserve all unrelated callers. Keep all other trust conditions in place. Verify both pins and the key allowlist before provisioning. Rotate the PIN in Infisical, then dispatch Arena delivery to activate the change. Preserve authorization on rollback.

Enter the PIN on `/stats` or use `/stats#pin=<digits>`. Treat the full link as a password. Anyone who obtains it can read and use private invite codes. Avoid query parameters, shared bookmarks and screenshots containing the link. The page clears the fragment before posting the PIN in the HTTPS body to `/stats/session`. Eight failed attempts in one minute temporarily block further attempts across the match host. The server and page keep sessions in memory for up to 30 minutes. Locking sends a DELETE request. Reloading the page, restarting the host or exceeding 16 sessions can require another login.

Release the Worker first. Verify unauthenticated GET requests to `/stats` and `/stats/history` return 401 and the public game still works. Then release the website. Check the lock screen, sign in without logging credentials, verify **Live**, ten public arenas, the private list and both chart ranges, then lock and verify access is revoked. All dashboard responses bypass shared caches.

The matchmaker records public admissions and per-minute peak occupancy in 169 rotating hourly slots in SQLite-backed Durable Object storage. It writes on admission and once per active minute, with no background polling of empty rooms. History contains only aggregate counts. No earlier traffic is backfilled. The chart marks incomplete coverage until a full window is available.

## Multiplayer arenas

CI builds and tests the standalone arena module from the browser game rules. Run `pnpm arena` locally to inspect the module. All rooms, matchmaking, invitations, input sessions and scores use one SQLite Durable Object named `matchmaker`. Reusing that name preserves the existing leaderboard. The Worker validates upgrades and forwards each primary socket to this object once. The public `/health` endpoint reports the public arena count, per-room seat limit, browser protocol version and input transport.

Deploy the arena before the website. Public matches use `/ws`. A private invitation carries a random 16-character code in a `#room/` fragment. The client clears incoming codes during setup and puts the validated link in the address bar after joining. Leaving removes the code. No navigation or HTTP request is needed. The client sends it in the `riftburn-` WebSocket subprotocol on `/friends`. Only creation uses `action=create`. Forwarded links and reconnects use `action=join` and require an active player. Older eight-character clients use a separate code format. Private inputs use the same split transport with slot prefixes A through T.

The edge Worker allows three creation attempts per IP in a rolling 60-second window using Cloudflare’s `CF-Connecting-IP`. Only the Worker sets the internal creator header. The matchmaker repeats the check on the forwarded request to cover traffic split across Worker instances. Both keep up to 4,096 addresses in memory, pruning expired entries on the next attempt. New addresses are denied if the table is full. Missing IPs fail closed. Restarting an instance resets its counters. Explicit joins, reconnects and spectators skip the limit. Legacy player connections count because they can create rooms implicitly. A rejected creation returns `RATE LIMITED` without automatic retries. Each attempt still costs a Worker request, but an edge rejection skips the Durable Object.

Private rooms expire five minutes after the first admission or the last valid gameplay action by any player. Movement, aiming, jumping, weapon changes and attacks count. Menu and stationary heartbeats, spectators, handshakes and map rotations do not. Expiration sends `ARENA IDLE`, closes primary sockets with code 4003, invalidates the invite and releases all seats. Public rooms keep their normal timeouts.

Only the creator's nickname handshake can set the private rotation. A single selection uses `fixedMap`, a zero-based integer index into the arena list. Multiple selections use `mapPool`, an array of distinct valid indices. The initial private creator message allows 512 characters to fit 100 map indices. Other messages from players retain the 180-character limit. The host draws each selected map once per cycle and excludes the previous map from the first draw of the next cycle. Missing or invalid selections retain the legacy random opening and public rotation.

The creator can also send `duration` in seconds (60, 120, 180, 300 or 600). Missing or unsupported values and all public rooms use 120 seconds. Snapshots carry the selected `duration`. Above 120 seconds, `remaining` carries the actual countdown and `left` stays at 120 so older clients can still accept snapshots. At 120 seconds and below, clients read `left` alone.

Fixed rooms include `fixedMap` in snapshots. Shuffled rooms announce `upNext` from the start of each round so all players can load and preview the same destination. Joining and reconnecting use the unchanged invite URL and never reset the rotation or the clock.

The host keeps invitations in memory with their rooms. A join requires a live player, and only the creator or a legacy client can open a room. The first round starts on the first gameplay input or when a second player joins. After the last player leaves, the host closes spectators and incomplete joins, clears the timer and simulation and removes the invite immediately. No directory lookup, release request or private storage write is needed. Legacy viewers are limited to eight per room and cannot play. Private results stay out of public scores.

Public matchmaking reads only local public room counts. Selection and reservation happen synchronously, including pending handshakes. The busiest available room wins, with ties going to the lowest room number. Existing players stay in their matches. Each public room enforces its own 20-seat limit.

The room accepts the primary socket in the same request as the reservation, sends snapshots directly and releases the seat on close. Older clients can send all controls on this socket. Missing nickname handshakes expire after five seconds and silent clients after 22 seconds.

The primary handshake gives each player an in-memory reconnect token separate from the input key. After a connection failure, the same browser requests `resume=1` on the original route. The host asks for the token in the first WebSocket frame and allows five seconds for the reply. Keep tokens out of URLs, logs, storage and shared snapshots. A live seat can be reclaimed only in its original public or private room. The handoff keeps the same player ID, revokes the old input session and ignores late events from the old primary socket. If the seat has already been removed, normal admission and invite checks apply.

The primary handshake includes a private input key. After receiving a valid snapshot, the client sends this key as the first frame of a separate `/input` WebSocket. The creator defers that upgrade until the first gameplay sample. Menu heartbeats use the primary socket in the meantime. An input socket silent for 22 seconds releases its RPC target even if the primary connection disappeared without closing it. Keep it out of URLs, logs and broadcasts. The Worker binds one RPC target to that seat. Each sample has an increasing sequence number. The room ignores late or duplicate samples and includes acknowledgments in player order with the next snapshot. Calling the Durable Object stub per input would open a new billable session each time.

Input sessions renew after 1,000 commands, bounding the work per invocation. Controls travel immediately over the primary socket during setup and renewal. If the input session fails or acknowledgments stop advancing for 750 ms, the client resends the latest unconfirmed command directly and reconnects only the input channel with backoff. The simulation, player ID and score stay with the primary connection.

Confirmed capacity limits trigger automatic retries after 10, 20 and then 40 seconds, each with up to five seconds of random delay. If a retry comes due in a hidden tab, the browser waits until the game is visible again. An input-only reconnect waits for gameplay to resume. Four consecutive connection failures stop automatic attempts and offer a retry or a return to the menu.

The browser keeps up to 16 sequenced walking commands. Each acknowledgment places its command on the arena clock. The browser advances ordinary ground movement by up to 350 ms from the received position before blending the remaining error. It stops at elevation changes and travel tiles, skips special moves and never replays combat actions. The host still resolves collisions, damage and pickups.

Clients sample controls every 50 ms. Movement changes, jumping, weapon selection and firing send the current aim on that sample. Held fire preserves every aim change. Between shots, small camera changes can wait up to 150 ms while moving or 250 ms while stationary. Unchanged active controls refresh after 500 ms, before the simulation's 850 ms timeout. Idle clients send a heartbeat every ten seconds. The server continues sending snapshots every 50 ms.

The optional `warnings` array repeats active AI windups as `[attackerSlot, targetSlot, kind, releaseTime]`. The kind is 0 for close attacks, 1 for shots and 2 for heavy attacks. Release time uses the simulation clock in seconds. The client turns the warning with the local camera and expires it between updates. Older clients ignore this field. Projectile warnings use the existing shot positions and velocities.

The optional arena snapshot field `incoming` repeats the latest hit per player for 260 ms. Each row carries the player slot, simulation time in seconds, world bearing in radians and damage before armor. Clients use the time to avoid replaying the same hit and resolve the bearing against their own facing once. Older arenas still trigger a general damage flash.

The sprint input uses bit 0 for held sprint and bit 1 for a new air dash press. The server normally allows one dash per landing, independent of the double jump. Haste allows another dash after each one finishes. An airborne kill restores a spent dash once per flight. The optional `dashRefunds` slot list distinguishes this from a pending local dash. Optional `airDashes` entries carry `[slot, directionX, directionY, secondsRemaining]`. Zero seconds marks a spent dash until landing.

The browser and Worker share the movement code for ramps, portals and gravity fields. Fields launch players along the direction they moved into the tile after collision checks. A second jump near the apex clears the tallest column. The server allows one midair jump per landing and lists the slots that have used it in the optional `airJumps` array. Movement, landing and shot collision use the rendered height of each wall. Players can stand on roofs and walk off the edge. The Worker resolves Hellmouth blasts.

Player rows use airborne value 1 for a normal jump or fall, 2 for a ramp or Hellmouth boost and 3, 4 and 5 for green, blue and violet lifts. For high flights and rooftops, the ordinary position fields carry a walkable fallback capped at height 5. High violet lift flights inside the legacy bounds retain the exact `[x,y,z]` airborne field. Other positions requiring a fallback use `elevated` entries of `[slot,x,y,z]` so the jump type stays intact.

Every spawn grants Chainbreaker and Ghostlight with 48 rounds. The arena switches players to the next loaded gun when both the magazine and reserve run out. Weapon slot 0 (Chainbreaker) uses input ID 6. The optional `blades` array lists the player slots holding Chainbreaker. Their packed weapon ID stays at 1 so older clients display their starter pistol. The six ammo counts and ownership bits still represent guns only.

The optional `magazines` array lists `[slot, loadedRounds]` for equipped player guns with fewer rounds loaded than their magazine size and total ammo allow. Zero loaded with ammo remaining means the packed cooldown is the time left to reload. The server keeps reloads running while weapons are holstered. Clients use the total ammo display when the array is absent.

The server tracks recovery separately for each weapon. When the snapshot includes `cuts`, bit 4 of the requested weapon field signals a quick Chainbreaker strike. The low three bits still identify the selected gun and bit 3 retains the manual pickup preference. The server checks Chainbreaker recovery and reach. Optional `cuts` lists swinging slots and `impacts` carries shooter slot, hit type and remaining marker time. Optional `pounds` lists airborne pilots winding up a charged strike. On landing the server checks range and cover again, applies damage and knockback and includes the slots that triggered a shockwave in `slams`. Clients use the discharge timestamp to play the effect once. Older clients ignore these fields.

A quick melee press can start a Glory Kill only against a visible, stunned monster within seven meters on the same level. The server selects one target from the press direction, checks the path, moves the pilot with normal collision checks and confirms contact before awarding the kill. The pilot takes no damage during the sequence. Other hits cannot kill the grabbed target before impact.

The server combines shotgun pellets per target and applies armor before checking health. Lethal damage kills immediately. Damage can stun a surviving monster once per life. The threshold is 50% of starting health for swarms and 25% for other tiers.

Only a confirmed Glory Kill adds Heat. Each awards 25 points, up to 100. Charge persists within a life and round. At 100, the server grants six seconds of Riftburn bonuses and stores one blast independently of that timer. The blast flag and full meter clear together on a successful discharge. Holding a blast blocks further charge. After discharge, Glory Kills immediately add Heat again. Partial charge survives the end of Riftburn, and reaching 100 starts a fresh six-second bonus.

Optional `finishes` rows contain `[pilotSlot, monsterSlot, startTime, landed]`. Each pilot and monster can appear once per snapshot. The pilot’s client animates from the server start time, waiting for `landed` to change from 0 to 1 before showing the impact. Contact resolves at 0.38 seconds and control returns at 0.62 seconds. Older clients can ignore these rows.

Optional `meleeLocks` lists pilots lunging or recovering. `executions` identifies dead monsters killed by an execution, and `campers` identifies stationary pilots attracting enemy attention. Each list contains distinct slot IDs. The client triggers blood effects once on the transition to death. A swarm slot switching directly to a gunship portal keeps its death count and skips the kill effects.

When the server sends `combat`, bit 5 of the weapon field means the grapple button is held. The server uses the aim from the first input sample of each press and enforces the cooldown. Newer samples can change the camera before the next simulation tick without redirecting the shot. Enemy grapples reference a player slot in `combat`. For terrain, that slot stays at -1 and the optional `anchors` array carries `[slot, x, y, z]` for active pulls. The client checks each anchor against the incoming map. An empty array indicates support for terrain grappling. Without this field the client only predicts enemy grapples.

Middle-click holds the grapple input through one cast and pull. A second click cancels it. While the grapple bit is set, the client refreshes stationary input every 500 ms. The optional `cables` rows carry `[slot, age, castDuration, pullDuration, 0, 0, airborne]`. Times are in seconds. The two reserved zeros preserve the row layout for older clients. The combat row still caps the remaining pull at 0.68 seconds for those clients.

The optional `lines` array signals support for the 20-meter terrain range and partial pulls. For a platform landing, `[slot, x, y, z]` places the cable on the visible surface while `anchors` gives the landing position. A blocked climb or a hit under a bridge uses `[slot, x, y, z, age, castDuration, pullDuration, airborne]` in `lines` alone. These pulls preserve collision and never snap the player onto a platform. An untargeted cast gives no impulse and starts no cooldown. Older clients receive the resulting movement without needing to interpret the new field.

The arena queues a jump during a platform pull until the player lands. Optional `grappleExits` rows carry `[slot, until, vx, vy]` for the following 0.22 seconds. The client uses this approach velocity to predict a late jump. A timed jump reduces the remaining hook cooldown to 0.38 seconds. The server preserves glide for 0.52 seconds and sends at most 0.28 seconds of lookahead per combat row for older clients.

The optional `rifts` snapshot array lists opening enemy portals as `[slot, startIndex, enemyId]`. The index selects a start on the current map. The bot stays dead until its countdown reaches zero. The last 0.7 seconds drive the animation, so late joiners see the same stage. An absent array means no portal previews.

The arena rolls temporary pickups on human kills of bots. The optional `enemyDrops` snapshot array holds up to 16 entries of `[x, y, gun, secondsRemaining]`. The gun field uses the internal ammo index or `-1` for health. These items expire after ten seconds. Consumers treat a missing array as empty. Fixed pickup timers and weapon cache positions keep their existing order.

The optional `collections` array repeats each living player's latest successful supply pickup for 0.66 seconds. Each row is `[slot, pickupTime, item]` in arena time, with `-1` for health, `-2` for armor or an internal ammo index. Only the collector plays the gesture. The client uses the pickup time to skip elapsed frames and ignore repeats, including pickups already present on join. Missing arrays mean no gestures. The normal player state still determines health, armor and ammunition.

Other powers use the optional `power` object instead of `berserk`. Its `kind` names the drop, and `until` gives the deadline for the warning, the orb (with `x` and `y`) or the active effect (with a `holder` slot). Phantom can include a `reveal` deadline for bot visibility. Overdrive sends full ammo counts for owned guns while the server preserves finite supplies. The optional `frost` array lists slowed fighters as `[slot, secondsRemaining]` for up to two seconds, even after the attacker loses Frostbite.

For a Berserk holder, `berserk.endsAt` gives the expiry time of the 12-second effect. The arena caps `berserk.until` at ten seconds ahead of the snapshot time so older clients keep accepting frames. When `endsAt` is absent, clients use the original ten-second timer and `until`. Drop warnings and unclaimed orbs still use `until` alone.

The arena measures Kingslayer holds and fires once on release. Aim assist leaves a shot on its original line if it already intersects a fighter. A bolt hits each fighter once up to the first solid surface. Its circular hit area grows from a radius of 0.8 meters to 2 meters with charge, catching enemies above or beside the center of the shot. Cover blocks hits from the sides of the bolt. Exposed monsters die without a stun, while pilots take charge-dependent damage. The fire input uses 1 for held, 0 for released and -1 for cancellation. Stale input cancels the charge. Snapshots carry `charging` pairs of `[slot,seconds]` and a `railPower` fraction per bolt in `rails` order. Clients can omit these optional fields when reading older snapshots.

Bastion uses the same airborne representation during powered flight. Above the walls it sends the same safe fallback position.

Public clients send `impSeats: true` in the nickname handshake. When every player supports it, the arena adds four Imp-only seats to the eight regular seats for a lone player. Each additional player removes one extra seat until only the eight regular seats remain. For one through eight people, the available slots for monsters and AI pilots total 11, 9, 7, 5, 3, 2, 1 and 0. AI pilots can finish their visits even when people fill the room. The server recalculates the count on joins and departures without moving existing players. Public rooms with older clients keep the eight-seat minimum. Private rooms include only connected players, regardless of client version. Health, Guard and human respawn bonuses count human players only. Monster rows keep an empty nickname and the four legacy skin IDs. The Imp uses skin 0 with tag `-2` so older clients can show the crowned skeleton. Human tags and suits are unchanged.

The suit parameter accepts four original characters followed by the IDs in `image-assets/avatars/roster.json`. The packed player ID and score field `suit` stay in the legacy range 0 through 3 (character ID modulo four). With expanded characters, `avatars` follows snapshot row order with zero for bots. New high scores for those characters include `avatar`. Clients fall back to the legacy ID when either field is absent. The nickname handshake accepts an optional `color` index from 0 to 31. The arena assigns the nearest unused hue on a conflict. An absent or invalid preference defaults to the seat color if available. The optional snapshot array `colors` follows player row order, including placeholders for bots. Clients fall back to seat colors when it is absent.

During respawn, an optional ninth field carries the killer's slot if the kill has left the three-entry feed. The browser derives streaks and revenge from these snapshots and plays the bundled announcer clips locally. These features require no additional messages or persistent writes.

The first reservation starts the room timer. The first active player starts the match. The last active player leaving ends the public simulation even if other reservations are pending. The timer stops when the room has no clients or reservations. Each simulation has its own clock, roster, sockets and input keys. Empty rooms consume no simulation time.

The client and arena share the nickname rules in `src/nicknames.js`. The server replaces rejected names with generated suggestions and filters saved records on both reads and updates. Rendering uses canvas text and text properties. Keep snapshot validation compatible with existing players when revising the moderation list.

The title screen reads `GET /scores` when first visible and again on return from a public match. A direct invitation skips the leaderboard and its portraits until the player visits the menu. A private game reuses an existing board. The browser and Cloudflare can cache this public response for 60 seconds. Each uncached visit costs a Worker request and an edge miss also reads the matchmaker. No score polling runs during gameplay. When a public round ends, the host saves up to five positive human scores locally. One transaction retains the best five distinct nicknames across all arenas, writing only if the list changed. Records rank by frags alone. Ties retain the existing order, then roster order for new entries. The response includes nickname, frags, suit and assigned color. Older entries without a color use the default suit color. No client can submit a score through HTTP.

With a compatible `workerd` executable on PATH or selected by `WORKERD`, run `pnpm arena` followed by `node tests/arena-runtime.mjs`. The test uses only loopback and a temporary SQLite directory. It exercises real client input sessions, forced input disconnection and recovery, private room isolation, spectators, legacy handshakes, malformed input, all 200 public seats, overflow and vacancy reuse. Add `--rotation` to hold 20 active players through the next map and compare stored scores with the completed round. Add `--split` to check 20 separate private rooms, 10 private pairs, then eight public players alongside six private pairs. This exercises the full set of input prefixes, roster isolation, invitation expiry, slot reuse and controls. The loopback fixture supplies synthetic visitor addresses and tests a fourth creation attempt and an allowed join from one address. Add `--capacity` to test 72 seats and then all 232 seats with one full private room. The test reports minimum frame and input counts. Run saturation tests locally only.

### Launch capacity

One host serves up to 200 public seats (ten rooms of 20) and 32 private seats shared across up to 20 rooms. Neither pool borrows from the other. AI pilots and legacy spectators do not consume player seats. **232 is the admission ceiling.** All matches share one CPU, memory budget and failure domain. Heavy traffic can slow every room and a host restart disconnects everyone. The first rollout also invalidates active private links and leaves previous hosts' short-lived AI checkpoints behind. The existing leaderboard stays on the same object.

At 0.128 GB for 86,400 seconds, a continuously active host consumes 11,059.2 of the [13,000 GB-s daily Durable Objects Free allowance](https://developers.cloudflare.com/durable-objects/platform/pricing/). That leaves 1,940.8 GB-s per UTC day for other objects on the account. The same duration covers 20 people in any combination of rooms, even one private room each. A room that remains open after a burst stays on this same host.

The [Workers Free allowance](https://developers.cloudflare.com/workers/platform/pricing/) and Durable Objects each have a separate 100,000-request daily limit. Estimate requests from visits and input rate, not just concurrent seats. At 20 occupied seats and ten minutes per visit, there are 2,880 visits per day. At 6.5 inputs per second each visit needs about four input sessions. Include one primary upgrade per visit and up to two public score requests or one private score request. A direct invite can skip the title screen.

| Daily traffic for 20 seats | Worker requests | Durable Object requests before score reads and primary messages |
| --- | ---: | ---: |
| Public only | 20,160 | 14,400 |
| 8 public, 12 private | 18,432 | 14,400 |
| Private only | 17,280 | 14,400 |

Under those assumptions, 32 continuously occupied private seats would use about 27,648 Worker requests per day including score requests. The Durable Object would handle about 23,040 requests per day before score reads and primary messages. Review measured account-wide usage, input fallback and reconnect rates before increasing the cap. The seat limit alone cannot guarantee daily headroom.

Each input session uses one Worker upgrade and one Durable Object RPC session. Add one Durable Object read request per score cache miss and one request per 20 incoming primary WebSocket messages, including nickname handshakes and fallback controls. For example, 5,760 score misses and five primary messages per visit bring the public estimate to 20,880 requests. Sustained fallback at 6.5 controls per second for 20 players would add 561,600 requests per day. Check input reconnects, visits, account-wide requests, storage operations and CPU separately. The [per-object throughput limit](https://developers.cloudflare.com/durable-objects/platform/limits/) is soft. Local tests cannot establish sustained hosted throughput.

### Round timing and delivery

The Worker derives each public arena’s map, two-minute round and five-second intermission from its room index and the server clock. Each minute has a possible AI arrival in the first 20 seconds. The Worker skips two consecutive arrivals in each ten-minute block, with timing that varies by room and block. Each visit ends 9 to 18 seconds before or after the second subsequent slot, even if that slot is skipped. This gives a lone player about a minute without AI pilots per block. Monsters still spawn.

Reopening a room requires checking at most three visits. The room index and visit number determine the pilot’s identity, preferred color, appearance and play style. Normal nickname and color conflict rules still apply.

On the first opening of a public round, the Worker estimates earlier frags and deaths against the swarm and simulates up to five seconds of combat in 50 ms steps before spawning the player with full protection. All connected players share one live simulation. When the last active player leaves, the host saves the round start, closing time and each AI visit’s ID, frags, deaths and accumulated time in an empty arena under one Durable Object storage key per public room.

The next opening reads that key once. Within the same round, returning pilots gain estimated frags and deaths for the time the room was empty. The room, visit and round determine separate, repeatable sequences of random intervals for frags and deaths. After the first event of each kind, rookies, regulars and veterans average 12, 9 and 7 seconds between frags and 12, 15 and 17 seconds between deaths, respectively. Only events in the newly elapsed time count, so splitting an absence across several visits gives the same totals. A new pilot gets credit only from their arrival or the round start, whichever came later. Scoring stops at the round deadline and a new round ignores saved totals. Empty rooms need no simulation or alarms. Private rooms keep their own opening map and timer.

The matchmaker reads the lowest displayed overall score once on a cold start and refreshes it after score transactions. All public rooms share this cached value. Pilots use it to adjust their error rates without polling the leaderboard. An empty or unavailable board defaults to normal behavior.

Each snapshot carries the map index, round number, remaining seconds and intermission countdown. The Worker sets one wall-clock deadline, independent of the physics tick rate. Late arrivals take the current state without restarting the clock. Deployments can disconnect players and reset the match.

For a compatible server update, dispatch **Arena delivery** on main after the exact commit passes CI, then verify the WebSocket before dispatching **Production delivery**. Follow the [dashboard secret delivery requirements](#dashboard-access) along with the Worker-specific deployment credential and CI artifact checks. Keep the workflow pin and the Infisical identity's bound claims in sync. Rotate the scoped credential in Infisical before expiry. Roll back by restoring the known-good game and Worker sources, passing CI and repeating delivery.

For an authorized production check, run `node tests/shared-host.mjs --live` with Node 24.2 or newer. It briefly connects two players to a public room and two pairs to separate private rooms. The opt-in `probe=host` handshake returns a random marker generated once per active Durable Object instance. The check compares all six markers during overlapping play, checks roster isolation, matches frames within each pair and verifies input acknowledgements. Normal connections omit the marker. It changes on object restart and carries no credentials or durable ID.

Run `node tests/live-room.mjs` concurrently on two machines with Node 22 or newer. Use a quiet period with space for both clients in the same arena. Clients in the same arena should report the same slots and matching frame digests at common round times. Verify that a player already in the arena sees the other nickname with **JOINED** and then **LEFT** when the other player exits. The remaining player should stay in the same round. To check a transition, stay connected in both games through zero and the five-second results screen. Both should enter the same next map with unchanged names and fresh scores. This test briefly occupies two public player slots.

## Early Hints

Keep the public asset origin in the HTML response’s preconnect `Link` header.
Cloudflare can send it in an HTTP 103 response while the page loads. A cached
response may arrive first.

## Mobile preview

The public site routes phones and tablets to a preview before starting the game loop, matchmaking or score reads. GA4 and Sentry start on both layouts. The preview records a page view without a `game_open` event. The stats route stays separate. Desktop browsers use the keyboard and mouse menu even in narrow windows. The page rechecks device capabilities on resize and pointer changes. It reloads if the device switches between desktop and mobile, including when enabling device emulation after startup. Changing width or orientation alone keeps the current view. The offline file displays a desktop requirement on mobile and contains no video.

The preview uses the existing cover and wordmark. The poster lives in the lazy showcase module. Only pressing play requests the separate, inline MP4 module through the versioned Vite graph. Keep it below the publisher’s 16 MiB object cap including base64 overhead. Check the fixture, asset receipt and actual mobile playback before releasing. The 30-second launch trailer features recorded gameplay from all six arenas, game sounds, announcer clips and an original score. Set the playlist ID in `src/showcase.js` only after verifying all six approved YouTube videos are public. Until then the page makes no YouTube request.
