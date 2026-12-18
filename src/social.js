const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function roomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>alphabet[n%32]).join('')
}
export function parseCode(value){
  const code=value.trim().toUpperCase();
  return /^[A-HJ-NP-Z2-9]{8}$/.test(code)?code:''
}
// Share times only within one UTC course and gameplay revision.
const courseVersion=2;
export function dailyRace(time=Date.now()){
  const day=Math.floor(time/86400000);
  return {version:courseVersion,date:new Date(time).toISOString().slice(0,10),seed:Math.imul(day,2654435761)>>>0,map:day%3}
}
export function updateStats(stats,result){
  const next={rounds:stats.rounds+1,wins:stats.wins+Number(result.won),
    frags:stats.frags+result.kills,best:Math.max(stats.best,result.streak),
    high:Math.max(stats.high,result.kills),daily:stats.daily};
  if(result.date&&result.won&&(!stats.daily||result.date!==stats.daily.date||result.version!==stats.daily.version||result.ms<stats.daily.ms))
    next.daily={date:result.date,version:result.version,ms:result.ms};
  return next
}

// One encoder. Keep the latest medal and protect a piercing aerial triple
// from being displaced by the next ordinary medal. Both stay in memory.
export function highlights(canvas,onReady){
  let active,last,triple,sequence=0,saved=-1,featured=-1,failed=false,finalizing=0;
  function stop(){
    if(!active)return;
    const {recorder,stream,bus,audio,until}=active;
    active=null;
    if(recorder&&recorder.state!=='inactive'){
      if(until)finalizing++;
      recorder.stop()
    }
    if(audio)bus.disconnect(audio);
    stream.getTracks().forEach(track=>track.stop())
  }
  function mark(segment,award,now){
    if(!award)return;
    if(award.pierced>=3)segment.triple=true;
    segment.until=Math.max(segment.until,now+(award.aerial?3400:1800))
  }
  function frame(play,award,bus,now,finishing=false,liningUp=false){
    if(!play||failed)return stop();
    if(active){
      mark(active,award,now);
      // Roll idle footage early so a lift, dash and charge can stay together.
      const roll=active.end-(liningUp?3500:6500);
      if(now<Math.min(active.until||roll,active.end)&&(!finishing||active.until))return;
      stop()
    }
    if(finishing)return;
    try{
      const stream=canvas.captureStream(24);
      // Reserve room at the end for both announcer calls.
      const segment=active={stream,bus,end:now+12000,until:0,id:sequence++};
      mark(segment,award,now);
      if(bus){
        segment.audio=bus.context.createMediaStreamDestination();
        bus.connect(segment.audio);
        stream.addTrack(segment.audio.stream.getAudioTracks()[0])
      }
      const recorder=segment.recorder=new MediaRecorder(stream,{videoBitsPerSecond:1800000});
      recorder.ondataavailable=({data})=>{
        if(!segment.until)return;
        finalizing=Math.max(0,finalizing-1);
        if(data.size&&segment.id>saved){last=data;saved=segment.id}
        if(data.size&&segment.triple&&segment.id>featured){triple=data;featured=segment.id}
        onReady?.()
      };
      recorder.onerror=()=>{if(active===segment){failed=true;stop()}};
      recorder.start()
    }catch{
      failed=true;
      stop()
    }
  }
  return {frame,stop,get last(){return last},get triple(){return triple},
    get pending(){return !!(active?.until||finalizing)},
    get supported(){return !failed&&!!canvas.captureStream&&!!globalThis.MediaRecorder}}
}

