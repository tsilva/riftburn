import {drawExecution} from './execution-view.js';
export {model,modelAspect} from './models.js';
export {mapSprites} from './map-art.js';
export {createPilotMotion} from './pilot-motion.js';
export {pickupFrames,equipArt,collectibleArt} from './armory.js';
import {equipment,pumpTravel} from './armory.js';
import {createAirMotion,airPose,airEffects} from './air-motion.js';
import {motionRise,motionRamp,poseTime,createPowerMotion} from './power-motion.js';
import {ammoHands,createSupplyMotion} from './supply-motion.js';
const shotDuration=[.5,.32,.74,.66,.5,.32,.46];

// The arena supplies the same countdown as solo physics. Negative values
// carry recovery motion after the flash has ended.
function shotAge(gun,burst){
 return Math.max(0,(gun===5 ? .06 : .095)-burst)
}
export function firingFrame(gun,burst){
 const age=shotAge(gun,burst);
 return age>=shotDuration[gun]?-1:Math.floor(16*age/shotDuration[gun])
}

// The free hand fills its sprite. On held weapons only the wrist is clear
// of the barrel, so fade the tint in below the grip.
export function tintArmor(pixels,palette,width,height,reloadPose=-1){
 const shades=palette.slice(0,3).map(hex=>Number.parseInt(hex.slice(1),16));
 const freeHand=reloadPose>=0;
 const start=freeHand?0:Math.floor(height*.63);
 for(let y=start;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  if(!pixels[i+3])continue;
  // The core's steel ring and the rocket's red fins share glove colors.
  // Follow their edges in motionRegions pixels, leaving the thumb exposed.
  if(reloadPose===3&&x>112&&(y<98||x>169||y>131))continue;
  if(reloadPose===4&&y<166&&x+y*.65>164&&(x+y*.65<222||y>110))continue;
  const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
  // Burgundy leather stays in the lower left, away from red shells and rockets.
  if(freeHand&&y>height*.6&&x<width*.6&&r>g+18&&r>b+14&&b>=g-14){
   for(let j=0;j<3;j++)pixels[i+j]=((shades[0]>>(16-8*j))&255)*r/128;
   continue
  }
  if(Math.max(r,g,b)-Math.min(r,g,b)>36||r<24||r>196)continue;
  const shade=shades[r<56?2:r>120?1:0];
  const mix=freeHand?.56:.56*Math.min(1,((y+1)/height-.63)/.18);
  for(let j=0;j<3;j++)pixels[i+j]+=(((shade>>(16-8*j))&255)-pixels[i+j])*mix
 }
}

