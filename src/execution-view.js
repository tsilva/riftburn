import {motionRise,motionRamp} from './power-motion.js';

// Face and throat anchors on the frontal hurt frame of each map's atlas.
// The gunships use the center of the hull. Hunters use a chest offset.
const faces=[
 [[79,67],[78,32],[72,44],[75,72],[78,26]],
 [[79,75],[75,43],[71,35],[67,50],[78,32]],
 [[82,60],[84,49],[89,43],[78,55],[82,44]],
 [[76,79],[82,31],[80,48],[76,54],[67,20]],
 [[76,94],[78,60],[79,50],[76,68],[74,33]],
 [[80,102],[84,29],[76,52],[80,64],[80,32]]
];

// A cone along the blow, with a second fan of shorter back-spray.
// Sample each trajectory by time so dropped frames cannot scatter it again.
function impactSpray(g,w,h,hitY,t,bearing,ink){
 // Rasterize after the camera transforms. Each cell has integer screen
 // bounds, even during the jolt or at a fractional display scale.
 const pixel=Math.max(2,Math.round(h/96)),scale=h/(310*pixel);
 const cx=w/(2*pixel),cy=h/(2*pixel)+hitY*scale;
 g.save();g.globalAlpha=1-motionRise(t,.14,.24);
 for(let i=0;i<64;i++){
  const shard=i%7===0,back=i%3===0;
  const angle=bearing+(back?Math.PI:0)+Math.sin(i*37)*(back?1.56:.78);
  const speed=(back?360:620)+i*17%760;
  const vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed-185;
  const fly=t+.022+(i%6)*.007;
  const x=Math.round(cx+vx*fly*scale)*pixel;
  const y=Math.round(cy+(vy*fly+1950*fly*fly)*scale)*pixel;
  const size=shard?3:1+i%3;
  const steps=Math.round((shard?3:3+i%9)*(1-2*t));
  const a=Math.atan2(vy+3900*fly,vx),dx=Math.cos(a),dy=Math.sin(a);
  // Stair-step the tail and break off a few single pixels at its tip.
  g.fillStyle=ink.rim;
  for(let j=steps;j>0;j--){
   if(j===steps-1&&steps>5)continue;
   const side=j<steps/2?size:1;
   g.fillRect(x-Math.round(dx*j)*pixel,y-Math.round(dy*j)*pixel,side*pixel,side*pixel)
  }
  g.fillRect(x,y+pixel,size*pixel,size*pixel);
  g.fillStyle=i%2?ink.bright:ink.body;
  g.fillRect(x,y,size*pixel,size*pixel);
  if(size>1){
   g.fillStyle=shard?'#fff5b4':ink.glint;
   g.fillRect(x,y,pixel,pixel)
  }
 }
 g.restore()
}

