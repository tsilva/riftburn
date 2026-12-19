const fs = require('node:fs');
const assert = require('node:assert/strict');

// Share the exact game physics and rules between the browser, tests and Worker.
function core(arenas=require('../src/arenas.json'),avatarCount=4+require('../image-assets/avatars/roster.json').characters.length) {
  const source = fs.readFileSync('src/game.js', 'utf8');
  function block(from, to) {
    const start = source.indexOf(from), end = source.indexOf(to, start);
    assert(start >= 0 && end > start, 'Missing game section ' + from);
    return source.slice(start, end);
  }
  // Run the simulation without starting the canvas, Web Audio or animation loop.
  return [
    fs.readFileSync('src/combat-catalog.js', 'utf8').replaceAll('export ', ''),
    block('const TAU', 'function surface'),
    block('const roundSeconds=', 'const rgb')
      .replace('4+roster.characters.length', String(avatarCount))
      .replace('__ARENAS__', () => require('./arena-layouts.cjs')(arenas)),
    block('let cameraZ=', 'let frame,depth')
  ].join('\n');
}

// The Worker also uses the nickname checks outside the match, for saved scores.
const names=fs.readFileSync('src/nicknames.js','utf8').replaceAll('export ','');
module.exports=(...args)=>names+'\n'+core(...args);
module.exports.core=core;
module.exports.names=names;
