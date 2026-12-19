import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(file, 'utf8');
const cover = readFileSync('src/cover.webp').toString('base64');
const sounds = JSON.parse(read('src/sounds.json'));
const menuSound = JSON.parse(read('src/menu.json'));
assert.equal(Object.keys({...menuSound,...sounds}).length, 21);
const art = read('src/match-art.js').replaceAll('export ', '')
  .replace("import('./kings-arsenal.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,'+readFileSync('src/kings-arsenal.webp','base64')+'"})')
  .replace(/import\('\.\/(crucible|frost|cinder)-art\.js'\)/g, (_,map) => {
    const sheet = group => 'data:image/webp;base64,'+readFileSync('src/'+map+'-'+group+'.webp','base64');
    return 'Promise.resolve('+JSON.stringify({enemies:sheet('enemies')})+')';
  });
const score = read('src/soundtrack.js').replace('export ', '')
  .replace("import {trackBytes,unpackTrack} from './track-cache.js';", () => read('src/track-cache.js').replaceAll('export ', ''))
  .replace(/import\('\.\/([\w-]+\.mp3)\?inline'\)/g, (_,file) =>
    'Promise.resolve({default:"data:audio/mpeg;base64,' + readFileSync('src/'+file).toString('base64') + '"})');
assert(!score.includes('import('));
const code = read('src/game.js')
  .replace("import roster from '../image-assets/avatars/roster.json';", 'const roster={characters:[]};')
  .replace("import('../image-assets/avatars/portraits.webp?inline')", 'null')
  .replace("import('../image-assets/avatars/heads.webp?inline')", 'null')
  .replace("import('../image-assets/avatars/turns.webp?inline')", 'null')
  .replace("import('./suits.webp?inline')", 'null')
  .replace("import('./launch.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/launch.webp','base64') + '"})')
  .replace("import('./portals.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/portals.webp','base64') + '"})')
  .replace("import('./collectibles.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/collectibles.webp','base64') + '"})')
  .replace("import('./pilots.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/pilots.webp','base64') + '"})')
  .replace("import {lightScale,bakeLights,weaponLights} from './lighting.js';", () => read('src/lighting.js').replaceAll('export ', ''))
  .replace("import {enemyTiers,weaponTiers,combatRoster,rosters} from './combat-catalog.js';", () => read('src/combat-catalog.js').replaceAll('export ', ''))
  .replace("import {mapSprites} from './map-art.js';", () => read('src/map-art.js').replaceAll('export ', ''))
  .replace("import {launchArt} from './launch-art.js';", () => read('src/launch-art.js').replaceAll('export ', ''))
  .replace("import {createEnemyLighting} from './enemy-light.js';", () => read('src/enemy-light.js').replaceAll('export ', ''))
  .replace('const offline=false;', 'const offline=true;')
  .replace("import {createScore} from './soundtrack.js';", () => score)
  .replace("import {connectRoom,readHighScores} from './room.js';", 'const connectRoom=null,readHighScores=null;')
  .replace("import {touchControls} from './touch.js';", () => read('src/touch.js').replaceAll('export ', ''))
  .replace("import {pickupFrames,equipArt,collectibleArt} from './armory.js';", () => read('src/armory.js').replaceAll('export ', ''))
  .replace("import('./weapon-view.js')", () => 'Promise.resolve((()=>{'+read('src/weapon-view.js')
    .replace("import {equipment,pumpTravel} from './armory.js';", '')
    .replace("import {createAirMotion,airPose,airEffects} from './air-motion.js';", () => read('src/air-motion.js'))
    .replace("import {motionRise,motionRamp,createPowerMotion} from './power-motion.js';", () => read('src/power-motion.js'))
    .replace("import {ammoHands,createSupplyMotion} from './supply-motion.js';", () => read('src/supply-motion.js')
      .replace("import {motionRise,motionRamp} from './power-motion.js';", ''))
    .replaceAll('export ', '')+'\nreturn {createWeaponView,firingFrame}})())')
  .replace("import {matchLoader} from './match-loader.js';", () => read('src/match-loader.js').replace('export ', ''))
  .replace("import {rosterLoader} from './match-art.js';", () => art)
  .replace("import('./power-effects.js')", () => 'Promise.resolve({createPowerEffects:'+read('src/power-effects.js').replace('export ', '')+'})')
  .replace("import('./match-audio.js')", () => 'Promise.resolve({bakeSpatialSounds:'+read('src/spatial-audio.js').replace('export ', '')+',forgeShot:'+read('src/weapon-audio.js').replace('export ', '')+',calls:'+read('src/announcer.json')+',samples:'+JSON.stringify(sounds)+'})')
  .replace("import {model,modelAspect,tintedSprites} from './models.js';", () => read('src/models.js').replace("import {equipment,sideWeapon,swing} from './armory.js';", '').replaceAll('export ', ''))
  .replace("import {createEnvironment,createLava} from './environments.js';", () => read('src/environments.js').replaceAll('export ', ''))
  .replace("import {renderScale,depthLookup} from './render-scale.js';", () => read('src/render-scale.js').replaceAll('export ', ''))
  .replace("import {badgeAnchor,badgeBoxes,badgeLoadout} from './badges.js';", () => read('src/badges.js').replaceAll('export ', ''))
  .replace("import {offerMonitoring} from './monitoring.js';", '')
  .replace(/^if \(import\.meta\.env\.PROD\) offerMonitoring.*$/m, '')
  .replace(/const coverArt=[\s\S]*?\.catch\(\(\)=>\{\}\);/, () => 'cover.src="data:image/webp;base64,' + cover + '";')
  .replace("import menuSound from './menu.json';", () => '/* ' + read('public/Freedoom.txt') + '*/\nconst menuSound=' + JSON.stringify(menuSound) + ';');
assert(code.includes('const offline=true;') && !code.includes('import('));
new Script(code);
const page = read('index.html')
  .replace('Two minutes. One arena.', 'First to ten frags.')
  .replace('Join a two-minute multiplayer deathmatch.', 'Race seven bots to ten frags.')
  .replace('Choose Join Arena to compete', 'Choose Play to compete')
  .replace(/<!-- web-only -->[\s\S]*?<!-- \/web-only -->/, '<link rel="icon" href="data:image/svg+xml;base64,' + readFileSync('src/favicon.svg').toString('base64') + '">')
  .replace('<link rel="stylesheet" href="/src/style.css">', () => '<style>' + read('src/style.css') + '</style>')
  .replace('<script type="module" src="/src/game.js"></script>', () => '<script>\n' + code + '\n</script>');
assert(!page.includes('="/src/'));
assert(!page.includes('rel="manifest"') && page.includes('href="data:image/svg+xml;base64,'));
mkdirSync('offline', {recursive:true});
writeFileSync('offline/Riftburn.html', page);
