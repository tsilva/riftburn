import {readFile,cp,readdir,unlink,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const tools = pathToFileURL(resolve(process.argv[2],'.github/actions')).href;
import assert from 'node:assert/strict';
import {stageAssets} from '../.github/staging/assets.mjs';
const {projectFor} = await import(tools + '/publish-r2-assets/projects.mjs');
const {packageVite} = await import(tools + '/r2-prebuilt/package-vite.mjs');
const {publishSiteAssets} = await import(tools + '/publish-r2-assets/publish.mjs');
const {sha256Of} = await import(tools + '/publish-r2-assets/assets.mjs');
const {serve} = await import(tools + '/publish-r2-assets/riftburn-worker.mjs');
const project=projectFor({GITHUB_REPOSITORY:'tsilva/riftburn',GITHUB_REPOSITORY_ID:'1499240245',
GITHUB_REF:'refs/heads/main',GITHUB_RUN_ID:'1',GITHUB_RUN_ATTEMPT:'1',GITHUB_EVENT_NAME:'workflow_dispatch',
GITHUB_WORKFLOW_REF:'tsilva/riftburn/.github/workflows/production-delivery.yml@refs/heads/main',GITHUB_ACTOR_ID:'26742',
GITHUB_TRIGGERING_ACTOR:'tsilva',GITHUB_SHA:'a'.repeat(40)});
const dir=await mkdtemp(join(tmpdir(),'riftburn-fixture-'));
try {
const root=join(dir,'root'),pub=join(dir,'objects');
const build=process.argv[3]??'dist';
await cp(build,root,{recursive:true});
for(let file of await readdir(root+'/assets')) if(file.endsWith('.map')) await unlink(root+'/assets/'+file);
stageAssets(root,pub,'gha-1-1');
await packageVite(root,pub,project,'all');
const publication=await readFile(pub+'/publication.json');
const digest=sha256Of(publication);
const objects=new Map();
const bucket={head:async k=>objects.get(k),put:async(k,b,o)=>{
assert.equal(o.onlyIf.get('If-None-Match'),'*');assert(!objects.has(k));
objects.set(k,{size:b.byteLength,httpMetadata:o.httpMetadata,checksums:{sha256:Buffer.from(o.sha256,'hex')}});return true;}};
async function fake(url,opts){
assert.equal(new URL(url).origin,project.publisher);
return serve(new Request(url,{...opts,headers:{...opts.headers,'Content-Length':String(Buffer.byteLength(opts.body))}}),bucket,async token=>token==='fixture');
}
// The social card, CSS, entry, two covers and the lazy modules below.
const lazy=['pilots','suits','portraits','heads','turns','crucible-art','frost-art','cinder-art','kings-arsenal','collectibles','portals','launch','weapon-view','match-audio','power-effects','black-foundry','whiteout','slagstorm','prod'];
const assetCount=5+lazy.length;
for (const n of [assetCount,0]){
 const receipt=await publishSiteAssets(pub,project,digest,fake,async()=>'fixture',{mode:'storage'});
 console.log(receipt.uploaded,receipt.reused,receipt.uploadedBytes);assert.equal(receipt.uploaded,n);
}
assert.equal(objects.size,assetCount+1); // Includes the publication manifest.
const html=await readFile(root+'/index.html','utf8');
assert(html.includes(digest));
const inventory=JSON.parse(publication).objects;
const imports=JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]).imports;
const tags=html.match(/<(?:script|link)\b[^>]*>/g);
const entry=inventory.find(item=>item.key.includes('/assets/index-')&&item.key.endsWith('.js'));
const code=await readFile(join(pub,entry.key),'utf8');
assert(tags.some(tag=>tag.includes('src="'+entry.url+'"')));
for(const name of lazy){
 const chunks=inventory.filter(item=>item.key.includes('/assets/'+name+'-'));
 assert.equal(chunks.length,1);
 const [chunk]=chunks;
 assert.equal(chunk.contentType,'text/javascript');
 assert.equal(imports[project.cdn+'/'+chunk.key],chunk.url);
 assert(!tags.some(tag=>tag.includes(chunk.url)),name+' must stay lazy');
 assert(code.includes(chunk.key.split('/').pop()));
 if(['pilots','suits','portraits','heads','turns','kings-arsenal','collectibles','portals','launch'].includes(name)){
  const dir=name==='pilots'||name==='suits'||name==='kings-arsenal'||name==='collectibles'||name==='portals'||name==='launch'?'src/':'image-assets/avatars/';
  const image=await readFile(dir+name+'.webp','base64');
  assert((await readFile(join(pub,chunk.key),'utf8')).includes('data:image/webp;base64,'+image))
 }
 if(name.endsWith('-art')){
  const sheet=await readFile(join(pub,chunk.key),'utf8');
  const image=await readFile('src/'+name.slice(0,-4)+'-enemies.webp');
  assert(sheet.includes(image.toString('base64')));
  assert.equal(sheet.split('data:image/webp;base64,').length,2)
 }
 if(['black-foundry','whiteout','slagstorm'].includes(name)){
  const track=await readFile(join(pub,chunk.key),'utf8');
  const bytes=await readFile('src/'+name+'.mp3');
  assert(track.includes('data:audio/mpeg;base64,'+bytes.toString('base64')));
  assert(code.includes(sha256Of(bytes)),'Missing stable track digest for '+name);
 }
}
assert(!code.includes('data:image/webp;base64,'));
assert(!/user-scalable=no|maximum-scale=1/.test(html));
assert(html.indexOf('rel="stylesheet"')<html.indexOf('rel="preload"'));
const asset=file=>inventory.find(item=>item.key==='site-assets/'+item.sha256+'/'+file);
const meta=Object.fromEntries([...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)"/g)]
  .map(([,key,value])=>[key,value]));
