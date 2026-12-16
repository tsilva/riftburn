const fs = require('node:fs');
const assert = require('node:assert/strict');

// Share the exact game physics and rules between the browser, tests and Worker.
module.exports = () => {
  const source = fs.readFileSync('src/game.js', 'utf8');
  function block(from, to) {
    const start = source.indexOf(from), end = source.indexOf(to, start);
    assert(start >= 0 && end > start, 'Missing game section ' + from);
    return source.slice(start, end);
  }
  // Run the simulation without starting the canvas, Web Audio or animation loop.
  return [
    block('const TAU', 'function surface'),
    block('const map=', 'const rgb'),
    block('const lights', 'function sprite('),
    block('let cameraZ=', 'let frame,depth')
  ].join('\n');
};
