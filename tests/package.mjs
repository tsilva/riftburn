import {readFile,cp,readdir,unlink,rm,writeFile,appendFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const tools = pathToFileURL(resolve(process.argv[2],'.github/actions')).href;
import assert from 'node:assert/strict';
import {stageAssets} from '../.github/staging/assets.mjs';
import {mediaURL} from '../src/media-url.js';
const {projectFor} = await import(tools + '/publish-r2-assets/projects.mjs');
const {makeHandoff} = await import(tools + '/r2-prebuilt/asset-handoff.mjs');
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
const arenas=JSON.parse(await readFile('src/arenas.json'));
const {characters}=JSON.parse(await readFile('image-assets/avatars/roster.json'));
const players=['originals'];
for(let i=0;i<characters.length/8;i++)players.push('faces-'+i);
for(let i=0;i<(characters.length+4)/4;i++)players.push('portraits-'+i);
for(let i=0;i<(characters.length+4)/8;i++)players.push('preview-'+i);
const tracks=[...new Set(arenas.map(a=>a.track)),'iron-vespers'];
const sheets=[...new Set(arenas.flatMap(a=>[a.sheet+'-art',a.sheet+'-gate'])),'reconnect','frost-scene','cinder-scene','mint-scene','orchard-scene','meridian-scene'];
const layouts=[];
for(let i=1;i<arenas.length;i+=8)layouts.push('virtual_riftburn-layouts-'+i);
const shared=['pilots','suits-play','kings-arsenal','collectibles','portals','grapple','launch','landmarks','bronze-hud'];
const voices=arenas.map((_,i)=>'virtual_riftburn-voices-'+i);
const lazy=['showcase','crucible-run',...voices,'stats','room','map-picker','media','menu',...shared,...players,...sheets,...tracks,...layouts,'weapon-view','webgpu','match-audio','countdown','rotation-art','power-effects','environments','prod'];
const assetCount=5+lazy.length;
for (const n of [assetCount,0]){
 const receipt=await publishSiteAssets(pub,project,digest,fake,async()=>'fixture',{mode:'storage'});
 console.log(receipt.uploaded,receipt.reused,receipt.uploadedBytes);assert.equal(receipt.uploaded,n);
}
assert.equal(objects.size,assetCount+1); // Includes the publication manifest.
const htmlBytes=await readFile(root+'/index.html');
const html=htmlBytes.toString('utf8');
assert(html.includes(digest));
const inventory=JSON.parse(publication).objects;
const imports=JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]).imports;
const tags=html.match(/<(?:script|link)\b[^>]*>/g);
const entry=inventory.find(item=>item.key.includes('/assets/index-')&&item.key.endsWith('.js'));
const code=await readFile(join(pub,entry.key),'utf8');
const index=inventory.find(item=>item.key.includes('/assets/media-'));
const addresses=await readFile(join(pub,index.key),'utf8');
const mediaNames=new Set([...shared,...players,...sheets,...tracks,'cover','cover-small']);
const independent=[];
function checkModule(name,chunk){
 const file=chunk.key.split('/').pop();
 // The import map resolves relative to the importing module, even when
 // the target has its own directory. Preloads use the final URL directly.
 const relative=new URL(file,entry.url).href;
 assert.equal(imports[relative],chunk.url);
 if(mediaNames.has(name)){
  assert.equal(chunk.key,'site-assets/vite/'+chunk.sha256+'/assets/'+file);
  independent.push(chunk);
 }else assert.equal(relative,project.cdn+'/'+chunk.key)
}
assert(tags.some(tag=>tag.includes('src="'+entry.url+'"')));
for(const name of lazy){
 const chunks=inventory.filter(item=>item.key.includes('/assets/'+name+'-'));
 assert.equal(chunks.length,1);
 const [chunk]=chunks;
 assert.equal(chunk.contentType,'text/javascript');
 checkModule(name,chunk);
 assert(!tags.some(tag=>tag.includes(chunk.url)),name+' must stay lazy');
 assert((code+addresses).includes(chunk.key.split('/').pop()));
 if(name==='crucible-run'){
  const movie=await readFile(join(pub,chunk.key),'utf8');
  assert(movie.includes('data:video/mp4;base64,'+await readFile('src/crucible-run.mp4','base64')));
  assert(Buffer.byteLength(movie)<16*1024*1024,'Keep the solo video within the publisher limit');
  assert(!code.includes('data:video/mp4;'));
 }
 if(name==='showcase'){
  const preview=await readFile(join(pub,chunk.key),'utf8');
  assert(preview.includes('data:image/jpeg;base64,'+await readFile('src/solo-poster.jpg','base64')));
  assert(!preview.includes('data:video/mp4;'),'Wait for play before loading the video');
 }
 if(voices.includes(name)){
  const {createEnemyAudio}=await import('../src/enemy-audio.js');
  const bank=JSON.parse(await readFile('src/enemy-samples.json','utf8'));
  const needed=createEnemyAudio().required(arenas[voices.indexOf(name)].enemies);
  const audio=await readFile(join(pub,chunk.key),'utf8');
  assert(gzipSync(audio).length<320000,'Keep each arena voice pack below 320 kB');
  for(const [key,data] of Object.entries(bank))assert.equal(audio.includes(data),needed.has(key),key)
 }
 if(name==='countdown'){
  const calls=JSON.parse(await readFile('src/countdown.json','utf8'));
  const audio=await readFile(join(pub,chunk.key),'utf8');
  for(const clip of Object.values(calls))assert(audio.includes(clip)&&!code.includes(clip))
 }
 if(name==='menu'){
  const {menu}=JSON.parse(await readFile('src/menu.json','utf8'));
  assert(!code.includes(menu[4]));
  assert((await readFile(join(pub,chunk.key),'utf8')).includes(menu[4]))
 }
 if(shared.includes(name)||players.includes(name)){
  const dir=players.includes(name)?'src/avatars/':'src/';
  const image=await readFile(dir+name+'.webp','base64');
  const data='data:image/webp;base64,'+image;
  assert((await readFile(join(pub,chunk.key),'utf8')).includes(data));
  if(players.includes(name)&&name!=='originals')assert(addresses.includes(sha256Of(data)),'Missing avatar digest for '+name);
 }
 if(sheets.includes(name)){
  const sheet=await readFile(join(pub,chunk.key),'utf8');
  const image=await readFile('src/'+name.replace(/-art$/,'-enemies')+'.webp');
  const data='data:image/webp;base64,'+image.toString('base64');
  assert(sheet.includes(data));
  assert(addresses.includes(sha256Of(data)),'Missing arena art digest for '+name);
  assert.equal(sheet.split('data:image/webp;base64,').length,2)
 }
 if(tracks.includes(name)){
  const track=await readFile(join(pub,chunk.key),'utf8');
  const bytes=await readFile('src/'+name+'.mp3');
  assert(track.includes('data:audio/mpeg;base64,'+bytes.toString('base64')));
  assert(addresses.includes(sha256Of(bytes)),'Missing stable track digest for '+name);
 }
}
assert(!code.includes('data:image/webp;base64,'));
assert(!code.includes(arenas[1].tiles[0]),'Only the bootstrap layout belongs in the shell');
const bytesFor=async names=>{
 let size=0;
 for(const name of names){
  const item=inventory.find(item=>item.key.includes('/assets/'+name+'-'));
  size+=gzipSync(await readFile(join(pub,item.key))).length
 }
 return size
};
const matchBytes=await bytesFor([...shared,'room','media','originals','match-audio','weapon-view','webgpu','power-effects','environments']);
assert(matchBytes<1600000,'Keep shared match transfers below 1.6 MB');
console.log('Shared match bytes',matchBytes);
assert(!/user-scalable=no|maximum-scale=1/.test(html));
assert(html.indexOf('rel="stylesheet"')<html.indexOf('rel="preload"'));
const asset=file=>inventory.find(item=>item.key==='site-assets/'+item.sha256+'/'+file);
// Slack can stop after the first 32 KiB. Count bytes after packaging, including
// the import map and embedded icons, and only accept complete tags.
const preview=htmlBytes.subarray(0,32*1024).toString('utf8');
const meta=Object.fromEntries([...preview.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)"\s*\/?>/g)]
  .map(([,key,value])=>[key,value]));
