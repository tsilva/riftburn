# Additional Riftburn characters

The 32 additional characters use the same row order in the portrait and head sheets. The first entry in `roster.json` corresponds to row zero. Add four to the row index to obtain the live character ID. IDs 0 through 3 use the original sheets for portraits, front views and profiles.

- `portraits.webp` contains four 44 × 40 frames per row in idle, frag, hurt and dead order.
- `heads.webp` contains two transparent 40 × 40 frames per row, facing forward and left. Mirror the second frame for the right profile.
- `turns.webp` covers **all 36 characters**. Use the live character ID directly as the row index. Its three 40 × 40 frames show front left, back left and back. Mirror the first two for right turns. When adding a character, append a row to all three sheets.

After changing the master strips or roster, run `node scripts/pack-avatars.mjs` with ImageMagick and cwebp installed. Commit the lossless WebP pages under `src/avatars/` alongside the masters. Each page covers up to eight additional characters. Preview pages contain idle portraits, portrait pages contain all expressions and face pages combine the front, profile and turning views. The original four characters have a separate turn page.

Pass each decoded sheet to `tintedSprites(image, surface, 40)` from `src/models.js`. Call the returned function with the player palette and row index. The blue enamel carries the armor color. Draw a single frame from the returned strip with image smoothing disabled.

The art was generated with OpenAI image generation using the original Riftburn pilot sheet as the style reference. For the first 30 characters, each group of five portraits guided its matching multiplayer heads. Thorn’s head views were regenerated for better color visibility. Howl and Volt were generated with their matching head views in one sheet.

The original front and left views guided the new three-quarter and rear sprites. The generated back views and the original profiles guided the rear three-quarter sprites.
