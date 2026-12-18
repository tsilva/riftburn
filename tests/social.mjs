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

test('capture is opt-in and releases tracks, discarding unmarked segments',t=>{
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
