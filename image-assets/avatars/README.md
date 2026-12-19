# Additional Riftburn characters

These 32 original characters use the same row order in both lossless WebP sheets. The first entry in `roster.json` corresponds to row zero. Add four to the row index to obtain the live character ID. IDs 0 through 3 use the original sheets.

- `portraits.webp` contains four 44 × 40 frames per row in idle, frag, hurt and dead order.
- `heads.webp` contains two transparent 40 × 40 frames per row, facing forward and left. Mirror the second frame for the right profile.

Pass each decoded sheet to `tintedSprites(image, surface, 40)` from `src/models.js`. Call the returned function with the player palette and row index. The blue enamel carries the armor color. Draw a single frame from the returned strip with image smoothing disabled.

The art was generated with OpenAI image generation using the original Riftburn pilot sheet as the style reference. For the first 30 characters, each group of five portraits guided its matching multiplayer heads. Thorn’s head views were regenerated for better color visibility. Howl and Volt were generated with their matching head views in one sheet.
