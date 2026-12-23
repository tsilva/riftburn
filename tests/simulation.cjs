const simulation = require('../scripts/simulation.cjs')();
const vm = require('node:vm');
const assert = require('node:assert/strict');

module.exports = (checks, ...steps) => {
  const context = vm.createContext({
    W: 640, H: 360, screenEl: {width: 640, height: 360, style: {}, setAttribute() {}}, document: {}, gold: 'gold',
    sound() {}, assert, console, atob
  });
  const run = script => vm.runInContext(script, context, {timeout: 30000});
  run('Math.random = () => rng();\n' + simulation + checks);
  for (const step of steps) run(step);
};
