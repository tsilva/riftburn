// Development-only fixture for reviewing populated, quiet and unavailable states.
const players=[['VEX',4],['IRONJAW',9],['RUNE',7],['EMBER',12],['ASH',6],['HEX',10],['NOVA',14],['LYNX',11]];
const start=Date.now();
export function preview(mode){
 const now=Date.now(),empty=mode==='empty';
 if(mode==='error')throw Error('Preview unavailable');
 const counts=[18,13,9,6,3,1,0,0,0,0];
 const arenas=counts.map((humans,i)=>{
  if(empty||!humans)return {humans:0};
  const firstEnd=start+[94,27,71,48,110,16][i]*1000;
  const round=Math.max(0,Math.ceil((now-firstEnd-5000)/125000));
  const endsAt=firstEnd+round*125000;
  return {humans,map:([0,1,2,3,4,5][i]+round)%6,endsAt,results:now>=endsAt}
 });
 const events=empty?[]:['frag','join','win','frag','leave','join','frag','join','frag','win','join','leave'].map((type,i)=>{
  const [name,avatar]=players[i%players.length],arena=[0,1,2,0,3,4,1,2,3,1,5,0][i];
  return {type,name,avatar,arena,map:arenas[arena].map,at:now-[2,6,12,17,25,31,42,53,64,78,94,105][i]*1000,
   target:type==='frag'?['GHOST','BOT','ONYX','HAVOC'][i%4]:undefined}
 });
 return {now,capacity:20,arenas,events,frags:empty?0:86,privateArenas:empty?[]:exampleRooms}
}

export function previewHistory(mode){
 if(mode==='error')throw Error('Preview unavailable');
 const minute=Math.floor(Date.now()/60000);
 const day=[17,13,16,10,7,5,6,9,15,20,19,24,28,21,30,27,36,42,38,47,59,64,53,50];
 const previous=[12,25,38,18,8,21,48,33,13,20,42,26,10,29,78,34,14,24,55,43,9,34,61,37];
 const make=(peak,i)=>mode==='empty'?[0,0]:[peak,Math.round(peak*(1.9+.68*Math.sin(i*2)))];
 const hours=day.map(make);
 const week=previous.map(make).map(([peak,sessions])=>[peak,sessions*4]);
 for(let i=0;i<24;i+=6){
  const chunk=hours.slice(i,i+6);
  week.push([Math.max(...chunk.map(b=>b[0])),chunk.reduce((n,b)=>n+b[1],0)])
 }
 const first=minute-(mode==='partial'?239:10080);
 return {minute,first,day:hours,week}
}

export const exampleRooms=[
 {arena:'A',map:1,humans:5,code:'FRST7XK4N8VT2CMA'},
 {arena:'B',map:2,humans:3,code:'CNDQ4HF3AK6S8X2R'}
];
