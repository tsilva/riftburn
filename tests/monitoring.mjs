import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import simulate from './simulation.cjs';

test('only seated players receive the round and completion fires once',()=>{
  simulate(`
    startMatch();room={};
    arena.roster('host',[['second',{suit:1,nickname:'FOX'}]]);
    const state=JSON.parse(JSON.stringify(arena.snapshot()));
    const events=[];
    roundEvent=event=>events.push(event);
    assert(!arena.receive('viewer',state));
    assert(arena.receive('host',state));
    assert.equal(me.peer,'host');
    events.length=0;
    state.left=0;state.nextIn=5;
    assert(arena.receive('host',state));
    state.nextIn=4;
    assert(arena.receive('host',state));
    assert.deepEqual(events,['end'])
  `)
});

// Exercise the real consent handler with local stand-ins for Vite and both SDKs.
const monitoring=readFileSync('src/monitoring.js','utf8').replaceAll('export ','')
  .replaceAll('import.meta.env','env')
  .replace("import('@sentry/browser')","Promise.resolve(sentry)");
function launch({embedded=false,hash='',navigator={}}={}){
  const window={},stage=new EventTarget(),panel=new EventTarget(),buttons=[{},{}];
  window.top=embedded?{}:window;
  const location={origin:'https://riftburn.tsilva.eu',hash};
  const result={window,location,stage,buttons};
  Object.assign(panel,{setAttribute(){},querySelectorAll:()=>buttons,remove(){result.visible=false}});
  const document=Object.assign(new EventTarget(),{
    createElement:name=>name==='aside'?panel:{},getElementById:()=>stage,
    documentElement:{dataset:{dplId:'fixture'}},
    body:{append(){result.visible=true}},head:{append(tag){result.script=tag}}
  });
  runInNewContext(monitoring+'\nofferMonitoring(ready)',{
    window,location,navigator,document,ready:send=>{result.send=send},
    env:{VITE_GA_MEASUREMENT_ID:'G-TEST',VITE_SENTRY_DSN:'fixture'},
    sentry:{init:options=>{result.sentry=options}}
  });
  return result
}

test('GA4 and Sentry agree on the launch platform across room changes',async()=>{
  const wrapper=readFileSync('itch/index.html','utf8');
  const url=new URL(wrapper.match(/<iframe [^>]*src="([^"]+)"/)[1]);
  assert.equal(url.href,'https://riftburn.tsilva.eu/#platform=itch');
  for(const [embedded,hash,platform] of [
    [false,'','website'],[false,url.hash,'website'],[true,url.hash,'itch'],
    [true,'','embedded'],[true,'#platform=itch&code=PRIVATE','embedded']
  ]){
    const page=launch({embedded,hash});
    assert(page.visible);
    assert(!page.window.dataLayer&&!page.sentry&&!page.script);
    page.location.hash='#room/PRIVATE';
    page.buttons[1].onclick();
    await Promise.resolve();
    page.send('match_start',{mode:'arena',platform:'PRIVATE'});
    page.send('match_complete',{mode:'arena'});
    page.send('play_again',{mode:'arena'});
    const [,config,...events]=page.window.dataLayer;
    assert.equal(config[2].platform,platform);
    assert.equal(config[2].page_location,'https://riftburn.tsilva.eu/');
    assert.equal(events[0][2].kind,platform==='website'?'direct':platform);
    assert.deepEqual(events.map(args=>args[1]),['game_open','match_start','first_match','match_complete','play_again']);
    for(const args of events)assert.equal(args[2].platform,platform);
    assert(!JSON.stringify(page.window.dataLayer).includes('PRIVATE'));
    assert.equal(page.sentry.initialScope.tags.platform,platform);
    const event=page.sentry.beforeSend({user:{},request:{},tags:{platform}});
    assert.deepEqual(event,{tags:{platform}})
  }
});

test('embedded play leaves both services off without explicit consent',async()=>{
  for(const [navigator,action] of [[{globalPrivacyControl:true}],[{doNotTrack:'1'}],[{},'decline'],[{},'play']]){
    const page=launch({embedded:true,hash:'#platform=itch',navigator});
    assert.equal(!!page.visible,!!action);
    if(action==='decline')page.buttons[0].onclick();
    if(action==='play')page.stage.dispatchEvent(new Event('pointerdown'));
    await Promise.resolve();
    assert(!page.visible&&!page.script&&!page.window.dataLayer&&!page.sentry&&!page.send)
  }
});

test('opt-in play events omit identifiable fields and count a returning day once',async t=>{
  const {gameEvents}=await import('../src/monitoring.js');
  const storage=new Map(),events=[];
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'localStorage',old);
    else delete globalThis.localStorage
  });
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)
  }});
  function page(day){
    const send=gameEvents((_,name,params)=>events.push({name,params}),'itch',()=>day*86400000);
    send('game_open',{kind:'itch',url:'PRIVATE'});
    assert(!events.some(e=>JSON.stringify(e).includes('PRIVATE')));
    for(let i=0;i<2;i++)send('match_start',{mode:'arena',code:'PRIVATE',nickname:'PRIVATE'})
  }
  page(100);page(101);page(101);page(103);
  const count=name=>events.filter(e=>e.name===name).length;
  assert.equal(count('first_match'),4);
  assert.equal(count('match_start'),8);
  assert.equal(count('player_day'),3);
  assert.equal(count('next_day_return'),1);
  assert(events.every(e=>e.params.platform==='itch'));
  assert(!JSON.stringify(events).includes('PRIVATE'));
  assert.deepEqual([...storage.values()],['103'])
});
