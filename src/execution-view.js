import {motionRise,motionRamp} from './power-motion.js';

// Relative bulk of the frontal hurt silhouettes at their world scale.
// Swarms, chargers, skirmishers, gunships, hunters.
const resistance=[0,.8,.5,.4,1];

// A cone along the blow, with a second fan of shorter back-spray.
// Sample each trajectory by time so dropped frames cannot scatter it again.
function impactSpray(g,w,h,t,bearing,ink){
 // Rasterize after the camera transforms. Each cell has integer screen
 // bounds, even during the jolt or at a fractional display scale.
 const pixel=Math.max(2,Math.round(h/96)),scale=h/(310*pixel);
 const cx=w/(2*pixel),cy=h/(2*pixel);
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

// Hold the windup longer than the cut. Pin contact and release to the
// combat clock and leave time for the weight-dependent follow-through.
const cutFrames=[0,.05,.09,.13,.16,.20,.24,.28,.315,.345,.38,.42,.44,.47,.50,.52,.54,.57,.595];
// The approaching world sprite and the cut share the same torso anchor.
const executionScale=tier=>tier===1?2.85:tier===4?2:2.45;
export function executionFrame(art,tier,w,h,proximity=1){
 const [cx,cy]=art.torsos[tier-1];
 const scale=executionScale(tier)*h/310*proximity;
 return {X:w/2+(80-cx)*scale,Y:h/2+(64-cy)*scale,s:128*scale}
}
// Camera space is 310 units high. Center the cut on the torso or hull.
export function drawExecution(g,art,paint,tier,w,h,age,{move,landed,angle},shake,glow,ink,sleeve){
 const elapsed=age;
 age=cutFrames.findLast(t=>t<=elapsed)??0;
 const rise=(a,b)=>motionRise(age,a,b);
 const rush=motionRamp(age,0,.05,.14,.23),grab=rise(.09,.225);
 const release=rise(.44,.595);
 // A larger body holds the edge for up to 40 ms longer. Take that time
 // from the follow-through so the player regains control on the same frame.
 const bulk=resistance[tier-1],delay=.04*bulk;
 const recoil=rise(.44+delay,.56),burst=landed?1-rise(.44+delay,.6):0;
 const flying=tier===4,armor=tier===5;
 const follow=landed?1-(1-recoil)**2:0;
 const slice=move==='slice',[cx,cy]=art.torsos[tier-1];
 const bearing=Math.PI+angle;
 // Accelerate into contact. The edge catches, creeps under pressure, then
 // breaks free as the halves separate. Sample by time even on late frames.
 const wind=rise(.17,.28),drive=Math.min(1,Math.max(0,(age-.285)/.095))**2;
 const bite=landed?rise(.38,.45+delay):0;
 const through=landed?rise(.44+delay,.525+.4*delay):0;
 // Less penetration under load, then make up the distance on release.
 const pressure=bulk*bite*(1-through);
 const penetration=bite-.75*pressure;
 const size=executionScale(tier);
 const width=w*310/h;
 // Hold the stunned painting until the confirmed hit splits it.
 const tile=art.hurt(tier);
 // All strike anchors and clips stay in the original 160 x 128 space.
 const drawPart=()=>g.drawImage(tile.sheet,tile.x,tile.y,160,tile.height,-cx,-cy,160,128);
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
  const jolt=1-motionRise(elapsed,.39,.49),scale=1+.09*jolt;
  g.transform(scale,0,0,scale,-9*jolt*Math.cos(bearing),-7*jolt*Math.sin(bearing))
 }
 // The world sprite hands off to the close-up as the dash reaches it.
 if(age>=.24&&age<.57){
  g.save();
  if(landed)g.translate(0,30*recoil*recoil);
  g.globalAlpha=1-rise(.505,.57);
  if(landed){
   // Clip in the blade's coordinate system, then undo the rotation only
   // for the artwork. Both halves start in register along the same edge.
   g.rotate(angle);
   for(const side of [-1,1]){
    g.save();
    g.translate(-8*penetration*(1-follow)-(slice?36-side*26:18)*follow,side*(1+5*penetration+65*follow));
    g.beginPath();g.rect(-400,side<0?-400:0,800,400);g.clip();
    g.save();g.rotate(-angle);g.scale(size,size);drawPart();g.restore();
    // Short, broken strips of exposed fluid stay on the cut faces.
    for(let i=-6;i<6;i++){
     g.fillStyle=i%3?ink.dark:ink.body;
     g.fillRect(i*6,0,6,side*(3+(i*i+Math.floor(follow*6))%8))
    }
    g.restore()
   }
  }else{
   g.scale(size,size);
   drawPart()
  }
  g.restore()
 }
 // Pivot around the cuff so the wrist can turn without shearing the sleeve.
 function arm(image,x,y,width,angle,gauntlet=false){
  const height=width*image.height/image.width;
  g.save();g.imageSmoothingEnabled=true;g.translate(x,y);
  g.rotate(angle);
  const left=-width*.63,top=-height*.26;
  const wrist=top+height-12*width/image.width;
  const center=left+width*(gauntlet?.30:.78);
  const span=gauntlet?width*.56:Math.max(52,height*.35);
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
 if(age>.08&&release<1){
  // Pull the bracing hand clear before the edge sweeps through.
  const reach=armor?82:flying?98:73,clear=rise(.295,.37);
  const closed=age>.207&&age<.45;
  const gripX=reach+142*clear+(1-grab)*125+release*138;
  const gripY=(armor?58:flying?0:38)+97*clear+(1-grab)*235+release*240;
  arm(paint(art.reload[closed?5:0]),-gripX,gripY,closed?108:114,closed?.24:.16,true);
  // Keep the edge on the cut plane until it clears the far side.
  const travel=158+92*wind-198*drive-30*penetration-189*through;
  const recover=rise(.505+.5*delay,.595);
  const x=travel*Math.cos(angle)+38+85*recover;
  const y=travel*Math.sin(angle)+20+(1-grab)*290+245*recover;
  // Hold the contact drawing against the cut plane, then change
  // the blade, chain and knuckles together on the way out.
  const pose=through>.7?4:through>0?3:drive>.4?(slice?2:1):wind>.5?1:4;
  arm(paint(art.cuts[pose]),x,y,pose===3?202:184,angle*.55)
 }
 if(burst){
  const flash=1-rise(.45+delay,.515+.4*delay);
  if(flash)glow(0,0,114*flash,ink.bright+'ca');
  g.save();g.rotate(angle);g.globalAlpha=flash;
  // Expose the bright seam behind the blade as it pushes through.
  const edge=-24-42*penetration-203*through;
  for(const side of [-1,1]){
   g.fillStyle=ink.glint;g.fillRect(edge,side*(4+5*penetration+28*follow),182-edge,3*burst)
  }
  g.fillStyle='#fff9cd';g.beginPath();g.moveTo(edge,0);g.lineTo(0,-8);
  g.lineTo(235,0);g.lineTo(0,8);g.fill();
  g.globalAlpha=burst;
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
 if(landed)impactSpray(g,w,h,elapsed-.38,bearing,ink)
}
