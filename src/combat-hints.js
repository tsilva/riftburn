import {drawControlPrompt} from './control-prompt.js';

// Each move takes one or more alternative inputs.
const keyboard={
 jump:[{key:'SPACE'}],melee:[{key:'E'}],dash:[{key:'SHIFT'}],
 hook:[{key:'R'},{icon:'middle'}]
};
const touchscreen={
 jump:[{icon:'jump'}],melee:[{key:'MELEE'}],dash:[{key:'DASH'}],
 hook:[{key:'HOOK'}]
};

// Track demonstrated actions for this play session independently of hint timers.
export function combatHints(learned=new Set()){
 const shown=new Map();
 let current,until=0,next=0;
 return function hint(p,now,touch,ready,wall,finish,meleeReady,close=false){
  const {jump,melee,dash,hook}=touch?touchscreen:keyboard;
  if(p.airJumped)learned.add('jump');
  if(p.dash)learned.add('dash');
  if(p.wallUsed)learned.add('wall');
  if(p.hook)learned.add('grapple');
  if(p.slam)learned.add('blast');
  if(p.cut>0)learned.add('execute');
  // This is a timed opportunity, so keep signaling it after the first kill.
  const attack=finish?[melee,'GLORY KILL']:
   p.blast&&meleeReady&&!learned.has('blast')&&[melee,'GROUND POUND',
   close?'CHAINBREAKER / IN RANGE':'CHAINBREAKER / GET CLOSER'];
  if(ready&&(!ready.fixed||ready.ledge||ready.tow)&&!learned.has('grapple')){
   const prompt=[hook,'GRAPPLE'];
   return attack?{attack,prompt}:prompt
  }
  if(attack)return attack;
  if(p.hook)return;
  // A recently shown lesson should not starve other moves on the next jump.
  const teach=type=>!learned.has(type)&&
   ((current===type&&now<until)||now>=(shown.get(type)??0));
  let type;
  if(wall&&teach('wall'))type='wall';
  else if(p.air&&!p.airJumped&&teach('jump'))type='jump';
  else if(p.airJumped&&!learned.has('wall')&&teach('approach'))type='approach';
  else if(p.air&&!p.dash&&teach('dash'))type='dash';
  if(!type)return;
  if(current!==type||now>=until){
   if(type!=='wall'&&now<next)return;
   current=type;until=now+2.4;next=now+4;
   shown.set(type,now+14)
  }
  if(type==='wall')return [jump,'WALL KICK'];
  if(type==='approach')return [jump,'KICK OFF A WALL'];
  if(type==='jump')return [jump,'DOUBLE JUMP'];
  return [dash,'AIR DASH']
 }
}

// Heat travels from the bottom center of the portrait to the top.
// Keep the bronze bevel visible on an empty meter.
export function drawMeters({rect,glow},p,clock,delay,danger,showHeat){
 const active=p.blast,heat=p.heat/100;
 const amount=Math.round(Math.max(0,Math.min(1,heat))*304);
 const color=active?'#fff092':heat>=.75?'#ff3e1a':heat>=.5?'#ff731d':'#ffc056';
 const pulse=.5+.5*Math.sin(clock*10);
 if(showHeat)for(const side of [-1,1]){
  const bar=(x,y,w,h,tint)=>{if(w>0&&h>0)rect(side>0?1056+x:1056-x-w,y,w,h,tint)};
  const bottom=Math.min(80,amount),up=Math.min(144,amount-80),top=Math.min(80,amount-224);
  for(const inset of [0,2]){
   const tint=inset?(active?'#fffbe0':color):(active?'#ff5316':'#b3330b');
   bar(0,172+inset,bottom,6-2*inset,tint);
   bar(78+inset,176-up,6-2*inset,up,tint);
   bar(80-top,28+inset,top,6-2*inset,tint)
  }
  if(active)for(const y of [34,103,172])glow(1056+side*78,y,26+pulse*16,'#ff4400aa');
  if(danger)for(let i=0;i<5;i++)bar(101-i*3,88+i*3,5,30-i*6,pulse>.5?'#ff592c':'#bc2917')
 }
 // Four amber cells leave open space above and below inside the recess.
 const fraction=Math.max(0,Math.min(1,1-((p.hookReady??0)-clock)/delay));
 for(let i=0;i<4;i++){
  const x=1704+35*i,fill=Math.round(30*Math.max(0,Math.min(1,4*fraction-i)));
  rect(x,166,30,20,'#36323b');
  rect(x,166,fill,20,fraction>=1?'#f9a526':'#d77323');
  rect(x,166,fill,4,fraction>=1?'#fff5cc':'#ffd18d');
  rect(x,183,fill,3,'#9b480c')
 }
}

