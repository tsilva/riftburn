# Enemy and weapon variants

[The combat catalog](../src/combat-catalog.js) supplies the browser, offline game and arena server. Each map selects one enemy per threat tier and one weapon per equipment slot. The Crucible, Frost Vault and Cinder Spire each have a separate roster. The defaults below are templates. See the [enemy](playing.md#enemy-tiers) and [weapon](playing.md#finding-weapons) tables for the names in each arena.

## Choosing a tier

Choose the closest existing combat role. Enemy tiers determine unlock time, spawn weight and whether a second living copy is allowed. The weights below apply to unrestricted bot seats with every tier eligible. The [player guide](playing.md#enemy-tiers) covers reserved seats, unlocks and late-round changes.

| Tier | Default | Type | Movement | Intelligence | Attack | Range (m) | Base → late weight |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Imp | Swarm | Ground | Basic | Melee | 0.83 | 45 → 30 |
| 2 | Ravager | Charger | Ground | Reactive | Melee | 1.03 | 28 → 26 |
| 3 | Veil | Skirmisher | Ground | Tactical | Hitscan | 4 | 16 → 23 |
| 4 | Bastion | Gunship | Flying | Tactical | Projectile volley | 2.4 to 11 | 8 → 14 |
| 5 | Crowned Skeleton | Hunter | Ground | Adaptive | Projectile burst or rocket | 12 | 3 → 7 |

After the tier draw, `joinChance` controls whether a reinforcement tries to follow an earlier portal of its own tier. The first portal sets the direction and starts a four-second timer. `packSize` includes the first enemy. Swarms always try to group up to five, chargers have a 40% chance to join a group of up to three, and skirmishers have a 10% chance to form a pair. A full group, expired timer, failed roll or lack of a safe spot starts a new group. The two unique tiers spawn independently.

Intelligence describes observed tactics. Basic enemies chase visible targets. Reactive enemies time a rush and recover. Tactical enemies manage distance or firing angles. Adaptive enemies prioritize vulnerable targets, dodge and lead shots. Changing this tag alone leaves the AI unchanged. The offline Bot Skill setting applies separately.

Weapon tiers match keyboard slots. Tier 0 is always available, tier 1 is the starter and tiers 2 through 6 share the cache draw. A higher tier can have shorter reach. For example, Arc hits every enemy in view within five meters, provided terrain doesn’t block the shot.

| Tier | Default | Type | Delivery | Reach (m) | Cache chance |
| --- | --- | --- | --- | --- | --- |
| 0 | Fang | Blade | Melee | 1.35 | Always held |
| 1 | Pulse | Pistol | Hitscan | 12 | Starter |
| 2 | Reapers | Dual pistols | Hitscan | 9 | 45% |
| 3 | Scatter | Shotgun | Hitscan | 6 | 28% |
| 4 | Arc | Coil | Area | 5 | 16% |
| 5 | Railgun | Piercing rifle | Projectile | Until terrain | 8% |
| 6 | Nova | Rocket launcher | Projectile | 16 before splash | 3% |

The catalog derives `band` from delivery and maximum range. Melee has its own band. Ranged attacks are short up to 6 m, medium above 6 through 10 m, and long above 10 m. Hitscan resolves immediately, area affects exposed targets in range, and projectiles travel over time. Enemy loadouts refer to weapon **tiers**. Veil fires the starter as hitscan, while Bastion and Skeleton fire traveling bolts. Skeleton can also use tier 6.

## Assigning variants to a map

1. In `rosters`, supply unique keys to `collection` in enemy tier order (1 through 5) and weapon slot order (0 through 6). The catalog generates uppercase names, turning hyphens into spaces, and inherits the stats of each template. For example, Frost Vault’s fourth enemy is Manta. It unlocks after 40 seconds and has a one-at-a-time limit. Hail occupies slot 3 and gets 28% of gun caches.
2. Select the roster on the corresponding layout in [game.js](../src/game.js). The simulation uses the selected keys for special behavior such as Skitter’s approach, Manta’s volley and Hail’s pellet pattern. Keep the tier rules unchanged when adding a variant.
3. Keep the same map order in [match-art.js](../src/match-art.js), [map-art.js](../src/map-art.js) and [the offline bundler](../scripts/offline.mjs). Follow the sheet layout below.
4. Update the roster expectations in `tests/catalog.cjs`. Run `pnpm test`, `pnpm build --mode test` and `pnpm offline`. Check the first-person view, pickups, enemy poses and attacks on each map. Preserving spawn odds does not guarantee identical combat difficulty.

Map and tier together identify a variant for late joiners. Keep client and arena catalog revisions in sync. Supporting multiple variants of one tier at once would require a way to distinguish them in multiplayer snapshots.

## Sprite sheets

Each enemy WebP contains 20 columns and 15 rows of 160 × 128 tiles. Each tier occupies three rows, read from left to right. Keep the feet on the same baseline even as bodies fall.

| Tiles within tier | Facing | Frames in order |
| --- | --- | --- |
| 0–14 | Front | Four steps or wingbeats, ready, hit recovery, windup, strike, recoil, hurt, five stages of death |
| 15–25 | Front right | Two extra steps, ready, stride, windup, strike, hurt, four stages of collapse |
| 26–36 | Right | Same order as front right |
| 37–47 | Back right | Same order as front right |
| 48–58 | Back | Same order as front right |
| 59 | Reserved | Empty |

The renderer mirrors the three angled views for the left side. Avoid lettering and other details that must stay on one side. Set the hunter’s visible forehead positions in `brows` in tile pixels. The angled views alternate the ready and stride poses with the two extra steps. They reuse the windup for recoil and start death with the hurt frame. The final pose stays until the existing remains timer expires.

The renderer picks the nearest 45° view from the enemy’s heading and the direction to the observer. Check a circle around a stationary enemy, then watch a strafing enemy fire. It should face its target even when moving sideways.

Weapon sheets contain seven profiles and a rocket, then seven first-person sprites and a bolt. The last two rows hold six support hand poses and five melee poses. Update `regions` for the base sprites and `motionRegions` for the extra poses when changing the crops. Draw ranged weapons from directly behind with the barrel centered over the wrist. [The weapon renderer](../src/weapon-view.js) tilts the two pistols toward the crosshair and keeps the melee swing off center. The renderer uses the shot countdown for recoil and the remaining reload time for hand movement. Each ranged template sets `magazine` in rounds and `reload` in seconds from the last shot until the gun is ready. `capacity` includes loaded rounds. Keep fire intervals and ammo rules in the combat simulation. Check muzzle flashes, the charged bolt and area effects at the new anchors.
