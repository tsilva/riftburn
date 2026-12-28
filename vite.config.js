import {mediaPacks} from './scripts/media.mjs';
import {defineConfig} from 'vite';
import {endpoint} from './src/room.js';

export default defineConfig(({mode}) => {
  const release = process.env.RIFTBURN_RELEASE;
  const live = mode === 'production';
  if (live && (!process.env.GITHUB_ACTIONS || !/^gha-[1-9]\d*-[1-9]\d*$/.test(release) ||
      !/^G-[A-Z0-9]+$/.test(process.env.VITE_GA_MEASUREMENT_ID) ||
      !/^https:\/\/[a-f0-9]+@o\d+\.ingest(?:\.[a-z]+)?\.sentry\.io\/\d+$/.test(process.env.VITE_SENTRY_DSN))) {
    throw Error('Production requires the approved Actions release and both public monitoring settings');
  }
  const staged = live || mode === 'fixture';
  return {
    base:'./',
    build: {sourcemap: staged ? 'hidden' : false},
    plugins: [mediaPacks(),staged && {
      name:'riftburn-assets',
      transformIndexHtml(html,{bundle}) {
        // Preload only the selected module. The packager rewrites these paths
        // to the same immutable URL used by the production import map.
        function preload(source,media) {
          const chunk=Object.values(bundle).find(item=>item.type==='chunk' &&
            item.facadeModuleId?.endsWith('/src/'+source+'?inline'));
          if(!chunk)throw Error('Missing cover module '+source);
          return '<link rel="preload" as="script" crossorigin href="./'+chunk.fileName+
            '" media="'+media+'" fetchpriority="high">';
        }
        // Discover the render-blocking CSS before embedded icons and social metadata.
        const style = html.match(/<link rel="stylesheet"[^>]+>/)[0];
        const scores = new URL(endpoint.replace('wss:', 'https:')).origin;
        return html.replace(style, '')
          .replace('<html ', '<html data-dpl-id="' + (live ? release : 'gha-1-1') + '" ')
          .replace('<meta charset="UTF-8">', '$&' + style +
            '<link rel="preconnect" href="' + scores + '" crossorigin>')
          // Keep the full social card inside the first 32 KiB after packaging.
          .replace('<script type="application/ld+json">',
            preload('cover-small.webp','(max-width: 800px)') +
            preload('cover.webp','not all and (max-width: 800px)') + '$&');
      }
    }]
  };
});
