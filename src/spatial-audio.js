// Synthesized once alongside the other match effects, after the menu.
export function bakeSpatialSounds(ac,soundBank,mapCount,sound){
 const {round,floor,sin,min,max,hypot}=Math,TAU=Math.PI*2;
 // Loop whole teeth at 30 clicks per second. The spool tone also completes
 // an integer number of cycles per tooth, so the seam keeps the same beat.
 function makeReelSound(){
  const rate=22050,period=rate/30,buffer=ac.createBuffer(1,period*12,rate);
  const out=buffer.getChannelData(0);
  let seed=37,air=0;
  for(let i=0;i<out.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/2147483648-1;
   air+=(noise-air)*.36;
   const t=(i%period)/rate,bounce=t-.006;
   const click=(.65*(noise-air)+.38*sin(TAU*2870*t))*Math.exp(-460*t);
   const ring=(.31*sin(TAU*1420*t)+.21*sin(TAU*3690*t))*Math.exp(-190*t);
   const catchSound=bounce<0?0:(.24*noise+.23*sin(TAU*810*bounce))*Math.exp(-310*bounce);
   const whir=.13*air+.022*sin(TAU*360*t);
   out[i]=Math.tanh(whir+click+ring+catchSound)
  }
  return buffer
 }
 const spool=makeReelSound();
 let winding;
 function reel(cable,volume,bus){
  const elapsed=cable?cable.age-cable.cast:-1;
  if(!volume||elapsed<0){
   if(winding){
    const now=ac.currentTime;
    winding.level.setTargetAtTime(0,now,.004);
    winding.source.stop(now+.02);winding=null
   }
   return
  }
  // Snapshots replace the cable object. Keep one continuous source until release.
  if(winding)return;
  const source=ac.createBufferSource(),gain=ac.createGain();
  source.buffer=spool;source.loop=true;
  gain.gain.value=0;
  gain.gain.setTargetAtTime(volume*.14,ac.currentTime,.002);
  source.connect(gain);gain.connect(bus);
  source.start(ac.currentTime,elapsed%spool.duration);
  winding={source,level:gain.gain}
 }
 // Rising transporter hum with short, overlapping chimes. Repeat the
 // opening pulse from behind so the warning also works in mono.
 function makeRiftSound(context,rear){
  const rate=22050,base=185,buffer=context.createBuffer(1,round(rate*.67),rate);
  const out=buffer.getChannelData(0);
  function pulse(t){
   if(t<=0)return 0;
   const attack=t<.035?sin(t/.035*Math.PI/2)**2:Math.exp(-19*(t-.035));
   const p=TAU*(2*base*t-3*(1-Math.exp(-45*t)));
   return attack*(.46*sin(p)+.31*sin(1.502*p)+.24*sin(2.01*p)+.14*sin(3*p))
  }
  // Stagger the harmonics so the shimmer moves up through the chord.
  for(let j=0;j<39;j++){
   const start=round(rate*(.012+j*.013)),length=round(rate*.135);
   const hz=base*(4+j%5+floor(j/10))+11*sin(j*17);
   for(let k=0;k<length;k++){
    const t=k/rate;
    out[start+k]+=.075*sin(Math.PI*k/length)**2*sin(TAU*(hz*t+88*t*t))
   }
  }
  // Soften the upper chimes once when baking the clip.
  const cutoff=1-Math.exp(-TAU*1050/rate);
  let filtered=0;
  for(let i=0;i<out.length;i++){
   const t=i/rate,p=TAU*base*(t+.75*t*t);
   const swell=sin(Math.PI*i/out.length)**2*(.15+.04*sin(TAU*16*t));
   const hum=swell*(sin(p)+.6*sin(2.014*p)+.42*sin(3*p));
   filtered+=cutoff*(Math.tanh(out[i]+hum+pulse(t)+(rear?pulse(t-.19):0))-filtered);
   out[i]=filtered
  }
  return {buffer,level:1,tail:buffer.duration,last:-1}
 }
 // Each family keeps its rhythm across maps. The same step rings on the
 // Crucible's stone, crunches on ice, rattles on steel and splashes in the Mint.
 function makeMovementSound(context,tier,arenaId){
  const rate=22050,{duration}=movementProfiles[tier];
  const buffer=context.createBuffer(1,round(rate*duration),rate),out=buffer.getChannelData(0);
  let seed=73+tier,air=0,bass=0;
  const tap=t=>t<0?0:Math.exp(-85*t);
  const thud=(t,hz)=>sin(TAU*(hz*t+1.5*(1-Math.exp(-65*t))))*Math.exp(-27*t);
  for(let i=0;i<out.length;i++){
   const t=i/rate,u=i/out.length;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/2147483648-1;
   air+=(noise-air)*.38;bass+=(air-bass)*.068;
   let v;
   switch(tier){
    case 0: // Player boots, heel to toe
     v=.55*thud(t,103)+air*(tap(t)+.76*tap(t-.052))+3*bass*Math.exp(-19*t);break;
    case 1: // Paired claw taps
     v=(1.35*air+.4*sin(TAU*645*t))*(tap(t)+.8*tap(t-.042));break;
    case 2: // Heavy hoof strike
     v=.88*thud(t,72)+.5*thud(t,138)+4*bass*Math.exp(-14*t)+air*tap(t-.018);break;
    case 3: // Sliding scuff
     v=(air*1.6+bass)*sin(Math.PI*u)**2+.38*thud(t,195);break;
    case 4: // Pulsing turbines
     v=(1.6*bass+.52*air+.36*sin(TAU*(98*t+76*t*t)))*(.8+.2*sin(TAU*26*t))*sin(Math.PI*u);break;
    case 5: // Armor plates settling after a stomp
     v=.7*thud(t,92)+(air+.38*sin(TAU*390*t)+.26*sin(TAU*875*t))*(tap(t)+tap(t-.065)+.6*tap(t-.096));break
   }
   if(tier){
    const accent=tier===4?sin(Math.PI*u):Math.exp(-20*t);
    if(arenaId===3)v+=accent*.32*sin(TAU*(414+tier*54)*t);
    if(arenaId===0)v+=accent*.24*sin(TAU*(245+tier*41)*t);
    if(arenaId===1)v+=accent*(noise-air)*.67*(.6+.4*sin(TAU*63*t));
    if(arenaId===2)v+=tap(t-.032)*(.85*air+.44*sin(TAU*526*t))
   }
   if(arenaId===5&&tier)v+=.43*thud(t,212+tier*84)+.4*air*tap(t-.09);
   if(arenaId===4&&tier)v+=tier===4?.54*air*sin(TAU*23*t):.52*thud(t,164)+air*tap(t-.07);
   if(arenaId===3&&!tier){
    v+=air*1.6*sin(Math.PI*u)**2+tap(t-.045)*.37*sin(TAU*(680+1340*t)*t)
   }
   out[i]=Math.tanh(1.5*v)*min(1,t*500,(1-u)*5)
  }
  return {buffer,level:1,tail:buffer.duration,last:-1}
 }
 // A stagger is a short catch in the same voice that winds down on death.
 // Bake once per species so a crowded fight only schedules buffer playback.
 function monsterVoice(map,tier,stun){
  const rate=22050,duration=stun?.19:[0,.32,.49,.42,.55,.47][tier];
  const buffer=ac.createBuffer(1,round(rate*duration),rate),out=buffer.getChannelData(0);
  const base=[0,371,96,259,173,128][tier]*[1,1.21,.81,1.07,.92,1.14][map]*(stun?1.23:1);
  let seed=127*map+37*tier,air=0,low=0,phase=0;
  for(let i=0;i<out.length;i++){
   const t=i/rate,u=i/out.length;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/2147483648-1;
   air+=.39*(noise-air);low+=.075*(air-low);
   const bend=stun?1+.24*sin(TAU*u*.65):1.23-.84*u;
   phase+=TAU*base*bend*(1+.042*sin(TAU*32*t)+.06*air)/rate;
   const p=phase,click=Math.exp(-90*t);
   let voice;
   switch(tier){
    case 1: // Chittering mandibles, two fast snaps over a rasp.
     voice=(.32*sin(p+1.6*sin(2.4*p))+.85*air)*(.62+.38*sin(TAU*23*t))+
      noise*(click+(t>.055?.72*Math.exp(-86*(t-.055)):0));break;
    case 2: // A rough, subharmonic bellow.
     voice=(.52*sin(p)+.31*sin(1.51*p)+.24*sin(3*p+air)+1.4*low)*(.76+.24*sin(.24*p));break;
    case 3: // Split, breathy whistle.
     voice=.28*sin(p+.9*sin(p*3.1))+.22*sin(1.047*p)+.85*(air-low);break;
    case 4: // Turbine spinning down, with intermittent exhaust.
     voice=(.42*sin(p)+.2*sin(4.17*p)+1.1*air)*(.7+.3*sin(.18*p))+click*noise;break;
    case 5: // Resonant plates rattling loose.
     voice=.31*sin(p)+.21*sin(p*2.71)+(.37*sin(p*5.13)+air)*(.5+.5*sin(TAU*14*t))**4;break
   }
   // Embers, ice splinters and metal chatter follow the atlas theme.
   const accent=map===0?1.25*low:map===1?.47*(noise-air):.29*sin(6.7*p+sin(2.8*p));
   out[i]=Math.tanh(voice+accent*Math.exp(-10*t))*min(1,t*500)*(1-u*u)**2
  }
  return {buffer,level:1,tail:buffer.duration,last:-1}
 }
 // Player boots first, then enemy tiers in combat catalog order.
 const movementProfiles=[
  {duration:.17,stride:1.36,volume:.57},
  {duration:.13,stride:.71,volume:.44},
  {duration:.24,stride:1.32,volume:.57},
  {duration:.20,stride:1.04,volume:.34},
  {duration:.34,stride:1.75,volume:.48},
  {duration:.23,stride:1.57,volume:.57}
 ];
 const strides=[];
 let strideTime=-1,strideRound,strideMap;
 function reset(){strides.length=0;strideTime=-1}
 function update(players,me,botRoles,mapId,activeLevel,roundId,clock){
  // Only sample new simulation positions. Online snapshots rebuild each
  // player, and several render frames can share a single snapshot.
  const dt=clock-strideTime;
  if(strideRound!==roundId||strideMap!==activeLevel||dt<0||dt>.25)strides.length=0;
  else if(dt===0)return;
  strideRound=roundId;strideMap=activeLevel;
  for(const p of players){
   const tier=p===me||p.peer?0:botRoles[p.id].tier;
   if(p===me||p.dead||p.air&&tier!==4||hypot(p.x-me.x,p.y-me.y)>11){
    strides[p.slot]=null;continue
   }
   let s=strides[p.slot];
   if(!s||s.time!==strideTime||s.peer!==p.peer||s.tier!==tier||s.deaths!==p.deaths){
    s=strides[p.slot]={x:p.x,y:p.y,z:p.z,time:clock,peer:p.peer,tier,deaths:p.deaths,
     left:.18+.07*(p.slot%5),last:-1,alternate:false};
   }
   // Short overlapping bursts follow the listener's movement. An interrupted
   // flame falls silent without leaving a looping source behind.
   const phase=p.torch?.phase;
   if(phase&&(phase!==s.torch||phase==='burn'&&clock>=s.hiss)){
    sound('torch-'+phase,phase==='vent'?.57:.95,p,me);
    s.hiss=clock+.16
   }
   s.torch=phase;
   if(s.time===clock)continue; // Fresh stride, including a round clock reset.
   const moved=hypot(p.x-s.x,p.y-s.y,tier===4?p.z-s.z:0);
   s.x=p.x;s.y=p.y;s.z=p.z;s.time=clock;
   // Ignore idle sway, small corrections and discontinuous portal travel.
   if(moved>dt*14+.06){strides[p.slot]=null;continue}
   if(moved<dt*(tier===4?.5:.2))continue;
   s.left-=moved;
   if(s.left>0||clock-s.last<(tier===4?.27:.14))continue;
   const {stride,volume}=movementProfiles[tier];
   s.last=clock;s.left=max(stride*.5,s.left+stride);
   s.alternate=!s.alternate;
   const pitch=(tier?[1,1.12,.87,1.04,.95,1.16][mapId]:1)*(s.alternate?1:.94);
   const splash=mapId===3&&p.z<.18&&tier!==4&&activeLevel.map[Math.floor(p.y)][Math.floor(p.x)]==='~';
   sound(splash?'splash':tier?'move'+mapId+'-'+tier:'boots',volume,p,me,pitch)
  }
  strideTime=clock
 }

 // Soften overlapping cues on the same side without turning down the other
 // flank, weapon sounds, or the portal warning under a crowd of footsteps.
 const movementMix={gain:.32,limit:.22,release:.105,sides:[{},{}]};
 const monsterMix={gain:.89,limit:1.55,release:.11,sides:[{},{}]};
 const portalMix={gain:.55,limit:.72,release:.18,sides:[{},{}]};
 function mixCue(mix,volume,pan,time){
  const side=mix.sides[pan<0?0:1];
  const recent=side.time==null?0:side.level*Math.exp((side.time-time)/mix.release);
  const level=volume*mix.gain*max(0,1-recent/mix.limit);
  side.time=time;side.level=recent+level;
  return level
 }
 function mix(name,volume,pan,time){
  if(name.startsWith('stun')||name.startsWith('death'))return mixCue(monsterMix,volume,pan,time);
  if(name==='rift'||name==='riftRear')return mixCue(portalMix,volume,pan,time);
  if(name==='boots'||name==='jump'||name==='land'||name.startsWith('move')){
   return mixCue(movementMix,volume,pan,time)
  }
  return volume
 }

 // A close, dry crack followed by staggered, lower tearing sounds as
 // the hands pull away. The second accent follows the impact hold.
 function crush(){
  const rate=22050,buffer=ac.createBuffer(1,round(rate*.32),rate);
  const out=buffer.getChannelData(0);
  let seed=814,low=0,body=0;
  for(let i=0;i<out.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/2147483648-1,t=i/rate;
   low+=.35*(noise-low);body+=.09*(low-body);
   const crack=(noise-low)*Math.exp(-t*82);
   const tear=(t<.06?0:Math.exp(-18*(t-.06)))*(.55+.45*sin(219*t+sin(93*t)));
   out[i]=Math.tanh(1.7*crack+body*7*Math.exp(-t*22)+(low+body*5)*tear)*min(1,t*1200,(.32-t)*32)
  }
  return {buffer,level:.95,tail:buffer.duration,last:-1}
 }
 // A reedy double note for the Cantor and a short falling chirp for the Mirror.
 function skirmisherShot(wave){
  const rate=22050,buffer=ac.createBuffer(1,round(rate*(wave?.42:.23)),rate);
  const out=buffer.getChannelData(0);
  let phase=0;
  for(let i=0;i<out.length;i++){
   const t=i/rate;
   const hz=wave?415+6*sin(36*t):180+1630*Math.exp(-24*t);
   phase+=TAU*hz/rate;
   const envelope=wave?(.65+.35*sin(39*t))*Math.exp(-4*t):Math.exp(-14*t);
   out[i]=min(1,t*(wave?80:650))*envelope*
    (.64*sin(phase)+.23*sin(phase*(wave?2:1.027))+.12*sin(3*phase))
  }
  return {buffer,level:.9,tail:buffer.duration,last:-1}
 }
 // A rising motor with accelerating gear teeth before the rotary burst.
 const motor=ac.createBuffer(1,round(22050*.57),22050),samples=motor.getChannelData(0);
 for(let i=0;i<samples.length;i++){
  const u=i/samples.length,phase=TAU*(26*u+55*u*u);
  samples[i]=min(1,u*22,(1-u)*30)*(.4*sin(phase)+.22*sin(phase*3)+.19*sin(phase*8)*sin(phase*.1))
 }
 soundBank.set('spin',{buffer:motor,level:.95,tail:.57,last:-1});
 soundBank.set('wave',skirmisherShot(true));
 soundBank.set('laser',skirmisherShot(false));
 function torchNoise(phase){
  const rate=22050,burn=phase==='burn',prime=phase==='prime';
  const buffer=ac.createBuffer(1,round(rate*(burn?.24:prime?.5:.65)),rate);
  const out=buffer.getChannelData(0);
  let seed=217,low=0,body=0;
  for(let i=0;i<out.length;i++){
   const t=i/rate;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/2147483648-1;
   low+=.38*(noise-low);body+=.055*(low-body);
   const hiss=noise-low;
   const jet=burn?.63*hiss+2.3*body+.19*sin(TAU*97*t+low):
    prime?(.48+t)*hiss+.16*sin(TAU*(620+530*t)*t):1.2*(low-body)*Math.exp(-5*t);
   out[i]=Math.tanh(jet)*min(1,t*55)
  }
  return {buffer,level:burn?1.18:.97,tail:buffer.duration,last:-1}
 }
 for(const phase of ['prime','burn','vent'])soundBank.set('torch-'+phase,torchNoise(phase));
 // Low descending knock for a lunge, rising whistle for a shot, and
 // two metallic notes a fifth apart for heavy weapons and floor attacks.
 for(const kind of ['close','shot','heavy']){
  const rate=22050,heavy=kind==='heavy',close=kind==='close';
  const buffer=ac.createBuffer(1,round(rate*(heavy?.18:.12)),rate),out=buffer.getChannelData(0);
  for(let i=0;i<out.length;i++){
   const t=i/rate,second=heavy&&t>=.09,u=second?t-.09:t;
   const phase=TAU*u*(close?370-960*u:heavy?second?990:660:690+1650*u);
   const envelope=sin(Math.PI*u/(heavy?.09:.12))**2;
   out[i]=envelope*(.62*sin(phase)+.23*sin(phase*(heavy?2.54:2)))
  }
  soundBank.set('warn-'+kind,{buffer,level:.68,tail:buffer.duration,last:-1})
 }
 soundBank.set('crush',crush());
 soundBank.set('rift',makeRiftSound(ac,false));
 soundBank.set('riftRear',makeRiftSound(ac,true));
 soundBank.set('boots',makeMovementSound(ac,0));
 if(mapCount>3)soundBank.set('splash',makeMovementSound(ac,0,3));
 for(let id=0;id<mapCount;id++)for(let tier=1;tier<movementProfiles.length;tier++){
  soundBank.set('move'+id+'-'+tier,makeMovementSound(ac,tier,id))
  soundBank.set('stun'+id+'-'+tier,monsterVoice(id,tier,true));
  soundBank.set('death'+id+'-'+tier,monsterVoice(id,tier,false))
 }
 return {update,reset,mix,reel}
}
