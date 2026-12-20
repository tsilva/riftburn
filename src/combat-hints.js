// Track demonstrated actions for this play session independently of hint timers.
export function combatHints(learned=new Set()){
 const shown=new Map();
 let current,until=0,next=0;
 return function hint(p,now,touch,ready,wall,finish,blastSeconds,close=false,camped=false){
  const jump=touch?'TAP UP':'SPACE',melee=touch?'TAP MELEE':'PRESS E';
  if(p.airJumped)learned.add('jump');
  if(p.dash)learned.add('dash');
  if(p.wallUsed)learned.add('wall');
  if(p.hook?.tow)learned.add('pull');
  else if(p.hook&&!p.hook.fixed)learned.add('enemy');
  if(p.slam)learned.add('blast');
  if(p.cut>0)learned.add('execute');
  const attack=finish?(!learned.has('execute')&&[melee,'EXECUTE +HP']):
   p.blast&&blastSeconds>0&&!learned.has('blast')&&[melee,'EXPLOSIVE MELEE',Math.ceil(blastSeconds)+'S',
   close?'CHAINBREAKER / IN RANGE':'CHAINBREAKER / GET CLOSE TO ENEMIES'];
  if(ready?.ledge&&!learned.has('ledge')){
   const prompt=[touch?'HOLD HOOK':'PRESS MIDDLE MOUSE BUTTON','GRAPPLE TO LEDGE'];
   return attack?{attack,prompt}:prompt
  }
  if(attack)return attack;
  if(p.hook){
   if(p.cable?.jump)learned.add('vault');
   if(p.hook.fixed&&!p.hook.tow&&p.cable?.age>=p.cable?.cast&&!learned.has('vault')&&
      (now<(shown.get('vault')??0)||!shown.has('vault'))){
    if(!shown.has('vault'))shown.set('vault',now+1.5);
    return [jump,'JUMP ON LANDING']
   }
   return
  }
  if(camped&&!learned.has('move'))return [touch?'RUN':'MOVE','LEAVE THIS SPOT FOR FULL DAMAGE'];
  // A recently shown lesson should not starve other moves on the next jump.
  const teach=type=>!learned.has(type)&&
   ((current===type&&now<until)||now>=(shown.get(type)??0));
  let type;
  if(wall&&teach('wall'))type='wall';
  else if(p.air&&!p.airJumped&&teach('jump'))type='jump';
  else if(p.airJumped&&!learned.has('wall')&&teach('approach'))type='approach';
  else if(p.air&&!p.dash&&teach('dash'))type='dash';
  else if(ready)type=ready.launch?'boost':ready.tow?'pull':ready.fixed?null:'enemy';
  if(!type||!teach(type)||type==='boost'&&shown.has(type)&&now>=until)return;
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
   type==='boost'?'BOOST FORWARD':type==='pull'?'PULL TO SURFACE':'GRAPPLE TO ENEMY']
 }
}

// Frame the 44 x 40 portrait from the bottom center up both sides.
// During Riftburn the same path drains with the six-second power window.
export function drawMeters({rect,glow},p,clock,delay,danger){
 const time=p.frenzyUntil-clock,active=time>0,heat=active?time/6:p.heat/100;
 const amount=Math.round(Math.max(0,Math.min(1,heat))*92);
 const color=active?'#fff092':heat>=.75?'#ff3e1a':heat>=.5?'#ff731d':'#ffc056';
 const pulse=.5+.5*Math.sin(clock*10);
 for(const side of [-1,1]){
  const bar=(x,y,w,h,tint)=>{if(w>0&&h>0)rect(side>0?320+x:320-x-w,y,w,h,tint)};
  bar(0,45,24,3,'#451811');bar(22,4,3,42,'#451811');bar(0,2,25,3,'#451811');
  const bottom=Math.min(24,amount),up=Math.min(44,amount-24),top=Math.min(24,amount-68);
  for(const inset of [0,1]){
   const tint=inset?(active?'#fffbe0':color):(active?'#ff5316':'#b3330b');
   bar(0,45+inset,bottom,3-2*inset,tint);
   bar(22+inset,47-up,3-2*inset,up,tint);
   bar(24-top,2+inset,top,3-2*inset,tint)
  }
  if(active){
   for(const y of [5,25,44])glow(320+side*22,y,8+pulse*5,'#ff4400aa')
  }
  if(danger)for(let i=0;i<5;i++)bar(30-i,20+i*2,2,10-i*2,pulse>.5?'#ff592c':'#bc2917')
 }
 // A steel hook above an inset spool, in the old map-number slot.
 const fraction=Math.max(0,Math.min(1,1-(p.hookReady-clock)/delay));
 const steel=fraction>=1?'#aafaff':'#8c8282';
 for(const side of [-1,1]){
  const x=378;
  for(let i=0;i<6;i++)rect(x+side*(4+i)-1,13+i,3,3,steel);
  rect(x+side*9-1,18,3,6,steel);
  rect(x+side*7-1,22,3,4,steel);
  rect(x+side*5-1,21,3,3,steel)
 }
 rect(377,10,3,17,steel);rect(376,9,5,4,steel);
 rect(375,23,7,5,'#9b431e');rect(375,24,7,2,'#ffca60');
 rect(359,32,39,7,'#090911');rect(360,33,37,5,'#36323b');
 const fill=Math.round(37*fraction);
 rect(360,33,fill,5,fraction>=1?'#25b7c8':'#d77323');
 rect(360,33,fill,2,fraction>=1?'#9dffff':'#ffd18d')
}

