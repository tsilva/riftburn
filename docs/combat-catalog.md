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
| Charger | Penitent punches straight ahead for 1.1 m | Tusk charges at 8 m/s and stuns itself on a wall | Piston sends a 5 m/s ring out to 4.6 m | Striker punches a 1.38 m lane after 0.5 s | Tine strikes a 3 m lane after 0.65 s | Pendulum sweeps low after 0.65 s |
| Gunship | Thurible marks a bomb landing and leaves fire for 2.45 s | Manta’s blades converge on the original target point | Bellows dives and damages fighters in a 5.8 m cone | Tally strikes across the lane at 0.82 s and 1.22 s | Vesper strikes a ring from 1 to 2.2 m after 0.9 s | Orrery fires center, left and right at 0.22 s intervals |
| Hunter | High Judge fires four bolts or marks three pillars | Whiteout fires five piercing shards or raises a line of spikes | Foreman spins up for 0.57 s or launches four mortars | Mintmaster fires three spinning blades or drops two iron presses together after 0.78 s | The Widow fires hooked seeds or marks two sites 0.5 s apart that burst 1.35 s after the first mark | The Astronomer fires paired bolts or hits two outer lanes at 0.9 s and the center at 1.45 s |

Penitent, Tusk, Striker and Tine mark a single 1.2 m wide lane with translucent chevrons. The track follows the angle of the chevrons to a point at maximum reach. Tusk’s preview accounts for slowing and stops at the first obstacle. The faint corners beside the tip remain part of the damage area.

Canvas and WebGPU sample the same [floor artwork](../src/ground-art.js) inside the attack boundaries. The fan on Pendulum’s dial strikes all at once. Bellows fills its grate with exhaust. Whiteout’s crack joins the individual ice strikes, and Vesper’s eye ring leaves the center clear. The Widow’s two flowers sprout briars simultaneously. The Astronomer ignites the outer tracks together, then the center 0.55 s later. The lingering light deals no additional damage.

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

The optional `monsterCues` list carries the monster slot, event index, simulation time and sound source slot. The source is the victim for contact sounds. Keep the indices in `monsterEvents` stable. The server repeats each kind for up to 240 ms so a windup, release and contact can arrive together. Clients ignore repeats and skip past events on join or reconnect. Stagger and death use the existing state transitions. Older arenas still supply strike poses and muzzle flashes.

The arena repeats each player's latest shot for up to 240 ms in the optional `discharges` list. Each row carries the player's slot, shot time, weapon ID and left-pistol flag. A newer shot replaces the previous one. Observers use the shot time to play the animation and positional sound once, even if they missed the muzzle flash or the shooter ran out of ammo and switched weapons. Joining mid-shot does not replay the sound. Older arenas still use the flash and cooldown timers.

The optional `shotAngles` list pairs each shooter's slot with the horizontal firing angle in radians. Pilots hold this angle for the three muzzle flash frames, even when a turn arrives in the same update. Monsters use it during the shot and early recoil. Lasers follow their own ray and sweeping attacks keep their live direction. Older arenas omit the list, so the flash uses the latest reported facing.

## Monster sounds