export function createHub({web,canvas,arenaNames,join,race,track,getRoom,readBoard}){
  const dialog=document.querySelector('#hub'),body=dialog.querySelector('section');
  let refreshClips;
  const clips=highlights(canvas,()=>{if(dialog.open)refreshClips?.()});
  const key='riftburn.records.v1';
  const empty={rounds:0,wins:0,frags:0,best:0,high:0};
  let stats=empty,result,card,capture=clips.supported,storage=true,assist=true,automatic=false;
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(data&&Object.keys(empty).every(k=>Number.isSafeInteger(data[k]))&&
       (!data.daily||Number.isSafeInteger(data.daily.ms)&&typeof data.daily.date==='string'))stats=data
  }catch{storage=false}
  const link=web?location.origin+'/':'https://riftburn.tsilva.eu/';
  const time=ms=>(ms/1000).toFixed(2)+'s';
  const hash=web?location.hash.slice(1):'';
  const invite=hash.startsWith('join/')?parseCode(hash.slice(5)):'';
  const source=/^from\/(shorts|tiktok|reels|x|webgames|indiegames|hn|discord|creator|itch)$/.exec(hash)?.[1];
  const incoming=hash.match(/^daily\/(\d{4}-\d\d-\d\d)(?:\/(\d{1,8}))?(?:\/v(\d+))?$/);
  let credited=false,draftCode=invite;
  if(hash.startsWith('join/')||incoming||source)history.replaceState(null,'',location.pathname+location.search);
  function node(tag,text){
    const el=document.createElement(tag);
    el.textContent=text;body.append(el);return el
  }
  function button(label,fn,primary=false){
    const b=node('button',label);
    if(primary)b.className='primary';
    b.onclick=fn;return b
  }
  function show(title){
    refreshClips=null;
    dialog.querySelector('h2').textContent=title;
    body.replaceChildren();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0
  }
  function save(blob,name){
    if(!blob)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='Riftburn-'+name;
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  function share(url,text,kind){
    const status=node('output','');
    status.setAttribute('aria-live','polite');
    async function send(native){
      const target=typeof url==='function'?url():url;
      if(!target)return;
      try{
        if(native)await navigator.share({title:'Riftburn',text,url:target});
        else await navigator.clipboard.writeText(target);
        status.textContent=native?'Share sheet closed.':'Link copied';
        track(native?'share_action':'link_copy',{kind})
      }catch(error){
        if(error.name!=='AbortError')status.textContent=target
      }
    }
    if(navigator.share)button('Share',()=>send(true));
    button('Copy link',()=>send(false))
  }
  function friends(code=getRoom()||draftCode||roomCode(),error=''){
    show('Play friends');
    node('p',error||'Send this code to friends or enter theirs. Anyone with the code can play or watch.');
    const input=node('input','');
    input.value=draftCode=code;input.maxLength=8;input.autocomplete='off';input.spellcheck=false;
    input.setAttribute('aria-label','Room code');
    input.onfocus=()=>input.select();
    const message=node('output','');
    function read(){
      const value=parseCode(input.value);
      message.textContent=value?'':'Use 8 letters or digits without I, O, 0 or 1.';
      if(!value)input.focus();else draftCode=value;
      return value
    }
    function enter(watch){
      const value=read();if(!value)return;
      dialog.close();join(value,watch)
    }
    if(!getRoom()){
      button('Play in room',()=>enter(false),true);
      button('Watch live',()=>enter(true));
      button('New code',()=>{input.value=draftCode=roomCode();message.textContent=''});
      input.onkeydown=e=>{if(e.key==='Enter')enter(false)}
    }else input.readOnly=true;
    share(()=>{const value=read();return value&&link+'#join/'+value},
      'Two minutes. One arena. Join my Riftburn room.','room')
  }
  function daily(){
    const today=dailyRace();
    show('Daily race');
    node('p',today.date+' UTC · v'+today.version+' · '+arenaNames[today.map]+' · Normal');
    node('p','Beat four bots to 10 frags. Everyone starts with the same setup. Your fastest win today counts.');
    if(incoming)node('p',incoming[1]!==today.date||Number(incoming[3]||1)!==today.version?'That race has ended. Try today’s course.':
      incoming[2]?'Time to beat · '+time(+incoming[2]):'A friend challenged you.');
    const best=stats.daily?.date===today.date&&stats.daily.version===today.version?stats.daily.ms:0;
    if(best)node('strong','Your best · '+time(best));
    button('Start race',()=>{dialog.close();race('daily')},true);
    if(web)share(link+'#daily/'+today.date+(best?'/'+best:'')+'/v'+today.version,'Race me to ten frags in Riftburn.','daily')
  }
  async function board(category){
    show(category==='mixed'?'Mixed arena records':'Human-only records');
    node('p',category==='mixed'?'Rounds with bots at any point.':'Rounds played entirely without bots.');
    const status=node('p','Loading records…');
    button('Back',()=>more());
    try{
      const rows=await readBoard(category);
      if(!status.isConnected)return;
      status.textContent=rows.length?'Rank · Player · Frags · Deaths':'No scores yet.';
      for(const [i,row] of rows.entries())node('p',[i+1,row.name,row.kills,row.deaths].join(' · '))
    }catch{status.textContent='Scores unavailable.'}
  }
  function records(){
    show('My results');
    if(card){
      const current=card,round=result;
      body.append(current);
      if(round.humanFrags!=null){
        node('p',round.outcome+' · '+round.humanFrags+' player kills · '+round.botFrags+' bot kills');
        if(round.kills<round.humanFrags+round.botFrags)node('p','Self-eliminations deduct one frag each.')
      }
      button('Save image',()=>current.toBlob(blob=>save(blob,'score.png')),true);
      if(web&&navigator.share&&navigator.canShare&&globalThis.File){
        const send=button('Share card',null);
        send.hidden=true;
        current.toBlob(blob=>{
          if(!blob)return;
          const files=[new File([blob],'Riftburn.png',{type:'image/png'})];
          if(!navigator.canShare({files}))return;
          send.hidden=false;
          send.onclick=async()=>{
            try{
              await navigator.share({files,title:'Riftburn',text:round.kills+' frags in Riftburn. Rematch?'});
              track('share_action',{kind:'scorecard'})
            }catch(error){if(error.name!=='AbortError')save(blob,'score.png')}
          }
        })
      }
      if(web)button('Challenge friends',()=>round.date?daily():friends());
      if(round.date)button('Race again',()=>{dialog.close();race('daily')})
    }
    const status=node('output','');
    status.setAttribute('aria-live','polite');
    const actions=[];
    function highlight(blob,featured){
      const label=featured?'aerial triple':'highlight';
      const name=(featured?'aerial-triple':'highlight')+(blob.type.includes('mp4')?'.mp4':'.webm');
      actions.push(button('Save '+label,()=>save(blob,name)));
      if(!web||!navigator.share||!navigator.canShare||!globalThis.File)return;
      const files=[new File([blob],'Riftburn-'+name,{type:blob.type.split(';')[0]})];
      if(navigator.canShare({files}))actions.push(button('Share '+label,async()=>{
        try{
          await navigator.share({files,title:'Riftburn',text:featured?'Triple kill! Death from above!':'My Riftburn highlight'});
          track('share_action',{kind:'highlight'})
        }catch(error){if(error.name!=='AbortError')save(blob,name)}
      }))
    }
    refreshClips=()=>{
      for(const b of actions.splice(0))b.remove();
      status.textContent=clips.pending?'Finishing highlight…':'';
      if(clips.triple)highlight(clips.triple,true);
      if(clips.last&&clips.last!==clips.triple)highlight(clips.last,false);
      status.after(...actions)
    };
    refreshClips();
    node('strong','On this device');
    const count=(n,label)=>n+' '+label+(n===1?'':'s');
    node('p',[count(stats.rounds,'round'),count(stats.wins,'win'),count(stats.frags,'net frag')].join(' · '));
    node('p','Best streak '+stats.best+' · Most frags '+stats.high);
    if(stats.daily)node('p','Daily best · '+stats.daily.date+' · v'+(stats.daily.version||1)+' · '+time(stats.daily.ms));
    if(!storage)node('p','Storage unavailable. Results last for this page only.')
  }
  function more(inGame=false){
    show(inGame?'Match tools':'Challenges');
    if(!inGame){
      button('Daily race',daily,true);
      button('Training',()=>{dialog.close();race('training')});
      if(web&&readBoard){
        button('Mixed arena records',()=>board('mixed'));
        button('Human-only records',()=>board('players'))
      }
    }else if(getRoom())button('Invite friends',()=>friends(),true);
    button('My results',records);
    if(web)share(getRoom()?link+'#join/'+getRoom():link,'Play Riftburn in your browser.',getRoom()?'room':'game');
    node('strong','Touch controls');
    function toggle(label,read,write){
      const b=button('',()=>{write(!read());refresh()});
      function refresh(){b.textContent=label+' · '+(read()?'On':'Off');b.setAttribute('aria-pressed',String(read()))}
      refresh()
    }
    toggle('Aim assist',()=>assist,n=>assist=n);
    toggle('Auto fire',()=>automatic,n=>automatic=n);
    node('p','Touch assistance works in training and solo matches. Daily and online play use manual aim and fire.');
    node('strong','Highlights');
    if(clips.supported){
      toggle('Auto clips',()=>capture,n=>{capture=n;if(!n)clips.stop()});
      node('p','Keep your latest medal and aerial triple in memory. Clips include up to 12 seconds of game video, sound and visible names. Save or share from My results. Nothing uploads automatically.')
    }else node('p','Recording is unavailable in this browser.')
  }
  function finish(data,image){
    result=data;card=image;card.setAttribute('aria-label',data.label+' · '+data.kills+' frags · '+data.deaths+' deaths · '+data.streak+' streak');
    stats=updateStats(stats,data);
    try{localStorage.setItem(key,JSON.stringify(stats))}catch{storage=false}
  }
  function arrival(){
    const kind=invite?'room':incoming?'daily':source||'direct';
    track('game_open',{kind})
  }
  function opened(code){
    if(!credited&&invite&&invite===code){credited=true;track('invite_join',{kind:'room'})}
  }
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  return {dialog,more,records,daily,friends,finish,arrival,opened,clips,
    get assist(){return assist},get automatic(){return automatic},get capture(){return capture},
    route(){
      if(invite)friends(invite);
      else if(hash.startsWith('join/'))friends('','Invalid invitation. Enter the eight-character code.');
      else if(incoming)daily()
    }}
}
