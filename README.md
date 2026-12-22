<p align="center">
  <img src="logo.png" width="280" alt="Riftburn logo" />
  <br />
  <!-- repo-tagline:start -->
  <strong>🔥 Fight in two-minute retro deathmatches 💀</strong>
  <!-- repo-tagline:end -->
</p>

<p align="center">
  <a href="https://github.com/tsilva/riftburn/actions/workflows/ci.yml?query=branch%3Amain"><img src="https://img.shields.io/github/actions/workflow/status/tsilva/riftburn/ci.yml?branch=main&amp;label=CI" alt="CI workflow status on main" /></a>
  <a href="https://github.com/tsilva/riftburn/actions/workflows/production-delivery.yml?query=branch%3Amain"><img src="https://img.shields.io/github/actions/workflow/status/tsilva/riftburn/production-delivery.yml?branch=main&amp;label=Deploy" alt="Production delivery workflow status on main" /></a>
  <a href="https://github.com/tsilva/riftburn/blob/main/docs/playing.md"><img src="https://img.shields.io/badge/Node.js-24%2B-blue" alt="Node.js 24+" /></a>
</p>

[Play Riftburn](https://riftburn.tsilva.eu/) with your keyboard and mouse or rotate your phone to landscape. No account or installation needed. Play across six rotating maps with up to 20 people in public arenas or 32 in a private arena.

## Play

Choose **Join Public Arena** and pick a public nickname, character and armor color, or select the die to reroll all three. Press **Enter** to play. Your browser remembers your picks. Each elimination earns a frag. Watch the leaderboard in the upper right to see who leads. The pilot with the most frags wins. Fewer deaths break a tie.

**Playing with friends?** Select **Start Private Arena**, pick one map to repeat or several to shuffle, and choose a round duration. The default is two minutes with all maps selected. Confirm your character and [share the invite link](docs/playing.md#play-with-friends). Private arenas have no monsters or AI pilots. The link expires when everyone leaves.

- **Desktop** Move with WASD, aim with the mouse and left-click to fire. Press Space to jump and again in midair to reach rooftops. Hold Shift to sprint and scroll to switch weapons.
- **Touch** Move with the left stick. Drag the target button to aim. Tap the up arrow to jump, then tap again in midair for extra height. Use the paired arrows to switch weapons.

All six maps share [the same seven weapons](docs/playing.md#finding-weapons). Each has [its own enemies](docs/playing.md#enemy-tiers). You start with **Ghostlight** and 48 rounds. One hit stuns a swarm enemy. Shoot again to finish it, or move close and press **E** or tap **Melee**. Follow the gun icons on the minimap for dual pistols. Stronger weapons unlock as the round progresses.

Tap **Kingslayer**, the violet slot 5 railgun, to kill every exposed monster in its path. Hold fire to widen the shot. Ride the violet Sky Lift, then tap **Shift** with **A** or **D** to dash sideways. Full charge doubles damage against pilots. Line up three gold diamonds for a chance at [Triple Kill and Death From Above](docs/playing.md#streaks-and-revenge).

Your last shot switches you to the next loaded gun. When all guns are empty, you draw the melee weapon in slot **0**.

Your shield lasts 2.5 seconds or until you attack. Pick up health packs and blue vests to stay in the fight.

Other players can see your nickname, and it may appear in **High Scores**. Choose **No thanks** or start playing to leave analytics and error reporting off.

[Maps, weapons and controls](docs/playing.md) · [Offline play](docs/playing.md#play-offline) · [Development](docs/playing.md#development) · [Online privacy](docs/playing.md#online-privacy)

## Credits

Each weapon has its own synthesized sound layers. The game also uses samples from [FreeDM 0.13.0](https://github.com/freedoom/freedoom/releases/tag/v0.13.0). The [Freedoom copyright and license](public/Freedoom.txt) travel with both builds.

Both builds play ten English announcer clips locally. Online matches add 13 countdown calls and four round-ending lines. All clips were rendered offline with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and processed with FFmpeg.
