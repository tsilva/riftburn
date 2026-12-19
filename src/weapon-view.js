import {equipment,swing,pumpTravel} from './armory.js';
const shotDuration=[.5,.32,.74,.66,.5,.32,.46];

// The arena supplies the same countdown as solo physics. Negative values
// carry recovery motion after the flash has ended. -1 is the idle pose.
function shotAge(gun,burst){
 return Math.max(0,(gun===5 ? .06 : .095)-burst)
}
export function firingFrame(gun,burst){
 const age=shotAge(gun,burst);
 return age>=shotDuration[gun]?-1:Math.floor(16*age/shotDuration[gun])
}

// Recolor the neutral gauntlet plates at the wrist, preserving the inlaid
// metal, glowing cores and the weapon's own material colors.
export function tintArmor(pixels,palette,width,height){
 const shades=palette.slice(0,3).map(hex=>Number.parseInt(hex.slice(1),16));
 for(let y=Math.floor(height*.63);y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  if(!pixels[i+3])continue;
  const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
  if(Math.max(r,g,b)-Math.min(r,g,b)>36||r<24||r>196)continue;
  const shade=shades[r<56?2:r>120?1:0];
  const mix=.56*Math.min(1,((y+1)/height-.63)/.18);
  for(let j=0;j<3;j++)pixels[i+j]+=(((shade>>(16-8*j))&255)-pixels[i+j])*mix
 }
}

// Gun centerlines run vertically from the wrist to the top of each sprite.
// The melee tools retain their off-axis swing pivots.
const reach=[124,102,127,123,116,102,119];
const bladeTips=[[.06,.27],[.21,.06],[.16,.22]];
function shotFlash(g,x,y,r,color,glow){
 glow(x,y,r*1.6,color+'ae');
 g.beginPath();
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,d=r*(i%2?.24:i%4?.64:1);
  g.lineTo(x+d*Math.cos(a),y+d*Math.sin(a))
 }
 g.fillStyle=color;g.fill();
 g.fillStyle='#fffee4';g.beginPath();g.arc(x,y,r*.25,0,Math.PI*2);g.fill()
}
// These short-lived streaks are part of the view model. They never roll
// additional pellets or consume randomness in the gameplay simulation.
function shotDetails(g,theme,gun,pose,fire){
 const t=pose/4;
 g.strokeStyle=fire;g.fillStyle='#fffee4';g.lineWidth=1.5;
 if(gun===1||gun===5){
  if(theme===2){
   for(let i=0;i<3;i++){
    g.beginPath();g.strokeStyle='#ffedcd88';
    g.arc(i*9-9,-8-pose*6,3+i+pose*2,0,Math.PI*2);g.stroke()
   }
  }else{
   g.fillStyle=fire;g.fillRect(-1,-18-40*t,2,theme===1?22:14);
   g.fillStyle='#fff';g.fillRect(-.5,-18-40*t,1,11)
  }
 }else if(gun===0){
  for(let i=0;i<10;i++){
   const x=theme===0?(i%5-2)*5+(i<5?-6:6):theme===1?(i<4?i-1.5:15*Math.cos(i*Math.PI/3)):(i-4.5)*6;
   const y=theme===1&&i>=4?12*Math.sin(i*Math.PI/3):i%3*3;
   g.fillRect(x*(.5+t),y-13-40*t,2,theme===2?3:6)
  }
 }else if(gun===4&&theme===0){
  g.beginPath();g.arc(0,0,23+55*t,0,Math.PI*2);g.stroke()
 }else if(gun===4&&theme===1||gun===6&&theme!==0){
  const ice=theme===1;
  for(let i=0;i<6;i++){
   const a=ice?i*Math.PI/3:Math.PI*(.17+i*.13),x=Math.cos(a),y=Math.sin(a);
   const d=10+30*t;
   g.beginPath();g.moveTo(x*d,-y*d);g.lineTo(x*(d+10),-y*(d+10));g.stroke()
  }
 }
}
export function createWeaponView(surface){
 let active,paint,hand,firing=false;
 return function drawWeapon(g,player,palette,aimY,swap,x,bottom,scale,glow,gun=player.gun){
  const {burst,ammo}=player,{hand:source,theme,fire,blade}=equipment[gun];
  if(active!==source||paint!==palette[0]){
   const {width,height}=source;
   const art=surface(width,height);
   art.drawImage(source,0,0);
   const image=art.getImageData(0,0,width,height);
   tintArmor(image.data,palette,width,height);
   art.putImageData(image,0,0);
   active=source;paint=palette[0];hand=art.canvas;firing=false
  }
  const shot=firingFrame(gun,burst);
  if(swap||player.immune>0||shot<0)firing=false;
  else if(burst>0||blade)firing=true;
  const frame=firing?shot:-1;
  const [u,v]=blade?bladeTips[theme]:[.5,gun===4&&theme===1?.25:.035];
  const height=reach[gun],width=height*hand.width/hand.height;
  const dual=gun===5;
  let muzzle;
  for(const side of dual?[-1,1]:[1]){
   const live=!dual||(ammo[gun]%2?-1:1)===side;
   const pose=live?frame:-1;
   const recoil=[.45,1,.85,.58,.35,.15][pose]??0;
   const cut=blade?swing(pose):0;
   const pump=gun===0?pumpTravel(pose):0;
   const rise=Math.sin(cut*Math.PI);
   const chop=blade&&theme===1;
   const offset=blade?37+recoil*8-cut*(chop?50:114):dual?28:0;
   const top=5-height+(blade?recoil*4-rise*(pose<6?28:-20)+(chop?cut*36:0):recoil*7+pump*.7);
   const mx=width*u,my=height*v;
   const y=bottom+scale*(top+my);
   // Rotate about the muzzle so both pistols and their tracers share a target.
   const angle=blade?-.24+(chop?.62:1.12)*cut:dual?-Math.atan2(offset*scale,y-aimY):0;
   g.save();g.translate(x,bottom);g.scale(side*scale,scale);
   g.translate(offset,top+my);g.rotate(angle);
   // Keep the cuff below the HUD even when a wrist is tilted.
   if(blade||dual)g.drawImage(hand,0,hand.height-6,hand.width,6,-mx,height-my-1,width,85);
   g.drawImage(hand,-mx,-my,width,height);
   if(live)muzzle={x:x+side*scale*offset,y};
   if(pose>=0&&pose<4){
    shotDetails(g,theme,gun,pose,fire);
    if(blade||gun===4){
     const radius=14+pose*8;
     glow(0,0,radius,fire+'9a');
     g.strokeStyle=fire;g.lineWidth=2;g.beginPath();
     g.arc(0,0,radius,blade?2.6:0,blade?4.7:Math.PI*2);g.stroke()
    }else shotFlash(g,0,0,[20,31,20,10][pose]*(dual?.74:1),fire,glow)
   }
   if(gun===0&&pose>=8){
    for(let i=0;i<2;i++){
     const t=pose-8-i;
     if(t<0)continue;
     g.save();g.translate(width*.4+t*13,44-t*(18-i*3)+2*t*t);g.rotate(.8*t+i);
     g.fillStyle=fire;g.fillRect(-6,-3,13,6);g.fillStyle='#ffdd83';g.fillRect(-6,-3,3,6);g.restore()
    }
   }
   g.restore()
  }
  return muzzle
 }
}
