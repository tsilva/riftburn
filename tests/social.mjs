import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyRace,roomCode,parseCode,updateStats,highlights} from '../src/social.js';
import simulate from './simulation.cjs';

test('room codes round trip and reject ambiguous or malformed values',()=>{
  for(let i=0;i<100;i++){
    const code=roomCode();
    assert.equal(code.length,8);
    assert.equal(parseCode(' '+code.toLowerCase()+' '),code)
  }
  for(const s of ['ABCD','ABCD1234','ABCD23456','ABCD2/45','ABCD234I','ABCD234O'])
    assert.equal(parseCode(s),'')
});

test('same UTC course across timezones, then a different map and seed',()=>{
  const day=dailyRace(Date.parse('2026-12-18T00:00:00Z'));
  assert.deepEqual(day,dailyRace(Date.parse('2026-12-19T01:59:59+02:00')));
  const next=dailyRace(Date.parse('2026-12-19T00:00:00Z'));
  assert.notEqual(day.map,next.map);
  assert.notEqual(day.seed,next.seed);
  simulate(`
    function attempt(){
      disconnect();raceDate='${day.date}';raceSeed=${day.seed};startMatch(${day.map});
      for(let i=0;i<720;i++)tick(1/90);
      return JSON.stringify([caches,players.map(p=>[p.id,p.x,p.y,p.hp,p.kills])])
    }
    opts.skill=0;const first=attempt();
    disconnect();startMatch(1);tick(.01);opts.skill=2;
    assert.equal(attempt(),first);assert.equal(difficulty(),1);
    disconnect();assert.equal(difficulty(),2);assert.equal(raceSeed,null)
  `)
});

test('a slower win or a loss cannot replace the best time',()=>{
  const empty={rounds:0,frags:0,high:0,best:0,wins:0};
  const win={won:true,kills:10,streak:6,date:'2026-12-18',ms:12220};
  let stats=updateStats(empty,win);
  stats=updateStats(stats,{...win,ms:13300});
  stats=updateStats(stats,{...win,ms:10000,won:false,kills:7,streak:7});
  assert.equal(stats.daily.ms,12220);assert.equal(stats.rounds,3);
  assert.equal(stats.wins,2);assert.equal(stats.frags,27);assert.equal(stats.best,7);
  assert.equal(updateStats(stats,{...win,ms:11000}).daily.ms,11000);
  assert.equal(updateStats(stats,{...win,date:'2026-12-19',ms:16000}).daily.ms,16000)
});

test('capture respects the toggle and releases tracks, discarding unmarked segments',t=>{
  let started=0,stopped=0;
  const original=globalThis.MediaRecorder;
  t.after(()=>{if(original)globalThis.MediaRecorder=original;else delete globalThis.MediaRecorder});
  globalThis.MediaRecorder=class{
    start(){started++}
    stop(){this.ondataavailable({data:new Blob(['clip'])})}
  };
  const clips=highlights({captureStream:()=>({getTracks:()=>[{stop(){stopped++}}]})});
  clips.frame(false,true,null,0);assert.equal(started,0);
  clips.frame(true,false,null,500);clips.frame(true,false,null,12501);
  assert.equal(clips.last,undefined);assert.equal(stopped,1);
  clips.frame(true,true,null,12700);clips.frame(true,false,null,14600);
  assert.equal(clips.last.size,4);clips.stop();assert.equal(stopped,started)
});

