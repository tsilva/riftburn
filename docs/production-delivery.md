# Production delivery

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

The menu preloads one WebP cover. The preload and game use the same
800 CSS pixel breakpoint. The game starts with the opening layout and a
small index of the rotation. Opening the player setup dialog prepares the weapon
renderer, arsenal, suits, effects, audio and media index. Only visible
character choices need preview canvases. Scores reuse idle previews.
The local HUD loads the selected portrait strip. Opponents use their
legacy appearance until their directional heads are ready.

The first snapshot selects an enemy sheet and, when needed, a page of
eight layouts. Both transfers start together. The client waits for a
fresh snapshot before applying the new layout. It decodes the enemy
sheet while preparing textures, lighting, the minimap and cells.
Geometry variants share sprites. During the countdown it prepares the
next map without switching the active level or equipped artwork.
Only two maps retain prepared scenes. The Worker unpacks tiles on demand.
A cold join displays a loading screen until the scene is ready.
The offline download embeds the rotation and prepares its opening map
before play.

The Crucible and Cinder Spire share one lava texture bake. It yields between
row groups when work exceeds 5 ms. Scenery starts at 40% of each
canvas dimension on coarse pointers and two-thirds elsewhere. On touch
screens, three costly frames in a group of twelve lower the resolution.
The 10.5 ms work target leaves room for composition and network events.
The renderer can step down to 30%, 25% and 20% if the fight stays busy.
If at least five frames in a twelve-frame window still exceed 12 ms of
work or miss presentation under load at 20%, it can fall back to 15%.
Below 40%, it draws fewer weather particles and trail segments and skips
some cosmetic glow. It keeps projectile positions and collision rules.
Fast devices can restore detail during startup. After a slowdown, touch
screens require ten groups of spare frame time to raise detail one step.
With level aim, the renderer draws consecutive pixels of the same surface
in a single pass down the column. Looking up or down uses the general
projection for each pixel. The renderer reuses screen bearings and sky
rows while pitch and projection stay fixed. Stationary views can reuse
the scenery and its depth buffer until lighting or visible surfaces change.
Actors and the HUD always retain their original resolution.
The renderer checks wall cover before composing multiplayer sprites.
Adjacent columns with identical depth samples share a visibility test.
The renderer caches one badge per seat, up to 16 source masks, 96 tinted
body tiles and 160 complete poses with character heads and weapons.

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
mode as the dynamic import. Each map
loads its song when the scene is ready and music is enabled.
The media loader resolves the versioned URL through the import map and
reads the data URL without executing the response. This lets the browser
release large strings when art pages leave the cache. The production build includes each original
MP3's SHA-256 digest. The game stores compressed audio in Cache Storage
under one key per track and verifies the bytes before reuse across releases.
It keeps up to six recordings after successful storage writes.
A separate cache holds up to 16 WebP data URLs for avatar pages and enemy
sheets. The media index includes the SHA-256 of each original data URL.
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

CI checks the packaged references in `tests/package.mjs`. After promotion,
fetch the canonical homepage as Twitterbot and check that `twitter:image`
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

## Multiplayer arenas

CI builds and tests the standalone arena module from the browser game rules. Run `pnpm arena` locally to inspect the module. The server chooses public rooms and owns every online simulation. The existing SQLite Durable Object binding hosts the public matchmaker, up to ten public arenas and a separate private pool. The public Worker validates both WebSocket upgrades and forwards the primary upgrade to the selected room. The public `/health` endpoint reports the arena limit, per-room capacity, browser protocol version and internal transport.

Deploy the arena before the website. Public matches use `/ws`. A private invitation carries a random 16-character code in a `#room/` fragment. The client clears incoming codes during setup and puts the validated link in the address bar after joining. Leaving removes the code. No navigation or HTTP request is needed. The client sends it in the `riftburn-` WebSocket subprotocol on `/friends`. Only creation uses `action=create`. Forwarded links and reconnects use `action=join` and require an active player. Older eight-character clients use a separate code format. Private inputs use the same split transport with slot prefixes A through H.

The private directory serializes reservations and releases and persists up to eight code digests in slot order. The first round waits for the creator to play or another player to join. After the last player leaves, the room closes remaining spectators and incomplete joins, clears the timer and simulation, then releases the mapping. The directory checks the digest and occupancy before clearing a slot. If a notification is lost, the directory can still reclaim an empty slot when full. Legacy viewers are limited to eight per room and cannot play. Private results stay out of public scores. The public health endpoint describes only the public pool.

