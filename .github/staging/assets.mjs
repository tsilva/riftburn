import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export function stageCover(root, directory, release) {
  assert.match(release, /^gha-[1-9]\d*-[1-9]\d*$/);
  const html = readFileSync(join(root,'index.html'),'utf8');
  assert(html.includes('data-dpl-id="' + release + '"'));
  const hash = createHash('sha256').update(readFileSync(join(root,'cover.png'))).digest('hex');
  const url = 'https://assets-riftburn.tsilva.eu/site-assets/' + hash + '/cover.png?v=' + hash;
  assert(html.includes(url));
  mkdirSync(directory,{recursive:true});
  writeFileSync(join(directory, 'public.json'), JSON.stringify({'cover.png':{url,contentType:'image/png'}}), {flag:'wx'});
}
if (import.meta.main) stageCover('.vercel/output/static',join(process.env.RUNNER_TEMP,'riftburn-release-assets'),process.env.RIFTBURN_RELEASE);
