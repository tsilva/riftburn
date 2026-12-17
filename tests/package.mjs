import {readFile,cp,readdir,unlink,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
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
await cp('dist',root,{recursive:true});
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
// Cover, banner, four icons, CSS, main game and optional diagnostics.
for (const n of [9,0]){
 const receipt=await publishSiteAssets(pub,project,digest,fake,async()=>'fixture',{mode:'storage'});
 console.log(receipt.uploaded,receipt.reused,receipt.uploadedBytes);assert.equal(receipt.uploaded,n);
}
assert.equal(objects.size,10);
const html=await readFile(root+'/index.html','utf8');
assert(html.includes(digest));
const inventory=JSON.parse(publication).objects;
const asset=file=>inventory.find(item=>item.key.endsWith('/'+file));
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
const banner=asset('og-image.png');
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
for (const file of ['apple-touch-icon.png','favicon.ico']) assert(html.includes('href="'+asset(file).url+'"'));
const app=JSON.parse(await readFile(root+'/site.webmanifest','utf8'));
assert.equal(app.theme_color,meta['theme-color']);
assert.deepEqual(app.icons.map(icon=>icon.src),[192,512].map(size=>asset('android-chrome-'+size+'.png').url));
assert.equal((await readdir(root+'/assets')).length,0);
console.log('Versioned graph, isolated publisher, manifest and repeat publication passed');
}finally{await rm(dir,{recursive:true})}
