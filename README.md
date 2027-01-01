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
  <a href="docs/playing.md#play-offline"><img src="https://img.shields.io/badge/Node.js-24%2B-blue" alt="Node.js 24+ to build the offline game" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="Riftburn code license, MIT" /></a>
  <a href="public/Freedoom.txt"><img src="https://img.shields.io/badge/FreeDM-BSD--3--Clause-blue" alt="FreeDM sound samples, BSD-3-Clause" /></a>
</p>

[Play Riftburn](https://riftburn.tsilva.eu/) in a desktop browser with a keyboard and mouse. This first-person shooter pits up to 20 players against each other across six rotating maps. No account or installation needed. On phones and tablets, you can watch the launch trailer and copy the link for desktop.

https://github.com/user-attachments/assets/0d4f570e-382f-440d-9a90-d26a3bcbc091

[Watch the launch trailer on YouTube (0:30)](https://www.youtube.com/watch?v=p13ET_ypi0s)

## Play

1. Choose **Join Arena**. Keep the suggested nickname, character and armor color, or roll the die for a new set. Your nickname is public and can appear in **High Scores**.
2. Press **Enter** to join. Find your gold row on the leaderboard in the upper right.
3. Move with **WASD**, aim with the mouse and left-click to fire. Hold **Shift** to sprint, tap **Space** twice to double jump and scroll to switch weapons.

Earn one frag for each pilot or monster you eliminate. The pilot with the most frags wins the round. Fewer deaths break a tie.

**Try a Glory Kill.** Shoot a [swarm monster](docs/playing.md#enemy-tiers) once with your starting pistol, **Ghostlight**. When the monster pulses orange, move close and face it. Press **E** when the white brackets appear to finish it and recover up to 25 health.

The hosted game and mobile preview start [analytics and error reporting](docs/playing.md#online-privacy) automatically. The offline game includes neither.

[Player guide](docs/playing.md) · [Controls](docs/playing.md#controls) · [Weapons](docs/playing.md#finding-weapons) · [Offline play](docs/playing.md#play-offline) · [Development](docs/playing.md#development)

## Credits

Riftburn uses synthesized weapon sounds and samples from [FreeDM 0.13.0](https://github.com/freedoom/freedoom/releases/tag/v0.13.0).

Both builds play ten English announcer clips locally. Online matches add 13 countdown calls and four round-ending lines. All clips were rendered offline with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and processed with FFmpeg.

## License

Riftburn uses the [MIT License](LICENSE). Both builds include the [Freedoom copyright and license](public/Freedoom.txt) for the FreeDM samples.
