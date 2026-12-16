import assert from 'node:assert/strict';
import {summarize,redactAuditData} from '../scripts/lighthouse-ci.mjs';

const release = 'gha-1-1';
const reports = [1,2,3].map(n=>({
  requestedUrl:'https://riftburn.tsilva.eu/', releaseId:release, lighthouseVersion:'13.6.0',
  configSettings:{formFactor:'desktop'}, categories:{performance:{score:1}},
  audits:{
    'first-contentful-paint':{numericValue:100*n}, interactive:{numericValue:200*n},
    'largest-contentful-paint':{numericValue:300*n},'total-blocking-time':{numericValue:n},
    'network-requests':{details:{items:['graph.js','style.css','cover.png'].map(file=>({
      url:'https://assets-riftburn.tsilva.eu/site-assets/'+file,statusCode:200
    }))}}
  }
}));
assert.equal(summarize(reports,release).samples.filter(s=>s.representative).length,1);
assert.throws(()=>summarize(reports,'gha-1-2'));
reports[2].audits['network-requests'].details.items[1].statusCode=404;
assert.throws(()=>summarize(reports,release));
assert(!JSON.stringify(redactAuditData({cookie:'id=fixture-only',extra:'fixture-only'})).includes('fixture-only'));