export function drawCombatHud({rect,txt},p,w,h,clock,ready,hint,held=false){
 const x=Math.round(w/2),cy=Math.round(h*.51),cyan='#7efaff',dark='#0b1017';
 const lock=ready&&!held&&!p.hook&&p.hookReady<=clock;
 if(lock&&ready.launch){
  for(const a of [-1,1]){
   rect(x+a*12-1,cy-2,3,5,dark);rect(x+a*12,cy-1,1,3,'#c2baff')
  }
 }else if(lock){
  const tint=ready.tow?'#ffe89a':cyan;
  for(const a of [-1,1])for(const b of [-1,1]){
   const u=x+a*14,v=cy+b*14;
   rect(u-(a>0?6:1),v-1,8,4,dark);rect(u-1,v-(b>0?6:1),4,8,dark);
   rect(u-(a>0?5:0),v,7,2,tint);rect(u,v-(b>0?5:0),2,7,tint)
  }
 }
 if(!hint)return;
 const top=Math.round(h*.65);
 drawPrompt(hint.attack||hint,top);
 if(hint.prompt)drawPrompt(hint.prompt,top+22);
 function drawPrompt([key,action,timer,title],top){
  const accent=timer?'#ffda5c':cyan;
  const cap=key.length*7+10,width=cap+action.length*7+(timer?38:14);
  const left=x-Math.round(width/2);
  if(title){
   const span=Math.max(width,title.length*7+14);
   rect(x-Math.round(span/2),top-16,span,16,'#37100af2');
   txt(title,x,top-12,1,accent,'center',1);
   rect(left,top+19,Math.ceil(width*(p.frenzyUntil-clock)/6),2,'#ff7625')
  }
  rect(left,top,width,19,'#10050cf2');
  rect(left+2,top+2,cap,15,accent);
  txt(key,left+2+cap/2,top+6,1,'#160d13','center',1);
  txt(action,left+cap+8,top+6,1,'#fff4de','left',1);
  if(timer)txt(timer,left+width-6,top+6,1,accent,'right',1)
 }
}

// Called inside the sprite's depth clip. The gold blast halo remains visible
// behind a stunned target's cyan edge. White chevrons mark the selected slash.
export function highlightEnemy(g,glow,sprite,img,x,y,w,h,time,blast,stunned,focus){
 const pulse=.5+.5*Math.sin(time*(focus?15:8));
 const tint=stunned?'#36f5ff':'#ffb518';
 const radius=Math.min(18,Math.max(4,h*.1));
 g.save();
 glow(x,y,h*(.66+.08*pulse),(blast?'#ff8b0a':tint)+'c9');
 if(blast&&stunned)glow(x,y+h*.32,h*.44,'#ffb208f5');
 g.shadowColor=tint;g.shadowBlur=radius;
 sprite(img,x,y,w,h);
 g.shadowColor=focus?'#f4ffff':tint;g.shadowBlur=radius*.33;
 sprite(img,x,y,w,h);
 g.restore();
 if(!focus)return;
 const step=Math.min(4,Math.max(2,Math.round(h/42)));
 for(const sign of [-1,1])for(let i=-3;i<=3;i++){
  const u=x+sign*(w*.27+step*(Math.abs(i)+2-pulse*2));
  g.fillStyle='#06323c';g.fillRect(u-1,y+i*step-1,step*2+2,step+2);
  g.fillStyle='#e2ffff';g.fillRect(u,y+i*step,step*2,step)
 }
}

// Fixed trajectories keep the center clear while the execution slash passes.
export function bloodSplash(g,w,h,t){
 g.save();g.globalAlpha=Math.min(.94,Math.max(0,(1-t)*2));
 for(let i=0;i<36;i++){
  const a=i*2.4,r=.24+.23*Math.sin(i*7)**2+t*(.24+.19*Math.cos(i));
  const x=Math.round(w*(.5+r*Math.cos(a))),y=Math.round(h*(.5+r*Math.sin(a)+.11*t*t));
  const size=Math.max(2,Math.round(h*(.008+i%5*.004)));
  g.fillStyle=i%3?'#8a0012':'#cf1019';
  g.fillRect(x,y,size,size);
  g.fillRect(x+1,y+1,size*.55,size*(1.1+t*2));
  g.fillStyle='#fe4633';g.fillRect(x+1,y+1,size*.6,2)
 }
 g.restore()
}
