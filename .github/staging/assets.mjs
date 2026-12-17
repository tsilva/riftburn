import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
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
  function register(file) {
    const hash = createHash('sha256').update(readFileSync(join(root,file))).digest('hex');
    const url = 'https://assets-riftburn.tsilva.eu/site-assets/' + hash + '/' + file + '?v=' + hash;
    assets[file] = {url, contentType:file.endsWith('.ico') ? 'image/x-icon' : 'image/png'};
    return url;
  }
  assert(html.includes(register('cover.png')));
  // The packager removes these files from the origin. Update all consumers first.
  for (const [file, prefix] of [['og-image.png','https://riftburn.tsilva.eu/'],
    ['apple-touch-icon.png','./'], ['favicon.ico','./']]) {
    const ref = '"' + prefix + file + '"';
    assert(html.includes(ref), 'Missing reference to ' + file);
    html = html.replaceAll(ref, JSON.stringify(register(file)));
  }
  for (const icon of app.icons) {
    assert.match(icon.src, /^android-chrome-(192|512)\.png$/);
    icon.src = register(icon.src);
  }
  writeFileSync(page,html);
  writeFileSync(manifest,JSON.stringify(app));
  mkdirSync(directory,{recursive:true});
  writeFileSync(join(directory, 'public.json'), JSON.stringify(assets), {flag:'wx'});
}
if (import.meta.main) stageAssets('.vercel/output/static',join(process.env.RUNNER_TEMP,'riftburn-release-assets'),process.env.RIFTBURN_RELEASE);
