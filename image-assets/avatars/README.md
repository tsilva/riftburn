# Riftburn characters

The first four characters have live IDs 0 through 3. Add four to each index in `roster.json` to get the live ID of an additional character. Append new characters to the roster and all three master sheets in the same order.

- `portraits.webp` uses live IDs for rows. Each row has four 88 × 80 frames in idle, frag, hurt and dead order. Crop from full-size source art. The picker and stats feed use the idle column. The HUD draws each expression in a 44 × 40 coordinate system so wounds and hit reactions stay aligned.
- `heads.webp` covers the additional characters. Each row has two transparent 40 × 40 frames, facing forward and left. Mirror the second frame for the right profile.
- `turns.webp` uses live IDs for rows. Its three 40 × 40 frames show front left, back left and back. Mirror the first two for right turns.

Run `node scripts/pack-avatars.mjs` with ImageMagick and cwebp installed after changing the master strips or roster. Commit the generated pages under `src/avatars/` alongside the masters.

- Preview pages hold eight idle portraits. HUD pages hold four expression strips. Both use live IDs and WebP quality 92. Offline play embeds the first HUD page. The online fallback uses `src/pilots.webp`.
- Lossless face pages combine front, profile and turning views for eight additional characters. The original four have a separate turn page.

Pass each decoded sheet to `tintedSprites(image, surface, rowHeight)` from `src/models.js`. Use 80 for previews and HUD expressions, and 40 for head views. Call the returned function with the player palette and row index. The blue enamel carries the armor color. Draw a single frame with smoothing disabled.

The art was generated with OpenAI image generation using the original Riftburn pilot sheet as the style reference. For the first 30 characters, each group of five portraits guided its matching multiplayer heads. Thorn’s head views were regenerated for better color visibility. Howl and Volt were generated with their matching head views in one sheet.

The original front and left views guided the new three-quarter and rear sprites. The generated back views and the original profiles guided the rear three-quarter sprites.
