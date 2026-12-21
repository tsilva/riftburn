// One set of personal bests per map and ruleset. Keep nicknames, room codes
// and opponents out of storage, including when a browser is shared.
export function createRoundSummary({rect,txt,heavy,trophy,gradient,dim,gold,bone,fire,milestones,breakSeconds}={}){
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
  drawStats,drawIntermission,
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

 function drawStats(x,y){
  const {place,frags,deaths,peak,newFrags,newStreak,highlights}=recap.result;
  const {best}=recap;
  rect(x-168,y,336,107,'#10090ef5');
  rect(x-168,y,336,1,'#a85728');
  if(newFrags||newStreak){
   trophy(x-148,y+5,.76);
   txt('PERSONAL BEST',x-133,y+9,1,gold,'left',1,2)
  }else txt('YOUR ROUND',x-154,y+9,1,gold,'left',1,2);
  txt('PLACE '+place,x+154,y+9,1,bone,'right',1,2);
  rect(x-154,y+23,308,1,'#552b24');
  for(const offset of [-56,56])rect(x+offset,y+31,1,44,'#552b24');
  function stat(cx,label,value,record,improved){
   txt(label,cx,y+32,1,dim,'center',1,2);
   heavy(value,cx,y+45,2,improved?gold:bone,'center');
   if(record!=null){
    if(improved){
     rect(cx-38,y+64,76,15,'#803015');
     txt('NEW BEST',cx,y+68,1,'#ffdc84','center',1,2)
    }else txt('BEST '+record,cx,y+68,1,dim,'center',1)
   }
  }
  stat(x-112,'FRAGS',frags,best.frags,newFrags);
  stat(x,'DEATHS',deaths);
  stat(x+112,'TOP STREAK',peak,best.streak,newStreak);
  rect(x-168,y+85,336,22,'#2d1516');
  const target=Object.keys(milestones).find(n=>n>peak);
  const line=highlights.join('  /  ')||(target?target+' IN ONE LIFE FOR '+milestones[target]:milestones[8]);
  txt(line,x,y+92,1,highlights.length?'#ffcd83':bone,'center',1,line.length>46?0:1)
 }
 function drawIntermission(x,y,title,upcoming,nextIn,outcome){
  const result=recap.result;
  const top=y-(result?99:41);
  const height=result?198:82;
  rect(x-177,top,354,height,'#0e060bf5');
  rect(x-177,top,354,2,fire);
  txt(title+' / TIME UP',x,top+10,1,dim,'center',1,2);
  heavy(outcome,x,top+24,3,gradient(top+24,21,bone,gold,fire),'center');
  if(result)drawStats(x,top+55);
  txt('NEXT / '+upcoming+' IN '+nextIn,x,top+height-21,1.5,bone,'center',1);
  rect(x-177,top+height-2,354*nextIn/breakSeconds,2,gold)
 }
}
