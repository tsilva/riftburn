// Keep lessons brief and infrequent. Once the player demonstrates a move,
// only its availability marker remains. Timed attacks always take priority.
export function combatHints(){
 const learned=new Set(),shown=new Map();
 let current,until=0,next=0;
 return function hint(p,now,touch,ready,wall,finish,blastSeconds){
  const jump=touch?'TAP UP':'SPACE',melee=touch?'TAP MELEE':'PRESS E';
  if(p.airJumped)learned.add('jump');
  if(p.dash)learned.add('dash');
  if(p.wallUsed)learned.add('wall');
  if(p.hook)learned.add(p.hook.tow?'pull':p.hook.fixed?'ledge':'enemy');
  if(p.blast&&blastSeconds>0)return [melee,'CHAINBREAKER BLAST',Math.ceil(blastSeconds)+'S'];
  if(finish)return [melee,'EXECUTE +HP'];
  if(p.hook)return;
  // A recently shown lesson should not starve other moves on the next jump.
  const teach=type=>!learned.has(type)&&
   ((current===type&&now<until)||now>=(shown.get(type)??0));
  let type;
  if(wall&&teach('wall'))type='wall';
  else if(p.air&&!p.airJumped&&teach('jump'))type='jump';
  else if(p.airJumped&&!learned.has('wall')&&teach('approach'))type='approach';
  else if(p.air&&!p.dash&&teach('dash'))type='dash';
  else if(ready)type=ready.launch?'boost':ready.tow?'pull':ready.fixed?'ledge':'enemy';
  if(!type||!teach(type))return;
  if(current!==type||now>=until){
   if(type!=='wall'&&now<next)return;
   current=type;until=now+2.4;next=now+4;
   shown.set(type,now+14)
  }
  if(type==='wall')return [jump,'WALL KICK'];
  if(type==='approach')return [jump,'KICK OFF A WALL'];
  if(type==='jump')return [jump,'DOUBLE JUMP'];
  if(type==='dash')return [touch?'TAP DASH':'SHIFT','AIR DASH'];
  return [touch?'HOLD HOOK':'MIDDLE CLICK',
   type==='boost'?'BOOST FORWARD':type==='pull'?'PULL TO SURFACE':type==='ledge'?'GRAPPLE TO SURFACE':'GRAPPLE TO ENEMY']
 }
}

export function drawCombatHud({rect,txt},p,w,h,clock,delay,danger,ready,hint,held=false){
 const x=Math.round(w/2),y=h-14,level=Math.floor(p.heat/25);
 const color=['#ffa557','#ffac45','#ff7539','#ff4740','#ffda5c'][level];
 const name=['HEAT','HEATED','BURNING','QUICKDRAW','RIFTBURN'][level];
 const perk=['KILLS BUILD HEAT','CHAIN KILLS +20','+14% SPEED','FASTER SWAPS','RAPID FIRE'][level];
 const time=p.frenzyUntil-clock;
 rect(x-134,y-3,268,17,'#10050cef');
 txt(danger?'MOVE!':name,x-127,y,1,danger?'#ff633b':color,'left',1);
 rect(x-58,y+1,80,5,'#4e2018');
 rect(x-58,y+1,80*(time>0?time/6:p.heat/100),5,color);
 for(let i=1;i<4;i++)rect(x-58+i*20,y+1,1,5,'#10050c');
 txt(perk,x+127,y,1,'#ffe7bc','right');

 // The lock remains visible after the introductory control hint retires.
 const remaining=p.hookReady-clock,cy=Math.round(h*.51);
 const cyan='#7efaff',dark='#0b1017';
 const status=remaining>0?'HOOK '+(Math.ceil(remaining*10)/10).toFixed(1)+'S':
  p.hook?'HOOKED':held?'RELEASE':ready?.launch?'HOOK BOOST':ready?.tow?'PULL ONLY':ready?'HOOK READY':'NO TARGET';
 const locked=ready&&!held&&!p.hook&&!(remaining>0);
 const tint=remaining>0?'#ffc365':locked?(ready.launch?'#c2baff':ready.tow?'#ffe89a':cyan):'#c9c4bd';
 rect(x-39,cy+17,78,14,locked?tint:'#10050ce0');
 txt(status,x,cy+20,1,locked?dark:tint,'center',locked?1:0);
 if(remaining>0)rect(x-38,cy+29,76*Math.max(0,1-remaining/delay),2,tint);
 if(locked&&!ready.launch){
  for(const a of [-1,1])for(const b of [-1,1]){
   const u=x+a*14,v=cy+b*14;
   rect(u-(a>0?6:1),v-1,8,4,dark);rect(u-1,v-(b>0?6:1),4,8,dark);
   rect(u-(a>0?5:0),v,7,2,tint);rect(u,v-(b>0?5:0),2,7,tint)
  }
 }
 if(!hint)return;
 const [key,action,timer]=hint,accent=timer?'#ffda5c':cyan;
 const cap=key.length*7+10,width=cap+action.length*7+(timer?38:14);
 const left=x-Math.round(width/2),top=Math.round(h*.65);
 rect(left,top,width,19,'#10050cf2');
 rect(left+2,top+2,cap,15,accent);
 txt(key,left+2+cap/2,top+6,1,'#160d13','center',1);
 txt(action,left+cap+8,top+6,1,'#fff4de','left',1);
 if(timer)txt(timer,left+width-6,top+6,1,accent,'right',1)
}
