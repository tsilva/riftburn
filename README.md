<p align="center">
  <img src="src/cover.png" width="420" alt="Riftburn arena" />
  <br />
  <!-- repo-tagline:start -->
  <strong>🔥 Jump into one shared retro deathmatch arena or fight bots solo 💀</strong>
  <!-- repo-tagline:end -->
</p>

# Riftburn

Race to ten frags in The Crucible. Take the stairs to the upper walkways, jump across to the middle deck or drop into the pit for a shortcut. [Play Riftburn](https://riftburn.tsilva.eu/) on a desktop browser. Choose a suit with the left and right arrows, then press **Enter** on **Join Arena**. Everyone joins The Crucible. The display above your crosshair shows your random nickname and the number of people connected.

Human players have colored armor and floating nameplates. Bots fill vacant positions until four fighters are playing, then step aside as people join. The first player to ten frags wins. A new online round starts automatically. Press **Esc** and choose **End Match** to leave. Opening the menu keeps the online match running.

**Solo Match** starts a private round with three bots. It works without connecting to the public room.

## Finding weapons

Every life starts with Pulse. Follow the colored squares on the minimap to numbered crates. Three crates can be active at once. After a pickup, the crate moves to a new location and returns in 12 to 22 seconds. The first time you pick up a weapon each life, you equip it automatically. Ammo packs refill only weapons you own.

| Slot | Weapon | Chance per crate |
| --- | --- | --- |
| 1 | Pulse | Starter |
| 2 | Reapers | 45% |
| 3 | Scatter | 28% |
| 4 | Arc | 16% |
| 5 | Lance | 8% |
| 6 | Nova | 3% |

Higher slots hit harder. The pilot portrait grins after a frag and shows more wounds as health falls. Health packs heal the portrait too.

## Play offline

With Node.js 24 or newer, run this from the repository root.

```sh
node scripts/offline.mjs
```

Open `offline/Riftburn.html` in a desktop browser and press **Enter** to start a match. The file includes the arena, title art and sound effects. You can copy it to another computer and play without an internet connection or a server.

## Controls

| Action | Input |
| --- | --- |
| Move and sprint | W A S D and Shift |
| Aim and recenter | Mouse or arrow keys, Q to center |
| Fire | Left click or J |
| Switch weapons | 1 through 6 or scroll wheel |
| Jump | Space |
| Toggle minimap | M |
| Show scores | Hold Tab |
| Pause and resume | P or Esc |
| Fullscreen | F |

Choose **Options** before the match to change bot skill, mouse speed, sound, music or screen shake. Use **Rematch** after a win or loss to reset the scores and play again.

## Development

Run `pnpm install --frozen-lockfile --ignore-scripts` with pnpm 10.33.0. Use `pnpm test` to check arena connectivity, movement between floors, combat and scoring. Run `pnpm build --mode test` to check the web build.

Run `npm run dev -- --port auto` to try the game locally. Open the printed address in two tabs and select **Join Arena** in both. The two scoreboards should show the same names in matching colors.

## Online privacy

**Join Arena** uses [Trystero](https://github.com/dmotz/trystero) to discover peers on public relays. Game updates travel directly over WebRTC or between tabs on the same origin. Players may see each other’s IP addresses. The oldest active peer runs the simulation, and another takes over when it leaves. The room supports up to 32 slots and works best in small groups. It has no paid relay or dedicated server. Networks that block direct connections can separate players. If discovery fails, the game remains playable with bots. **Solo Match** skips peer discovery.


On the hosted game, visit measurement and error reporting are optional. **Allow** turns on Google Analytics and Sentry for the current page. Choose **No thanks** or start playing to leave both off. The offline game contains neither service.

## Credits

The 21 sound effects come from [FreeDM 0.13.0](https://github.com/freedoom/freedoom/releases/tag/v0.13.0). The [Freedoom copyright and license](public/Freedoom.txt) travel with both builds.
