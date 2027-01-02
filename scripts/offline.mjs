import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';

const read = file => readFileSync(file, 'utf8');
const cover = readFileSync('src/cover.webp').toString('base64');
const sounds = JSON.parse(read('src/sounds.json'));
const menuSound = JSON.parse(read('src/menu.json'));
assert.equal(Object.keys({...menuSound,...sounds}).length, 18);
const arenas=JSON.parse(read('src/arenas.json'));
const media={'iron-vespers':'data:audio/mpeg;base64,'+readFileSync('src/iron-vespers.mp3','base64')};
for(const {sheet,track} of arenas){
  media[sheet+'-scene']??='data:image/webp;base64,'+readFileSync('src/'+sheet+'-scene.webp','base64');
  media[sheet+'-gate']??='data:image/webp;base64,'+readFileSync('src/'+sheet+'-gate.webp','base64');
  media[sheet+'-art']??='data:image/webp;base64,'+readFileSync('src/'+sheet+'-enemies.webp','base64');
  media[track]??='data:audio/mpeg;base64,'+readFileSync('src/'+track+'.mp3','base64')
}
media['portraits-0']='data:image/webp;base64,'+readFileSync('src/avatars/portraits-0.webp','base64');
const art = read('src/match-art.js').replaceAll('export ', '')
  .replace("import {pageCache} from './page-cache.js';",'')
  .replace("import('./kings-arsenal.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,'+readFileSync('src/kings-arsenal.webp','base64')+'"})');
const score = read('src/soundtrack.js').replace('export ', '')
  .replace("const {trackHashes,media}=await import('./media.js');","const trackHashes={};")
  .replace("import {trackBytes,unpackTrack} from './track-cache.js';", () => read('src/track-cache.js').replaceAll('export ', ''));