const game=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
assert.equal(game['@type'],'VideoGame');
assert.equal(game.url,project.site+'/');
assert(html.includes('rel="canonical" href="'+game.url+'"'));
assert((await readFile(root+'/robots.txt','utf8')).includes('Sitemap: '+game.url+'sitemap.xml'));
assert((await readFile(root+'/sitemap.xml','utf8')).includes('<loc>'+game.url+'</loc>'));
assert.equal(game.url,meta['og:url']);
assert.equal(game.description,meta.description);
const banner=asset('assets/cover.png');
const css=inventory.find(item=>item.contentType==='text/css');
const entryBytes=gzipSync(code).length;
const shell=entryBytes+gzipSync(await readFile(join(pub,css.key))).length;
assert(entryBytes<90000,'Keep gameplay media out of the menu bundle');
for(const [file,media,budget] of [
 ['cover.webp','not all and (max-width: 800px)',300000],
 ['cover-small.webp','(max-width: 800px)',190000]
]){
 const name=file.split('.')[0];
 const covers=inventory.filter(x=>x.key.split('/').pop().startsWith(name+'-') &&
   !x.key.split('/').pop().slice(name.length+1).startsWith('small-'));
 assert.equal(covers.length,1);
 const [cover]=covers;
 assert(html.includes('rel="preload" as="script" crossorigin href="'+cover.url+'" media="'+media+'"'));
 assert.equal(cover.contentType,'text/javascript');
 assert.equal(imports[project.cdn+'/'+cover.key],cover.url);
 assert(code.includes(cover.key.split('/').pop()));
 const data=await readFile(join(pub,cover.key));
 assert(data.includes('data:image/webp;base64,'+await readFile('src/'+file,'base64')));
 const bytes=gzipSync(data).length;
 assert(shell+bytes<budget,file+' exceeded the startup budget');
 console.log('Menu bytes', {file,entryBytes,cover:bytes,startup:shell+bytes});
}
// The current edge policy caches the Vite graph and the social card.
// New standalone formats need a verified Cloudflare rule before publication.
for(const item of inventory)assert(item===banner||item.key.startsWith('site-assets/vite/'));
assert.equal(banner.sha256,sha256Of(await readFile('public/og-image.png')));
assert.equal(game.image,banner.url);
assert.equal(meta['og:image:type'],banner.contentType);
assert.equal(meta['og:image'],game.image);
assert.equal(meta['twitter:card'],'summary_large_image');
for (const key of ['title','description','image','image:alt']) {
  assert(meta['og:'+key]);
  assert.equal(meta['twitter:'+key],meta['og:'+key]);
}
const image=await readFile(join(pub,banner.key));
const dimensions=[image.readUInt32BE(16),image.readUInt32BE(20)];
assert.deepEqual(dimensions,[1200,630]);
assert.deepEqual(dimensions.map(String),[meta['og:image:width'],meta['og:image:height']]);
assert(html.includes('href="./apple-touch-icon.png"'));
for (const file of ['apple-touch-icon.png','favicon.ico']) {
  assert.deepEqual(await readFile(join(root,file)),await readFile(join('public',file)));
}
assert(html.includes('href="data:image/x-icon;base64,'+await readFile('public/favicon.ico','base64')+'"'));
const app=JSON.parse(await readFile(root+'/site.webmanifest','utf8'));
assert.equal(app.theme_color,meta['theme-color']);
assert.deepEqual(app.icons.map(icon=>icon.sizes),['192x192','512x512']);
for (const icon of app.icons) {
  const file='android-chrome-'+icon.sizes.split('x')[0]+'.png';
  assert.equal(icon.src,'data:image/png;base64,'+await readFile('public/'+file,'base64'));
}
assert.equal((await readdir(root+'/assets')).length,0);
console.log('Versioned graph, isolated publisher, manifest and repeat publication passed');
}finally{await rm(dir,{recursive:true})}
