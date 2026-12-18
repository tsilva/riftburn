import test from 'node:test';
import assert from 'node:assert/strict';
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
    send('game_open',{kind:'direct',url:'PRIVATE'});
    assert(!events.some(e=>JSON.stringify(e).includes('PRIVATE')));
    for(let i=0;i<2;i++)send('match_start',{mode:'arena',code:'PRIVATE',nickname:'PRIVATE'})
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
