import {drawControlPrompt} from './control-prompt.js';

// Each move takes one or more alternative inputs.
const keyboard={
 jump:[{key:'SPACE'}],melee:[{key:'E'}],dash:[{key:'SHIFT'}],move:[{key:'WASD'}],
 hook:[{key:'R'},{icon:'middle'}]
};
const touchscreen={
 jump:[{icon:'jump'}],melee:[{key:'MELEE'}],dash:[{key:'DASH'}],move:[{key:'STICK'}],
 hook:[{key:'HOOK'}]
};

// Track demonstrated actions for this play session independently of hint timers.
export function combatHints(learned=new Set()){
 const shown=new Map();
 let current,until=0,next=0;
 return function hint(p,now,touch,ready,wall,finish,meleeReady,close=false,camped=false){
  const {jump,melee,dash,move,hook}=touch?touchscreen:keyboard;
  if(p.airJumped)learned.add('jump');
  if(p.dash)learned.add('dash');
  if(p.wallUsed)learned.add('wall');
  if(p.hook?.tow)learned.add('pull');
  else if(p.hook&&!p.hook.fixed)learned.add('enemy');
  if(p.slam)learned.add('blast');
  if(p.cut>0)learned.add('execute');
  // This is a timed opportunity, so keep signaling it after the first kill.
  const attack=finish?[melee,'GLORY KILL']:
   p.blast&&meleeReady&&!learned.has('blast')&&[melee,'GROUND POUND',
   close?'CHAINBREAKER / IN RANGE':'CHAINBREAKER / GET CLOSER'];
  if(ready?.ledge&&!learned.has('ledge')){
   const prompt=[hook,'GRAPPLE TO LEDGE'];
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
  if(camped&&!learned.has('move'))return [move,'MOVE / TARGETED'];
  // A recently shown lesson should not starve other moves on the next jump.
  const teach=type=>!learned.has(type)&&
   ((current===type&&now<until)||now>=(shown.get(type)??0));
  let type;
  if(wall&&teach('wall'))type='wall';
  else if(p.air&&!p.airJumped&&teach('jump'))type='jump';
  else if(p.airJumped&&!learned.has('wall')&&teach('approach'))type='approach';
  else if(p.air&&!p.dash&&teach('dash'))type='dash';
  else if(ready)type=ready.tow?'pull':ready.fixed?null:'enemy';
  if(!type||!teach(type))return;
  if(current!==type||now>=until){
   if(type!=='wall'&&now<next)return;
   current=type;until=now+2.4;next=now+4;
   shown.set(type,now+14)
  }
  if(type==='wall')return [jump,'WALL KICK'];
  if(type==='approach')return [jump,'KICK OFF A WALL'];
  if(type==='jump')return [jump,'DOUBLE JUMP'];
  if(type==='dash')return [dash,'AIR DASH'];
  return [hook,
   type==='pull'?'PULL TO SURFACE':'GRAPPLE TO ENEMY']
 }
}

// Frame the 44 x 40 portrait from the bottom center up both sides.
export function drawMeters({rect,glow},p,clock,delay,danger,showHeat=true){
 const active=p.blast,heat=p.heat/100;
 const amount=Math.round(Math.max(0,Math.min(1,heat))*92);
 const color=active?'#fff092':heat>=.75?'#ff3e1a':heat>=.5?'#ff731d':'#ffc056';
 const pulse=.5+.5*Math.sin(clock*10);
 if(showHeat)for(const side of [-1,1]){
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
 // Inset charge gauge below the grapnel.
 const fraction=Math.max(0,Math.min(1,1-((p.hookReady??0)-clock)/delay));
 rect(358,31,41,9,'#694438');rect(359,32,39,7,'#090911');rect(360,33,37,5,'#36323b');
 const fill=Math.round(37*fraction);
 rect(360,33,fill,5,fraction>=1?'#25b7c8':'#d77323');
 rect(360,33,fill,2,fraction>=1?'#9dffff':'#ffd18d')
 for(const x of [369,378,387])rect(x,33,1,5,'#100d19a8')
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
export function bloodSplash(g,w,h,t){
 const pixel=Math.max(2,Math.round(h/96));
 g.save();g.globalAlpha=Math.min(.94,Math.max(0,(1-t)*2));
 for(let i=0;i<36;i++){
  const a=i*2.4,r=.24+.23*Math.sin(i*7)**2+t*(.24+.19*Math.cos(i));
  const dx=Math.cos(a),dy=Math.sin(a);
  const x=Math.round(w*(.5+r*dx)/pixel)*pixel,y=Math.round(h*(.5+r*dy+.11*t*t)/pixel)*pixel;
  const size=1+i%3,run=size+Math.round(t*t*size*(i%4+3));
  // Chunky splats, detached flecks and one-cell drips share the spray grid.
  g.fillStyle='#590016';
  g.fillRect(x,y+pixel,size*pixel,size*pixel);
  g.fillRect(x,y,pixel,run*pixel);
  g.fillStyle=i%3?'#930011':'#d5131c';
  g.fillRect(x,y,size*pixel,size*pixel);
  for(const j of [1,2,4,7]){
   g.fillRect(x-Math.round(j*dx)*pixel,y-Math.round(j*dy)*pixel,pixel,pixel)
  }
  if(size>1){
   g.fillStyle='#fe4633';g.fillRect(x,y,pixel,pixel)
  }
 }
 g.restore()
}
