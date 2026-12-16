import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachRoom} from '../src/room.js';

test('same-browser peers do not report a failed connection after a normal host exit',async t=>{
  let channel;
  globalThis.window={};
  t.after(()=>delete globalThis.window);
  window.BroadcastChannel=class {
    constructor(){channel=this}
    postMessage(){}
    close(){}
  };
  const listeners={};
  const room={
    getSelf:async()=>({peerId:'self'}),getPeers:()=>({}),
    makeAction:()=>({onMessage(){},async send(){}}),
    onPeerJoin(){},onPeerLeave(){},onError(fn){listeners.error=fn},async leave(){}
  };
  const link=await attachRoom(room,{suit:()=>0,hidden:()=>false,roster(){}});
  t.after(()=>link.leave());
  const peerId='earlier-player';
  const timeout=()=>listeners.error({code:'peer-connect-failed',peerId});
  channel.onmessage({data:[peerId,null,0,[Date.now()-4000,1,0]]});
  assert.equal(link.host,false);
  timeout();
  channel.onmessage({data:[peerId,null,-1]});
  assert.equal(link.host,true);
  assert.equal(link.status,'1 ONLINE');
  timeout();
  assert.equal(link.status,'1 ONLINE');
  listeners.error({code:'peer-connect-failed',peerId:'different-peer'});
  assert.equal(link.status,'PEER UNREACHABLE');
});