// Gun centerlines run vertically from the wrist to the top of each sprite.
// The melee tools retain their off-axis swing pivots.
const reach=[124,102,127,123,116,102];
const viewScale=1.32;
// Scale the held art around the wrists, independently of camera motion.
// The pistols straddle the portrait and meet the lower side panels.
const heldScale=1.1,gripScale=.72*heldScale;
const gripY=-11,dualGripY=10;
const dualHeight=94,dualSpread=21*heldScale,muzzleInset=.035;
// Progress comes from the local walk counter (2.5 units per meter), which
// pauses in the air. Blend the arm movement separately so it settles on stops.
function createStride(){
 let previous=0,time=0,phase=0,amp=0,run=0;
 return function advance(motion){
  const {walk=0,speed=0,now=0}=motion??{};
  const dt=Math.max(0,now-time);
  if(!walk||walk<previous||dt>.25)phase=amp=run=0;
  const pace=Math.max(0,Math.min(1,(speed-4.65)/(6.6-4.65)));
  if(walk>previous&&speed>0){
   // One stride per second walking, one and a half sprinting. Cap the
   // animation rate on lifts and speed boosts without changing travel.
   const distance=(walk-previous)/2.5;
   phase=(phase+2*Math.PI*distance*(1+.5*pace)/Math.max(4.65,speed))%(2*Math.PI)
  }
  const blend=1-Math.exp(-dt*12);
  amp+=(Math.min(1,speed/4.65)-amp)*blend;
  run+=(pace-run)*blend;
  previous=walk;time=now;
  // Sixteen holds per stride. Quantize the blend as well so the
  // weapon stays still between footfalls at high refresh rates.
  return {phase:poseTime(phase/(2*Math.PI),16)*2*Math.PI,
   amp:Math.round(amp*16)/16,run:Math.round(run*16)/16}
 }
}
// Indexed by weapon ID. The heavier barrels trail each reversal, and
// the two wrists move in opposite phases on each footfall.
const weaponWeight=[.8,.26,1,1,.58,.29,.78];
function carryPose(gun,side,{phase,amp,run},strength){
 const heft=weaponWeight[gun],dual=gun===5,blade=gun===6;
 const p=phase-.22*heft,impact=.5+.4*Math.cos(2*p-.4)+.1*Math.cos(4*p-.8);
 const swing=Math.sin(p-.09)+.055*Math.sin(3*p);
 const carry=amp*(1-.22*heft);
 const hand=dual?side*Math.cos(p-.34):0;
 const sway=carry*(13+run*13)*swing;
 const dx=dual?sway*.54+side*run*4:sway+(blade?run*7:0);
 const dy=amp*((9+9*run)*impact-3.5+run*(6+3*heft)+hand*(6+6*run));
 const roll=carry*((.053+run*.061)*Math.sin(p-.56)+.012*Math.sin(2*p))+(blade?run*.09:0);
 // Convert from screen units into the mirrored, scaled hand coordinates.
 return {x:side*strength*dx/viewScale,y:strength*dy/viewScale,roll:side*strength*roll,
  depth:1+strength*carry*(.012+.014*run)*(-Math.cos(2*p-.83)-1.9*hand)}
}
// Leave space for recoil before the loading hand enters the frame.
const reloadStart=[.58,.36,.91,.72,.56,.34];
// Start on the first rendered frame, after map loading. Once interrupted,
// never resume this draw on a later snapshot or when Shake is re-enabled.
function createArrivalMotion(){
 let seen,start;
 return (player,gun,motion,swap)=>{
  const event=player.arrival;
  if(event!==seen){seen=event;start=motion?.now}
  if(!event||start==null)return null;
  if(!motion||motion.now-start>=.5||player.dead||player.air||player.flinch||
     player.burst>0||player.charge>0||player.mag?.[gun]===0||swap||gun!==event.gun){
   start=null;return null
  }
  return {age:poseTime(motion.now-start,25),respawn:event.respawn}
 }
}
function arrivalPose(gun,side,{age,respawn}){
 const blade=gun===6,dual=gun===5,pistol=gun===1,heavy=weaponWeight[gun];
 const t=age-(dual&&side<0?(respawn?.029:.046):0);
 const up=(respawn?.119:.183)+heavy*(respawn?.048:.065);
 const ready=up+(respawn?.091:.109),finish=ready+(respawn?.10:.135);
 const low=1-motionRise(t,0,up),align=1-motionRise(t,up*.46,ready);
 const lift=motionRamp(t,.42*up,up,up,ready),rock=motionRamp(t,up,ready,ready,finish);
 const y=(blade?219:dual?146:163)*low-((respawn?10:6)+2*heavy)*lift+3.4*rock;
 const twist=respawn?-1:1;
 // Center the starting pistol before its 280 ms cooldown expires.
 const seat=pistol?1-motionRise(t,.18,.276):1;
 const x=dual?side*((respawn?48:83)*align-4*rock):
  blade?(respawn?67:89)*align-13*lift+3*rock:
  ((respawn?-42:pistol?84:60)*align-4*twist*rock)*seat;
 const roll=dual?side*((respawn?-.46:.36)*align+(respawn?.16:-.12)*lift-.05*rock):
  blade?twist*(-.91*align+.22*lift-.052*rock):
  twist*((pistol?-.61:-.43)*align+.126*lift-.036*rock)*seat;
 return {x:x/viewScale,y:y/viewScale,roll,depth:1-(respawn?.27:.16)*low+.046*lift-.016*rock,
  hand:motionRamp(age,-.006,respawn?.094:.133,up+.006,up+(respawn?.12:.164)),
  lock:motionRamp(age,.05,.05+.69*up,up+.005,up+.105),idle:motionRise(t,ready,finish)}
}
function arrivalEffects(g,{age,respawn},{w,h},front){
 const scale=h/310,ink=respawn?'#5de9ff':'#ff9f31';
 g.save();g.globalCompositeOperation='lighter';
 const flash=1-motionRise(age,0,respawn?.26:.2);
 if(!front&&flash){
  const glow=g.createLinearGradient(0,0,0,h),color=respawn?'#38b3ff':'#f59d33';
  glow.addColorStop(0,color+'0f');glow.addColorStop(.55,color+'1e');glow.addColorStop(1,color+'66');
  g.globalAlpha=flash;g.fillStyle=glow;g.fillRect(0,0,w,g.canvas?.height??h)
 }
 // Deterministic sparks on both sides of the gauntlet, independent of combat RNG.
 for(let i=front?1:0;i<(respawn?36:20);i+=2){
  const t=(age-i*17%19*.006)/(.22+.15*(i*113%29)/29);
  if(t<=0||t>=1)continue;
  const side=i%4<2?-1:1;
  const x=w/2+scale*side*(34+i*47%229+(respawn?-30:18)*t);
  const y=h-scale*((respawn?92:54)*(1+.63*Math.sin(i*8))*t+22*t*(1-t)+i*53%27);
  const a=Math.sin(Math.PI*t)*.95,len=scale*(2+Math.floor(5*(1-t)));
  g.globalAlpha=a*.5;g.fillStyle=ink;g.fillRect(x-scale,y,scale*3,len);
  g.globalAlpha=a;g.fillStyle='#fffcdb';g.fillRect(x,y,scale,len*.6)
 }
 g.restore()
}
// One four-second breath on the local view clock. The wrists follow the
// shoulders with a short delay, then settle during the longer exhale.
function breathLift(time){
 const t=(time%4+4)%4;
 return t<1.58?2*motionRise(t,0,1.58)-1:1-2*motionRise(t,1.58,4)
}
function applyBreathing(carry,gun,side,now,gain,aim){
 const heft=weaponWeight[gun],dual=gun===5,blade=gun===6;
 const t=poseTime(now,16)-.095*heft-(dual&&side<0?.125:0);
 const phase=t*Math.PI/2,trail=breathLift(t-.19);
 const drift=.8*Math.sin(phase-.65)+.2*Math.sin(2*phase-.28);
 const dy=(-(4.25-1.6*heft)*breathLift(t)-(dual?side*.47*drift:0))*gain/viewScale;
 const depth=(.0045-.0018*heft)*trail*gain/(blade?1:gripScale);
 carry.y+=dy;
 carry.depth+=depth;
 if(blade){
  carry.x+=(1.7*drift-1.05*trail)*gain/viewScale;
  carry.roll+=(.019*trail-.010*drift)*gain;
  return
 }
 // Keep the elbows tucked as both pistols rise. The renderer mirrors the
 // left grip, so both hands use a positive distance from the center.
 if(dual){
  const length=dualHeight*gripScale*(1-muzzleInset);
  const tuck=.68*(dy-depth*length)*dualSpread/(dualGripY-length-aim);
  carry.sight=tuck+(.16*trail+side*.19*drift)*gain/viewScale
 }else carry.sight=(.50-.24*heft)*drift*gain/viewScale
}
function weaponSparks(g,x,y,age,count,speed,color,highlight='#fff4bc',opacity=1){
 // Fixed trajectories keep rendering independent of the simulation's RNG.
 g.save();g.globalAlpha=opacity*Math.max(0,Math.min(1,1.5-age*.17));
 for(let i=0;i<count;i++){
  const a=i*2.399+.35,t=age+.44;
  const dx=Math.cos(a)*speed*(.64+.32*Math.sin(11*i));
  const dy=(Math.sin(a)-.36)*speed*(.58+.33*Math.cos(7*i));
  const px=x+t*dx,py=y+t*dy+.54*t*t;
  g.strokeStyle=i%4?color:highlight;g.lineWidth=1.3;
  g.beginPath();g.moveTo(px,py);g.lineTo(px-.56*dx,py-.56*(dy+1.08*t));g.stroke()
 }
 g.restore()
}
function fireEffect(g,gun,age,color,distance,glow){
 const scatter=gun===0;
 // Only hitscan weapons need a drawn trail. Rockets and rail bolts
 // already travel from this muzzle in the world renderer.
 if(age<4&&(scatter||gun===1||gun===5)){
  g.save();g.globalAlpha=1-age*.25;
  const travel=distance*Math.min(1,(age+1)*(scatter?.33:.58));
  if(scatter){
   for(let i=0;i<10;i++){
    const a=2.399*i,r=6+i*1.65;
    g.fillStyle=i%2?color:'#fffbe9';
    g.fillRect(Math.cos(a)*r,Math.sin(a)*r-travel,2,7)
   }
  }else{
   g.fillStyle=color;g.fillRect(-1.5,-travel,3,travel);
   g.fillStyle='#fffbe9';g.fillRect(-.5,-travel,1,travel)
  }
  g.restore()
 }
 if(gun===4){
  for(let i=0;i<3;i++){
   const t=age-i*1.4;
   if(t<0)break;
   const r=8+16*t;
   g.strokeStyle=color;g.lineWidth=2;g.globalAlpha=1-t*.1;
   g.beginPath();g.ellipse(0,0,r,r*.85,0,0,Math.PI*2);g.stroke()
  }
  g.globalAlpha=1
 }
 if(age<3){
  const r=[51,32,48,34,31,28][gun]*[1,.82,.39][Math.floor(age)];
  glow(0,0,r*2,color+'b0');
  g.beginPath();
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12+age*.3,d=r*(i%2?.19:.74+.26*Math.cos(i*7.9+gun));
   g.lineTo(d*Math.cos(a),d*Math.sin(a))
  }
  g.fillStyle=color;g.fill();
  g.fillStyle='#fffee4';g.beginPath();g.arc(0,0,r*.26,0,Math.PI*2);g.fill()
 }
 weaponSparks(g,0,0,age,scatter?22:11,scatter?13:8,color)
}
function eject(g,gun,age){
 const shell=gun===0;
 for(let j=0;j<(shell?2:1);j++){
  const t=age-(shell?5:1)-j*.6;
  if(t<0||t>12)continue;
  g.save();g.translate((gun===5?64:16)+t*(10+j*3),-68-t*(15-j*3)+1.62*t*t);
  g.rotate(.77*t);
  if(!shell)g.scale(.67,.67);
  g.fillStyle='#1b1017';g.fillRect(-1,-4,16,8);
  g.fillStyle=gun===1?'#53bdf9':shell?'#bb301b':'#cb7d28';g.fillRect(0,-3,13,6);
  g.fillStyle='#ffdc92';g.fillRect(0,-2,13,1);g.fillRect(0,-3,3,6);g.restore()
 }
}
// Strike, counter-swing and settle. The wrist follows the arm by 16 ms.
function impactPose(gun,side,{angle,age,power},strength,brace,fatal){
 age=poseTime(age,20);
 const right=power?Math.sin(angle):0,front=power?Math.cos(angle):0,dual=gun===5,blade=gun===6;
 const heft=weaponWeight[gun],near=side*right,lateral=Math.abs(right);
 const time=age-(dual?(fatal?.016:.012)*(1-near):0);
 const peak=.055+.023*heft,back=.174+.043*heft;
 function strike(t){
  if(t<=0)return 0;
  if(t<peak)return Math.sin(Math.PI*.5*t/peak);
  if(fatal)return 1-.34*motionRise(t,peak,peak+.17);
  if(t<back)return 1-1.21*motionRise(t,peak,back);
  return -.21*(1-motionRise(t,back,.406))
 }
 const amp=strength*power*(1.09-.18*heft);
 const hit=strike(time)*amp,tilt=strike(time-.016)*amp;
 const x=-(blade?33:dual?32:38)*right*hit+(dual?side*7:blade?9:0)*front*hit;
 const y=(lateral*(dual?15+near*12:14)+Math.max(0,front)*41+Math.min(0,front)*(blade?5:dual?17:20))*hit;
 const roll=(-right*(dual?.245:blade?.25:.30)+(dual?side*.09:blade?-.14:.045)*front)*tilt;
 const depth=1+(.106*front+(dual?.035*near:.012*lateral))*hit;
 if(fatal){
  // Carry the initial blow into a pivot around the wrist. The near pistol
  // drops first on a side hit, with independent delays on axial hits.
  const forward=Math.max(0,front),backward=Math.max(0,-front);
  const trail=dual?.0375*(1-near)+.048*side*(1-lateral):0;
  const loose=.158+.07*heft+.04*backward+trail;
  const sweep=motionRise(time,.05,.36+.1*heft),turn=motionRise(time,.09,.48+.08*heft);
  const gravity=Math.max(0,time-loose)**2*(1000+470*heft);
  const dx=sweep*(-right*(blade?76:dual?70:89)+side*(dual?49:12)*Math.abs(front))+
   turn*side*(dual?25:blade?7:13);
  const dy=gravity+sweep*(18*forward-27*backward-13*lateral)+turn*8;
  const twist=turn*(-right*(blade?.64:dual?.66:.93)+(dual?side*.68:blade?-.63:.73)*forward+
   (dual?side*.43:blade?.46:-.46)*backward)+(dual?side*.32:0)*sweep;
  return {x:(x+dx)/viewScale,y:(y+dy)/viewScale,roll:roll+twist,
   depth:depth+(.13*forward-.145*backward-.025*lateral)*sweep-.072*turn,
   hit,right,front,age,sweep,turn,brace:dual?0:motionRise(age,.012,.114),
   slip:motionRise(age,.145+.05*heft,.29+.05*heft)}
 }
 return {x:x/viewScale,y:y/viewScale,roll,depth,hit,right,front,
  brace:dual?0:brace*motionRamp(age,.012,.114,.15,.355)*Math.min(1,power)}
}
// Follow the overhead stroke into the floor, then split the fire out to both
// sides. All distances are in weapon space, independent of camera shake.
function slamFire(g,frame,glow,slamFlame){
 const strike=motionRise(frame,0,3),fade=1-motionRise(frame,5,10);
 const x=104-164*strike,y=-48-114*(1-strike);
 g.save();
 g.imageSmoothingEnabled=false;
 g.globalAlpha=fade;
 glow(x,y,104,'#145affcb');
 // Let the blade trail burn away quickly once the wave takes over.
 if(frame<5){
  g.globalAlpha=1-motionRise(frame,3,5);
  // Anchor the tongues on the same quadratic path as the cutting edge.
  for(let i=0;i<11;i++){
   const t=(i+.5)/11,u=1-t;
   const h=(18+18*strike+9*Math.sin(i*4+frame*3))*u;
   g.save();
   g.translate(x+(143-x)*t*t,y*u*u-332*u*t-245*t*t);
   g.rotate(-.8+.6*t);
   g.drawImage(slamFlame(frame*.08,i),-h*.39,-h*.92,h*.78,h);
   g.restore()
  }
  for(const [width,color] of [[35,'#3326ff66'],[19,'#155fffcc'],[10,'#22cfff'],[4,'#eaffff']]){
   g.fillStyle=color;
   g.beginPath();
   g.moveTo(143,-245);
   g.quadraticCurveTo(x-width,-166-width*.42,x,y);
   g.quadraticCurveTo(x+width,-166+width*.42,143,-245);
   g.fill()
  }
 }
 if(frame>=3){
  const age=frame-3,r=36+age*(47-3*age),center=x+age*8;
  g.globalAlpha=fade;
  for(const [width,color] of [[16,'#292aff77'],[8,'#087aff'],[4,'#40dfff'],[1.5,'#eeffff']]){
   g.strokeStyle=color;g.lineWidth=width*fade;
   g.beginPath();g.ellipse(center,y,r,r*.18,0,0,2*Math.PI);g.stroke()
  }
  // Draw the far bank first. The near bank stays low so the center
  // opens up as the flames roll out along the rim.
  for(const bank of [-1,1])for(let i=0;i<16;i++){
   const a=(i+.5)*Math.PI/16,dx=Math.cos(a),dy=bank*Math.sin(a);
   const index=bank<0?i:i+16;
   const h=(46+16*Math.sin(index*7+age*1.3)+10*Math.cos(index*4))*
    (1-.32*dy)*(.65+.35*Math.abs(dx))*fade;
   const w=Math.min(r*.48,22+h*.34);
   g.save();
   g.translate(center+r*dx,y+r*.18*dy);
   g.rotate(dx*(.26+age*.058));
   g.drawImage(slamFlame(age*.04,index),-w/2,-h*.92,w,h);
   g.restore()
  }
  weaponSparks(g,x,y,age,52,29,'#4fcfff','#eaffff',fade)
 }
 g.restore()
}
function drawCut(g,cuts,frame,paint,glow,carry,player,slamFlame){
 // Follow the jump's actual vertical speed. Only a confirmed landing
 // advances the fire ring past frame three, even under a low ceiling.
 if(player?.pound){
  if(!player.air)frame=2.9; // Predicted landing, waiting for the arena.
  else frame=player.vz>=0?Math.round(player.vz)*.12:Math.min(2.9,1+(-Math.round(player.vz)-11)*.5)
 }else if(player?.slam&&frame>=0){
  frame=frame<9?3+frame*.8:-1
 }
 if((player?.pound||player?.slam)&&frame>=0){
  // Drive the raised chain down the center, then recoil into the usual grip.
  const drop=motionRise(frame,0,3),bounce=motionRise(frame,3,9);
  const hand=paint(cuts[frame<2?1:frame<7?3:4]);
  const w=(frame<2?162:frame<7?248:142)*carry.depth*heldScale,h=w*hand.height/hand.width;
  const lift=player.pound?motionRise(10-Math.round(player.vz),0,9)*(1-drop):0;
  const x=86-66*drop+32*bounce,y=12+68*drop-62*bounce-44*lift;
  // The blade and gauntlet occlude the trail, shockwave and sparks.
  if(frame<10)slamFire(g,frame,glow,slamFlame);
  g.save();g.translate(x,y);
  g.rotate(.8-.69*drop+.07*bounce);
  g.drawImage(hand,-w*.64,-h,w,h);g.restore();
  return {x,y:y-h*.78}
 }
 const pose=[1,1,1,2,2,2,3,3,3,3,4,4,4,4,0,0][frame]??0;
 const hand=paint(cuts[pose]),w=[92,137,176,224,129][pose]*carry.depth*heldScale,h=w*hand.height/hand.width;
 const angle=carry.roll*1.38+([.08,.16,.22,.32,.25,.19,.15,.12,.08,.04,.18,.13,.09,.04,0,0][frame]??0);
 const x=[66,103+4*frame,6-18*(frame-4),-30+3*(frame-6),49][pose]+carry.x+Math.sin(angle)*h*.45;
 const y=20+carry.y-h/2;
 // Anchor the trailing edge of the gauntlet below the HUD even at full extension.
 const edge=23-Math.cos(angle)*h*.5-Math.min(0,Math.sin(angle)*w*.49);
 g.save();g.translate(x,Math.max(y,edge));g.rotate(angle);
 g.drawImage(hand,-w/2,-h/2,w,h);g.restore();
 if(frame>=3&&frame<10){
  g.save();g.globalAlpha=(10-frame)/7;
  g.beginPath();g.moveTo(143,-153);
  g.quadraticCurveTo(51,-170,-135,-61);g.quadraticCurveTo(51,-147,143,-153);
  g.fillStyle='#e7f7ff';g.fill();g.restore();
  glow(12-(frame-3)*5,-116,44,'#99c6eb75');
  weaponSparks(g,0,-116,frame-3,16,10,'#d7f0ff')
 }
 return {x,y:20+carry.y-h*.7}
}
function grip(g,image,x,y,w){
 const h=w*image.height/image.width;
 g.drawImage(image,x-w/2,y-h/2,w,h)
}
// The free hand balances a pistol or blade. Long guns brace at the fore-end.
function angledGrip(g,image,x,y,w,angle){
 // The cuff fills the left half of the sprite, with a transparent bottom margin.
 // Keep its higher corner behind the status bar when the hand rolls.
 w*=heldScale;
 const h=w*image.height/image.width;
 const edge=23-Math.cos(angle)*h*.47+Math.max(0,Math.sin(angle)*w*.48);
 g.save();g.translate(x,Math.max(y,edge));g.rotate(angle);grip(g,image,0,0,w);g.restore()
}
const gloveScale=310/248/viewScale;
function applyFlight(g,weapon,gun,side,carry,flight,strength,support,paint){
 const air=airPose(flight,weaponWeight[gun],gun===5,weapon.blade,side);
 carry.x+=side*strength*air.dx/viewScale;
 carry.y+=strength*air.dy/viewScale;
 carry.roll+=side*strength*air.roll;
 carry.depth+=strength*air.depth;
 const reach=air.reach*support;
 if(!reach||gun===5)return;
 if(weapon.blade||gun===1){
  const x=-143+55*reach-34*air.sideways;
  const y=74-104*reach+air.kick*12+air.hit*22+12*air.sweep;
  angledGrip(g,paint(weapon.reload[0]),x*gloveScale,y*gloveScale,109*gloveScale,
   -.29+.24*reach-.38*air.sideways)
 }else{
  carry.brace=motionRise(reach,0,1);
  carry.kick=air.kick
 }
}
// The held sprite changes below the HUD. Equip, ammo and cooldowns stay on
// the simulation clock, even when a shot cuts the draw short.
const lowerTime=.08,drawWeight=[.73,.06,1,1,.51,.22,.48];
const drawTime=gun=>.092+.048*drawWeight[gun];
function createSwitchMotion(){
 let selected,round,deaths,art,change;
 return (player,gun,motion)=>{
  const {now,round:id}=motion??{};
  const quickCut=gun===6&&player.gun!==gun;
  const next=quickCut?player.gun:gun;
  const sheet=equipment[next].reload;
  if(!motion||player.dead||round!==id||deaths!==player.deaths||art!==sheet||
     player.pound||player.burst>0||player.charge>0||quickCut||change&&now<change.start){
   change=null
  }else if(selected!=null&&next!==selected){
   const age=change?now-change.start:Infinity;
   // Rapid wheel input can change the destination while the first gun
   // is still dropping. Reverse a partial draw from its current height.
   if(age<lowerTime)change.to=next;
   else{
    const remaining=Math.max(0,1-(age-lowerTime)/drawTime(selected));
    change={from:selected,to:next,start:now-lowerTime*remaining}
   }
  }
  selected=motion&&!player.dead?next:null;
  round=id;deaths=player.deaths;art=sheet;
  if(!change)return null;
  const t=now-change.start;
  if(t>=.37){change=null;return null}
  // The old sprite has to clear the HUD before the gun changes.
  const out=t<lowerTime,pose=out?Math.round(t*25)/25:poseTime(t,25);
  return {...change,out,t:pose,gun:out?change.from:next}
 }
}
function applySwitch(g,weapon,gun,side,carry,{from,to,t,out},paint){
 const dual=gun===5,blade=gun===6,heavy=drawWeight[gun];
 const lag=dual&&side<0?.024:0;
 const clamp=v=>Math.min(1,Math.max(0,v));
 const age=t-lowerTime-lag;
 const u=clamp(out?t/(lowerTime-lag*.88):age/drawTime(gun));
 const v=clamp((age-drawTime(gun))/(.088+.041*heavy));
 const travel=out?u*u*(1.68-.68*u):(1-u)**1.65;
 const twist=out?motionRise(u,0,1/1.12):1-motionRise(u,0,1);
 const crest=out?0:motionRise(u,.52,1)*(1-motionRise(v,0,1/1.39));
 const snap=crest-.23*Math.sin(Math.PI*clamp((v-.45)/.55))**2;
 // Dual pistols already use mirrored hand coordinates.
 carry.x+=((blade?56:dual?35:25+10*heavy)*twist-3*snap)/viewScale;
 carry.y+=((blade?156:dual?130:139)*travel-(6+6.6*heavy)*snap)/viewScale;
 carry.roll+=(out?1:-1)*twist*(blade?.48:dual?.33:.21+.11*heavy)+(blade?.071:.038)*snap;
 carry.depth*=1-(out?.12:.16)*travel+.036*snap;
 if(dual||gun===3||to===5||carry.grappling)return;
 const draw=drawTime(to),long=to!==1&&to!==6;
 if(long&&(from===5||age>=draw*.36)){
  carry.release=motionRise(age-draw-.014,0,.096+.032*heavy);
  return
 }
 const lead=from===5?lowerTime:-.004;
 const reach=motionRise(t-lead,0,.095)*(1-motionRise(age-draw*.74,0,.125));
 if(reach<.05)return;
 const pull=motionRise(age,0,draw),close=motionRise(age,-.028,draw*.36);
 const x=-132+reach*(44+(long?48:0)*close);
 const y=62-reach*(long?65:85)-pull*reach*15+(long?19*close:0);
 angledGrip(g,paint(weapon.reload[0]),x*gloveScale,y*gloveScale,(102-9*close)*gloveScale,
  -.45+.53*reach+.15*pull)
}
function breech(g,gun,width,gap,fire,inserted,glow){
 const r=Math.min(28,width*.29);
 g.fillStyle='#241e28';g.fillRect(-r,-gap,2*r,gap+1);
 g.fillStyle='#ab8063';
 for(const side of [-1,1])g.fillRect(side*r*.84-2,-gap,4,gap+1);
 const twin=gun===0;
 for(const x of twin?[-8,8]:[0]){
  const radius=twin?7:10;
  g.fillStyle=inserted?fire:'#190e21';g.strokeStyle='#ffdfac';g.lineWidth=2;
  g.beginPath();g.ellipse(x,-gap*.55,radius,radius*.72,0,0,Math.PI*2);g.fill();g.stroke()
 }
 glow(0,-gap*.55,18,fire+'8a')
}
function loadHand(g,weapon,gun,t,cx,cy,paint,glow){
 const {reload,fire}=weapon;
 const lift=motionRamp(t,5,12,21,28),push=motionRamp(t,12,17,22,27);
 const item=ammoHands[gun];
 const hand=paint(reload[t<18?item:t<22?5:0]);
 const w=(gun===2?120:gun===5?94:gun===0?111:105)*(1-.11*push)*heldScale;
 const x=cx-23-55*(1-lift)-44*(1-push);
 const y=69-lift*(46-cy)-8*Math.sin(lift*Math.PI)+push*2-8*Math.sin(push*Math.PI);
 grip(g,hand,x,y,w);
 if(push>.5&&t<23){
  glow(cx,cy-7,35,fire+'ca');glow(cx,cy-7,13,'#fff6d599');
  if(t>17)weaponSparks(g,cx,cy-6,t-17,7,6,fire)
 }
}
// Draw moving parts in the weapon's local coordinates so they follow the
// sights under recoil, air movement, left-handed reflection and flinches.
function mechanism(g,gun,width,height,tip,age,charge,time,fire){
 const pulse=Math.sin(time*8),hot=1-motionRise(age,0,5);
 g.save();g.globalCompositeOperation='lighter';
 if(gun===1){
  // Three soul flames rise independently from the windows.
  for(let i=-1;i<=1;i++){
   const x=i*width*.18,y=height*.24-tip;
   const wave=Math.sin(time*11+i*2.7),h=10+wave*4+hot*17;
   g.fillStyle='#4fefff94';g.beginPath();g.moveTo(x-3,y);
   g.quadraticCurveTo(x+2+wave*4,y-h*.4,x+wave*4,y-h);
   g.quadraticCurveTo(x+6,y-h*.4,x+3,y);g.fill()
  }
 }else if(gun===5&&age<4){
  // Index the brass drum of the firing pistol by one chamber.
  for(let i=0;i<8;i++){
   const a=(i+motionRise(age,0,4))*Math.PI/4;
   g.fillStyle='#ffba4099';g.fillRect(width*.39*Math.cos(a)-1,height*.46-tip+7*Math.sin(a),2,2)
  }
 }else if(gun===0&&age<5){
  // Pressure waves leave both bells.
  g.strokeStyle='#ffb555';g.globalAlpha=hot;g.lineWidth=1.7;
  for(const side of [-1,1]){
   g.beginPath();g.ellipse(side*width*.18,-age*3,8+age*4,4+age*2,0,0,Math.PI*2);g.stroke()
  }
 }else if(gun===4){
  g.lineWidth=1+hot;g.strokeStyle='#58ff83';
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2+.63+Math.sin(time*3)*.14;
   g.beginPath();g.moveTo(0,0);
   for(let j=1;j<=6;j++){
    const r=j*width*.048,d=Math.sin(time*31+i*8+j*4)*(j===6?0:2+hot*2);
    g.lineTo(r*Math.cos(a)-d*Math.sin(a),r*Math.sin(a)+d*Math.cos(a))
   }
   g.stroke()
  }
 }else if(gun===3){
  // The split crystal reconnects as the rails settle.
  const energy=Math.min(1,charge/1.2),gap=energy*(3+pulse)+hot*8;
  g.fillStyle=fire;g.globalAlpha=.4+energy*.5;
  for(const side of [-1,1]){
   const x=side*gap,y=height*.19-tip;
   g.beginPath();g.moveTo(x,y-8);g.lineTo(x+side*5,y);g.lineTo(x,y+8);g.fill()
  }
 }else if(gun===2){
  // Furnace vents belch sparks from both stacks.
  for(const side of [-1,1])for(let i=0;i<5;i++){
   const u=(time*1.7+i*.2)%1;
   g.globalAlpha=(1-u)*(.48+hot*.5);g.fillStyle=fire;
   g.fillRect(side*width*.37+Math.sin(i+time*8)*3,height*.14-tip-u*(14+hot*25),2,3+hot*3)
  }
 }
 g.restore()
}
// The gun hides the lower sleeve behind the status bar.
function bracer(g,bronze,span,wrist,length){
 g.drawImage(bronze,720,260,102,45,-span*.43,wrist+span*.49,span*.86,length);
 g.drawImage(bronze,700,201,142,144,-span/2,wrist-8,span,span*.86)
}
// A raised elbow comes toward the camera. Widen the sleeve below the
// wrist, then turn the upper arm back in under the fold of the elbow.
function makeSleeve(surface,bronze){
 const g=surface(420,1230);
 g.scale(1.5,1.5);g.translate(100,20);g.save();
 g.beginPath();g.moveTo(-39,46);
 g.bezierCurveTo(-46,119,-91,153,-76,269);
 g.quadraticCurveTo(-90,300,-64,326);
 g.lineTo(-98,800);g.lineTo(175,800);
 g.lineTo(104,302);g.quadraticCurveTo(97,273,66,253);
 g.bezierCurveTo(77,163,49,123,39,46);
 g.closePath();g.clip();
 // The upper sleeve disappears under the elbow. Lay each fold across
 // the previous one so the stitching wraps around the arm.
 g.save();g.translate(0,272);g.rotate(-.08);
 g.drawImage(bronze,720,260,102,45,-176,117,344,450);
 g.drawImage(bronze,720,260,102,45,-115,-56,256,208);
 g.drawImage(bronze,707,304,128,34,-125,117,266,52);
 g.fillStyle='#160c10aa';g.fillRect(-180,-60,360,640);g.restore();
 for(const [y,slope,r,h] of [[310,-.18,104,97],[277,-.32,100,103],[213,-.16,96,137],[114,.2,69,92]]){
  g.save();g.translate(0,y);g.rotate(slope);
  const fold=g.createLinearGradient(0,-18,0,23);
  fold.addColorStop(0,'#100508');fold.addColorStop(.45,'#190712bf');fold.addColorStop(1,'#18060800');
  g.fillStyle=fold;g.fillRect(-r,-20,2*r,44);
  g.beginPath();g.moveTo(-r,-h);g.lineTo(r,-h);g.lineTo(r,0);
  g.quadraticCurveTo(0,-26,-r,0);g.clip();
  g.drawImage(bronze,720,260,102,45,-r,-h,r*2,h);
  const seam=g.createLinearGradient(0,-38,0,0);
  seam.addColorStop(0,'#23030800');seam.addColorStop(.62,'#fe935224');seam.addColorStop(1,'#0e0409ef');
  g.fillStyle=seam;g.fillRect(-r,-38,2*r,38);
  g.lineWidth=2;g.strokeStyle='#1f0506bd';g.stroke();
  g.setLineDash([4,5]);g.strokeStyle='#ffc38c88';g.lineWidth=1.5;
  g.beginPath();g.moveTo(-r,-5);g.quadraticCurveTo(0,-31,r,-5);g.stroke();
  if(y===213)g.drawImage(bronze,707,304,128,34,-r,-36,2*r,35);
  g.restore()
 }
 // Round the volume into shadow on the inside of the elbow.
 const shade=g.createLinearGradient(-84,0,77,0);
 shade.addColorStop(0,'#100514cd');shade.addColorStop(.38,'#ffb46906');
 shade.addColorStop(.65,'#37081033');shade.addColorStop(1,'#0b0209ec');
 g.fillStyle=shade;g.fillRect(-99,49,278,752);
 g.fillStyle='#160809a6';g.beginPath();g.moveTo(-58,92);
 g.quadraticCurveTo(0,59,58,100);g.lineTo(58,58);g.lineTo(-58,58);g.fill();
 g.restore();
 g.drawImage(bronze,700,201,142,144,-52,-18,104,104);
 return g.canvas
}
// Kingslayer's handles travel with the lower housing. Mirror the same
// gauntlet about the bore, leaving the left grip free for other actions.
function railGrips(g,weapon,paint,width,top,height,carry,t,bronze){
 const fist=paint(weapon.reload[5]),size=height*.75;
 const slip=carry.shock?.slip??0;
 const release=motionRamp(t,0,5,28,30);
 for(const side of [1,-1]){
  const left=side<0;
  if(left&&(carry.grappling||carry.pickup?.hand||release===1))continue;
  const drop=left?release:0,loose=left?slip:0;
  const glove=loose>.42?paint(weapon.reload[0]):fist;
  g.save();g.scale(-side,1);
  const x=-width*.426-size*(.68+drop*.28+loose*.72);
  const y=top+height*.63+size*(drop+.37*loose);
  const h=size*glove.height/glove.width;
  if(bronze){
   g.save();g.translate(x+size*.31,y+h*.83);
   g.transform(1,0,-.52,1,0,0);
   g.drawImage(bronze,720,260,102,45,-size*.24,0,size*.48,125);
   g.restore()
  }
  g.drawImage(glove,x,y,size,h);
  g.restore()
 }
}
function drawGun(g,weapon,gun,hand,pose,age,reload,side,aim,paint,glow,carry,charge,time,bronze){
 const {fire}=weapon,dual=gun===5,scatter=gun===0;
 // Each pistol starts its own loading sequence sixteen frames apart.
 const t=Math.floor((dual?(reload-(side===1?0:16))*1.65:reload)+1e-8);
 reload=Math.floor(reload+1e-8);
 const tilt=motionRamp(t,0,7,23,30),open=motionRamp(t,4,10,19,23);
 const close=motionRamp(t,17,20,20,23);
 const dip=dual?(side===1?motionRamp(reload,15,19,30,35):motionRamp(reload,0,3,14,18)):0;
 const kick=[0,.78,1,.75,.44,.17,0,-.08,-.06][pose]??0;
 const slide=[.5,1,1,.8,.54,.28,.1][pose]??0;
 const pump=scatter?pumpTravel(pose)/10:0;
 // Keep the weapon scale consistent through firing, reloads and transitions.
 const reachY=dual?dualHeight:Math.min(reach[gun],106);
 const height=reachY*gripScale*carry.depth;
 const width=reach[gun]*hand.width/hand.height*.78*carry.depth*heldScale;
 const split=dual||gun===1?.47:scatter?.57:gun===3?.52:.49;
 const action=open*(gun===2?19:13)-slide*(gun===4?1:6)-pump*5;
 const collar=height*split,cut=hand.height*split;
 const tip=height*(gun===4?.22:muzzleInset);
 const spread=(dual?dualSpread:0)+(carry.sight??0);
 const offset=spread+tilt*[47,47,54,48,39,2][gun];
 const top=(dual?dualGripY:gripY)-height-(gun===1?2:0)+tilt*4+dip*120+close*7+open*8-kick*[11,12,11,11,10,12][gun]+pump*9;
 // Recoil and the open breech must clear the dot even at peak kick.
 let y=Math.max(top+tip-action,aim+13/viewScale)+carry.y;
 // Project each moving sight through the fixed reticle.
 const {shock,arrival,pickup}=carry,pivot=pickup??arrival??shock;
 const sight=y-aim+(pivot?(height-tip)*(pivot.depth-1)/pivot.depth-pivot.y:0);
 const angle=(spread?-Math.atan2(spread,sight):0)-tilt*[.41,.59,.47,.34,.26,.19][gun]+carry.roll;
 let x=offset+Math.sin(angle)*tilt*(height-tip)+carry.x;
 if(pickup||arrival||shock?.turn!=null){
  const arm=height*((pickup||arrival) ? .65 : .48+.24*shock.turn),rest=angle-carry.roll;
  x+=arm*(Math.sin(angle)-Math.sin(rest));
  y+=arm*(Math.cos(rest)-Math.cos(angle))
 }else x+=carry.roll*height*.48;
 if(pickup){
  // Clear the reticle even when the broad end of a tilted barrel rises.
  const extent=Math.min(width*.5*Math.abs(Math.sin(angle)),
   Math.max(0,x*Math.tan(angle)+12/viewScale*Math.abs(Math.tan(angle))));
  y=Math.max(y,aim+13/viewScale+tip/Math.max(.5,Math.cos(angle))+extent)
 }
 const seam=collar-tip+action;
 g.save();g.translate(x,y);g.rotate(angle);
 // Extend the cuff below the HUD while the gun rises or tilts.
 const wrist=height-tip+action;
 if(gun!==3){
  if(bronze)bracer(g,bronze,36*carry.depth*heldScale,wrist,120);
  else g.drawImage(hand,0,hand.height-6,hand.width,6,-width/2,wrist-1,width,85)
 }
 g.drawImage(hand,0,cut,hand.width,hand.height-cut,-width/2,seam,width,height-collar);
 if(gun===2&&age<6){
  const jaw=motionRamp(age,-1,1,2,6)*8;
  const hinge=height*.18;
  const lip=hinge-tip-jaw;
  g.fillStyle='#461508';g.fillRect(-width*.22,lip,width*.44,jaw+1);
  glow(0,lip+jaw*.5,width*.26,'#ff6300cc');
  for(let i=-2;i<=2;i++){
   const x=i*width*.083;
   g.fillStyle=i%2?'#dca366':'#ffe6ad';
   g.beginPath();g.moveTo(x-2,lip);g.lineTo(x,lip+Math.min(jaw+1,i%2?6:4));g.lineTo(x+2,lip);g.fill()
  }
  g.drawImage(hand,0,0,hand.width,hand.height*.18,-width/2,-tip-jaw,width,hinge+.5);
  g.drawImage(hand,0,hand.height*.18,hand.width,cut-hand.height*.18,-width/2,hinge-tip,width,collar-hinge+.5)
 }else g.drawImage(hand,0,0,hand.width,cut,-width/2,-tip,width,collar+.5);
 mechanism(g,gun,width,height,tip,age,charge,time,fire);
 if(open>.12){
  g.save();g.translate(0,seam);breech(g,gun,width,action,fire,t>=18,glow);g.restore()
 }
 if(gun===3)railGrips(g,weapon,paint,width,action-tip,height,carry,t,bronze);
 if(age<9)fireEffect(g,gun,age,fire,Math.hypot(x,y-aim),glow);
 g.restore();
 if(scatter||gun===1||dual)eject(g,gun,age);
 if(carry.grappling)return {x,y};
 if(t>=5&&t<=28){
  loadHand(g,weapon,gun,t,x-Math.sin(angle)*seam,y+Math.cos(angle)*seam,paint,glow);
  return {x,y}
 }
 if(gun===3)return {x,y};
 if(arrival?.hand&&!dual&&gun!==1){
  const {hand:reach,lock}=arrival,loc=height*.68-tip;
  const gx=(1-lock)*(-163+48*reach)/viewScale+lock*(x-Math.sin(angle)*loc-40/viewScale);
  const gy=(1-lock)*(69-122*reach)/viewScale+lock*(y+Math.cos(angle)*loc+11/viewScale);
  const tilt=(.12+angle*.66)*lock+(-.57+reach*.53)*(1-lock);
  angledGrip(g,paint(weapon.reload[lock>.53?5:0]),gx,gy,(111-12*lock)*carry.depth/viewScale,tilt)
 }else if(shock?.brace&&gun!==1){
  const {brace,front,hit}=shock,loc=height*.68-tip;
  const gx=x-Math.sin(angle)*loc-(41+60*(1-brace))/viewScale;
  const gy=62/viewScale+(y+Math.cos(angle)*loc-(53+18*Math.max(0,front)*hit)/viewScale)*brace;
  const {slip=0,right,sweep=0,turn=0,age=0}=shock;
  const freeX=(-82-58*right-54*sweep-36*turn)/viewScale;
  const freeY=(-65+20*front+1420*Math.max(0,age-.245+.038*right)**2)/viewScale;
  const twist=(.1+angle*.68)*(1-slip)+slip*(-.15-.28*right-.68*turn);
  angledGrip(g,paint(weapon.reload[slip<.42?5:0]),gx+(freeX-gx)*slip,gy+(freeY-gy)*slip,
   (98*carry.depth+12*slip)/viewScale,twist)
 }else if(carry.release!=null&&carry.release<1){
  const loc=height*.68-tip,leave=carry.release;
  const gx=x-Math.sin(angle)*loc-(34+37*leave)*gloveScale;
  const gy=y+Math.cos(angle)*loc+(18+73*leave)*gloveScale;
  angledGrip(g,paint(weapon.reload[5]),gx,gy,82*gloveScale*carry.depth,.1+angle*.65-.23*leave)
 }else if(carry.brace){
  const loc=height*.68-tip;
  const gx=x-Math.sin(angle)*loc-(34+42*(1-carry.brace)+carry.kick*4)*gloveScale;
  const gy=47*gloveScale+(y+Math.cos(angle)*loc-29*gloveScale)*carry.brace;
  angledGrip(g,paint(weapon.reload[5]),gx,gy,82*gloveScale*carry.depth,.1+angle*.65)
 }
 if(pump>0)grip(g,paint(weapon.reload[5]),-46,32-pump*48,92*heldScale);
 return {x,y}
}
export function createWeaponView(surface,collectibles,bronze,slamFlame){
 let active,color,tinted,firing=false;
 const advanceArrival=createArrivalMotion(),advancePickup=createPowerMotion(surface);
 const advanceSupply=createSupplyMotion(collectibles);
 const advance=createStride(),advanceFlight=createAirMotion(),advanceSwitch=createSwitchMotion();
 function painter(weapon,palette){
  if(color!==palette[0]){
   color=palette[0];tinted=new WeakMap()
  }
  return function paint(source){
   if(source===equipment[3].hand)return source;
   if(tinted.has(source))return tinted.get(source);
   const {width,height}=source,art=surface(width,height);
   art.drawImage(source,0,0);
   const image=art.getImageData(0,0,width,height);
   tintArmor(image.data,palette,width,height,weapon.reload.indexOf(source));
   art.putImageData(image,0,0);
   tinted.set(source,art.canvas);
   return art.canvas
  }
 }
 function drawWeapon(g,player,palette,aimY,swap,x,bottom,scale,glow,gun=player.gun,motion,reloadTime,pickup){
  scale*=viewScale;
  const arrival=advanceArrival(player,gun,motion,swap);
  const change=advanceSwitch(player,gun,arrival?null:motion);
  if(change)gun=change.gun;
 const weapon=equipment[gun],{burst,ammo}=player;
 const grappling=!!(player.hook&&player.cable&&!player.dead);
  const paint=painter(weapon,palette);
  if(active!==weapon.hand){active=weapon.hand;firing=false}
  const age=shotAge(gun,burst);
  const loading=!player.dead&&gun===player.gun&&player.mag?.[gun]===0;
  // Rejoin a holstered reload at its current frame. Older arenas only send shot age.
  const reloadProgress=weapon.blade?0:loading?1-player.cool/(reloadTime-Math.min(reloadStart[gun],reloadTime*.55)):
   player.mag?-1:(age-reloadStart[gun])/(gun===5?.96:.78);
  const progress=poseTime(reloadProgress,gun===5?35:30);
  if(change||swap||player.immune>0||player.dead||player.charge>0||progress>=1||
    player.mag&&!loading&&age>=shotDuration[gun])firing=false;
  else if(burst>0||weapon.blade||loading)firing=true;
  const frame=firing?firingFrame(gun,burst):-1;
  const fatal=motion&&player.dead&&player.flinch;
  const stride=advance(fatal?null:motion);
  const flight=advanceFlight(player,arrival?null:motion);
  if(arrival)arrivalEffects(g,arrival,motion,false);
  if(flight){
   airEffects(g,flight,motion.w,motion.h,weapon.theme);
   for(const clock of ['elapsed','second','dash','landed'])flight[clock]=poseTime(flight[clock]);
   flight.vz=Math.round(flight.vz)
  }
  // Keep the stride running under the shot, then ease back into it.
  // Tracers, charge effects and the blade strike keep their original aim.
  const recovery=weapon.blade?.37:.2;
  const strength=change?1-motionRamp(change.t,0,lowerTime,.18,.37):
   player.charge>0?Math.max(0,1-player.charge*10):
   firing?motionRise(age,recovery,recovery+.15)*(1-.7*motionRamp(progress,0,.24,.77,1)):1;
  // The same glove pumps the shotgun and inserts ammunition.
  const busy=firing&&!weapon.blade?motionRamp(progress,-.12,0,.94,1):0;
 const support=grappling?0:change?motionRise(change.t,.30,.37):
   swap||gun===0&&firing&&progress<0?0:strength*(1-busy);
  let idle=motion&&!player.dead&&!player.charge ? .82*(1-motionRise(stride.amp,0,.7)) : 0;
  if(flight)idle*=flight.landed<0?1-motionRise(flight.elapsed,0,.085):motionRise(flight.landed,.2,.46);
  if(change)idle*=1-motionRamp(change.t,0,lowerTime,.22,.37);
  else if(firing)idle*=weapon.blade?motionRise(age,.37,.52):motionRise(progress,.82,1);
  const aim=(aimY-bottom)/scale;
 const blocked=grappling||arrival||change||swap||loading||player.dead||player.flinch||player.charge||
   player.burst>0||frame>=0||gun!==player.gun;
  const power=advancePickup(pickup,motion,blocked||player.air,gun);
  // Armor can be collected in midair. Give dashes and power-ups priority.
  const supply=advanceSupply(player.supplyPickup,motion,blocked||power||player.dash?.t>0,gun);
  if(power||supply?.gesture){
   const draw=(layer,side,pose,weaponOnly)=>{
    const carry=carryPose(gun,side,stride,strength);
    applyBreathing(carry,gun,side,motion.now,idle,aim);
    carry.pickup={depth:pose.depth,y:pose.y/viewScale,hand:pose.hand};
    carry.x+=side*pose.x/viewScale;carry.y+=pose.y/viewScale;
    carry.roll+=side*pose.roll;carry.depth*=pose.depth;
    layer.save();layer.translate(0,3);layer.scale(side*viewScale,viewScale);
    const grip=()=>{
     if(!weaponOnly&&pose.hand)angledGrip(layer,paint(weapon.reload[pose.fist>=.55?5:0]),
      pose.gx/viewScale,(pose.gy-3)/viewScale,110*pose.size/viewScale,pose.tilt)
    };
    const behind=weapon.blade||power&&pickup.kind==='PHANTOM';
    if(behind)grip();
    const tip=weapon.blade?drawCut(layer,weapon.cuts,-1,paint,glow,carry):
     drawGun(layer,weapon,gun,paint(side<0?weapon.leftHand:weapon.hand),-1,Infinity,
      -1,side,aim,paint,glow,carry,0,motion.now,bronze);
    if(!behind)grip();
    layer.restore();
    const live=gun!==5||((player.mag?.[gun]??ammo[gun])%2?-1:1)===side;
    return {side,live,x:side*viewScale*tip.x,y:3+viewScale*tip.y}
   };
   if(power)return power(g,x,bottom,scale/viewScale,weaponWeight[gun],draw);
   return supply.gesture(g,x,bottom,scale/viewScale,weaponWeight[gun],draw,paint,weapon.reload,
    equipment[player.supplyPickup.item]?.fire)
  }
  let muzzle;
 const sides=gun!==5||grappling?[1]:fatal&&Math.sin(fatal.angle)>0?[1,-1]:[-1,1];
  for(const side of sides){
   const live=grappling||gun!==5||((player.mag?.[gun]??ammo[gun])%2?-1:1)===side;
   const carry=carryPose(gun,side,stride,strength);
   carry.grappling=grappling;
   g.save();g.translate(x,bottom);g.scale(side*scale,scale);
   if(flight)applyFlight(g,weapon,gun,side,carry,flight,strength,support,paint);
   if(change)applySwitch(g,weapon,gun,side,carry,change,paint);
   const shock=fatal?impactPose(gun,side,fatal,1,1,true):
    motion&&player.flinch&&strength&&!player.dead&&!change&&!swap&&!player.charge
     ?impactPose(gun,side,player.flinch,strength,flight?0:support,false):null;
   if(arrival){
    const pose=arrivalPose(gun,side,arrival),{hand,lock}=pose;
    applyBreathing(carry,gun,side,motion.now,idle*pose.idle,aim);
    carry.arrival=pose;
    carry.x+=side*pose.x;carry.y+=pose.y;carry.roll+=side*pose.roll;carry.depth*=pose.depth;
    if(!grappling&&hand&&(weapon.blade||gun===1)){
     const {respawn}=arrival,cross=gun===1?hand*(respawn?43:53)+14*lock:0;
     const width=equipment[5].leftHand?107:117;
     angledGrip(g,paint(weapon.reload[0]),(-164+54*hand+cross+(respawn?10:0))/viewScale,
      (69-(respawn?118:133)*hand)/viewScale,width*(.94+.06*hand)/viewScale,
      -.58+hand*(respawn?.48:.76)-.2*lock)
    }
   }else if(fatal)applyBreathing(carry,gun,side,motion.now,.82*(1-motionRise(fatal.age,0,.09)),aim);
   else if(idle)applyBreathing(carry,gun,side,motion.now,idle*(1-Math.min(1,Math.abs(shock?.hit??0))),aim);
   if(shock){
    const {hit,right,front,brace}=shock;
    carry.shock=shock;
    carry.x+=side*shock.x;carry.y+=shock.y;
    carry.roll+=side*shock.roll;carry.depth*=shock.depth;
    if(!grappling&&brace&&(weapon.blade||gun===1)){
     const {sweep=0,turn=0}=shock;
     const drop=fatal?1290*Math.max(0,shock.age-.255+.052*right)**2:0;
     angledGrip(g,paint(weapon.reload[0]),(-143+42*brace-24*hit*right-(42+52*right)*sweep-28*turn)/viewScale,
      (71-111*brace+6*hit*front-14*sweep+drop)/viewScale,119*(fatal?1+.07*hit*front:1)/viewScale,
      -.42+.52*brace-.26*hit*right-(.83+.41*right)*turn)
    }
   }
   const tip=weapon.blade?drawCut(g,weapon.cuts,frame,paint,glow,carry,player,slamFlame):
    drawGun(g,weapon,gun,paint(side<0?weapon.leftHand:weapon.hand),live?frame:-1,live&&firing?Math.floor(age*20):Infinity,
     firing?reloadProgress*(gun===5?35:30):-1,side,aim,paint,glow,carry,player.charge||0,motion?.now??0,bronze);
   g.restore();
   if(live)muzzle={x:x+side*scale*tip.x,y:bottom+scale*tip.y}
  }
  if(supply?.pack)supply.pack(g,x,bottom,scale/viewScale);
  if(arrival)arrivalEffects(g,arrival,motion,true);
  // The left gauntlet releases the hook, then closes around the cable.
  // Reuse the two atlas poses and the same tint cache as the reload.
  if(grappling)muzzle.glove=paint(weapon.reload[player.cable.age<player.cable.cast*.78?0:5]);
  return muzzle
 }
 let leather;
 function prepareSleeve(){return leather??=makeSleeve(surface,bronze)}
 const sleeve=bronze&&((g,span)=>g.drawImage(prepareSleeve(),-span,-span*.2,span*2.8,span*8.2));
 drawWeapon.execute=(g,art,palette,tier,w,h,age,finish,shake,glow,ink)=>{
  drawExecution(g,art,painter(equipment[6],palette),tier,w,h,age,finish,shake,glow,ink,sleeve)
 };
 drawWeapon.prepare=(gun,palette)=>{
  const weapon=equipment[gun],paint=painter(weapon,palette);
  if(bronze)prepareSleeve();
  paint(weapon.hand);
  if(gun===3)paint(weapon.reload[5]);
  if(gun===5)paint(weapon.leftHand);
  if(gun===1||weapon.blade)paint(weapon.reload[0])
 };
 return drawWeapon
}
