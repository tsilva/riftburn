const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

module.exports = checks => {
  const source = fs.readFileSync('src/game.js', 'utf8');
  function block(from, to) {
    const start = source.indexOf(from), end = source.indexOf(to, start);
    assert(start >= 0 && end > start, 'Missing game section ' + from);
    return source.slice(start, end);
  }
  // Run the simulation without starting the canvas, Web Audio or animation loop.
  const simulation = [
    block('const TAU', 'function surface'),
    block('const map=', 'const rgb'),
    block('const lights', 'function sprite('),
    block('let cameraZ=', 'let frame,depth')
  ].join('\n');
  vm.runInNewContext('Math.random = () => rng();\n' + simulation + checks, {
    screenEl: {style: {}, setAttribute() {}}, document: {}, gold: 'gold',
    sound() {}, assert, console
  }, {timeout: 30000});
};