The matchmaker persists only the indexes of rooms to check. It reads the index once per lobby lifetime and refreshes it on successful writes. Each host reports its two public counts together, including pending reservations. Private seats never enter that response. Concurrent arrivals share a count check. The busiest available room wins, with ties going to the lowest room number. Each public room enforces its own 20-seat limit, including pending reservations. Existing players stay in their matches.

The Worker requests an internal reservation from the matchmaker. It has five seconds to claim that seat directly in the selected room. The room owns the primary WebSocket at `/ws`, sends snapshots directly and releases the seat on close. Older clients can send all controls on this socket. The public Worker performs no per-frame work on that path. Abandoned reservations, missing nickname handshakes and silent clients expire automatically.

The primary handshake includes a private input key. After receiving a valid snapshot, the client sends this key as the first frame of a separate `/input` WebSocket. The creator defers that upgrade until the first gameplay sample. Menu heartbeats use the primary socket in the meantime. An input socket silent for 22 seconds releases its RPC target even if the primary connection disappeared without closing it. Keep it out of URLs, logs and broadcasts. The Worker binds one RPC target to that seat. Each sample has an increasing sequence number. The room ignores late or duplicate samples and includes acknowledgments in player order with the next snapshot. Calling the Durable Object stub per input would open a new billable session each time.

Input sessions renew after 1,000 commands, bounding the work per invocation. Controls travel immediately over the primary socket during setup and renewal. If the input session fails or acknowledgments stop advancing for 750 ms, the client resends the latest unconfirmed command directly and reconnects only the input channel with backoff. The simulation, player ID and score stay with the primary connection.

The lobby remembers full rooms in memory for up to five seconds. The first departure from a full room clears the hint through an internal request. Expiry covers lost notices. Partial rooms are always ranked by live counts. If all reachable rooms are full and another room is unreachable, the client treats the failure as an outage. Confirmed capacity limits trigger automatic retries after 10, 20 and then 40 seconds, each with up to five seconds of random delay. If a retry comes due in a hidden tab, the browser waits until the game is visible again. An input-only reconnect waits for gameplay to resume. Four consecutive connection failures stop automatic attempts and offer a retry or a return to the menu.

Clients sample controls every 50 ms. Movement changes, jumping, weapon selection and firing send the current aim on that sample. Held fire preserves every aim change. Between shots, small camera changes can wait up to 150 ms while moving or 250 ms while stationary. Unchanged active controls refresh after 500 ms, before the simulation's 850 ms timeout. Idle clients send a heartbeat every ten seconds. The server continues sending snapshots every 50 ms.

The optional arena snapshot field `incoming` repeats the latest hit per player for 260 ms. Each row carries the player slot, simulation time in seconds, world bearing in radians and damage before armor. Clients use the time to avoid replaying the same hit and resolve the bearing against their own facing once. Older arenas still trigger a general damage flash.

The sprint input uses bit 0 for held sprint and bit 1 for a new air dash press. The server normally allows one dash per landing, independent of the double jump. Haste allows another dash after each one finishes. An airborne kill restores a spent dash once per flight. The optional `dashRefunds` slot list distinguishes this from a pending local dash. Optional `airDashes` entries carry `[slot, directionX, directionY, secondsRemaining]`. Zero seconds marks a spent dash until landing.

The browser and Worker share the movement code for ramps, portals and gravity fields. Fields launch players along the direction they moved into the tile after collision checks. A second jump near the apex clears the tallest column. The server allows one midair jump per landing and lists the slots that have used it in the optional `airJumps` array. Movement, landing and shot collision use the rendered height of each wall. Players can stand on roofs and walk off the edge. The Worker resolves Hellmouth blasts.

Player rows use airborne value 1 for a normal jump or fall, 2 for a ramp or Hellmouth boost and 3, 4 and 5 for green, blue and violet lifts. For high flights and rooftops, the ordinary position fields carry a walkable fallback capped at height 5. High violet lift flights inside the legacy bounds retain the exact `[x,y,z]` airborne field. Other positions requiring a fallback use `elevated` entries of `[slot,x,y,z]` so the jump type stays intact.