assert(meta['og:image'],'Keep the complete og:image tag within the first 32 KiB of packaged HTML');
assert.match(preview,/<title>[^<]+<\/title>/,'Keep the page title within the first 32 KiB');
const game=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
assert.equal(game['@type'],'VideoGame');
assert.equal(game.url,project.site+'/');
assert(preview.includes('<link rel="canonical" href="'+game.url+'">'));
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
 ['cover.webp','not all and (max-width: 800px)',255000],
 ['cover-small.webp','(max-width: 800px)',175000]
]){
 const name=file.split('.')[0];
 const covers=inventory.filter(x=>x.key.split('/').pop().startsWith(name+'-') &&
   !x.key.split('/').pop().slice(name.length+1).startsWith('small-'));
 assert.equal(covers.length,1);
 const [cover]=covers;
 assert(html.includes('rel="preload" as="script" crossorigin href="'+cover.url+'" media="'+media+'"'));
 assert.equal(cover.contentType,'text/javascript');
 checkModule(name,cover);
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
// Change only the entry in a second release. The prior manifest must
// omit all unchanged media from the transfer and verify them in storage.
assert.equal(independent.length,mediaNames.size);
const second=join(dir,'second'),nextPub=join(dir,'next'),transfer=join(dir,'transfer');
const next={...project,deploymentId:'gha-2-1'};
await cp(build,second,{recursive:true});
for(const file of await readdir(second+'/assets'))if(file.endsWith('.map'))await unlink(second+'/assets/'+file);
await appendFile(join(second,'assets',entry.key.split('/').pop()),'\n// fixture code change\n');
const page=join(second,'index.html');
await writeFile(page,(await readFile(page,'utf8')).replace('gha-1-1',next.deploymentId));
stageAssets(second,nextPub,next.deploymentId);
await packageVite(second,nextPub,next,'all');
const plan=await readFile(nextPub+'/publication.json');
const updated=JSON.parse(plan).objects;
const newEntry=updated.find(item=>item.key.endsWith('/'+entry.key.split('/').pop()));
assert.notEqual(newEntry.url,entry.url);
const newPage=await readFile(page,'utf8');
const textContent=newPage.match(/<script type="importmap">(.*?)<\/script>/)[1];
const newImports=JSON.parse(textContent).imports;
const loader=updated.find(item=>item.key.includes('/assets/media-'));
let mapReads=0;
const doc={querySelector:selector=>{
 assert.equal(selector,'script[type="importmap"]');
 mapReads++;
 return {textContent}
}};
for(const item of independent){
 const file=item.key.split('/').pop();
 assert.deepEqual(updated.find(o=>o.key===item.key),item);
 assert.equal(newImports[new URL(file,newEntry.url).href],item.url);
 assert.equal(imports[new URL(file,entry.url).href],item.url);
 assert.equal(mediaURL(file,{url:loader.url},doc),item.url);
 assert.equal(mediaURL(file,{url:loader.url},{querySelector:()=>null}),new URL(file,loader.url).href);
}
assert.equal(mapReads,1,'Reuse the release import map across media requests');
const handoff=await makeHandoff(nextPub,transfer,pub+'/publication.json',true);
assert.equal(handoff.omitted,independent.length+1); // Also retain the social card.
const receipt=await publishSiteAssets(transfer,next,sha256Of(plan),fake,async()=>'fixture',{mode:'storage',incremental:true});
assert.equal(receipt.reused,handoff.omitted);
assert.equal(receipt.uploaded,assetCount-handoff.omitted);
console.log('Reused media files and bytes across releases',independent.length,independent.reduce((sum,o)=>sum+o.size,0));
console.log('Versioned graph, isolated publisher, manifest and repeat publication passed');
}finally{await rm(dir,{recursive:true})}
