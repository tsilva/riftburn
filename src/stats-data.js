import {endpoint} from './lobby.js';
import {allowedName} from './nicknames.js';
import roster from '../image-assets/avatars/roster.json' with {type:'json'};

const url=new URL('/stats',endpoint.replace('wss:','https:'));
const avatarCount=4+roster.characters.length;
const index=(value,size)=>Number.isInteger(value)&&value>=0&&value<size;

export async function readStats(mapCount,request=fetch){
 const response=await request(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)});
 if(!response.ok)throw Error('Stats unavailable');
 const data=await response.json();
 const {now,capacity,frags,arenas,events,privateArenas}=data;
 const party=p=>typeof p.arena==='string'&&/^[A-T]$/.test(p.arena)&&index(p.map,mapCount)&&
  index(p.humans,33)&&p.humans>0&&typeof p.code==='string'&&/^[A-HJ-NP-Z2-9]{8}(?:[A-HJ-NP-Z2-9]{8})?$/.test(p.code);
 const room=r=>index(r.humans,capacity+1)&&(r.humans===0?
  r.map===undefined:index(r.map,mapCount)&&Number.isSafeInteger(r.endsAt)&&typeof r.results==='boolean');
 const event=e=>allowedName(e.name)&&Number.isSafeInteger(e.at)&&e.at<=now&&
  index(e.avatar,avatarCount)&&index(e.arena,arenas.length)&&index(e.map,mapCount)&&
  ['join','leave','frag','win'].includes(e.type)&&(e.type!=='frag'||e.target==='BOT'||allowedName(e.target));
 if(!Number.isSafeInteger(now)||!Number.isSafeInteger(frags)||frags<0||capacity!==20||
    !Array.isArray(arenas)||arenas.length!==10||!arenas.every(room)||
    !Array.isArray(privateArenas)||privateArenas.length>20||!privateArenas.every(party)||
    !Array.isArray(events)||events.length>100||!events.every(event))throw Error('Invalid stats');
 return data
}

export async function readHistory(request=fetch){
 const response=await request(new URL('/stats/history',url),{
  credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)
 });
 if(!response.ok)throw Error('History unavailable');
 const data=await response.json();
 const valid=(bins,n)=>Array.isArray(bins)&&bins.length===n&&bins.every(pair=>
  Array.isArray(pair)&&pair.length===2&&index(pair[0],201)&&Number.isSafeInteger(pair[1])&&pair[1]>=0);
 if(!Number.isSafeInteger(data.minute)||!Number.isSafeInteger(data.first)||data.first<0||
  data.first>data.minute||!valid(data.day,24)||!valid(data.week,28))throw Error('Invalid history');
 return data
}

const sessionURL=new URL('/stats/session',url);
export async function openSession(pin,request=fetch){
 if(!/^[0-9]{12,32}$/.test(pin))return {error:'Use 12 to 32 digits.'};
 const options={credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};
 const response=await request(sessionURL,{...options,method:'POST',body:pin,signal:AbortSignal.timeout(6000)});
 if(!response.ok)return {error:response.status===429?'Too many attempts. Try again in a minute.':
  response.status===401?'Incorrect PIN. Try again.':'Dashboard access is unavailable.'};
 const {token,ttl}=await response.json();
 if(typeof token!=='string'||!/^[0-9a-f-]{36}$/.test(token)||ttl!==1800000)throw Error('Invalid session');
 const headers={Authorization:'Bearer '+token};
 let locked=false;
 function lock(){
  if(locked)return;
  locked=true;
  document.body.replaceChildren();
  request(sessionURL,{...options,headers,method:'DELETE',keepalive:true}).catch(()=>{});
  location.replace('/stats')
 }
 setTimeout(lock,ttl);
 addEventListener('pageshow',e=>{if(e.persisted)lock()});
 return {
  lock,
  async request(target,init){
   if(locked||target.origin!==url.origin)throw Error('Invalid session');
   const res=await request(target,{...init,...options,headers});
   if(res.status===401||res.status===403)lock();
   return res
  }
 }
}
