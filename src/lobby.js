import {allowedName} from './nicknames.js';
import roster from '../image-assets/avatars/roster.json' with {type:'json'};
const avatarCount=4+roster.characters.length;
// The server assigns public seats. No device discovery or client-hosted matches.
export const endpoint='wss://riftburn-arena.eng-tiago-silva.workers.dev/ws';

export async function readHighScores(request=fetch,category=''){
  if(!['','mixed','players'].includes(category))throw Error('Unknown score category');
  const url=endpoint.replace('wss:','https:').replace(/\/ws$/,'/scores')+(category?'/'+category:'');
  const response=await request(url,{credentials:'omit',signal:AbortSignal.timeout(4000)});
  if(!response.ok)throw Error('Scores unavailable');
  const rows=await response.json();
  if(!Array.isArray(rows)||rows.length>5||!rows.every(p=>
    typeof p?.name==='string'&&/^[A-Z0-9]{1,8}$/.test(p.name)&&
    Number.isInteger(p.kills)&&p.kills>0&&p.kills<1000&&
    [0,1,2,3].includes(p.suit)&&
    (p.avatar===undefined||Number.isInteger(p.avatar)&&p.avatar>=4&&p.avatar<avatarCount&&p.avatar%4===p.suit)&&
    (p.color===undefined||Number.isInteger(p.color)&&p.color>=0&&p.color<32)))throw Error('Invalid scores');
  return rows.filter(row=>allowedName(row.name));
}

export function inviteCode(hash){
  return /^#room\/[A-HJ-NP-Z2-9]{16}$/.test(hash)?hash.slice(6):null;
}