// Camera space is 310 units high. All the action shares one impact point,
// so the grip follows the monster while it rises, twists or hits the floor.
export function drawExecution(g,art,paint,tier,w,h,age,{move,landed,angle},shake,glow,ink,sleeve){
 const rise=(a,b)=>motionRise(age,a,b);
 const rush=motionRamp(age,0,.05,.14,.23),grab=rise(.09,.225);
 const pull=rise(.19,.29),strike=rise(.275,.38),release=rise(.44,.595);
 const recoil=rise(.44,.56),burst=landed?1-rise(.44,.6):0;
 const swarm=tier===1,charger=tier===2,cut=tier===3,flying=tier===4,armor=tier===5;
 // Pull the swarm monster into a right cross. Hold contact for 60 ms,
 // then carry the whole body back along the punch instead of warping it.
 const follow=landed?1-(1-recoil)**2:0;
 const knock=swarm?follow:0;
 const upper=move==='uppercut',slice=move==='slice',split=slice||move==='cleave',alternate=upper||split;
 const [cx,cy]=split?art.torsos[tier-1]:faces[art.id][tier-1];
 const bearing=split?Math.PI+angle:upper||charger?-1.35:flying?-.75:armor?-2.25:cut?2.86:3.46;
 const jawOffset=swarm?[18,26,6,12,5,8][art.id]:0;
 // Wind up on the opposite side of the impact. Freeze both combatants
 // through contact, then let the blow carry the body and wrist together.
 const wind=rise(.17,.28),drive=rise(.285,.38);
 const contact=upper?-40:0;
 const targetY=split?-14*(wind-drive):contact-(armor?48:swarm?jawOffset:0)+
  (upper?46*wind-46*drive:-24*wind+24*drive);
 const hitY=flying?-58-30*pull+188*strike:armor?10:cut?-24:-32;
 const pitch=flying?-.22*pull+.44*strike:charger?.09*pull-.25*strike:cut?-.14*pull:0;
 // Pull back enough to keep both pieces in view as they separate.
 const size=split?(swarm?2.85:flying?2:2.45)*(.68+.32*grab)*(1+.12*pull-.21*follow):
  (swarm?3.1:flying?2.2:2.9)*(1+.19*pull)*(.68+.32*grab)*(1-(alternate?.22*follow:.55*knock));
 const width=w*310/h;
 const tile=art.hurt(tier);
 // All strike anchors and clips stay in the original 160 x 128 space.
 const drawPart=(x=0,width=160)=>g.drawImage(tile.sheet,tile.x+x,tile.y,
  width,tile.height,x-cx,-cy,width,128);
 g.save();g.translate(w/2,h/2);g.scale(h/310,h/310);
 // Match the world's nearest-neighbor pixels, including every broken piece.
 g.imageSmoothingEnabled=false;
 const shade=motionRamp(age,.025,.18,.43,.59);
 g.fillStyle='rgba(12,4,14,'+(.66*shade)+')';
 g.fillRect(-width/2,-155,width,310);
 if(rush&&shake){
  g.save();g.globalAlpha=rush;
  for(let i=0;i<38;i++){
   const a=i*2.4,r=.15+((i*.317+age*3)%.45),x=Math.cos(a)*width,y=Math.sin(a)*310;
   g.strokeStyle=i%3?'#ffa1368c':'#fff4c9d9';g.lineWidth=i%4+1;
   g.beginPath();g.moveTo(x*r,y*r);g.lineTo(x*(r+.18),y*(r+.18));g.stroke()
  }
  g.restore()
 }
 if(landed&&shake){
  // Snap into contact, then ease back as the grip opens.
  const jolt=1-rise(.39,.49),scale=1+.09*jolt;
  g.transform(scale,0,0,scale,-9*jolt*Math.cos(bearing),-7*jolt*Math.sin(bearing))
 }
 // The world sprite hands off to the close-up as the dash reaches it.
 if(age>=.16&&age<.57){
  g.save();
  if(split){
   g.translate(0,targetY+30*recoil*recoil)
  }else if(upper){
   g.translate(55*follow,targetY-205*follow);
   g.rotate(-.18*(wind-drive)+.72*follow)
  }else{
   g.translate(-125*knock,hitY+(armor?-78+76*follow:0)+(charger?-44*strike-111*follow:0)-65*knock);
   g.rotate(pitch-1.28*knock+(charger?.54*follow:0))
  }
  g.globalAlpha=1-rise(.505,.57);
  if(split&&landed){
   // Clip in the blade's coordinate system, then undo the rotation only
   // for the artwork. Both halves start in register along the same edge.
   g.rotate(angle);
   for(const side of [-1,1]){
    g.save();
    g.translate(-(slice?36-side*26:18)*follow,side*(6+65*follow));
    g.rotate(side*(slice?.19:.36)*follow);
    g.beginPath();g.rect(-400,side<0?-400:0,800,400);g.clip();
    g.save();g.rotate(-angle);g.scale(size,size);drawPart();g.restore();
    // Short, broken strips of exposed fluid stay on the cut faces.
    for(let i=-6;i<6;i++){
     g.fillStyle=i%3?ink.dark:ink.body;
     g.fillRect(i*6,0,6,side*(3+(i*i)%8))
    }
    g.restore()
   }
  }else{
   g.scale(size,size);
   if(cut&&!alternate&&landed){
    // The shoulder stays pinned while the severed head tumbles away.
    g.save();g.translate(-cx,-cy);art.drawSevered(g,false,ink);g.restore();
    g.translate(-9-31*follow,-6-23*follow+32*recoil*recoil);
    g.rotate(-.35-recoil*2.7);
    g.translate(-cx,-cy);art.drawSevered(g,true,ink)
   }else if(flying&&!alternate&&landed){
    // Break the hull on the floor and throw the sections back up.
    for(let i=0;i<4;i++){
     g.save();g.translate((i-1.5)*37*follow,-(34+i%2*34)*follow+41*recoil*recoil);
     g.rotate((i-1.5)*follow*.72);
     drawPart(i*40,40);
     g.restore()
    }
   }else drawPart()
  }
  g.restore()
 }
 // Match the free hand used for bracing and reloads in the 310-unit
 // view. Only the striking fist comes closer during the backswing.
 const fist=108;
 // Pivot around the cuff so the wrist can turn without shearing the sleeve.
 function arm(image,x,y,width,angle,mirror=false,gauntlet=false){
  const height=width*image.height/image.width;
  g.save();g.imageSmoothingEnabled=true;g.translate(x,y);if(mirror)g.scale(-1,1);
  g.rotate(angle);
  const left=-width*.63,top=-height*.26;
  const wrist=top+height-12*width/image.width;
  const center=left+width*(gauntlet?.30:.78);
  const span=gauntlet?width*.56:height*.35;
  g.save();g.translate(center,wrist);g.rotate(gauntlet?.36:-.27);
  if(sleeve)sleeve(g,span);
  else g.drawImage(image,0,image.height-12,image.width,5,left-center,0,width,360);
  g.restore();
  if(gauntlet&&sleeve){
   // Cut the flat bottom corners of the sprite along the curved cuff.
   g.beginPath();g.moveTo(left,top);g.lineTo(left+width,top);
   g.lineTo(left+width,wrist+span*.32);g.lineTo(center+span*.49,wrist+span*.32);
   g.quadraticCurveTo(center,wrist-span*.16,left,wrist-span*.03);g.clip()
  }
  g.drawImage(image,left,top,width,height);g.restore()
 }
 function grip(side,x,y,closed){
  arm(paint(art.reload[closed?5:0]),side*(x+(1-grab)*125+release*138),
   y+(1-grab)*235+release*240,closed?fist:114,.16+.08*pull,side>0,true)
 }
 if(age>.08&&release<1){
  const gripX=swarm?92-24*pull:charger?48:flying?97:cut?89:78;
  const gripY=hitY+(charger?-19-38*strike:cut?52:flying?0:armor?-36:65);
  if(alternate){
   const reach=armor?82:flying?98:73;
   // Pull the bracing hand clear before the edge sweeps through.
   const clear=split?rise(.295,.37):0;
   grip(upper?1:-1,reach+142*clear,targetY+(armor?58:flying?0:38)+97*clear,age>.207&&age<.45)
  }else grip(-1,gripX,gripY,age>.207&&age<.48);
  if(upper){
   // Haul the target down with the right hand and drive the left fist
   // up through the chin, following it into the air before recovering.
   const lift=rise(.24,.38);
   const x=-132+27*wind+98*lift+30*Math.sin(Math.PI*lift)+25*follow-174*release;
   const y=contact+106+23*wind-129*lift-96*follow+316*release;
   arm(paint(art.reload[5]),x,y+(1-grab)*235,fist+16*wind-21*lift,.15-.27*lift,false,true)
  }else if(split){
   // Travel from the backswing through the center, then clear the gap.
   // The edge sits left of the wrist in both axe poses.
   const travel=158+92*wind-222*drive-195*follow;
   const x=travel*Math.cos(angle)+38+85*release;
   const y=travel*Math.sin(angle)+20+(1-grab)*290+245*release;
   arm(paint(art.cuts[slice?2:1]),x,y,184,angle*.55+.32*(wind-drive)-.2*follow)
  }else if(swarm){
   const wind=rise(.15,.24),punch=rise(.24,.38);
   const x=126+63*wind-186*punch-49*knock+175*release;
   const y=hitY+71+28*wind-(94+jawOffset)*punch-24*Math.sin(Math.PI*punch)+(1-grab)*235+246*release;
   arm(paint(art.reload[5]),x,y,fist+20*wind-16*punch,.08+.41*punch,true,true)
  }else if(flying)grip(1,gripX,gripY,age>.216&&age<.48);
  else if(armor&&age<.29){
   const punch=motionRamp(age,.145,.243,.252,.29);
   arm(paint(art.reload[5]),142-129*punch,224-214*punch,fist,.47,true,true)
  }else{
   // Brace the charger under the jaw, sweep across the skirmisher's
   // neck, or plunge through the gap left by the armor punch.
   const swing=motionRise(age,armor?.293:.25,.38);
   const x=charger?102-81*swing-42*follow:cut?240-296*swing-141*follow:128-99*swing+85*follow;
   const y=charger?184-226*swing-145*follow:cut?-76+73*swing+50*follow:188-165*swing+62*follow;
   const angle=charger?.3*swing:cut?.84-.83*swing:1.04-.64*swing;
   arm(paint(art.cuts[cut?2:0]),x+108*release,y+265*release+(1-grab)*330,cut?202:134,angle)
  }
 }
 if(armor&&!alternate&&age>=.24&&age<.52){
  // Break the actual breastplate into rotating shards, exposing a hot core.
  const crack=rise(.24,.38);
  g.save();g.globalAlpha=1-rise(.4,.52);
  glow(0,hitY,78,'#ff6300ed');
  for(const side of [-1,1])for(let i=0;i<3;i++){
   const x=side*(15+crack*(112+i*46)),y=hitY+24*(i-1)+crack*(i-1)*90;
   g.save();g.translate(x,y);g.rotate(side*(i+1)*crack);g.scale(side,1);
   g.beginPath();g.moveTo(-17,-18);g.lineTo(22,-12);g.lineTo(28,10);
   g.lineTo(-8,21);g.lineTo(-22,5);g.closePath();
   g.fillStyle='#ffae48';g.fill();g.clip();
   g.drawImage(tile.sheet,tile.x+(cx-5+side*7),tile.y+(cy+9+i*6),
    12,10,-19,-16,48,40);
   g.restore()
  }
  g.restore()
 }
 if(burst){
  const y=alternate?contact:hitY+(cut?28:0)-jawOffset;
  const flash=split?1-rise(.415,.49):burst;
  if(flash)glow(0,y,114*flash,ink.bright+'ca');
  g.save();g.translate(0,y);g.globalAlpha=burst;
  if(upper){
   g.strokeStyle='#ffdc84';g.lineWidth=6*burst;
   g.beginPath();g.ellipse(0,-45*follow,49+102*follow,19+32*follow,-.14,0,Math.PI*2);g.stroke()
  }else if(split){
   g.rotate(angle);
   g.globalAlpha=flash;
   for(const side of [-1,1]){
    g.fillStyle=ink.glint;g.fillRect(-182,side*(9+28*follow),364,3*burst)
   }
   g.fillStyle='#fff9cd';g.beginPath();g.moveTo(-269,0);g.lineTo(0,-8);
   g.lineTo(235,0);g.lineTo(0,8);g.fill();
   g.globalAlpha=burst
  }else if(swarm){
   g.rotate(.32);g.strokeStyle='#ffdc84';g.lineWidth=5*burst;
   g.beginPath();g.ellipse(-9,0,39+104*knock,51+89*knock,0,0,Math.PI*2);g.stroke()
  }else if(cut||charger||armor){
   g.rotate(cut?.39:charger?-1.35:-.78);
   g.fillStyle='#fff9cd';g.beginPath();g.moveTo(-210,0);g.lineTo(0,-6);
   g.lineTo(190,0);g.lineTo(0,6);g.fill()
  }else if(flying){
   g.strokeStyle='#ffcb68';g.lineWidth=7*burst;
   g.beginPath();g.ellipse(0,12,116+220*recoil,23+46*recoil,0,0,Math.PI*2);g.stroke()
  }
  // Bright splinters radiate from contact and burn out before the hands
  // retreat. Keep the flash local and leave camera motion optional.
  if(shake&&age<.52){
   const wave=rise(.38,.52);
   g.save();g.globalAlpha=1-wave;g.strokeStyle='#fff5bd';
   for(let i=0;i<12;i++){
    const a=i*2.4,r=17+wave*(86+i*7),end=r+(1-wave)*(28+i%3*19);
    g.lineWidth=2+i%3;
    g.beginPath();g.moveTo(Math.cos(a)*r,Math.sin(a)*r);
    g.lineTo(Math.cos(a)*end,Math.sin(a)*end);g.stroke()
   }
   g.restore()
  }
  g.restore()
 }
 g.restore();
 if(landed)impactSpray(g,w,h,alternate?contact:hitY+(cut?28:0)-jawOffset,age-.38,bearing,ink)
}
