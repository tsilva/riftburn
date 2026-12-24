import {privateView} from './stats-private.js';
import {historyView} from './stats-history.js';
import {readStats,openSession} from './stats-data.js';
import {landscape} from './stats-art.js';
import styles from './stats.css?inline';
import skull from './favicon.svg?inline';

// Clear the fragment before rendering, fetching or starting any timers.
function takePin(){
 const pin=new URLSearchParams(location.hash.slice(1)).get('pin');
 if(location.hash||new URLSearchParams(location.search).has('pin'))history.replaceState(null,'','/stats');
 return pin
}
let linkPin=takePin(),submitPin;
addEventListener('hashchange',()=>{
 const pin=takePin();
 if(pin)submitPin?.(pin)
});
const maps=__ARENAS__.map(({name,sheet})=>({name,art:landscape(sheet)}));
const demo=import.meta.env.DEV&&new URLSearchParams(location.search).get('preview');
const icons={
 github:'M12 2C6.48 2 2 6.58 2 12.22c0 4.51 2.87 8.33 6.84 9.68.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.88-2.78.62-3.37-1.21-3.37-1.21-.46-1.19-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.9 1.57 2.36 1.12 2.94.86.09-.67.35-1.12.64-1.37-2.22-.26-4.56-1.15-4.56-5.1 0-1.13.39-2.05 1.04-2.78-.11-.26-.45-1.31.1-2.72 0 0 .85-.28 2.78 1.06A9.4 9.4 0 0 1 12 6.89c.85 0 1.71.12 2.51.36 1.93-1.34 2.78-1.06 2.78-1.06.55 1.41.21 2.46.1 2.72.65.73 1.04 1.65 1.04 2.78 0 3.96-2.35 4.84-4.59 5.09.36.32.69.94.69 1.91 0 1.38-.01 2.49-.01 2.83 0 .27.18.6.69.49A10.24 10.24 0 0 0 22 12.22C22 6.58 17.52 2 12 2Z',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
 copy:'M9 9h11v12H9zM5 16H3V3h11v2',
 trend:'M2 19h20M3 14l6-6 4 4 8-8m-6 0h6v6',
 people:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7m1 4q5 0 5 6',
 arena:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
 frag:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 12h.01',
 stream:'M1 12h5l4-9 4 18 4-9h5',pause:'M8 5v14m8-14v14',play:'M6 4v16l13-8z',
 join:'M3 12h12m-5-5 5 5-5 5M14 4h6v16h-6',leave:'M21 12H9m5-5-5 5 5 5M10 4H4v16h6',
 win:'M6 3h12v5a6 6 0 1 1-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v6m-5 0h10',
 back:'M20 12H4m7-7-7 7 7 7',close:'m6 6 12 12M18 6 6 18',down:'m6 9 6 6 6-6'
};
const icon=key=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`;
const $=selector=>document.querySelector(selector);
const pad=n=>String(n).padStart(2,'0');
const clock=seconds=>pad(Math.floor(seconds/60))+':'+pad(seconds%60);
const style=document.createElement('style');
style.textContent=styles;
document.head.append(style);
document.title='Arena stats | Riftburn';
document.body.className='stats';
const brand='<a class="brand" href="/"><img src="'+skull+'" alt=""><b>RIFTBURN</b></a>';
const links=`
 <a class="back" href="/" aria-label="Back to game" title="Back to game">${icon('back')}<span>Back to game</span></a>
 <a class="github" href="https://github.com/tsilva/riftburn" target="_blank" rel="noopener noreferrer"
    aria-label="View Riftburn on GitHub" title="View source on GitHub">${icon('github')}</a>`;
if(demo&&demo!=='lock')dashboard();
else unlock();
linkPin=null;

function unlock(){
 document.body.innerHTML=`
  <nav><div class="wrap">${brand}${links}</div></nav>
  <main class="gate">
   <header>
    <img alt="" class="panorama" src="${landscape()}">
    <h1>Arena stats</h1>
   </header>
   <form autocomplete="off">
    <label for="pin">${icon('lock')} Dashboard PIN</label>
    <input id="pin" inputmode="numeric" type="password" maxlength="32" required
     autocomplete="off" pattern="[0-9]{12,32}" aria-describedby="hint">
    <p id="hint" role="status">Enter your PIN to view player activity and private arenas.</p>
    <button type="submit">Unlock dashboard</button>
   </form>
  </main>`;
 const form=$('.gate form'),field=$('#pin'),hint=$('#hint'),submit=form.querySelector('button');
 async function login(pin){
  if(submit.disabled)return;
  field.value='';
  submit.disabled=field.disabled=true;
  hint.textContent='Checking PIN…';
  let session;
  try{
   session=await openSession(pin);
  }catch{
   hint.textContent='Cannot reach the arena server. Try again.';
  }
  if(session?.request){
   submitPin=null;
   return dashboard(session)
  }
  if(session)hint.textContent=session.error;
  submit.disabled=field.disabled=false;
  field.focus()
 }
 submitPin=login;
 form.onsubmit=e=>{e.preventDefault();login(field.value)};
 if(linkPin)login(linkPin);else field.focus()
}

function dashboard(session){
document.body.innerHTML=`
 <nav><div class="wrap">
  ${brand}
  <div class="status" role="status">Connecting</div>
  <button id="lock" title="Lock dashboard" aria-label="Lock dashboard">${icon('lock')}</button>
  ${links}
 </div></nav>
 <main class="wrap">
  <header>
   <img alt="" class="panorama" src="${landscape()}">
   <h1>Arena stats</h1>
   <dl>
    <div><dt>${icon('people')} Public players</dt><dd id="humans">–</dd></div>
    <div><dt>${icon('arena')} Public arenas</dt><dd id="active">–</dd></div>
    <div title="Frags earned by humans in the past minute"><dt>${icon('frag')} Frags <span>/ min</span></dt><dd id="frags">–</dd></div>
   </dl>
  </header>
  <div class="notice" role="alert" hidden></div>
  <section id="history" aria-labelledby="history-title"></section>
  <div class="panels">
   <div class="arena-list">
   <section id="private" aria-labelledby="private-title"></section>
   <section aria-labelledby="arenas-title">
    <div class="toolbar">
     <h2 id="arenas-title">${icon('arena')} Public arenas</h2>
     <div class="toggle"><button aria-pressed="true">All</button><button aria-pressed="false">Active</button></div>
    </div>
    <div class="columns"><span>Arena</span><span>Map</span><span>Humans</span><span>Time left</span></div>
    <div id="rows"></div>
   </section>
   </div>
   <section id="activity" aria-labelledby="stream-title">
    <div class="toolbar">
     <h2 id="stream-title">${icon('stream')} Player activity</h2>
     <label><select aria-label="Filter player activity">
      <option value="">All events</option><option value="join">Joins</option>
      <option value="frag">Frags</option><option value="win">Wins</option><option value="leave">Leaves</option>
     </select>${icon('down')}</label>
     <button id="pause" aria-label="Pause feed" title="Pause feed">${icon('pause')}</button>
    </div>
    <div class="scope"><span>Public players</span><button hidden id="clear"></button><span id="paused" hidden>Paused</span></div>
    <ol aria-label="Recent human activity"></ol>
   </section>
  </div>
 </main>`;

let data,received,paused,selected=-1,activeOnly=false,frozenAt;
const elapsed=()=>Math.floor(((frozenAt??performance.now())-received)/1000);
const rows=$('#rows'),list=$('ol'),filter=$('select'),clear=$('#clear');
const buttons=document.querySelectorAll('.panels .toggle button');
$('#lock').onclick=()=>session?session.lock():location.replace('/stats?preview=lock');
historyView($('#history'),demo,icon,session?.request);
const privateRooms=privateView($('#private'),maps,icon);
function empty(root,message){
 const note=document.createElement('div');
 note.className='empty';note.textContent=message;
 root.replaceChildren(note)
}
function ageLabel(now,at){
 const seconds=Math.max(0,Math.floor((now-at)/1000));
 return seconds<60?seconds+'s ago':Math.floor(seconds/60)+'m ago'
}
function updateTimers(){
 if(!data)return;
 const delta=elapsed();
 for(const node of rows.querySelectorAll('time')){
  const left=Math.max(0,Number(node.dataset.seconds)-delta);
  node.textContent=clock(left)
 }
 if(!paused)for(const stamp of list.querySelectorAll('time')){
  stamp.textContent=ageLabel(data.now+1000*delta,Number(stamp.dataset.at))
 }
}
function renderArenas(){
 if(!data)return;
 const {arenas,capacity,frags}=data;
 const active=arenas.filter(room=>room.humans).length;
 $('#humans').textContent=arenas.reduce((sum,r)=>sum+r.humans,0);
 $('#active').innerHTML=active+'<small> / '+arenas.length+'</small>';
 $('#frags').textContent=frags;
 if(activeOnly&&!active)return empty(rows,'No public arenas are active right now.');
 // Keep row controls in place during refreshes, including keyboard focus.
 if(rows.childElementCount!==arenas.length||!rows.firstElementChild.matches('button')){
  rows.replaceChildren(...arenas.map((_,i)=>{
   const button=document.createElement('button');
   button.onclick=()=>choose(selected===i?-1:i);
   button.title='Filter activity by arena '+pad(i+1);
   return button
  }))
 }
 arenas.forEach(({humans,map,endsAt,results},i)=>{
  const row=rows.children[i];
  row.hidden=activeOnly&&!humans;
  row.className=humans?'playing':'idle';
  row.setAttribute('aria-pressed',selected===i);
  const level=maps[map];
  const seconds=humans?Math.max(0,Math.ceil((endsAt-data.now)/1000)):0;
  row.innerHTML=`<span class="number">${pad(i+1)}</span>
   <span class="map">${level?`<img alt="" src="${level.art}">${level.name}`:'Waiting for players'}</span>
   <span class="count">${humans}<small>/${capacity}</small><i style="--filled:${humans*100/capacity}%"></i></span>
   ${!humans?'<span>–</span>':results?'<span>Results</span>':`<time data-seconds="${seconds}">${clock(seconds)}</time>`}`;
 })
}
function choose(index){
 selected=index;
 clear.hidden=index<0;
 clear.innerHTML='Arena '+pad(index+1)+icon('close');
 clear.title='Clear arena filter';
 renderArenas();renderFeed();updateTimers();
 if(index>=0&&matchMedia('(max-width: 900px)').matches)$('#activity').scrollIntoView()
}
buttons.forEach((button,i)=>button.onclick=()=>{
 activeOnly=!!i;
 buttons.forEach(b=>b.setAttribute('aria-pressed',b===button));
 renderArenas();updateTimers()
});
clear.onclick=()=>choose(-1);
if(matchMedia('(max-width: 900px)').matches)buttons[1].click();

const portraits=new Map();
async function portrait(img,id){
 const page=id>>3;
 if(!portraits.has(page))portraits.set(page,import('./media.js').then(m=>m.media('preview-'+page)));
 try{
  img.src=(await portraits.get(page)).default;
  img.style.top=-100*(id%8)+'%'
 }catch{portraits.delete(page);img.src=skull}
}
function renderFeed(){
 const source=paused||data;
 if(!source)return;
 const events=source.events.filter(e=>(selected<0||selected===e.arena)&&(!filter.value||filter.value===e.type));
 if(!events.length)return empty(list,'No recent '+(filter.selectedIndex?filter.selectedOptions[0].text.toLowerCase():'human activity')+(selected<0?'':' in arena '+pad(selected+1))+'.');
 const scroll=list.scrollTop;
 list.replaceChildren(...events.map(e=>{
  const item=document.createElement('li');
  item.className=e.type;
  item.innerHTML=`<div class="portrait"><img alt="" src="${skull}"></div>
   <div><div class="message"><strong></strong> <span></span></div>
   <div class="detail">${icon(e.type)} Arena ${pad(e.arena+1)} <b>·</b> ${maps[e.map].name}</div></div><time></time>`;
  portrait(item.querySelector('img'),e.avatar);
  item.querySelector('strong').textContent=e.name;
  item.querySelector('.message span').textContent={frag:'fragged ',join:'joined',leave:'left',win:'won the round'}[e.type];
  if(e.type==='frag'){
   const target=document.createElement('strong');
   target.textContent=e.target==='BOT'?'a bot':e.target;
   item.querySelector('.message').append(target)
  }
  const time=item.querySelector('time');
  time.dataset.at=e.at;
  time.dateTime=new Date(e.at).toISOString();
  time.title=new Date(e.at).toLocaleTimeString();
  time.textContent=ageLabel(source.now,e.at);
  return item
 }));
 list.scrollTop=scroll;
}
filter.onchange=()=>{list.scrollTop=0;renderFeed();updateTimers()};
$('#pause').onclick=()=>{
 if(!data)return;
 paused=paused?null:{...data,now:data.now+elapsed()*1000};
 const button=$('#pause');
 button.innerHTML=icon(paused?'play':'pause');
 button.title=paused?'Resume feed':'Pause feed';
 button.setAttribute('aria-label',button.title);
 $('#paused').hidden=!paused;
 if(!paused){list.scrollTop=0;renderFeed();updateTimers()}
};

async function read(){
 if(demo)return (await import('./stats-preview.js')).preview(demo);
 return readStats(maps.length,session.request)
}
let timer,pending=false,delay=0;
async function refresh(){
 clearTimeout(timer);
 if(pending||document.hidden)return;
 pending=true;
 try{
  const next=await read();
  const changed=JSON.stringify(next.events)!==JSON.stringify(data?.events);
  data=next;received=performance.now();frozenAt=null;delay=5000;
  $('.notice').hidden=true;
  $('.status').textContent=demo?'Preview':'Live';
  $('.status').className='status '+(demo?'demo':'live');
  privateRooms(data.privateArenas);
  renderArenas();if(!paused&&changed)renderFeed();updateTimers()
 }catch{
  frozenAt??=performance.now();
  delay=Math.min(30000,Math.max(5000,delay*2));
  $('.status').textContent='Reconnecting';
  $('.status').className='status';
  $('.notice').hidden=false;
  $('.notice').textContent=data?'Updates interrupted. Showing data from '+new Date(data.now).toLocaleTimeString()+'. Retrying…':'Arena stats are unavailable. Retrying…';
  if(!data){empty(rows,'Waiting for the arena server…');empty(list,'Waiting for player activity…')}
 }finally{
  pending=false;
  if(!document.hidden)timer=setTimeout(refresh,delay)
 }
}
empty(rows,'Loading arenas…');empty(list,'Loading player activity…');
document.addEventListener('visibilitychange',refresh);
setInterval(()=>{if(!document.hidden)updateTimers()},1000);
refresh();
}
