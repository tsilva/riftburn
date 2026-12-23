import assert from 'node:assert/strict';
import path from 'node:path';
import {auditDirectory,summarize,redactAuditData} from '../scripts/lighthouse-ci.mjs';

assert.equal(auditDirectory({GITHUB_ACTIONS:'true'}),path.resolve('.internal/evidence/lighthouse-ci'));
assert.equal(auditDirectory({}),path.resolve('.local/evidence/lighthouse-ci'));
assert.equal(auditDirectory({GITHUB_ACTIONS:'false'}),path.resolve('.local/evidence/lighthouse-ci'));

const release = 'gha-1-1';
const reports = [1,2,3].map(n=>({
  requestedUrl:'https://riftburn.tsilva.eu/', releaseId:release, lighthouseVersion:'13.6.0',
  configSettings:{formFactor:'desktop'}, categories:{performance:{score:1}},
  audits:{
    'first-contentful-paint':{numericValue:100*n}, interactive:{numericValue:200*n},
    'largest-contentful-paint':{numericValue:300*n},'total-blocking-time':{numericValue:n},
    'network-requests':{details:{items:['graph.js','style.css','cover.webp'].map(file=>({
      url:'https://assets-riftburn.tsilva.eu/site-assets/'+file,statusCode:200
    }))}}
  }
}));
assert.equal(summarize(reports,release).samples.filter(s=>s.representative).length,1);
assert.throws(()=>summarize(reports,'gha-1-2'));
const resources=reports[2].audits['network-requests'].details.items;
const cover=resources.pop();
assert.throws(()=>summarize(reports,release));
resources.push(cover, {...cover,url:cover.url.replace('cover.webp','cover-small.webp')});
assert.throws(()=>summarize(reports,release));
resources.pop();
cover.url=cover.url.replace('cover.webp','cover-abcdefgh.js');
summarize(reports,release);
resources.push({...cover,url:cover.url.replace('cover-','cover-small-')});
assert.throws(()=>summarize(reports,release));
resources.pop();
resources[1].statusCode=404;
assert.throws(()=>summarize(reports,release));
assert(!JSON.stringify(redactAuditData({cookie:'id=fixture-only',extra:'fixture-only'})).includes('fixture-only'));
