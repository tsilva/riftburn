import {defineConfig} from 'vite';
import {endpoint} from './src/room.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

export default defineConfig(({mode}) => {
  const release = process.env.RIFTBURN_RELEASE;
  const live = mode === 'production';
  if (live && (!process.env.GITHUB_ACTIONS || !/^gha-[1-9]\d*-[1-9]\d*$/.test(release) ||
      !/^G-[A-Z0-9]+$/.test(process.env.VITE_GA_MEASUREMENT_ID) ||
      !/^https:\/\/[a-f0-9]+@o\d+\.ingest(?:\.[a-z]+)?\.sentry\.io\/\d+$/.test(process.env.VITE_SENTRY_DSN))) {
    throw Error('Production requires the approved Actions release and both public monitoring settings');
  }
  const staged = live || mode === 'fixture';
  const files = new Map();
  function asset(name, bytes) {
    files.set(name,bytes);
    const hash = createHash('sha256').update(bytes).digest('hex');
    return 'https://assets-riftburn.tsilva.eu/site-assets/' + hash + '/' + name + '?v=' + hash;
  }
  const cover = staged && asset('cover.webp',readFileSync('src/cover.webp'));
  const small = staged && asset('cover-small.webp',readFileSync('src/cover-small.webp'));
  const tracks = staged && ['black-foundry','whiteout','slagstorm'].map(name=>{
    const url = 'data:audio/mpeg;base64,' + readFileSync('src/'+name+'.mp3','base64');
    return asset(name+'.json.gz',gzipSync(JSON.stringify(url),{level:9}));
  });
  return {
    base:'./',
    define: staged ? {__TRACK_URLS__:JSON.stringify(tracks)} : {},
    build: {sourcemap: staged ? 'hidden' : false},
    plugins: staged ? [{
      name:'riftburn-assets',
      generateBundle() {
        for(const [fileName,source] of files)this.emitFile({type:'asset',fileName,source});
      },
      transformIndexHtml(html) {
        // Discover the render-blocking CSS before embedded icons and social metadata.
        const style = html.match(/<link rel="stylesheet"[^>]+>/)[0];
        const scores = new URL(endpoint.replace('wss:', 'https:')).origin;
        return html.replace(style, '')
          .replace('<html ', '<html data-dpl-id="' + (live ? release : 'gha-1-1') + '" ')
          .replace('<meta charset="UTF-8">', '$&' + style +
            '<link rel="preconnect" href="' + scores + '" crossorigin>' +
            '<link rel="preload" as="image" href="' + small + '" media="(max-width: 800px)" fetchpriority="high">' +
            '<link rel="preload" as="image" href="' + cover + '" media="not all and (max-width: 800px)" fetchpriority="high">');
      },
      enforce:'pre',
      transform(code,id) {
        if (id.endsWith('/src/game.js')) return {
          code:code.replace("import coverURL from './cover.webp';", 'const coverURL=' + JSON.stringify(cover) + ';')
            .replace("import smallCoverURL from './cover-small.webp';", 'const smallCoverURL=' + JSON.stringify(small) + ';'),
          map:null
        };
      }
    }] : []
  };
});
