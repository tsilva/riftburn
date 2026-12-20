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
  return {humans,map:([0,1,2,1,0,2][i]+round)%3,endsAt,results:now>=endsAt}
 });
 const events=empty?[]:['frag','join','win','frag','leave','join','frag','join','frag','win','join','leave'].map((type,i)=>{
  const [name,avatar]=players[i%players.length],arena=[0,1,2,0,3,4,1,2,3,1,5,0][i];
  return {type,name,avatar,arena,map:arenas[arena].map,at:now-[2,6,12,17,25,31,42,53,64,78,94,105][i]*1000,
   target:type==='frag'?['GHOST','BOT','ONYX','HAVOC'][i%4]:undefined}
 });
 return {now,capacity:20,arenas,events,frags:empty?0:86}
}
