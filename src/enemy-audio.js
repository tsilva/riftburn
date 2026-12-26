// A shared library of dry animal calls, human exertions and physical impacts.
// Each creature keeps its lead voice and recognisable accent across actions.
export function createEnemyAudio(ac,samples){
 // Lead, characteristic sound, strained voice, playback speed, accent delay.
 const profiles={
  wick:           ['bark','crackle','snort',.61,.053],
  penitent:       ['grunt','rumble','ache',.86,.066],
  cantor:         ['wail','ding','groan',.83,.148],
  thurible:       ['croak','swish','caw',.64,.115],
  'high-judge':   ['giant','bellow','growl',.72,.092],

  skitter:        ['chatter','shards','screech',1.14,.074],
  tusk:           ['roar','snort','rumble',.83,.045],
  mirror:         ['cry','shards','wail',1.08,.111],
  manta:          ['screech','hiss','yell',.79,.084],
  whiteout:       ['growl','shards','roar',1.09,.157],

  clamp:          ['croak','snap','gear',1.26,.092],
  piston:         ['grunt','piston','rage',.69,.122],
  welder:         ['hiss','snap','grunt',.85,.103],
  bellows:        ['rumble','vent','growl',.89,.038],
  foreman:        ['rage','gear','ache',.68,.172],

  clink:          ['chatter','coins','croak',.84,.022],
  striker:        ['punch','ding','grunt',.76,.063],
  scrivener:      ['gasp','rattle','cry',1.14,.137],
  tally:          ['double','coins','snort',.67,.031],
  mintmaster:     ['rage','ding','giant',.81,.153],

  pip:            ['chatter','knock','double',1.47,.043],
  tine:           ['snort','knock','roar',.75,.081],
  grafter:        ['caw','swish','ache',.89,.046],
  vesper:         ['screech','rattle','gasp',1.22,.117],
  'the-widow':    ['groan','caw','wail',.91,.158],

  tick:           ['croak','gear','chatter',1.51,.035],
  pendulum:       ['exhale','swish','bellow',.72,.138],
  parallax:       ['yell','gear','cry',.89,.039],
  orrery:         ['caw','ding','double',1.18,.086],
  'the-astronomer':['giant','rattle','exhale',1.03,.185]
 };
 const rate=16000,pcm=new Map();
 let cache=new Map(),upcoming;
 // Signed logarithmic PCM preserves quiet breaths at one byte per sample.
 const linear=Float32Array.from({length:256},(_,i)=>{
  const v=i>127?i-256:i;
  return Math.sign(v)*(256**(Math.abs(v)/127)-1)/255
 });
 // Include universal contact, injury and crash layers in each arena pack.
 function required(keys){
  const names=new Set(['snap','thud','crunch','piston','shards','vent','gasp']);
  for(const key of keys){
   const profile=profiles[key]??profiles.penitent;
   for(const name of profile.slice(0,3))names.add(name);
   if(key==='wick')names.add('growl');
   if(key==='high-judge')names.add('grunt');
   if(key==='penitent')names.add('punch')
  }
  return names
 }
 function decode(name){
  if(!pcm.has(name)){
   const raw=atob(samples[name]);
   pcm.set(name,Float32Array.from(raw,c=>linear[c.charCodeAt(0)]))
  }
  return pcm.get(name)
 }
 function render(key,event,take){
  const [lead,accent,strain,speed,delay]=Object.hasOwn(profiles,key)?profiles[key]:profiles.penitent;
  const pitch=speed*(take?1.061:.958),gap=delay*(take?.8:1);
  const layers=[];
  let duration=0;
  // Limit each phrase to its place in combat. Use the same attack sound
  // whether the target dodges or stands still. Only damage adds contact.
  function layer(name,gain,speed,at=0,limit=.68,offset=0,bend=0){
   const data=decode(name);
   const length=Math.min(limit,(data.length/rate-offset)/speed);
   const start=Math.round(at*rate),n=Math.floor(length*rate);
   if(n<2)return;
   layers.push({data,gain,speed,start,n,offset,bend});
   duration=Math.max(duration,start+n)
  }
  const breath=speed>1?'gasp':'vent';
  let level=1;
  switch(event){
   case 'alert':
    layer(lead,1,pitch,0,.7);
    if(key==='wick')layer('growl',.84,.93,.015,.42);
    if(key==='high-judge')layer('grunt',.74,.81,.005,.54);
    layer(accent,.68,pitch*.96,gap,.4);
    if(key==='tick'||key==='pip'||key==='orrery')layer(lead,.72,pitch*1.14,.19,.24);
    break;
   case 'chase':
    layer(accent,.75,pitch*.91,0,.34);
    layer(lead,.93,pitch*.84,gap,.36,take?.045:0);level=.76;break;
   case 'wounded':
    layer(breath,.65,pitch*.87);
    layer(strain,.73,pitch*.84,.14,.42,0,-.32);level=.72;break;
   case 'recover':
    layer(breath,.9,pitch*.95,0,.25);
    layer(lead,.63,pitch*1.1,.14,.29);level=.78;break;
   case 'wind':
    layer(accent,.95,pitch,0,.25);
    layer(lead,.78,pitch*.89,.027,.29,0,.22);break;
   case 'release':
    const attack=key==='penitent'?'punch':key==='wick'?'growl':key==='high-judge'?'bellow':lead;
    layer(attack,1,pitch*1.09,0,key==='tusk'?.78:.37,take?.025:0);
    if(key==='wick')layer('bark',.53,pitch*1.08,.04,.28);
    layer(accent,.54,pitch*1.13,gap*.6,.24);
    layer('vent',.54,pitch*1.1,0,.2);break;
   case 'impact': case 'armor':
    layer(event==='armor'?'snap':take?'crunch':'thud',1,pitch,0,.23);
    layer(accent,.42,pitch,.014,.19);break;
   case 'crash':
    layer('piston',1,.98,0,.46);layer('shards',.9,pitch,.046,.53);break;
   case 'pain':
    layer(strain,1,pitch*1.21,0,.26,take?.03:0,-.17);
    layer(lead,.55,pitch*1.32,.018,.17);break;
   case 'stun':
    layer(strain,.91,pitch,0,.46,0,-.37);
    layer(accent,.57,pitch*.82,gap,.26);break;
   case 'death':
    layer(lead,.78,pitch*.85,0,.64,0,-.48);
    layer(strain,1,pitch*.88,.076,.75,.018,-.53);break;
   case 'rupture':
    layer('crunch',1,pitch);layer('thud',.95,pitch*.77,.121);
    layer(accent,.56,pitch*.72,.055,.35);break
  }
  const buffer=ac.createBuffer(1,duration,rate),out=buffer.getChannelData(0);
  for(const {data,gain,speed,start,n,offset,bend} of layers){
   const fade=Math.min(n*.26,rate*.075);
   let pos=offset*rate;
   for(let j=0;j<n&&pos<data.length-1;j++){
    const index=Math.floor(pos),frac=pos-index;
    const value=data[index]+frac*(data[index+1]-data[index]);
    out[start+j]+=gain*value*Math.min(1,j/48,(n-1-j)/fade);
    pos+=speed*(1+bend*j/n)
   }
  }
  let energy=0;
  for(let i=0;i<duration;i++)energy+=out[i]*out[i];
  const gain=.246/Math.max(.05,Math.sqrt(energy/out.length));
  for(let i=0;i<duration;i++)out[i]=.97*Math.tanh(gain*out[i]);
  return {buffer,level,tail:buffer.duration,last:-1}
 }
 function variants(bank,key,event){
  const id=key+'/'+event;
  let takes=bank.get(id);
  if(!takes){takes={next:0};bank.set(id,takes)}
  return takes
 }
 function clip(key,event){
  if(!available)return;
  const takes=variants(cache,key,event);
  const take=takes.next;
  takes.next=1-take;
  return takes[take]??=render(key,event,take)
 }
 let current,available=false;
 function warm(roles){
  if(current===roles&&available)return;
  current=roles;
  cache=upcoming?.roles===roles?upcoming.bank:new Map();
  upcoming=null;
  const names=required(roles.map(role=>role.key));
  available=Array.from(names).every(name=>samples[name]);
  if(available)for(const name of names)decode(name)
 }
 // One snapshot can introduce several voices. Mix both takes during
 // loading without advancing playback or switching the active arena.
 async function prepare(roles,pause){
  const names=required(roles.map(role=>role.key));
  if(!Array.from(names).every(name=>samples[name]))return;
  const bank=roles===current?cache:new Map();
  if(bank!==cache)upcoming={roles,bank};
  let start=performance.now();
  for(const {key} of roles){
   for(const event of ['alert','chase','wounded','recover','wind','release','impact',
                       'armor','crash','pain','stun','death','rupture']){
    const takes=variants(bank,key,event);
    for(let i=0;i<2;i++){
     takes[i]??=render(key,event,i);
     if(performance.now()-start>=3){
      await pause();
      if(bank!==cache&&bank!==upcoming?.bank)return;
      start=performance.now()
     }
    }
   }
  }
 }
 return {clip,warm,required,prepare}
}
