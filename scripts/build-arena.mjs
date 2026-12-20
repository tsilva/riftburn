import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import simulation from './simulation.cjs';

const worker=readFileSync('arena/worker.mjs','utf8')
  .replace('// ACTIVITY_HISTORY',()=>readFileSync('arena/history.js','utf8'))
  .replace('// NICKNAME_POLICY',()=>simulation.names);
const marker='  // GAME_SIMULATION';
if(worker.split(marker).length!==2)throw Error('Missing simulation marker');
mkdirSync('arena-build',{recursive:true});
const pilots=readFileSync('arena/pilots.js','utf8');
writeFileSync('arena-build/arena.mjs',worker.replace(marker,()=>simulation.core()+'\n'+pilots)
  .replace('__AVATAR_COUNT__',String(4+JSON.parse(readFileSync('image-assets/avatars/roster.json')).characters.length)));