Every spawn grants Chainbreaker and Ghostlight with 48 rounds. The arena switches players to the next loaded gun when both the magazine and reserve run out. Weapon slot 0 (Chainbreaker) uses input ID 6. The optional `blades` array lists the player slots holding Chainbreaker. Their packed weapon ID stays at 1 so older clients display their starter pistol. The six ammo counts and ownership bits still represent guns only.

The optional `magazines` array lists `[slot, loadedRounds]` for equipped player guns with fewer rounds loaded than their magazine size and total ammo allow. Zero loaded with ammo remaining means the packed cooldown is the time left to reload. The server keeps reloads running while weapons are holstered. Clients use the total ammo display when the array is absent.

The server tracks recovery separately for each weapon. When the snapshot includes `cuts`, bit 4 of the requested weapon field signals a quick Chainbreaker strike. The low three bits still identify the selected gun and bit 3 retains the manual pickup preference. The server checks Chainbreaker recovery and reach. Optional `cuts` lists swinging slots and `impacts` carries shooter slot, hit type and remaining marker time. Older clients ignore these fields.

The optional `rifts` snapshot array lists opening enemy portals as `[slot, startIndex, enemyId]`. The index selects a start on the current map. The bot stays dead until its countdown reaches zero. The last 0.7 seconds drive the animation, so late joiners see the same stage. An absent array means no portal previews.

The arena rolls temporary pickups on human kills of bots. The optional `enemyDrops` snapshot array holds up to 16 entries of `[x, y, gun, secondsRemaining]`. The gun field uses the internal ammo index or `-1` for health. These items expire after ten seconds. Consumers treat a missing array as empty. Fixed pickup timers and weapon cache positions keep their existing order.

The optional `collections` array repeats each living player's latest successful supply pickup for 0.66 seconds. Each row is `[slot, pickupTime, item]` in arena time, with `-1` for health, `-2` for armor or an internal ammo index. Only the collector plays the gesture. The client uses the pickup time to skip elapsed frames and ignore repeats, including pickups already present on join. Missing arrays mean no gestures. The normal player state still determines health, armor and ammunition.

Other powers use the optional `power` object instead of `berserk`. Its `kind` names the drop, and `until` gives the deadline for the warning, the orb (with `x` and `y`) or the active effect (with a `holder` slot). Phantom can include a `reveal` deadline for bot visibility. Overdrive sends full ammo counts for owned guns while the server preserves finite supplies. The optional `frost` array lists slowed fighters as `[slot, secondsRemaining]` for up to two seconds, even after the attacker loses Frostbite.

For a Berserk holder, `berserk.endsAt` gives the expiry time of the 12-second effect. The arena caps `berserk.until` at ten seconds ahead of the snapshot time so older clients keep accepting frames. When `endsAt` is absent, clients use the original ten-second timer and `until`. Drop warnings and unclaimed orbs still use `until` alone.

The arena measures Kingslayer holds and fires once on release. Aim assist leaves a shot on its original line if it already intersects a fighter. A bolt damages each fighter on its path once, up to the first solid surface. The fire input uses 1 for held, 0 for released and -1 for cancellation. Stale input cancels the charge. Snapshots carry `charging` pairs of `[slot,seconds]` and a `railPower` fraction per bolt in `rails` order. Clients can omit these optional fields when reading older snapshots.

Bastion uses the same airborne representation during powered flight. Above the walls it sends the same safe fallback position.

Public clients send `impSeats: true` in the nickname handshake. When every player supports it, the arena adds four Imp-only seats to the eight regular seats for a lone player. Each additional player removes one extra seat until only the eight regular seats remain. For one through eight people, the available slots for monsters and AI pilots total 11, 9, 7, 5, 3, 2, 1 and 0. AI pilots can finish their visits even when people fill the room. The server recalculates the count on joins and departures without moving existing players. Public rooms with older clients keep the eight-seat minimum. Private rooms include only connected players, regardless of client version. Health, Guard and human respawn bonuses count human players only. Monster rows keep an empty nickname and the four legacy skin IDs. The Imp uses skin 0 with tag `-2` so older clients can show the crowned skeleton. Human tags and suits are unchanged.

