// One set of personal bests per map and ruleset. Keep nicknames, room codes
// and opponents out of storage, including when a browser is shared.
export function createRoundSummary(){
 const session=new Map();
 let key,peak,combo,aerial,revenge;
 function read(){
  const best=session.get(key)??{frags:0,streak:0};
  try{
   const saved=JSON.parse(localStorage.getItem(key));
   for(const name of ['frags','streak']){
    const value=saved?.[name];
    if(Number.isSafeInteger(value)&&value>best[name])best[name]=value
   }
  }catch{} // Malformed data or disabled storage. Keep playing in memory.
  return best
 }
 const recap={
  start(mode,map){
   key='riftburn.best.'+mode+'.'+map;
   peak=combo=aerial=revenge=0;
   recap.result=null;
   recap.best=read()
  },
  frag(streak,chain,air,payback){
   peak=Math.max(peak,streak);
   combo=Math.max(combo,chain);
   if(air)aerial++;
   if(payback)revenge++
  },
  finish(player,order,outcome){
   if(recap.result)return;
   const {kills:frags,deaths}=player;
   const ahead=order.filter(p=>p.kills>frags||p.kills===frags&&p.deaths<deaths).length;
   const place=(ahead+1)+' / '+order.length;
   const best=recap.best=read();
   const newFrags=frags>best.frags,newStreak=peak>best.streak;
   if(newFrags||newStreak){
    if(newFrags)best.frags=frags;
    if(newStreak)best.streak=peak;
    session.set(key,best);
    try{localStorage.setItem(key,JSON.stringify(best))}catch{}
   }
   const highlights=[];
   if(combo>=2)highlights.push(combo===2?'DOUBLE KILL':combo===3?'TRIPLE KILL':'SLAUGHTER X'+combo);
   if(aerial)highlights.push('AIRBORNE X'+aerial);
   if(revenge)highlights.push('REVENGE X'+revenge);
   const description=[outcome,'Place '+(ahead+1)+' of '+order.length,'Frags '+frags,'Deaths '+deaths,
    'Longest streak '+peak,(newFrags?'New personal best for frags, ':'Best frags, ')+best.frags,
    (newStreak?'New personal best for streak, ':'Best streak, ')+best.streak,...highlights].join('. ');
   recap.result={outcome,place,frags,deaths,peak,newFrags,newStreak,highlights,description}
  }
 }
 return recap
}
