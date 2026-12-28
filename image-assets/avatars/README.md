# Riftburn characters

The four original pilots have IDs 0 through 3. For each additional pilot, add four to its zero-based index in [`roster.json`](roster.json) to get its pilot ID.

For example, Redwake is first in the roster. Its head is on row 0 of `heads.webp`, but its portrait and turns are on row 4 of their sheets.

## Add a character

Append the name to `characters` in the roster and add one row to each master sheet. Keep existing rows in place so pilot IDs stay stable. Count rows from zero.

| Master sheet | Row | Frame size | Frames from left to right |
| --- | --- | --- | --- |
| [`portraits.webp`](portraits.webp) | Pilot ID | 88 × 80 | Idle, frag, hurt, dead |
| [`heads.webp`](heads.webp) | Roster index | 40 × 40 | Front, left profile |
| [`turns.webp`](turns.webp) | Pilot ID | 40 × 40 | Front left, back left, back |

Crop portraits from full-size art. Keep head views transparent and use blue enamel for areas that take the player's armor color. The renderer mirrors the left-facing views for right turns.

## Rebuild and check

Install ImageMagick (`magick`) and `cwebp`, then run both commands from the repository root.

```sh
node scripts/pack-avatars.mjs
node --test tests/weapon-view.mjs
```

The [packer](../../scripts/pack-avatars.mjs) writes WebP pages to [`src/avatars/`](../../src/avatars/). The tests check sheet dimensions, roster coverage, tinting and all 16 viewing angles. Commit changed pages with the roster and master sheets.

## Runtime pages

| Pages | Contents | Encoding |
| --- | --- | --- |
| `preview-*` | Up to eight idle portraits for the picker and stats feed | Quality 92 |
| `portraits-*` | Up to four pilots with all four HUD expressions | Quality 92 |
| `faces-*` | Front, profile and turn frames for up to eight additional pilots | Lossless |
| `originals` | Turn frames for the four original pilots | Lossless |

Offline play embeds `portraits-0.webp`. Online play falls back to [`src/pilots.webp`](../../src/pilots.webp) while portraits load.

Pass the decoded page to [`tintedSprites(image, surface, rowHeight)`](../../src/tinted-sprites.js). Use 80 for portraits and previews or 40 for heads. Call the returned function with the player palette and the row **within that page**. Draw one frame with smoothing disabled. The HUD uses 44 × 40 coordinates to align wounds and hit reactions.

## Art sources

The art was generated with OpenAI image generation using the original Riftburn pilot sheet as a style reference. For the first 30 roster entries, groups of five portraits guided the matching multiplayer heads. Thorn’s head views were regenerated for clearer armor colors. Howl and Volt were generated with their matching head views in one sheet.

The original front and left views guided the front three-quarter and rear sprites. The new rear views and original profiles guided the rear three-quarter sprites.