The suit parameter accepts four original characters followed by the IDs in `image-assets/avatars/roster.json`. The packed player ID and score field `suit` stay in the legacy range 0 through 3 (character ID modulo four). With expanded characters, `avatars` follows snapshot row order with zero for bots. New high scores for those characters include `avatar`. Clients fall back to the legacy ID when either field is absent. The nickname handshake accepts an optional `color` index from 0 to 31. The arena assigns the nearest unused hue on a conflict. An absent or invalid preference defaults to the seat color if available. The optional snapshot array `colors` follows player row order, including placeholders for bots. Clients fall back to seat colors when it is absent.

During respawn, an optional ninth field carries the killer's slot if the kill has left the three-entry feed. The browser derives streaks and revenge from these snapshots and plays the bundled announcer clips locally. These features require no additional messages or persistent writes.

Room IDs are prepared without starting simulations. The first reservation starts the room timer. The first active player starts the match. The last active player leaving ends the public match even if other reservations are pending. The timer stops when the room has no clients or reservations. Check [Durable Objects usage](https://developers.cloudflare.com/durable-objects/platform/pricing/) before high traffic events. Budget one lobby request, room occupancy probes, one reservation and one primary upgrade per admission, plus vacancy notices and retries. Each input session costs one Worker upgrade and one Durable Object RPC session. Allow one further Durable Object request per 20 incoming primary messages, including direct fallback controls. Heavy fallback or frequent short visits can exhaust the allowance. Each continuously running game host consumes about 11,059 GB-s daily before lobby and directory activity. Check actual hosted usage, session lifetime and CPU limits before assuming an entire day of capacity.

The client and arena share the nickname rules in `src/nicknames.js`. The server replaces rejected names with generated suggestions and filters saved records on both reads and updates. Rendering uses canvas text and text properties. Keep snapshot validation compatible with existing players when revising the moderation list.

The title screen reads `GET /scores` when first visible and again on return from a public match. A direct invitation skips the leaderboard and its portraits until the player visits the menu. A private game reuses an existing board. The browser and Cloudflare can cache this public response for 60 seconds. Each uncached visit costs a Worker request and an edge miss also reads the matchmaker. No score polling runs during gameplay. When a public round ends, the arena submits up to five positive human scores to the matchmaker via internal RPC. One transaction retains the best five distinct nicknames across all arenas, writing only if the list changed. Records rank by frags alone. Ties retain the existing order, then roster order for new entries. The response includes nickname, frags, suit and assigned color. Older entries without a color use the default suit color. No client can submit a score through HTTP.

With a compatible `workerd` executable on PATH or selected by `WORKERD`, run `pnpm arena` followed by `node tests/arena-runtime.mjs`. The test uses only loopback and a temporary SQLite directory. It exercises real client input sessions, forced input disconnection and recovery, private room isolation, spectators, legacy handshakes, malformed input, all 200 public seats, overflow and vacancy reuse. Add `--rotation` to hold 20 active players through the next map and compare stored scores with the completed round. Add `--capacity` to fill all eight private rooms alongside the ten public rooms, check snapshot delivery and verify both private overflow responses. The test drives 72 seats on the busiest host and then all 456 seats, checking acknowledgements and reporting the slowest client's snapshot count. The latter runs all seven hosts and all clients on one machine. Run saturation tests locally only.

### Launch capacity

There are **456 player seats** across 10 public rooms of 20 and 8 private rooms of 32. The pools cannot borrow spare seats from each other. AI pilots and legacy spectators do not consume player seats.

Count active Durable Objects, including a creator waiting alone. Public rooms 1 through 10 share five hosts in consecutive pairs. Private rooms A through D use the first four of those hosts. E and F share a sixth host and G and H share a seventh. Each room has its own simulation, timer, input keys and sockets. Removing an empty room leaves its neighbors running. A host reset can disconnect up to 72 players across three matches. Changing the grouping requires an arena rollout and can reset live games.

The [Durable Objects Free allowance](https://developers.cloudflare.com/durable-objects/platform/pricing/) of 13,000 GB-s per UTC day at 0.128 GB per active object yields 28.21 host-hours. Divide the remaining GB-s by 460.8 times the active host count. These ceilings assume a fresh daily allowance, continuous occupancy from the first slots, and no other work. Departures can leave the same number of players spread over more hosts.

| Public players | Private players | Active hosts | Duration ceiling |
| ---: | ---: | ---: | ---: |
| 40 | 32 together | 1 | Full day |
| 100 | 0 | 3 | 9 h 24 min |
| 200 | 0 | 5 | 5 h 38 min |
| 0 | 256 | 6 | 4 h 42 min |
| 200 | 256 | 7 | 4 h 02 min |

For 20 continuous public players packed onto one host, budget 11,059.2 GB-s per UTC day. That leaves 1,940.8 GB-s, about 4 h 13 min for other hosts, the lobby, the directory and other projects. The first private party can share this host. A second host running all day would exceed the Free duration limit. At six ten-minute public visits per seat per hour with four input sessions and two score requests per visit, budget 20,160 Worker requests daily. Check actual daily totals separately for Workers and Durable Objects.

At full occupancy this uses 3,225.6 GB-s per hour, down from 8,294.4 with one object per arena. The [Workers Free allowance](https://developers.cloudflare.com/workers/platform/pricing/) and Durable Objects each have a separate 100,000-request daily limit. Ten-minute visits at 6.5 inputs per second require four input sessions per player. With a primary upgrade and two score requests per public visit or one per private visit, 2,736 visits per hour cost about 17,616 Worker requests. A private guest who never visits the title screen saves another request.

For the same hour, three admission requests and four input sessions per visit use 19,152 Durable Object requests before other activity. Add 1,200 to 6,000 for one to five host probes per public visit without batching, up to 1,200 full-room vacancy notices for those departures, primary messages at 20:1, private releases, score cache misses and round submissions. A busy launch can run out of requests before duration. Check remaining account-wide budgets, retries, input rates and CPU. The [per-object throughput limit](https://developers.cloudflare.com/durable-objects/platform/limits/) is soft. A local connection test does not establish sustained hosted throughput.

### Round timing and delivery

The Worker derives each public arena’s map, two-minute round and five-second intermission from its room index and the server clock. It schedules one AI arrival in the first 20 seconds of each minute. Each visit ends 9 to 18 seconds before or after the second subsequent arrival. This keeps quiet rooms at one to three AI pilots, averaging two. Reopening a room requires checking at most three visits. The room index and visit number determine the pilot’s identity, preferred color, appearance and play style. Normal nickname and color conflict rules still apply.

On the first opening of a public round, the Worker estimates earlier frags and deaths against the swarm and simulates up to five seconds of combat in 50 ms steps before spawning the player with full protection. All connected players share one live simulation. When the last active player leaves, the host saves the round start, closing time and each AI visit’s ID, frags, deaths and accumulated time in an empty arena under one Durable Object storage key per public room.

The next opening reads that key once. Within the same round, returning pilots gain estimated frags and deaths at their usual skill-based rates for the time the room was empty. Partial intervals carry over across short visits. A new pilot gets credit only from their arrival or the round start, whichever came later. Scoring stops at the round deadline and a new round ignores saved totals. Empty rooms need no simulation or alarms. Private rooms keep their own opening map and timer.

The matchmaker reads the lowest displayed overall score once on a cold start and refreshes it after score transactions. Public rooms receive that number with seat reservations and score submission results. Pilots use it to adjust their error rates without polling the leaderboard. An empty or unavailable board defaults to normal behavior.

Each snapshot carries the map index, round number, remaining seconds and intermission countdown. The Worker sets one wall-clock deadline, independent of the physics tick rate. Late arrivals take the current state without restarting the clock. Deployments can disconnect players and reset the match.

For a compatible server update, dispatch **Arena delivery** on main after the exact commit passes CI, then verify the WebSocket before dispatching **Production delivery**. The pinned reusable uploader retrieves only the CI artifact and the Worker-specific deployment credential via GitHub OIDC. Keep the workflow pin and the Infisical identity's bound claims in sync. Rotate the scoped credential in Infisical before expiry. The server requires no runtime secrets. Roll back by restoring the known-good game and Worker sources, passing CI and repeating delivery.

Run `node tests/live-room.mjs` concurrently on two machines with Node 22 or newer. Use a quiet period with space for both clients in the same arena. Clients in the same arena should report the same slots and matching frame digests at common round times. Verify that a player already in the arena sees the other nickname with **JOINED** and then **LEFT** when the other player exits. The remaining player should stay in the same round. To check a transition, stay connected in both games through zero and the five-second results screen. Both should enter the same next map with unchanged names and fresh scores. This test briefly occupies two public player slots.

## Early Hints

Keep the public asset origin in the HTML response’s preconnect `Link` header.
Cloudflare can send it in an HTTP 103 response while the page loads. A cached
response may arrive first.
