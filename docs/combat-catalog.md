# Enemy variants and shared weapons

[The combat catalog](../src/combat-catalog.js) supplies the browser, offline game and arena server. Each map selects one enemy per threat tier. The seven weapons use the same slots, stats, artwork and audio across all six maps. See the [enemy](playing.md#enemy-tiers) and [weapon](playing.md#finding-weapons) tables for the names in each arena.

## Choosing a tier

Choose the closest existing combat role. Enemy tiers determine unlock time, spawn weight and whether a second living copy is allowed. The weights below apply to unrestricted bot seats with every tier eligible. The [player guide](playing.md#enemy-tiers) covers reserved seats, unlocks and late-round changes.

| Tier | Default | Type | Movement | Intelligence | Attack | Range (m) | Base → late weight |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Imp | Swarm | Ground | Basic | Melee | 0.83 | 45 → 30 |
| 2 | Ravager | Charger | Ground | Reactive | Melee | 1.03 | 28 → 26 |
| 3 | Veil | Skirmisher | Ground | Tactical | Hitscan | 4 | 16 → 23 |
| 4 | Bastion | Gunship | Flying | Tactical | Projectile or exhaust | 2.4 to 11 | 8 → 14 |
| 5 | Crowned Skeleton | Hunter | Ground | Adaptive | Projectiles, floor hazards or rockets | 12 | 3 → 7 |

After the tier draw, `joinChance` controls whether a reinforcement tries to follow an earlier portal of its own tier. The first portal sets the direction and starts a four-second timer. `packSize` includes the first enemy. Swarms always try to pair up, chargers try 40% of the time and skirmishers try 10% of the time. A pair needs a safe spot and fewer than two contacts within 12 meters of the pilot. Visible opponents and pending portals count. The two unique tiers spawn independently.

Intelligence describes observed tactics. Basic enemies chase visible targets. Reactive enemies time a rush and recover. Tactical enemies manage distance or firing angles. Adaptive enemies prioritize vulnerable targets, dodge and lead shots. Changing this tag alone leaves the AI unchanged. The offline Bot Skill setting applies separately.

Weapon tiers match keyboard slots. Tier 0 is always available and tier 1 is the starter. Six caches open with tier 2. Four more sites introduce slots 3, 4, 6 and 5 in that order at their [unlock times or offline frag thresholds](playing.md#finding-weapons). Kingslayer unlocks last and has the lowest weight because its piercing shots kill every exposed monster in their path. The round clock controls online availability. A respawn draws only from unlocked tiers, using their relative weights. Enemy rewards share that ceiling. The table shows the full draw. Higher tiers can have shorter reach. Black Halo hits every exposed enemy in view within five meters.

| Tier | Weapon | Type | Delivery | Reach (m) | Respawn chance |
| --- | --- | --- | --- | --- | --- |
| 0 | Chainbreaker | Blade | Melee | 1.35 | Always held |
| 1 | Ghostlight | Pistol | Hitscan | 12 | Starter |
| 2 | Spite & Malice | Dual pistols | Hitscan | 9 | 54% |
| 3 | Gravebell | Shotgun | Hitscan | 6 | 28% |
| 4 | Black Halo | Coil | Area | 5 | 14% |
| 5 | Kingslayer | Piercing rifle | Projectile | Until terrain | 1% |
| 6 | Hellmouth | Rocket launcher | Projectile | 16 before splash | 3% |

The catalog derives `band` from delivery and maximum range. Melee has its own band. Ranged attacks are short up to 6 m, medium above 6 through 10 m, and long above 10 m. Hitscan resolves immediately, area affects exposed targets in range, and projectiles travel over time. Enemy loadouts refer to weapon **tiers**. The tier table gives template values. The named enemies below override the default attack behavior in [the simulation](../src/game.js). Hunters can also use tier 6 if they find rockets.

| Tier | Crucible | Frost Vault | Cinder Spire | The Drowned Mint | The Widow’s Orchard | The Last Meridian |
| --- | --- | --- | --- | --- | --- | --- |
| Swarm | Wick lunges after 0.22 s | Skitter leaps after 0.32 s | Clamp snaps after 0.28 s | Clink snaps after 0.26 s | Pip hops 0.8 m after 0.26 s | Tick dashes 1.1 m after 0.24 s |
| Charger | Penitent swings across a 1.1 m arc | Tusk charges at 8 m/s and stuns itself on a wall | Piston sends a 5 m/s ring out to 4.6 m | Striker punches a 1.38 m lane after 0.5 s | Tine strikes two 3 m strips with a 1 m gap after 0.65 s | Pendulum sweeps low after 0.65 s |
| Gunship | Thurible marks a bomb landing and leaves fire for 2.45 s | Manta’s blades converge on the original target point | Bellows dives and pushes fighters in a 5.8 m cone | Tally strikes across the lane at 0.82 s and 1.22 s | Vesper strikes a ring from 1 to 2.2 m after 0.9 s | Orrery fires center, left and right at 0.22 s intervals |
| Hunter | High Judge fires four bolts or marks three pillars | Whiteout fires five piercing shards or raises a line of spikes | Foreman spins up for 0.57 s or launches four mortars | Mintmaster fires three coins or drops two simultaneous seals after 0.78 s | The Widow fires hooked seeds or marks two sites 0.5 s apart that burst 1.35 s after the first mark | The Astronomer fires paired bolts or hits two outer lanes at 0.9 s and the center at 1.45 s |

When targeting a human, monsters and AI pilots share two attack openings. Space starts by at least 160 ms and check planned release times for a 120 ms gap. Keep each opening through the attack and at least 320 ms after release. These checks happen before the attack begins. Existing projectiles, floor hazards and human inputs continue independently.

AI pilots lock aim 420 ms before a normal attack and 520 ms before a heavy attack. Standard monster projectiles lock yaw and elevation 320 ms before launch, or 420 ms for rockets. Dedicated melee, laser, torch and hazard timings take precedence. Keep the same aim through the High Judge’s four bolts and the Foreman’s rotary burst. A new attack should call `commitAttack` before spending ammo or starting a cooldown.

Hunter specials first become available after 2.4 seconds of combat and recharge in 5.4 seconds. Breaking a crown interrupts the cast. Placed marks stay at their original coordinates. Each ice fan and each line of spikes can hit a given opponent only once.

All skirmishers use the starter slot and a four-meter range. Offline, Ghostlight can interrupt every Mirror, Scrivener, Grafter, Parallax and Welder windup and the Cantor's charged follow-up shots.

- Cantor fires a `wave` at 5.5 m/s. Its damaging front grows from 0.13 to 0.59 m in radius and stops on the first enemy or terrain hit.
- Mirror locks a `laser` ray for 0.7 seconds, then hits the nearest exposed opponent on that ray. The 0.18-second beam fade deals no further damage.
- Scrivener locks the same ray for 0.65 seconds with a gold sight line.
- Grafter closes two green blades over the locked ray in 0.6 seconds.
- Parallax tracks for 0.4 seconds, then holds the cyan sight still for 0.35 seconds before firing.
- Welder primes its `torch` for 0.5 seconds, sweeps 60 degrees in 1.2 seconds and vents for 0.85 seconds. The jet keeps its initial elevation, widens with distance and stops at terrain. Each exposed target in the flame takes 6 base damage every 0.1 seconds.

## Assigning variants to a map

1. Append to [arenas.json](../src/arenas.json) to preserve existing map IDs. Use the same square dimensions as the opening layout. Set `theme` to 0 for Crucible, 1 for Frost Vault, 2 for Cinder Spire, 3 for The Drowned Mint, 4 for The Widow’s Orchard or 5 for The Last Meridian. This selects the elevation rules, scenery, lighting and sprite alignment.
2. List five `enemies` keys in tier order. The catalog generates uppercase names, turns hyphens into spaces and inherits the stats of each template. Reuse a key only within its tier. The simulation recognizes specific keys for behavior such as Skitter’s leap and Manta’s paired blades.
3. Set `sheet` and `track` to the names used in `src/<sheet>-enemies.webp` and `src/<track>.mp3`. Maps can share either asset. The web and offline builds read the same catalog. Follow the sheet layout below.
4. Update the roster expectations in `tests/catalog.cjs`. Run `pnpm test`, `pnpm build --mode test` and `pnpm offline`. Check the first-person view, pickups, enemy poses and attacks on each map. Preserving spawn odds does not guarantee identical combat difficulty.

The Worker stores identical packed tile grids once, even when maps have different rosters. The scale test cycles through 256 synthetic maps with 1,280 variants and 512 character IDs. It checks the packed simulation against the 500,000-byte Worker upload limit. Check actual bundle size and publisher limits as content grows. This test does not increase simultaneous player or enemy counts.

Map and tier together identify an enemy variant for late joiners. Keep client and arena catalog revisions in sync. Supporting multiple variants of one tier at once would require a way to distinguish them in multiplayer snapshots.

## Multiplayer weapon effects

The optional `strikes` list carries slot, attack index and time since release. Negative values show the windup. The `zones` list carries owner slot, hazard index, age, floor position and launch position. The `shapes` list links each projectile row to a visual variant and wing direction. Keep these indices stable for the arena and client. The server resolves hits, walls and damage.

Optional skirmisher lists let players joining mid-attack see the same path as the arena simulation. The `waves` list identifies Cantor shots by index in the existing projectile rows. The `lasers` list carries the Mirror or Scrivener slot, horizontal direction, slope, unobstructed distance and time to fire. Negative time indicates the fading beam. The `torches` rows carry the Welder's slot, time since ignition, slope and unobstructed distance. Negative time indicates the windup. The packed facing supplies the current sweep direction.

The arena repeats each player's latest shot for up to 240 ms in the optional `discharges` list. Each row carries the player's slot, shot time, weapon ID and left-pistol flag. A newer shot replaces the previous one. Observers use the shot time to play the animation and positional sound once, even if they missed the muzzle flash or the shooter ran out of ammo and switched weapons. Joining mid-shot does not replay the sound. Older arenas still use the flash and cooldown timers.

## Sprite sheets

The [cyan travel portals](../src/portals.webp) share a transparent 6 × 4 sheet across all maps. Read the 128 × 184 frames left to right, then top to bottom at 16 fps. Keep the rim fixed and use fully transparent pixels outside it so the wall shows through. Fiery enemy openings use a separate floor effect.

The [jump plate sheet](../src/launch.webp) contains four 128 × 128 tiles. The top row holds the green and blue lifts. The bottom row holds the violet lift and the gold ramp, which points north in the source art. The [renderer](../src/launch-art.js) rotates the ramp to match its launch direction and animates the floor glow and floating markers over 1.5 seconds. Each lift displays one upward chevron per tier.

Monsters and pilots share [16 facings and five key stages of a fall](../src/actor-frames.js). Both render bodies at 160 × 128 pixels. The extra width on a finished pilot sprite leaves room for weapons and muzzle flashes. The game builds intermediate poses at native resolution from the painted keys below.

Each enemy WebP contains 20 columns and 15 rows of 160 × 128 tiles. Each tier occupies three rows, read from left to right. Keep the feet on the same baseline even as bodies fall.

| Tiles within tier | Facing | Frames in order |
| --- | --- | --- |
| 0–14 | Front | Four steps or wingbeats, ready, hit recovery, windup, strike, recoil, hurt, five stages of death |
| 15–25 | Front right | Two extra steps, ready, stride, windup, strike, hurt, four stages of collapse |
| 26–36 | Right | Same order as front right |
| 37–47 | Back right | Same order as front right |
| 48–58 | Back | Same order as front right |
| 59 | Reserved | Empty |

The Drowned Mint, The Widow’s Orchard and The Last Meridian use [native pose sheets](../image-assets/enemies) with five rows in enemy tier order. The eight columns contain five views from front to back, windup, contact and the fallen body. The [animation packer](../scripts/pack-enemies.mjs) moves the limbs, weapons, wings and armor around each enemy’s joints and bakes the results into the runtime WebPs.

Run `node scripts/pack-enemies.mjs` with ImageMagick 7 and `cwebp` installed to rebuild these three atlases. Run `node scripts/pack-enemies.mjs --check` with ImageMagick to verify the shipped WebPs without rewriting them. Each enemy needs 59 distinct silhouettes, a clear margin and an empty reserved cell. The check compares visible pixels at 50% opacity after aligning each silhouette to its upper left bounds. Color changes and translations alone cannot create a new pose.

Glory Kills use tile 9 from each tier at its native 160 × 128 resolution. Keep smoothing off for monsters, including the severed head, hull strips and armor shards. The hands and weapons use their own smoothing setting. The cross and uppercut start moving forward at 240 ms and hit at 380 ms. Rotate the cached leather sleeve around the cuff so it keeps its shape through the swing.

The [enemy renderer](../src/map-art.js) selects the nearest 22.5° view relative to the observer. It projects four intermediate views and mirrors seven angles for the left side. Avoid lettering and other details that must stay on one side. Set the shared blood palette by arena theme in [blood.js](../src/blood.js). The gunship slam splits the front hurt frame into four strips, each 40 pixels wide. Keep visible hull artwork in each strip. Align the face anchors in [execution-view.js](../src/execution-view.js) and the torso anchors in [map-art.js](../src/map-art.js) with the front hurt frame. The close-up and the fallen pieces share the torso anchor and cut angle. For skirmishers, trace the head in `heads` in the same frame, with the closing edge across the neck from right to left. The decapitation close-up and rolling head use this outline. Set the hunter’s visible forehead positions in `brows` and the [light anchors](../src/enemy-light.js) in source tile pixels. The renderer moves those points with the artwork.

All 30 enemies play 16 movement frames per direction. The [joint solver](../src/enemy-motion.js) moves the nearest of four steps to each quarter unit of stride phase. For The Crucible, Frost Vault and Cinder Spire, the renderer also follows the contours of the adjacent painting. Their angled walk keys play in the order 2, 0, 3, 1. The last three arenas use the joint positions from the sprite packer. The lighting cache keeps each step separate and shares mirrored views. Grounded monsters bend their knees and lift the swinging foot. Flying variants fold their wings, bank or drift. Online, the client interpolates stride phase between snapshots while using the latest monster position and aim. Each direction also has separate ready, recovery, windup, strike, recoil and hurt poses. Angled recoveries and recoil use the stance as a base, and the collapse starts by buckling from the hurt pose. Monster deaths play 22 poses at 30 frames per second, including the resting pose at 0.7 seconds. The renderer follows the outlines of the five key drawings, with separate motion for the upper body, legs and wings. The first three arenas reach the ground on the fourth drawing and the last three on the third. The timer follows the age of the remains, so delayed frames skip ahead and the body stays still after settling. Pilot falls and executions use their own animations.

Across all arenas, windup and contact each have 12 pose samples. Shot recoil has four and settling has three. Short attacks may skip samples at lower frame rates. Contact starts at the simulation’s impact time. The High Judge, Foreman, Orrery and Widow repeat the kick for each shot. The Piston uses separate raised and grounded ram paintings for its frontal slam. The Welder follows the prime, burn and vent phases of the torch. Keep the visual windows in [map-art.js](../src/map-art.js) aligned with the attack and laser timers in [game.js](../src/game.js).

Check a circle around a stationary enemy, then watch a strafing enemy fire. It should face its target even when moving sideways. Check the planted foot, wing tips and attack lights around the full cycle.

Human and AI pilots face 16 directions. The [player renderer](../src/models.js) rounds the pilot’s heading relative to the viewer to the nearest 22.5° and uses that angle for the armor, helmet and weapon. The [multiplayer suit sheet](../src/suits.webp) starts with a 40-pixel strip of four front and four profile heads. Below it, 16 rows each contain five 160 × 128 body sprites facing front, front right, right, back right and back. Blue enamel takes the player's color. The [additional characters](../image-assets/avatars/README.md) share the body frames and supply their own heads.

The [turn sheet](../image-assets/avatars/turns.webp) adds front three-quarter, rear three-quarter and back views for every character. For the four intermediate angles between front and back, the renderer projects the painted armor and helmet onto curved surfaces and positions the running legs separately. Mirroring the seven angled views completes the circle. Update helmet and grip centers in `suitPoses` when changing the art. Check turns in both directions, especially where the rear helmet meets the collar and the weapon passes behind a shoulder. Badges always show the face from the front.

Rows count from zero below the head strip. Row 0 is ready and rows 3 through 5 show jumping, firing and melee. Hits use row 6 or the sideways stagger in row 14 for 120 ms. Rows 7 and 15 each play for 70 ms during recovery. The client remembers the impact bearing across snapshots. Older arenas without bearings use the general flinch.

Human and AI pilots share an eight-frame run cycle. Rows 12, 1, 13 and 2 supply the passing and extended poses. The rear view swaps the two passing rows. The renderer adds push-off and landing poses for each leg, advancing one frame every half unit of the interpolated stride phase. This preserves the distance covered per cycle. When changing the artwork, update `legJoints` in [models.js](../src/models.js) and check that the planted boot stays on pixel row 121 in every direction.

In all 16 directions, player bodies follow the same 22 poses at 30 frames per second as enemy falls. The helmet and hips move separately as row 6 passes through the brace in row 7, then into rows 8 through 11. Weapons drop from the impact grip and bounce once. The second pistol trails by two frames. The first-person camera and hands move continuously on their own timer. Keep the standing canvas size and boot baseline throughout the fall. The final pose holds from 0.7 seconds until the remains expire. Check both sides, the rear view and a death above a raised floor.

Hellmouth uses the same `rocketRadius` for splash damage and the expanding shockwave. The blast deals damage once at detonation. The ring reaches full size after 120 ms and fades with the fireball by 440 ms. Arena snapshots repeat the detonation time, position and velocity in `rocketBursts` so clients can draw a hit even when they missed the projectile. With older arenas, clients use the last observed rocket position.

The shared `kings-arsenal.webp` sheet contains eight profiles, eight first-person sprites and two projectiles. Only the rocket uses the sheet for its side view. The renderer rotates and shortens the sprite along the projected flight path. Looking down that path reveals the nose of an incoming rocket or the glowing motor of an outgoing one. The game draws firebolts, shards, paired blades and tracers separately. Impact sparks use the active chamber’s palette. Online, the client matches bolts by shooter and expiry time and draws sparks at the last observed position when a bolt disappears. Spite (ivory, left) and Malice (black, right) have separate art in the same slot. The last three rows contain eight support hand poses and four Chainbreaker swing poses. The idle axe uses its first-person sprite. Update `regions` and `motionRegions` in [map-art.js](../src/map-art.js) when changing the crops. Draw ranged weapons from directly behind with the barrel centered over the wrist. [The weapon renderer](../src/weapon-view.js) tilts the two pistols toward the crosshair and keeps the melee swing off center. The renderer uses the shot countdown for recoil and the remaining reload time for hand movement. Each ranged template sets `magazine` in rounds and `reload` in seconds from the last shot until the gun is ready. `capacity` includes loaded rounds. Keep fire intervals and ammo rules in the combat simulation. Check muzzle flashes, the charged bolt and area effects at the new anchors.

[Collectibles](../src/collectibles.webp) share a transparent 4 × 4 sheet loaded on match entry. The first two rows hold the medkit, vest and six ammo packs in internal weapon ID order. The last two hold six power orbs, the wrist plate and the handheld kit. Update the crops in [armory.js](../src/armory.js) if the artwork moves. The floor and ammo counter use the same sprites. Keep their outlines and halos matched to the minimap colors, and check the silhouettes at 20 pixels high. Floating weapons use the original arsenal profiles.
