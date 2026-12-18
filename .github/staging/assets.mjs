import {readFileSync, mkdirSync, writeFileSync, renameSync, unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export function stageAssets(root, directory, release) {
  assert.match(release, /^gha-[1-9]\d*-[1-9]\d*$/);
  const page = join(root,'index.html');
  const manifest = join(root,'site.webmanifest');
  let html = readFileSync(page,'utf8');
  const app = JSON.parse(readFileSync(manifest,'utf8'));
  assert(html.includes('data-dpl-id="' + release + '"'));
  const assets = {};
  function register(file,contentType) {
    const hash = createHash('sha256').update(readFileSync(join(root,file))).digest('hex');
    const url = 'https://assets-riftburn.tsilva.eu/site-assets/' + hash + '/' + file + '?v=' + hash;
    assets[file] = {url,contentType};
    return url;
  }
  for(const file of ['cover.webp','cover-small.webp']){
    assert(html.includes(register(file,'image/webp')));
  }
  for(const track of ['black-foundry','whiteout','slagstorm']){
    register(track+'.json.gz','application/gzip');
  }
  // The social card is separate from the responsive menu covers.
  const social = 'assets/cover.png';
  const reference = '"https://riftburn.tsilva.eu/og-image.png"';
  assert(html.includes(reference));
  renameSync(join(root,'og-image.png'),join(root,social));
  html = html.replaceAll(reference, JSON.stringify(register(social,'image/png')));

  // Keep the small icons with their consumers. Preserve stable root URLs
  // for crawlers and devices which request a conventional favicon directly.
  function inline(file, type) {
    const bytes = readFileSync(join(root,file));
    assert(bytes.length > 0 && bytes.length <= 16384);
    return 'data:' + type + ';base64,' + bytes.toString('base64');
  }
  const favicon = 'href="./favicon.ico"';
  assert(html.includes(favicon) && html.includes('href="./apple-touch-icon.png"'));
  html = html.replace(favicon, 'href="' + inline('favicon.ico','image/x-icon') + '"');
  for (const icon of app.icons) {
    assert.match(icon.src, /^android-chrome-(192|512)\.png$/);
    const file = icon.src;
    icon.src = inline(file,'image/png');
    unlinkSync(join(root,file));
  }
  writeFileSync(page,html);
  writeFileSync(manifest,JSON.stringify(app));
  mkdirSync(directory,{recursive:true});
  writeFileSync(join(directory, 'public.json'), JSON.stringify(assets), {flag:'wx'});
}
if (import.meta.main) stageAssets('.vercel/output/static',join(process.env.RUNNER_TEMP,'riftburn-release-assets'),process.env.RIFTBURN_RELEASE);
