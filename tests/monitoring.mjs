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

// Exercise the production startup with local stand-ins for Vite and both SDKs.
const monitoring=readFileSync('src/monitoring.js','utf8').replaceAll('export ','')
  .replaceAll('import.meta.env','env')
  .replace("import('@sentry/browser')","Promise.resolve(sentry)");
function launch({embedded=false,hash='',navigator={},origin='https://riftburn.tsilva.eu',showcase=false}={}){
  const window={};
  window.top=embedded?{}:window;
  const location={origin,hash};
  const result={window,location};
  const document={
    createElement(name){assert.equal(name,'script');return {}},
    documentElement:{dataset:{dplId:'fixture'}},
    head:{append(tag){assert(!result.script);result.script=tag}}
  };
  result.send=runInNewContext(monitoring+'\nstartMonitoring(showcase)',{
    window,location,navigator,document,showcase,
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
    assert.equal(page.script.src,'https://www.googletagmanager.com/gtag/js?id=G-TEST');
    page.location.hash='#room/PRIVATE';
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

test('hosted monitoring starts without interaction even with browser privacy signals',async()=>{
  for(const navigator of [{globalPrivacyControl:true},{doNotTrack:'1'}]){
    const page=launch({navigator});
    await Promise.resolve();
    assert.equal(page.window.dataLayer[2][1],'game_open');
    assert.equal(page.sentry.dsn,'fixture');
    assert.equal(page.sentry.sendDefaultPii,false)
  }
});

test('mobile preview initializes both services without counting a game open',async()=>{
  const page=launch({showcase:true});
  await Promise.resolve();
  assert.deepEqual(Array.from(page.window.dataLayer,args=>args[0]),['js','config']);
  assert(page.script&&page.sentry)
});

test('other origins never start monitoring',async()=>{
  for(const origin of ['http://localhost','https://preview.example','null']){
    const page=launch({origin});
    await Promise.resolve();
    assert(!page.script&&!page.window.dataLayer&&!page.sentry&&!page.send)
  }
});

test('play events omit identifiable fields and count a returning day once',async t=>{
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
