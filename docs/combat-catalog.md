# Enemy and weapon variants

[The combat catalog](../src/combat-catalog.js) supplies the browser, offline game and arena server. Each map selects one enemy per threat tier and one weapon per equipment slot. All three maps currently use the defaults.

## Choosing a tier

Choose the closest existing combat role. Enemy tiers determine unlock time, spawn weight and whether a second living copy is allowed. The weights below apply to unrestricted bot seats with every tier eligible. The [player guide](playing.md#enemy-tiers) covers reserved seats, unlocks and late-round changes.

| Tier | Default | Type | Movement | Intelligence | Attack | Range (m) | Base → late weight |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Imp | Swarm | Ground | Basic | Melee | 0.83 | 45 → 30 |
| 2 | Ravager | Charger | Ground | Reactive | Melee | 1.03 | 28 → 26 |
| 3 | Veil | Skirmisher | Ground | Tactical | Hitscan | 4 | 16 → 23 |
| 4 | Bastion | Gunship | Flying | Tactical | Projectile volley | 2.4 to 11 | 8 → 14 |
| 5 | Crowned Skeleton | Hunter | Ground | Adaptive | Projectile burst or rocket | 12 | 3 → 7 |

Intelligence describes observed tactics. Basic enemies chase visible targets. Reactive enemies time a rush and recover. Tactical enemies manage distance or firing angles. Adaptive enemies prioritize vulnerable targets, dodge and lead shots. Changing this tag alone leaves the AI unchanged. The offline Bot Skill setting applies separately.

Weapon tiers match keyboard slots. Tier 0 is always available, tier 1 is the starter and tiers 2 through 6 share the cache draw. A higher tier can have shorter reach. For example, Arc trades range for hitting every exposed enemy nearby.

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

1. Add a unique key to `enemies` or `weapons` in the catalog. Include the tier, an uppercase display name and any changed stats. Omitted values come from the tier's default. These examples are test fixtures.

   ```js
   // In enemies
   frostwing: {tier:4, name:'FROSTWING', armor:70, range:9}

   // In weapons
   hail: {tier:3, name:'HAIL', range:7, power:60, refill:4}
   ```

2. Set `roster` on the intended layout in [game.js](../src/game.js). Use tier numbers as keys. Other tiers and maps retain their defaults.

   ```js
   roster: {enemies:{4:'frostwing'}, weapons:{3:'hail'}}
   ```

3. Run `node tests/catalog.cjs` and `pnpm test`. Check the changed stats against the default opponent or weapon in play. Tier assignment preserves spawn odds but cannot guarantee equal combat strength.

The example replaces Bastion and Scatter on one map. Frostwing still unlocks after 40 seconds and has a one-at-a-time limit. Hail still occupies slot 3 and gets 28% of gun caches. The map and tier together identify the variant for late joiners. Keep client and arena catalog revisions in sync.

Variants reuse their slot's artwork, movement, attack implementation and loadout. New models, AI routines or firing mechanics need corresponding renderer or simulation changes. Supporting multiple variants of one tier at once would also require a way to distinguish them in multiplayer snapshots.
