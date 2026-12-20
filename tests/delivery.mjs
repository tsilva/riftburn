import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyRegistration,verifySync} from '../.github/staging/require-sync.mjs';

const env = {
  GITHUB_REPOSITORY:'tsilva/riftburn', GITHUB_REPOSITORY_ID:'1499240245',
  GITHUB_REPOSITORY_OWNER_ID:'26742', GITHUB_ACTOR_ID:'26742',
  GITHUB_REF:'refs/heads/main', GITHUB_EVENT_NAME:'workflow_dispatch',
  GITHUB_TRIGGERING_ACTOR:'tsilva', GITHUB_SHA:'a'.repeat(40),
  GITHUB_RUN_ID:'15', GITHUB_RUN_ATTEMPT:'2',
  GITHUB_WORKFLOW_REF:'tsilva/riftburn/.github/workflows/production-delivery.yml@refs/heads/main'
};
const names = ['VITE_GA_MEASUREMENT_ID','VITE_SENTRY_DSN'];
const config = {
  repository:env.GITHUB_REPOSITORY,githubRepositoryId:1499240245,
  destination:'vercel',vercelProjectName:'riftburn',nodeVersion:'24',rootDirectory:'.',
  productionDomains:['riftburn.tsilva.eu'],r2:{assetDomain:'assets-riftburn.tsilva.eu',trigger:'owner',framework:'vite'},
  vercelProjectId:'prj_8whtWXvfV3jIGbxgntsMwIFUrqmK',vercelTeamId:'team_eE2Iv7IMqPOx8ZVN2xNfR2f0',
  identityId:'672c01c3-c025-40f9-b89b-5abcc03e8261',infisicalProjectId:'b5012b75-518f-48a1-a517-c71d2f005294',
  trustedSyncRevision:'b'.repeat(40),secretNames:names,configNames:names,publicBuildNames:names
};
test('only the owner can release the exact Riftburn configuration',()=>{
  verifyRegistration(config,env);
  for(const key of Object.keys(env)) assert.throws(()=>verifyRegistration(config,{...env,[key]:'wrong'}));
  for(const patch of [{identityId:'other'},{vercelProjectId:'other'},{infisicalProjectId:'other'},
    {trustedSyncRevision:null},{configNames:[]},{publicBuildNames:[...names,'PRIVATE']},{secretNames:[]}]) {
    assert.throws(()=>verifyRegistration({...config,...patch},env));
  }
});
test('sync evidence must be unique, complete, successful and from this run attempt',()=>{
  const job = {name:'Sync the allowlisted Production settings / deliver',head_sha:env.GITHUB_SHA,
    run_id:15,run_attempt:2,status:'completed',conclusion:'success'};
  const check = (jobs,total_count=jobs.length)=>verifySync({jobs,total_count},env);
  check([job]);
  for(const patch of [{run_id:14},{run_attempt:1},{status:'queued'},{head_sha:'c'.repeat(40)},
    {name:'unapproved'},{conclusion:'skipped'},{conclusion:'failure'}]) {
    assert.throws(()=>check([{...job,...patch}]));
  }
  assert.throws(()=>check([]));
  assert.throws(()=>check([job],2));
  assert.throws(()=>check([job,job]));
});

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('only the homepage has a day at the edge and browsers must revalidate',()=>{
  const {r2} = JSON.parse(read('.github/scripts/production-delivery.json'));
  assert.deepEqual(r2.cachedRoutes,{'/':86400});
  const {headers,rewrites} = JSON.parse(read('vercel.json'));
  const edge = 'Cloudflare-CDN-Cache-Control';
  assert.deepEqual(headers.filter(r=>r.headers.some(h=>h.key===edge)).map(r=>r.source),['/']);
  const values = route => Object.fromEntries(headers.find(r=>r.source===route).headers.map(h=>[h.key,h.value]));
  assert.equal(values('/')[edge],'public, max-age='+r2.cachedRoutes['/']);
  assert.equal(values('/')['Cache-Control'],'public, max-age=0, must-revalidate');
  assert.equal(values('/index.html')['Cache-Control'],'no-store');
  assert.equal(rewrites.find(rule=>rule.source==='/stats').destination,'/index.html');
  assert.equal(values('/stats')['Cache-Control'],'no-store');
  assert.equal(values('/stats')['X-Robots-Tag'],'noindex');
  for(const path of ['/site.webmanifest','/apple-touch-icon.png','/favicon.ico']){
    assert.equal(values(path)['Cache-Control'],'public, max-age=86400, must-revalidate');
    assert(read('public'+path).length>0);
  }
});

test('read-only audits cannot start sync or publication and live verification requires a successful purge',()=>{
  const workflow = read('.github/workflows/production-delivery.yml');
  const release = read('.github/workflows/prebuilt-delivery.yml');
  const job = (file,name) => file.split('\n  '+name+':\n')[1].split(/\n  [\w-]+:\n/)[0];
  assert.match(job(workflow,'cache'),/audit: .*github.event_name == 'schedule' \|\| inputs.cache_audit/);
  for(const name of ['checks','scan']) {
    assert.match(job(workflow,name),/github.event_name == 'workflow_dispatch' && !inputs.cache_audit/);
    assert.match(job(workflow,name),/github.actor_id == github.repository_owner_id && github.triggering_actor == github.repository_owner/);
  }
  assert.match(job(workflow,'sync'),/needs: \[checks, scan\]/);
  assert.match(job(workflow,'publish'),/needs: \[checks, scan, sync\]/);
  assert.match(job(release,'receipts'),/mode: cache-gate/);
  assert.match(job(release,'verified-stage'),/needs: \[stage, receipts\][\s\S]+needs\.receipts\.result == 'success'[\s\S]+operation: stage/);
  assert.match(job(release,'verify'),/needs: verified-stage/);
  assert.match(job(release,'promotion'),/needs: \[stage, receipts, verified-stage, verify\][\s\S]+needs\.receipts\.result == 'success'[\s\S]+operation: promote/);
  assert.match(job(release,'promote'),/needs\.promotion\.result == 'success'/);
  assert.doesNotMatch(release + workflow, /VERCEL_TOKEN/);
  assert.match(job(release,'refresh-pages'),/needs: promote[\s\S]+refresh-riftburn\.yml@[a-f0-9]{40}\b/);
  const live = job(release,'verify-pages');
  assert.match(live,/needs: \[stage, promote, refresh-pages\]/);
  assert.match(live,/needs\.refresh-pages\.result[\s\S]+test "\$REFRESH" = success[\s\S]+verify_edge\.py live/);
});