test('spectator can switch targets without a seat and a round emits one result',()=>{
  simulate(`
    startMatch();room={};
    arena.roster('host',[['second',{suit:1,nickname:'FOX'}]]);
    const state=JSON.parse(JSON.stringify(arena.snapshot()));
    const events=[];
    roundEvent=event=>events.push(event);
    watching=true;
    assert(arena.receive('viewer',state));
    assert.equal(me.peer,'host');
    watchPeer='second';
    assert(arena.receive('viewer',state));
    assert.equal(me.peer,'second');
    watching=false;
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
    const send=gameEvents((_,name,params)=>events.push({name,params}),()=>day*86400000);
    send('game_open',{kind:'room',url:'PRIVATE'});
    assert(!events.some(e=>JSON.stringify(e).includes('PRIVATE')));
    for(let i=0;i<2;i++)send('match_start',{mode:'private',code:'PRIVATE',nickname:'PRIVATE'})
  }
  page(100);page(101);page(101);page(103);
  const count=name=>events.filter(e=>e.name===name).length;
  assert.equal(count('first_match'),4);
  assert.equal(count('match_start'),8);
  assert.equal(count('player_day'),3);
  assert.equal(count('next_day_return'),1);
  assert(!JSON.stringify(events).includes('PRIVATE'));
  assert.deepEqual([...storage.values()],['103'])
});

test('a winning aerial triple keeps the full call and survives later ordinary medals',t=>{
  const original=globalThis.MediaRecorder;
  t.after(()=>{if(original)globalThis.MediaRecorder=original;else delete globalThis.MediaRecorder});
  let starts=0,stops=0,disconnected=0;
  globalThis.MediaRecorder=class{
    start(){this.id=++starts}
    stop(){this.ondataavailable({data:new Blob([String(this.id)])})}
  };
  const bus={context:{createMediaStreamDestination:()=>({stream:{getAudioTracks:()=>[{}]}})},
    connect(){},disconnect(){disconnected++}};
  const clips=highlights({captureStream:()=>({getTracks:()=>[{stop(){stops++}}],addTrack(){}})});
  clips.frame(true,null,bus,0);
  clips.frame(true,{aerial:true,pierced:2},bus,8360);
  clips.frame(true,{aerial:true,pierced:3},bus,8400,true);
  clips.frame(true,null,bus,11500,true);
  assert.equal(stops,0);
  clips.frame(true,null,bus,11850,true);
  assert.equal(starts,1);assert.equal(stops,1);assert.equal(disconnected,1);
  const win=clips.triple;
  assert(win);assert.equal(clips.last,win);
  clips.frame(true,null,bus,12000);
  clips.frame(true,{title:'REVENGE'},bus,13100);
  clips.stop();assert.equal(clips.triple,win);assert.notEqual(clips.last,win);
  assert.equal(disconnected,2);assert.equal(starts,stops)
});

test('daily best comparisons require both UTC date and rules version',()=>{
  const day=dailyRace(Date.UTC(2026,11,18,23,59));
  const stats={rounds:1,wins:1,frags:10,best:5,high:10,daily:{date:day.date,ms:1000}};
  const result={date:day.date,version:day.version,kills:10,won:true,streak:3,ms:20000};
  const next=updateStats(stats,result);
  assert.equal(next.daily.version,2);
  assert.equal(next.daily.ms,20000);
  assert.equal(updateStats(next,{...result,ms:22000}).daily.ms,20000);
  assert.notEqual(dailyRace(Date.UTC(2026,11,19)).date,day.date)
});

test('My Results shows the aerial save action when recording finishes after opening',async t=>{
  const {createHub}=await import('../src/social.js');
  const originals=['document','MediaRecorder','localStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
  t.after(()=>{for(const [key,value] of originals){
    if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key]
  }});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null}});
  let finish;
  globalThis.MediaRecorder=class{
    start(){}
    stop(){finish=()=>this.ondataavailable({data:new Blob(['clip'],{type:'video/webm'})})}
  };
  const nodes=[];
  const dialog={querySelector(){return this},showModal(){this.open=true},
    append(node){nodes.push(node)},replaceChildren(){nodes.length=0}};
  globalThis.document={querySelector:()=>dialog,createElement:()=>({
    setAttribute(){},after(){},remove(){nodes.splice(nodes.indexOf(this),1)}
  })};
  const canvas={captureStream:()=>({getTracks:()=>[]})};
  const hub=createHub({web:false,canvas});
  assert.equal(hub.capture,true);
  hub.clips.frame(true,null,null,0);
  hub.clips.frame(true,{aerial:true,pierced:3},null,2000,true);
  hub.clips.frame(true,null,null,5500,true);
  hub.records();
  const labels=()=>nodes.map(n=>n.textContent);
  assert(labels().includes('Finishing highlight…'));
  finish();
  assert(labels().includes('Save aerial triple'));
  assert(!labels().includes('Finishing highlight…'));
  assert(!labels().includes('Save highlight'));
  hub.more();
  nodes.find(n=>n.textContent==='Auto clips · On').onclick();
  assert.equal(hub.capture,false)
});
