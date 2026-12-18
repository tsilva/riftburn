import {defineConfig} from 'vite';
import {endpoint} from './src/room.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

export default defineConfig(({mode}) => {
  const release = process.env.RIFTBURN_RELEASE;
  const live = mode === 'production';
  if (live && (!process.env.GITHUB_ACTIONS || !/^gha-[1-9]\d*-[1-9]\d*$/.test(release) ||
      !/^G-[A-Z0-9]+$/.test(process.env.VITE_GA_MEASUREMENT_ID) ||
      !/^https:\/\/[a-f0-9]+@o\d+\.ingest(?:\.[a-z]+)?\.sentry\.io\/\d+$/.test(process.env.VITE_SENTRY_DSN))) {
    throw Error('Production requires the approved Actions release and both public monitoring settings');
  }
  const staged = live || mode === 'fixture';
  const png = readFileSync('src/cover.png');
  const hash = createHash('sha256').update(png).digest('hex');
  const cover = 'https://assets-riftburn.tsilva.eu/site-assets/' + hash + '/cover.png?v=' + hash;
  return {
    base:'./',
    build: {sourcemap: staged ? 'hidden' : false},
    plugins: staged ? [{
      name:'riftburn-assets',
      generateBundle() { this.emitFile({type:'asset',fileName:'cover.png',source:png}); },
      transformIndexHtml(html) {
        // Discover the render-blocking CSS before embedded icons and social metadata.
        const style = html.match(/<link rel="stylesheet"[^>]+>/)[0];
        const scores = new URL(endpoint.replace('wss:', 'https:')).origin;
        return html.replace(style, '')
          .replace('<html ', '<html data-dpl-id="' + (live ? release : 'gha-1-1') + '" ')
          .replace('<meta charset="UTF-8">', '$&' + style +
            '<link rel="preconnect" href="' + scores + '" crossorigin>' +
            '<link rel="preload" as="image" href="' + cover + '" fetchpriority="high">');
      },
      enforce:'pre',
      transform(code,id) {
        if (id.endsWith('/src/game.js')) return {
          code:code.replace("import coverURL from './cover.png';", 'const coverURL=' + JSON.stringify(cover) + ';'),
          map:null
        };
      }
    }] : []
  };
});