export function drawCombatHud({rect,txt},p,w,h,clock,ready,hint){
 const x=Math.round(w/2),cy=Math.round(h*.51),dark='#0b1017';
 const lock=ready&&!p.hook&&p.hookReady<=clock;
 if(lock){
  // Mirror pixel bounds about the dot. Keep the two legs disjoint so
  // translucent corners don't get brighter where the strokes meet.
  function brackets(radius,length,stroke,color){
   for(const a of [-1,1])for(const b of [-1,1]){
    const u=x+a*radius,v=cy+b*radius;
    rect(a<0?u:u-length+1,b<0?v:v-stroke+1,length,stroke,color);
    rect(a<0?u:u-stroke+1,b<0?v+stroke:v-length+1,stroke,length-stroke,color)
   }
  }
  if(ready.tow){
   brackets(16,9,4,dark);brackets(15,7,2,'#ffe89a')
  }else{
   brackets(15,8,3,'#0b101766');brackets(14,6,1,'#7efaff99')
  }
 }
 if(!hint)return;
 const top=Math.round(h*.65);
 drawControlPrompt({rect,txt},x,top,hint.attack||hint);
 if(hint.prompt)drawControlPrompt({rect,txt},x,top+22,hint.prompt)
}

// Sync the body and rim at two pulses per second, even when focus changes.
export function highlightEnemy(g,glow,sprite,img,x,y,w,h,time,blast,stunned,focus){
 const pulse=.5+.5*Math.sin(time*(stunned?4*Math.PI:8));
 const tint=stunned?'#ff590b':'#ffb518';
 const radius=Math.min(18,Math.max(4,h*.1))*(stunned?.65+.7*pulse:1);
 g.save();
 if(stunned)g.globalAlpha=.55+.45*pulse;
 glow(x,y,h*(.66+.08*pulse),(stunned?tint:'#ff8b0a')+'c9');
 if(blast&&stunned)glow(x,y+h*.32,h*.44,'#ffb208f5');
 g.shadowColor=tint;g.shadowBlur=radius;
 sprite(img,x,y,w,h);
 g.shadowColor=stunned?'#ff9b27':tint;g.shadowBlur=radius*.33;
 sprite(img,x,y,w,h);
 g.restore();
 if(focus){
  // Tighten four white corners around the selected enemy.
  const step=Math.min(4,Math.max(2,Math.round(h/42)));
  for(const u of [-1,1])for(const v of [-1,1]){
   const left=Math.round(x+u*(w*.32+step*(2-pulse*2)));
   const top=Math.round(y+v*(h*.34+step*(2-pulse*2)));
   for(const pad of [1,0]){
    g.fillStyle=pad?'#3b1006':'#fff7e2';
    g.fillRect(left-(u>0?4*step:0)-pad,top-pad,5*step+2*pad,step+2*pad);
    g.fillRect(left-pad,top-(v>0?4*step:0)-pad,step+2*pad,5*step+2*pad)
   }
  }
 }
 return stunned?'sepia(100%) saturate(550%) hue-rotate(-24deg) brightness('+Math.round(115+90*pulse)+'%)':
  'brightness(123%) saturate(135%)'
}

// Fixed trajectories keep the center clear at the moment of impact.
export function bloodSplash(g,w,h,t,ink){
 const pixel=Math.max(2,Math.round(h/96));
 g.save();g.globalAlpha=Math.min(.94,Math.max(0,(1-t)*2));
 for(let i=0;i<36;i++){
  const a=i*2.4,r=.24+.23*Math.sin(i*7)**2+t*(.24+.19*Math.cos(i));
  const dx=Math.cos(a),dy=Math.sin(a);
  const x=Math.round(w*(.5+r*dx)/pixel)*pixel,y=Math.round(h*(.5+r*dy+.11*t*t)/pixel)*pixel;
  const size=1+i%3,run=size+Math.round(t*t*size*(i%4+3));
  // Chunky splats, detached flecks and one-cell drips share the spray grid.
  g.fillStyle=ink.rim;
  g.fillRect(x,y+pixel,size*pixel,size*pixel);
  g.fillRect(x,y,pixel,run*pixel);
  g.fillStyle=i%3?ink.dark:ink.body;
  g.fillRect(x,y,size*pixel,size*pixel);
  for(const j of [1,2,4,7]){
   g.fillRect(x-Math.round(j*dx)*pixel,y-Math.round(j*dy)*pixel,pixel,pixel)
  }
  if(size>1){
   g.fillStyle=ink.glint;g.fillRect(x,y,pixel,pixel)
  }
 }
 g.restore()
}

export function drawAttackChevron(g,poly,w,h,angle,kind,remaining){
 const clamp=x=>Math.max(0,Math.min(1,x));
 const heavy=kind==='heavy',close=kind==='close';
 // Rear chevrons tuck above the action prompt at 65% of view height.
 const rear=clamp((-Math.cos(angle)-.32)/.34),size=h/310;
 const reach=(54+12*clamp(remaining/.4))*(1-rear)+rear*(heavy?28:34);
 g.save();g.translate(w/2,h*.51);g.rotate(angle);g.scale(size,size);
 g.translate(0,-reach);
 for(let i=0;i<(heavy?2:1);i++){
  const span=close?8:11;
  poly('#180d08',-span,3,0,-6,span,3,span,8,0,1,-span,8);
  poly(heavy?'#ff842f':'#ffdc52',1-span,3,0,-4,span-1,3,span-1,6,0,-1,1-span,6);
  poly('#fff7cd',-3,-1,0,-4,3,-1,0,-2);
  g.translate(0,-7)
 }
 g.restore();
}
