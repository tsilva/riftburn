import {endpoint} from './room.js';
import {allowedName} from './nicknames.js';
import roster from '../image-assets/avatars/roster.json' with {type:'json'};

const url=new URL('/stats',endpoint.replace('wss:','https:'));
const avatarCount=4+roster.characters.length;
const index=(value,size)=>Number.isInteger(value)&&value>=0&&value<size;

export async function readStats(mapCount,request=fetch){
 const response=await request(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)});
 if(!response.ok)throw Error('Stats unavailable');
 const data=await response.json();
 const {now,capacity,frags,arenas,events}=data;
 const room=r=>index(r.humans,capacity+1)&&(r.humans===0?
  r.map===undefined:index(r.map,mapCount)&&Number.isSafeInteger(r.endsAt)&&typeof r.results==='boolean');
 const event=e=>allowedName(e.name)&&Number.isSafeInteger(e.at)&&e.at<=now&&
  index(e.avatar,avatarCount)&&index(e.arena,arenas.length)&&index(e.map,mapCount)&&
  ['join','leave','frag','win'].includes(e.type)&&(e.type!=='frag'||e.target==='BOT'||allowedName(e.target));
 if(!Number.isSafeInteger(now)||!Number.isSafeInteger(frags)||frags<0||capacity!==20||
    !Array.isArray(arenas)||arenas.length!==10||!arenas.every(room)||
    !Array.isArray(events)||events.length>100||!events.every(event))throw Error('Invalid stats');
 return data
}