[Enemy audio](../src/enemy-audio.js) gives each monster a lead voice, a physical accent, a strained voice, playback speed and timing. For a new monster, choose a distinctive combination from the [sample bank](../src/enemy-samples.json) using the [chamber sound palettes](lore.md#1-give-each-chamber-a-recognizable-craft). Each cue has two variations in speed, timing or articulation. Test both against music and gunfire. The web and standalone builds share the same recordings.

The bank contains 36 original effects generated with OpenAI Sound. The animal calls, human exertions and material impacts were trimmed, filtered and levelled before packing. Each value is base64 for mono 16 kHz audio. Encode each sample `x` in the range [−1, 1] as a signed byte using `round(127 * sign(x) * log1p(255 * abs(x)) / log(256))`. Fade the edges before encoding. Keep source recordings and continuation files out of the web bundle.

The browser loads the samples needed by each arena in parallel with its artwork. Include any extra layers used outside a profile in `required` so they travel with that arena. The standalone game embeds the full bank. Shared weapon samples use lossless byte differences in web builds.

Alerts, pursuit calls, windups and releases carry farther than pain and death sounds within the same 14 m cutoff. Audible alerts, pursuit calls and windups briefly lower the music to 72% of its selected gain. Each new cue refreshes the 290 ms window. Music returns smoothly without restarting the track. Muting effects disables the dip.

Play the windup when the attack commits and the release when the attack starts, even if it misses. For marked gunship attacks, play the release at the marked position. Only damage produces a flesh or armor accent. A wall stops Tusk with a separate crash. Use a separate random sequence for calls and pain so the audio never changes the fight.

An ordinary hit that costs health can trigger pain once every 360 ms at most. The chances are 80% for swarms, 58% for chargers, 67% for skirmishers, 40% for gunships and 29% for hunters. Stagger and death take precedence. Calls, attacks and damage reactions have separate volume limits on each side of the listener. Run `node tests/audio.cjs` to check the mixer, hit and miss timing, and arena playback.

## Sprite sheets

The [cyan travel portals](../src/portals.webp) share a transparent 6 × 4 sheet across all maps. Read the 128 × 184 frames left to right, then top to bottom at 16 fps. Keep the rim fixed and use fully transparent pixels outside it so the wall shows through. The loader adds flares that break into trails and fall inward. Fiery enemy openings use a separate floor effect.

The [jump plate sheet](../src/launch.webp) contains four 128 × 128 tiles. The top row holds the green and blue lifts. The bottom row holds the violet lift and the gold ramp, which points north in the source art. The [renderer](../src/launch-art.js) rotates the ramp to match its launch direction and animates the floor glow and floating markers over 1.5 seconds. Each lift displays one upward chevron per tier.

Monsters and pilots share [16 facings and nine timed frames for a fall](../src/actor-frames.js). Both render bodies at 160 × 128 pixels. The extra width on a finished pilot sprite leaves room for weapons and muzzle flashes. The renderer holds each pose until the next frame and skips ahead if rendering falls behind. World movement and aiming use their own clocks.

Each enemy WebP contains 20 columns and 15 rows of 160 × 128 tiles. Each tier occupies three rows, read from left to right. Keep the feet on the same baseline even as bodies fall.

| Tiles within tier | Facing | Frames in order |
| --- | --- | --- |
| 0–14 | Front | Four steps or wingbeats, ready, hit recovery, windup, strike, recoil, hurt, five stages of death |
| 15–25 | Front right | Two extra steps, ready, stride, windup, strike, hurt, four stages of collapse |
| 26–36 | Right | Same order as front right |
| 37–47 | Back right | Same order as front right |
| 48–58 | Back | Same order as front right |
| 59 | Reserved | Empty |

The Drowned Mint, The Widow’s Orchard and The Last Meridian use [native pose sheets](../image-assets/enemies) with five rows in enemy tier order. The eight columns contain five views from front to back, windup, contact and the fallen body. The [animation packer](../scripts/pack-enemies.mjs) cuts rigid parts from these paintings using the [joint and overlap masks](../scripts/enemy-rigs.mjs). Move the feet or robe hem under the torso and rotate side weapons at the grip. Keep hanging scales separate from wing movement. Remove disconnected scraps only on contiguous bodies, preserving the orbiting satellites, attack effects and fallen debris. Keep Vesper’s face in front of the wings and swing Pendulum’s weight from the hand. Orrery’s satellites travel around a fixed casing. For falls, lower the chest onto the legs, drop it behind the painted wreck and let the loose fragments land. Check that the last frame has no suspended debris in any view.

Run `node scripts/pack-enemies.mjs` with ImageMagick 7 and `cwebp` installed to rebuild these three atlases. Run `node scripts/pack-enemies.mjs --check` with ImageMagick to verify the shipped WebPs without rewriting them. Each enemy needs 59 distinct silhouettes, a clear margin and an empty reserved cell. The check compares visible pixels at 50% opacity after aligning each silhouette to its upper left bounds. Color changes and translations alone cannot create a new pose.

A Glory Kill holds the monster in place from the grab through impact, even in midair or during knockback. Keep the frontal hurt pose on tile 9 throughout the rush and windup. Align the feet with the close-up at 240 ms and keep the sprite at a fixed scale through the cut. Keep smoothing off for both halves of the monster. The hands and weapons use their own smoothing setting. Both cuts accelerate from 285 ms to contact at 380 ms. The [cut frames](../src/execution-view.js) hold contact for 40 ms. Larger monsters stop more of the blade’s travel and turn the wrist back farther. The separation timers start at 440 ms for swarms, 456 ms for gunships, 460 ms for skirmishers, 472 ms for chargers and 480 ms for hunters. The cutting hand starts to recover between 505 and 525 ms. Control returns at 620 ms for every tier. Rotate the cached leather sleeve around the cuff so it keeps its shape through the swing.

The [enemy renderer](../src/map-art.js) selects the nearest 22.5° view relative to the observer. It projects four intermediate views and mirrors seven angles for the left side. Avoid lettering and other details that must stay on one side. Set the monster blood palette by arena theme in [blood.js](../src/blood.js). Align the torso or hull anchors in `torsos` with the front hurt frame. The [close-up](../src/execution-view.js) and the fallen pieces share the same anchor and cut angle. Pieces separate along that cut, then break into smaller sections that settle at their original pixel scale. Set the hunter’s visible forehead positions in `brows` and the [light anchors](../src/enemy-light.js) in source tile pixels. The renderer moves those points with the artwork.

All 30 enemies use eight movement frames per direction. Each of four atlas drawings alternates with a lifted boot or claw. Airborne enemies use a stepped hover with trailing particles. Spawning enemies take one stride as they rise through the rift and land on the first movement frame. The Crucible, Frost Vault and Cinder Spire play angled walk keys in the order 2, 0, 3, 1. Other views use 0, 1, 2, 3. Online, the client interpolates stride phase between snapshots and selects one whole frame every half unit. The latest monster position and aim stay authoritative.

The [pose renderer](../src/enemy-motion.js) keeps the facing projection fixed throughout each action. Avoid whole-body rolls and mesh deformation. Keep lights and weak points aligned with the baked chest position and hover offset. Use hard-edged pixel effects for charge, impact and recovery so the painted weapons stay intact. For deaths, alternate the five stages with four frames of falling debris. The last drawing holds from 0.7 seconds until the remains expire.

Windup and contact each use up to five poses, recoil up to three and settling up to two. Windups of at least 0.32 seconds start with the ready drawing. Single strikes lasting at least half a second end on recoil. Short attacks use fewer poses so contact stays readable. Contact starts at the simulation’s impact time. The High Judge, Foreman, Orrery and Widow repeat the kick for each shot. The Piston uses separate raised and grounded ram paintings for its frontal slam. The Welder follows the prime, burn and vent phases of the torch. Keep the visual windows in [map-art.js](../src/map-art.js) aligned with the attack and laser timers in [game.js](../src/game.js).

Check a circle around a stationary enemy, then watch a strafing enemy fire. It should face its target even when moving sideways. Check the planted foot, wing tips and attack lights around the full cycle.

For frontal paintings, keep the muzzle coordinates in `frontMuzzles` in [map-art.js](../src/map-art.js) aligned with `frontWeapon` in [enemy-motion.js](../src/enemy-motion.js). Index by theme, tier and painted pose. Include approach and recovery for the High Judge, Scrivener, Mintmaster and Parallax. Scrivener, Mintmaster and Parallax have painted frontal weapons. Light the focus directly without trimming their hands or sleeves. The High Judge and Mintmaster raise their cannons on the projectile warning. Each flash and recoil takes priority over the next warning in a volley.

Parallax shows the rifle bore to a viewer inside the locked ray, even when a close hit would normally select a three-quarter view. The Welder braces the torch between both gloves as the sweep crosses the frontal views. Keep `torchTips` in [game.js](../src/game.js) aligned with the painted spark in each phase. Check that the jet begins there and meets the damage path within 0.85 m or at the first wall, whichever comes first.

Human and AI pilots face 16 directions. The [player renderer](../src/models.js) rounds the pilot’s heading relative to the viewer to the nearest 22.5° and uses that angle for the armor, helmet and weapon. The [multiplayer suit sheet](../src/suits.webp) starts with a 40-pixel strip of four front and four profile heads. Below it, 16 rows each contain five 160 × 128 body sprites facing front, front right, right, back right and back. Blue enamel takes the player's color. The [additional characters](../image-assets/avatars/README.md) share the body frames and supply their own heads.

The [turn sheet](../image-assets/avatars/turns.webp) adds front three-quarter, rear three-quarter and back views for every character. For the four intermediate angles between front and back, the renderer uses fixed widths of 148 pixels for the suit and 24 for the helmet. The same projection places the collar and grip. Mirroring the seven angled views completes the circle. Update helmet and grip centers in `suitPoses` when changing the art. Check turns in both directions, especially where the rear helmet meets the collar and the weapon passes behind a shoulder. Badges always show the face from the front.

Rows count from zero below the head strip. Row 0 is ready and rows 3 through 5 show jumping, firing and melee. Hits use row 6 or the sideways stagger in row 14 for 120 ms. Rows 7 and 15 each play for 70 ms during recovery. The client remembers the impact bearing across snapshots. Older arenas without bearings use the general flinch.

Human and AI pilots share an eight-frame run cycle. Rows 12, 1, 13 and 2 supply the passing and extended poses. The rear view swaps the two passing rows. The renderer adds push-off and landing poses for each leg, advancing one frame every half unit of the interpolated stride phase. This preserves the distance covered per cycle. Each push-off and landing uses whole boot and shin sections from the painted poses. When a running pilot fires, the shoulders switch to row 4 while the legs continue their stride. When changing the artwork, update `legCuts` in [models.js](../src/models.js) and check that the planted boot stays on pixel row 121 in every direction.

Pilots follow the same nine-frame fall timing in all directions. Rows 6 through 11 show the pilot bracing, dropping onto bent knees and extending the legs into a seated pose. The helmet follows the chest until the pilot lands. Row 11 includes the prone head and appears just above the floor before settling. Weapons drop from the impact grip and bounce once. The second pistol trails by two ticks on the 30 Hz clock. Check both sides, the rear view and a death above a raised floor.

First-person weapons use 16 poses per stride. Breathing updates at 16 fps, pickups and hit reactions at 20 fps, and draws and switches at 25 fps. Keep the barrel width fixed during recoil and reloading. Move the wrist, support hand and receiver through their poses. In third person, the viewing angle sets the barrel projection and the grip and muzzle recoil together. The Phantom pickup fades whole afterimages, and its cloak shifts the background inside the player silhouette.

The [armory](../src/armory.js) bakes three muzzle frames for each ranged weapon. First-person and pilot views share them. Keep the bright center aligned with the bore and the six silhouettes distinct at small sizes. Enemy bolts keep a white center inside a six-frame corona specific to each arena.

[Surface marks](../src/blood.js) use 16 × 16 pixels per stained half-tile at 32 pixels per meter. Keep the floor sampler in [game.js](../src/game.js) aligned with this grid. Blood and debris fade independently on each deck. Wall hits use 64 × 128 pixels per face. Check ice fractures, metal chips and scorch marks on both bright and dark surfaces. Ground warnings must keep the outer edge, safe centers and gaps clear over all of these marks.

Hellmouth uses the same `rocketRadius` for splash damage and the expanding shockwave. The blast deals damage once at detonation. The ring reaches full size after 120 ms and fades with the fireball by 440 ms. The [attack art](../src/attack-art.js) uses eleven 40 ms frames for the flash, expanding fire, rising smoke and embers. Keep the same timing in both graphics modes. Arena snapshots repeat the detonation time, position and velocity in `rocketBursts` so clients can draw a hit even when they missed the projectile. With older arenas, clients use the last observed rocket position.

The shared `kings-arsenal.webp` sheet contains eight profiles, eight first-person sprites and two projectiles. Only the rocket uses the sheet for its side view. The renderer aligns the rocket with its flight path. Five viewing angles reveal progressively more of the side profile by cropping it behind the animated nose or motor. The exhaust, ice shards, crescents, solar flares and laser sparks each have eight drawings. The Mintmaster’s blades rotate a quarter turn over eight frames. Manta fires mirrored crystal blades and the Widow fires hooked crescents. Vesper’s red and ivory thorns share the rise and fall timing of Whiteout’s ice spires. Tally drops bronze presses stamped with scales. The Mintmaster drops toothed iron presses. Both throw sparks on impact. The game draws firebolts, shards, paired blades and tracers separately. Impact sparks use the active chamber’s palette. Online, the client matches bolts by shooter and expiry time and draws sparks at the last observed position when a bolt disappears. Spite (ivory, left) and Malice (black, right) have separate art in the same slot. The last three rows contain eight support hand poses and four Chainbreaker swing poses. Both views use the four Chainbreaker drawings for attacks. The first-person idle axe uses its own sprite. Both Glory Kill cuts have a windup, strike and follow-through. Update `regions` and `motionRegions` in [map-art.js](../src/map-art.js) when changing the crops. Draw ranged weapons from directly behind with the barrel centered over the wrist. [The weapon renderer](../src/weapon-view.js) tilts the two pistols toward the crosshair and keeps the melee swing off center. The renderer uses the shot countdown for recoil and the remaining reload time for hand movement. Each ranged template sets `magazine` in rounds and `reload` in seconds from the last shot until the gun is ready. `capacity` includes loaded rounds. Keep fire intervals and ammo rules in the combat simulation. Check muzzle flashes, the charged bolt and area effects at the new anchors.

[Collectibles](../src/collectibles.webp) share a transparent 4 × 4 sheet loaded on match entry. The first two rows hold the medkit, vest and six ammo packs in internal weapon ID order. The last two hold six power orbs, the wrist plate and the handheld kit. Update the crops in [armory.js](../src/armory.js) if the artwork moves. The floor and ammo counter use the same sprites. Keep their outlines and halos matched to the minimap colors, and check the silhouettes at 20 pixels high. Floating weapons use the original arsenal profiles without number labels. Floor pickups bob at 12 frames per second. Glints and sparks play over the fixed silhouettes. Reserve ammunition drops into a belt pouch in eight poses. Ejected casings show eight views including the primer and open end.
