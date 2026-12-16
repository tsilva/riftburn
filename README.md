<p align="center">
  <img src="src/cover.png" width="420" alt="Riftburn arena" />
  <br />
  <!-- repo-tagline:start -->
  <strong>🔥 Fight three bots in a retro deathmatch arena 💀</strong>
  <!-- repo-tagline:end -->
</p>

# Riftburn

Race to ten frags in The Crucible. Take the stairs to the upper walkways, jump across to the middle deck or drop into the pit for a shortcut. All four players can score against each other, so keep an eye on the leaderboard even when nobody is chasing you.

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

## Online privacy

On the hosted game, visit measurement and error reporting are optional. **Allow** turns on Google Analytics and Sentry for the current page. Choose **No thanks** or start playing to leave both off. The offline game contains neither service.

## Credits

The 21 sound effects come from [FreeDM 0.13.0](https://github.com/freedoom/freedoom/releases/tag/v0.13.0). The [Freedoom copyright and license](public/Freedoom.txt) travel with both builds.
