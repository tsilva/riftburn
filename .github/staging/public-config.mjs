import {execFileSync} from 'node:child_process';
// The shared prepare command verifies the exact GitHub repository, Vercel
// project, node version, domain and production-only public settings.
execFileSync('python3', ['-B','-c', [
  'import sys',
  'sys.path.insert(0, ".github/scripts")',
  'import production_delivery as delivery',
  'delivery.verify_checkout(delivery.required("GITHUB_SHA"))',
  'delivery.prepare(delivery.configuration())'
].join('\n')], {stdio:'inherit'});
