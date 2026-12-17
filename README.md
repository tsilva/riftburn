<p align="center">
  <img src="src/cover.png" width="420" alt="Riftburn arena" />
  <br />
  <!-- repo-tagline:start -->
  <strong>🔥 Join a retro deathmatch or fight bots solo 💀</strong>
  <!-- repo-tagline:end -->
</p>

# Riftburn

[Play Riftburn](https://riftburn.tsilva.eu/) on desktop or in landscape on a phone or tablet. Select **Join Arena** and type a public nickname of up to eight letters or digits. Press **Enter** to accept the suggested name or roll the die for another. You can try over 5,800 names like **MADTOFU** and **SIRGOOSE** before the deck repeats. Matchmaking puts you in the fullest arena with a free spot. Each of the ten arenas holds up to 32 people. A new one opens only when the others are full. If all 320 spots are taken, **ALL ARENAS FULL** appears and the game retries automatically.

Each arena rotates from **The Crucible** to **Frost Vault** to **Cinder Spire** in two-minute rounds. You get a random suit when you join and keep it across respawns and maps. The leaderboard in the upper right highlights your nickname and ranks everyone by frags.

**High Scores** on the title screen shows the five best rounds across all online arenas. Finish with at least one frag to qualify. Each public nickname keeps its best result. More frags win, then fewer deaths, then the earlier entry. Bots and solo matches cannot take a spot. Nicknames are shared, so anyone using the same name can improve its record.

Human players wear colored armor. The nickname badge above each visible player matches their leaderboard color. Your gloves and forearm plates match your suit. Each weapon has its own firing animation, from the alternating Reapers to Scatter’s pump and shell ejection. Online arenas also include the original crowned skeleton, marked **BOT**. Each active arena has at least eight fighters. Each person who joins replaces a bot until all eight are human. Bots return when fewer than eight people remain. When the countdown hits zero, the most frags wins. Fewer deaths break a tie. Equal frags and deaths mean a draw. After five seconds everyone in your arena starts the next map together with fresh scores and starting gear. Press **Esc** or tap the pause icon and choose **End Match** to leave. Opening the menu keeps the online match running.

**Solo Match** starts a private race to ten frags with four bots. It works without connecting to a public arena. If the arena service is unavailable after four connection attempts, choose **Solo Match** to keep playing or **Join Arena** to try again.

The number before a bot’s name on the scoreboard shows its intelligence rank. The rows still sort by frags. Each solo match includes all four opponents.

1. **Imp** wanders until it sees you, then rushes straight at you. It can only claw you up close. One Pulse hit drops it.
2. **Ravager** rushes in bursts and circles you at close range. Sidestep the charge.
3. **Veil** backs away to line up accurate shots and changes direction after firing. Use cover to close the gap.
4. **Bastion** locks onto a player and flies over walls to follow them. It keeps firing as it moves. Break its line of sight to interrupt a volley.

Your spawn shield lasts 2.5 seconds or until you fire. Bots give you time to react, and a single bot hit cannot defeat you at full health. Health packs restore up to 40 health and return after seven seconds. Blue vests add 50 armor, up to 200. You can run or jump over a vest to collect it. At full armor the vest stays available for others.

## Streaks and revenge

Land consecutive frags within three seconds of each other for **Double Kill**, **Triple Kill** and **Slaughter**. Stay alive for three, five or eight frags to earn **Killing Spree**, **Rampage** and **Unstoppable**. A skull on a red badge marks the fighter who last killed you when you can see them. Frag them to claim **Revenge**. These awards leave the score unchanged. Turn off the voice under **Options → Announcer** to keep just the visual awards.

## Learning the maps

Each map has two **gold jump ramps** and a pair of **cyan portals**. Run onto a ramp to launch in the arrow's direction, then steer in the air. Walk into a portal to emerge at its partner with your heading and speed intact. Leave the exit tile and step back in to return. The minimap marks both routes.

Step into a glowing **gravity field** to jump in the direction you're moving. Strafe onto a field to launch sideways while keeping an opponent in view. Each map has three green lifts, two stronger blue lifts and one violet **Sky Lift** near the center. Count the floating chevrons to tell the strengths apart.

The Sky Lift takes you above the walls. Look down to see the arena, aim and shoot as usual. Release movement to coast, steer with the movement keys or left stick, and push back to slow down. Sprint for the longest jumps.

The white arrow on the minimap shows your position and facing. Skulls mark opponents. Look for crosses to heal, shields for armor and paired cartridges for ammo. Pause to see the icon key. Gunfire gets quieter with distance, and walls muffle shots. Stereo sound helps you tell which side a shot came from.

- **The Crucible** has a raised altar and twin galleries. Use the pillars for cover or follow the side passages into the northern cloister and southern nave.
- **Frost Vault** has a high western ridge above a frozen channel. Cross the narrow ice bridge or follow the frozen channel through the eastern caves.
- **Cinder Spire** has an L-shaped steel gantry around a foundry. Head north through the freight depot or use the service corridors to reach the loading dock.

## Finding weapons

Every life starts with Pulse. Follow the colored gun icons on the minimap to floating weapons. The glowing outline matches the map marker. Look for the same details on pickups and in other players’ hands, such as Scatter’s twin barrels and Arc’s green core. Four pickups spawn in the central area and six in the outer rooms and corridors. Each pickup respawns in a new location after 6 to 10 seconds. The first time you pick up a weapon each life, you equip it automatically. Ammo packs refill only weapons you own.

| Slot | Weapon | Chance per spawn |
| --- | --- | --- |
| 1 | Pulse | Starter |
| 2 | Reapers | 45% |
| 3 | Scatter | 28% |
| 4 | Arc | 16% |
| 5 | Lance | 8% |
| 6 | Nova | 3% |

**Rocket jump** with the Nova by looking sharply down and firing at the floor just in front of you. The blast launches you up and away from the impact. It costs ammo and deals splash damage, so check your health first.

Higher slots hit harder. Each of the four suits has a matching portrait in your armor color. Your pilot grins after a frag and shows more wounds as health falls. Health packs heal the portrait too.

## Play offline

With Node.js 24 or newer, run this from the repository root.

```sh
node scripts/offline.mjs
```

Open `offline/Riftburn.html` in a browser and select **Solo Match** to start a match. The file includes all three maps, title art and sound effects. You can copy it to another computer and play without an internet connection or a server.

## Controls

On a touchscreen, rotate to landscape. Starting a match requests fullscreen. Use the corners icon beside the timer to exit or re-enter fullscreen on supported browsers.

Hold either side of **TURN** to rotate in place. Slide across the control to change direction. Drag the left stick to move or strafe, and push it to the edge to sprint. Drag the view to aim, or hold and drag the target button to aim while firing. Tap the up arrow to jump and the paired arrows to cycle through weapons with ammo. Tap the minimap to hide it and the map icon to bring it back.

Rotating to portrait blocks input and freezes solo play. Online rounds continue while the rotation prompt is visible.

### Keyboard and mouse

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

Choose **Options** before the match to change solo bot skill, mouse speed, sound, music or screen shake. After a solo win or loss, choose **Next Map** to advance with fresh scores.

## Development

Run `pnpm install --frozen-lockfile --ignore-scripts` with pnpm 10.33.0. Use `pnpm test` to check arena connectivity, movement between floors, combat and scoring. Run `pnpm build --mode test` to check the web build.

Run `npm run dev -- --port auto` to try the game locally. Open the printed address to check the menu and **Solo Match**. For a live multiplayer check, join from the public site on two devices. If both players land in the same arena, their scoreboards should show the same names in matching colors.

## Online privacy

**Join Arena** connects you over a secure WebSocket. Other players in your arena see your nickname above your character, on the leaderboard, in the kill feed and in brief **JOINED** and **LEFT** messages. Names are uppercase. Names are unique within each arena. The server rerolls colliding suggestions and avoids the last 128 names in the active arena. For a duplicate name you typed, it adds a number. BOT and YOU are reserved. It assigns unique colors and keeps the round going when the first player leaves. If the connection drops, the game retries matchmaking. You may reconnect to a different arena and start with a fresh score. Choose **Solo Match** to play offline.

On the hosted game, visit measurement and error reporting are optional. **Allow** turns on Google Analytics and Sentry for the current page. Choose **No thanks** or start playing to leave both off. The offline game contains neither service.

## Credits

The Pulse shot is an original synthesized effect. The other 20 sound effects come from [FreeDM 0.13.0](https://github.com/freedoom/freedoom/releases/tag/v0.13.0). The [Freedoom copyright and license](public/Freedoom.txt) travel with both builds.

The seven announcer clips were synthesized offline with meSpeak 2.0.2 (US English) and processed with FFmpeg. Both builds include the resulting audio.
