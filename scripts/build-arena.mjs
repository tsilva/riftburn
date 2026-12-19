import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import simulation from './simulation.cjs';

const worker=readFileSync('arena/worker.mjs','utf8');
const marker='  // GAME_SIMULATION';
if(worker.split(marker).length!==2)throw Error('Missing simulation marker');
mkdirSync('arena-build',{recursive:true});
const pilots=readFileSync('arena/pilots.js','utf8');
writeFileSync('arena-build/arena.mjs',worker.replace(marker,()=>simulation()+'\n'+pilots)
  .replace('__AVATAR_COUNT__',String(4+JSON.parse(readFileSync('image-assets/avatars/roster.json')).characters.length)));
