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
