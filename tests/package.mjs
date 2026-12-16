import {readFile,cp,readdir,unlink,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const tools = pathToFileURL(resolve(process.argv[2],'.github/actions')).href;
import assert from 'node:assert/strict';
import {stageCover} from '../.github/staging/assets.mjs';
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
stageCover(root,pub,'gha-1-1');
await packageVite(root,pub,project,'all');
const digest=sha256Of(await readFile(pub+'/publication.json'));
const objects=new Map();
const bucket={head:async k=>objects.get(k),put:async(k,b,o)=>{
assert.equal(o.onlyIf.get('If-None-Match'),'*');assert(!objects.has(k));
objects.set(k,{size:b.byteLength,httpMetadata:o.httpMetadata,checksums:{sha256:Buffer.from(o.sha256,'hex')}});return true;}};
async function fake(url,opts){
assert.equal(new URL(url).origin,project.publisher);
return serve(new Request(url,{...opts,headers:{...opts.headers,'Content-Length':String(Buffer.byteLength(opts.body))}}),bucket,async token=>token==='fixture');
}
// Cover, CSS, main game, optional diagnostics, and lazy multiplayer transport.
for (const n of [5,0]){
 const receipt=await publishSiteAssets(pub,project,digest,fake,async()=>'fixture',{mode:'storage'});
 console.log(receipt.uploaded,receipt.reused,receipt.uploadedBytes);assert.equal(receipt.uploaded,n);
}
assert.equal(objects.size,6);
assert((await readFile(root+'/index.html','utf8')).includes(digest));
assert.equal((await readdir(root+'/assets')).length,0);
console.log('Versioned graph, isolated publisher, manifest and repeat publication passed');
}finally{await rm(dir,{recursive:true})}