assert(!score.includes('import('));
const code = read('src/game.js')
  .replace("import roster from '../image-assets/avatars/roster.json';", 'const roster={characters:[]};')
  .replace("const index=offline?null:import('./media.js');","const index=null;")
  .replace("const media=async name=>(await import('./media.js')).media(name);",()=> 'const embedded='+JSON.stringify(media)+';const media=async name=>({default:embedded[name]});')
  .replace("import {pageCache} from './page-cache.js';",()=>read('src/page-cache.js').replace('export ',''))
  .replace("import {loadLayout,loadEnemySamples} from 'virtual:riftburn-maps';",'')
  .replace('__ARENAS__',()=>JSON.stringify(arenas))
  .replace("import('./avatars/originals.webp?inline')", 'null')
  .replace("import('./suits-play.webp?inline')", 'null')
  .replace("import('./bronze-hud.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/bronze-hud.webp','base64') + '"})')
  .replace("import('./landmarks.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/landmarks.webp','base64') + '"})')
  .replace("import('./launch.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/launch.webp','base64') + '"})')
  .replace("import('./portals.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/portals.webp','base64') + '"})')
  .replace("import('./grapple.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/grapple.webp','base64') + '"})')
  .replace("import('./collectibles.webp?inline')", () =>
    'Promise.resolve({default:"data:image/webp;base64,' + readFileSync('src/collectibles.webp','base64') + '"})')
  .replace("import('./pilots.webp?inline')", 'null')
  .replace("import {enemyTiers,weaponTiers,combatRoster,collection} from './combat-catalog.js';", () => read('src/combat-catalog.js').replaceAll('export ', ''))
  .replace("import {validName,allowedName} from './nicknames.js';", () => read('src/nicknames.js').replaceAll('export ', ''))
  .replace("import('./stats.js')", 'void 0')
  .replace('const offline=false;', 'const offline=true;')
  .replace("import {createScore} from './soundtrack.js';", () => score)
  .replace("import {readHighScores,inviteCode} from './lobby.js';", 'const readHighScores=null;')
  .replace("const network=offline?null:import('./room.js');", "const network=null;")
  .replace("import('./map-picker.js')", "null")
  .replace("import {previewMode,toggleFullscreen} from './device.js';", () => read('src/device.js').replaceAll('export ', ''))
  .replace(/ if\(!offline\)import\('\.\/showcase\.js'\)[\s\S]*?\n return\n}/, ' return\n}')
  .replace("import {drawControlPrompt} from './control-prompt.js';", () => read('src/control-prompt.js').replaceAll('export ', ''))
  .replace("import('./weapon-view.js')", () => 'Promise.resolve((()=>{'+read('src/actor-frames.js').replaceAll('export ','')+'\n'+read('src/weapon-view.js')
    .replace("import {drawExecution,executionFrame} from './execution-view.js';", () => read('src/execution-view.js')
      .replace("import {motionRise,motionRamp} from './power-motion.js';", ''))
    .replace("export {createPilotMotion} from './pilot-motion.js';", '')
    .replace("export {mapSprites} from './map-art.js';", () => read('src/map-art.js')
      .replace("import {actorFacings,actorFacing,strideFrame,fallFrame,fallTicks} from './actor-frames.js';", ''))
    .replace("export {pickupFrames,equipArt,collectibleArt} from './armory.js';", () => read('src/armory.js'))
    .replace("export {model,modelAspect} from './models.js';", () => read('src/models.js')
      .replace("import {actorFacings,actorFacing,strideFrame,fallFrame,fallTicks} from './actor-frames.js';", '')
      .replace("import {equipment,sideWeapon,swing,bladeFrame,drawCasing} from './armory.js';", '')
      .replace("export {tintedSprites} from './tinted-sprites.js';", ''))
    .replace("import {equipment,pumpTravel,bladeFrame,drawCasing} from './armory.js';", '')
    .replace("import {createAirMotion,airPose,airEffects} from './air-motion.js';", () => read('src/air-motion.js'))
    .replace("import {motionRise,motionRamp,poseTime,createPowerMotion} from './power-motion.js';", () => read('src/power-motion.js'))
    .replace("import {ammoHands,createSupplyMotion} from './supply-motion.js';", () => read('src/supply-motion.js')
      .replace("import {motionRise,motionRamp,poseTime} from './power-motion.js';", ''))
    .replaceAll('export ', '')+'\nreturn {createWeaponView,firingFrame,model,modelAspect,mapSprites,pickupFrames,equipArt,collectibleArt}})())')
  .replace("import {matchLoader} from './match-loader.js';", () => read('src/match-loader.js').replace('export ', ''))
  .replace("import {createFrameRecovery} from './frame-recovery.js';", () => read('src/frame-recovery.js').replace('export ', '')+'\n'+read('src/frame-meter.js').replace('export ', '')
    .replace("import {createFrameTrace} from './frame-trace.js';",()=>read('src/frame-trace.js').replace('export ', '')))
  .replace("import('./frame-meter.js')", "Promise.resolve({createFrameMeter})")
  .replace("import {rosterLoader,decodeSheet} from './match-art.js';", () => art)
  .replace("import('./countdown.json')", 'Promise.resolve({default:{}})')
  .replace("import('./webgpu.js')", () => 'Promise.resolve((()=>{'+read('src/webgpu.js')
    .replace("import shader from './world.wgsl?raw';", () => 'const shader='+JSON.stringify(read('src/world.wgsl'))+';')
    .replace('export ', '')+'\nreturn {createRenderer}})())')
  .replace("import('./power-effects.js')", () => 'Promise.resolve((()=>{'+read('src/power-effects.js')
    .replace("import {groundArt} from './ground-art.js';",()=>read('src/ground-art.js').replace('export ', ''))
    .replace('export ', '')+'\nreturn {createPowerEffects}})())')
  .replace("import('./match-audio.js')", () => 'Promise.resolve({deaths:'+read('src/pilot-deaths.json')+',grunts:'+read('src/pilot-grunts.json')+',recordings:'+read('src/enemy-samples.json')+',createEnemyAudio:'+read('src/enemy-audio.js').replace('export ', '')+',bakeSpatialSounds:'+read('src/spatial-audio.js').replace('export ', '')+',forgeShot:'+read('src/weapon-audio.js').replace('export ', '')+',calls:'+read('src/announcer.json')+',samples:'+JSON.stringify(sounds)+'})')
  .replace("import {tintedSprites} from './tinted-sprites.js';", () => read('src/tinted-sprites.js').replaceAll('export ', ''))
  .replace("import('./rotation-art.js')", () => 'Promise.resolve((()=>{'+read('src/rotation-art.js').replaceAll('export ', '')+'\nreturn {createFrost,createFoundry,createMint,createOrchard,createMeridian}})())')
  .replace("import('./environments.js')", () => 'Promise.resolve((()=>{'+read('src/environments.js')
    .replace("export {renderScale,depthLookup} from './render-scale.js';", () => read('src/render-scale.js'))
    .replace("export {attackArt} from './attack-art.js';", () => read('src/attack-art.js'))
    .replace("export {matchPanel} from './match-panel.js';", () => read('src/match-panel.js'))
    .replace("export {lightScale,bakeLights,weaponLights} from './lighting.js';", () => read('src/lighting.js'))
    .replace("export {relicFrames,king,animateChamber,plumeFrames} from './relics.js';", () => read('src/relics.js'))
    .replace("export {createConnectionView} from './connection-view.js';", '')
    .replace("export {createRecapView} from './recap-view.js';", () => read('src/recap-view.js')
      .replace("import {frostCrystal} from './relics.js';", ''))
    .replace("export {createRoundSummary} from './round-summary.js';", () => read('src/round-summary.js'))
    .replace("export {createBlood} from './blood.js';", () => read('src/blood.js'))
    .replace("export {drawCable} from './grapple-view.js';", () => read('src/grapple-view.js'))
    .replace("export {createEnemyLighting} from './enemy-light.js';", () => read('src/enemy-light.js')
      .replace("import {poseEnemy,chestDrop} from './enemy-motion.js';", () => read('src/enemy-motion.js')))
    .replace("export {combatHints,drawAttackChevron,drawCombatHud,drawMeters,highlightEnemy,bloodSplash} from './combat-hints.js';", () => read('src/combat-hints.js')
      .replace("import {drawControlPrompt} from './control-prompt.js';", ''))
    .replace("export {badgeAnchor,badgeBoxes,badgeLoadout,markerOpacity,traceSprite} from './badges.js';", () => read('src/badges.js'))
    .replace("export {launchArt} from './launch-art.js';", () => read('src/launch-art.js'))
    .replaceAll('export ', '')+'\nreturn {renderScale,depthLookup,attackArt,plumeFrames,matchPanel,lightScale,bakeLights,weaponLights,king,animateChamber,relicFrames,createRecapView,createRoundSummary,createBlood,createCathedral,createLava,launchArt,drawCable,createEnemyLighting,combatHints,drawAttackChevron,drawCombatHud,drawMeters,highlightEnemy,bloodSplash,badgeAnchor,badgeBoxes,badgeLoadout,markerOpacity,traceSprite}})())')
  .replace("import {startMonitoring} from './monitoring.js';", '')
  .replace("import {setupInstall} from './install.js';", '')
  .replace(/^if\(!offline&&!showcase\)setupInstall.*$/m, '')
  .replace(/^const track=\(import\.meta\.env\.PROD .*startMonitoring.*$/m, 'const track=()=>{};')
  .replace(/const coverArt=[\s\S]*?\.catch\(\(\)=>\{\}\);/, () => 'cover.src="data:image/webp;base64,' + cover + '";')
  .replace("import('./menu.json')", () => '/* ' + read('public/Freedoom.txt') + '*/\nPromise.resolve({default:' + JSON.stringify(menuSound) + '})');
assert(code.includes('createScore(offline?media:undefined)'), 'The standalone score needs the in-game media loader');
assert(code.includes('const offline=true;') && !code.includes('import('));
new Script(code);
const page = read('index.html')
  .replace(/<div id="home-actions">[\s\S]*?<\/div>/, '')
  .replace('Play on desktop with a keyboard and mouse, or watch the launch trailer on mobile.', 'Play on desktop with a keyboard and mouse.')
  .replace('Join a two-minute multiplayer deathmatch.', 'Race seven bots to 20 frags.')
  .replace('Choose Join Arena to compete', 'Choose Play to compete')
  .replace(/<!-- web-only -->[\s\S]*?<!-- \/web-only -->/, '<link rel="icon" href="data:image/svg+xml;base64,' + readFileSync('src/favicon.svg').toString('base64') + '">')
  .replace('<link rel="stylesheet" href="/src/style.css">', () => '<style>' + read('src/style.css') + '</style>')
  .replace('<script type="module" src="/src/game.js"></script>', () => '<script>\n' + code + '\n</script>');
assert(!page.includes('="/src/'));
assert(!page.includes('rel="manifest"') && page.includes('href="data:image/svg+xml;base64,'));
mkdirSync('offline', {recursive:true});
writeFileSync('offline/Riftburn.html', page);
