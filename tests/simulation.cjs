const simulation = require('node:fs').readFileSync('src/horde.js','utf8').replaceAll('export ','')+'\n'+require('../scripts/simulation.cjs')();
const vm = require('node:vm');
const assert = require('node:assert/strict');

module.exports = checks => {
  vm.runInNewContext('Math.random = () => rng();\n' + simulation + checks, {
    screenEl: {style: {}, setAttribute() {}}, document: {}, gold: 'gold',
    sound() {}, assert, console
  }, {timeout: 30000});
};
