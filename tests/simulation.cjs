const simulation = require('../scripts/simulation.cjs')();
const vm = require('node:vm');
const assert = require('node:assert/strict');

module.exports = checks => {
  vm.runInNewContext('Math.random = () => rng();\n' + simulation + checks, {
    W: 640, H: 360, screenEl: {width: 640, height: 360, style: {}, setAttribute() {}}, document: {}, gold: 'gold',
    sound() {}, assert, console, atob
  }, {timeout: 30000});
};
