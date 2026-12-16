import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export function verifyRegistration(config, env) {
  assert.equal(env.GITHUB_REPOSITORY, 'tsilva/riftburn');
  assert.equal(env.GITHUB_REPOSITORY_ID, '1499240245');
  assert.equal(env.GITHUB_REF, 'refs/heads/main');
  assert.equal(env.GITHUB_EVENT_NAME, 'workflow_dispatch');
  assert.equal(env.GITHUB_ACTOR_ID, '26742');
  assert.equal(env.GITHUB_TRIGGERING_ACTOR, 'tsilva');
  assert.equal(env.GITHUB_WORKFLOW_REF, 'tsilva/riftburn/.github/workflows/production-delivery.yml@refs/heads/main');
  assert.equal(config.repository, env.GITHUB_REPOSITORY);
  assert.equal(String(config.githubRepositoryId), env.GITHUB_REPOSITORY_ID);
  assert.equal(config.vercelProjectId, 'prj_8whtWXvfV3jIGbxgntsMwIFUrqmK');
  assert.equal(config.vercelTeamId, 'team_eE2Iv7IMqPOx8ZVN2xNfR2f0');
  assert.deepEqual(config.productionDomains, ['riftburn.tsilva.eu']);
  assert.equal(config.r2.assetDomain, 'assets-riftburn.tsilva.eu');
  assert.equal(config.vercelProjectName, 'riftburn');
  assert.equal(config.rootDirectory, '.');
  assert.equal(config.nodeVersion, '24');
  assert.equal(env.GITHUB_REPOSITORY_OWNER_ID, '26742');
  assert.match(env.GITHUB_SHA, /^[a-f0-9]{40}$/);
  assert.match(env.GITHUB_RUN_ID, /^[1-9]\d*$/);
  assert.match(env.GITHUB_RUN_ATTEMPT, /^[1-9]\d*$/);
  assert.equal(config.destination, 'vercel');
  assert.equal(config.r2.trigger, 'owner');
  assert.equal(config.r2.framework, 'vite');
  assert.equal(config.identityId, '672c01c3-c025-40f9-b89b-5abcc03e8261');
  assert.equal(config.infisicalProjectId, 'b5012b75-518f-48a1-a517-c71d2f005294');
  assert.match(config.trustedSyncRevision, /^[0-9a-f]{40}$/);
  for (const key of ['secretNames','configNames','publicBuildNames']) {
    assert.deepEqual([...config[key]].sort(), ['VITE_GA_MEASUREMENT_ID','VITE_SENTRY_DSN']);
  }
}

export function verifySync({jobs,total_count}, env) {
  assert.equal(jobs.length, total_count);
  const sync = jobs.filter(j => j.name === 'Sync the allowlisted Production settings / deliver');
  assert.equal(sync.length, 1);
  const [job] = sync;
  assert.equal(job.head_sha, env.GITHUB_SHA);
  assert.equal(String(job.run_id), env.GITHUB_RUN_ID);
  assert.equal(String(job.run_attempt), env.GITHUB_RUN_ATTEMPT);
  assert.equal(job.status, 'completed');
  assert.equal(job.conclusion, 'success');
}

if (import.meta.main) {
  const env = process.env;
  const config = JSON.parse(readFileSync('.github/scripts/production-delivery.json'));
  verifyRegistration(config,env);
  const url = 'https://api.github.com/repos/tsilva/riftburn/actions/runs/' +
    env.GITHUB_RUN_ID + '/attempts/' + env.GITHUB_RUN_ATTEMPT + '/jobs?per_page=100';
  const response = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer ' + env.GH_TOKEN}});
  assert.equal(response.status, 200);
  verifySync(await response.json(),env);
}
