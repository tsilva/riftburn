import {equipment,sideWeapon,swing} from './armory.js';
// Two rows per slot in arsenal.webp. The first 16 cells form the shot,
// the last eight loop at rest. Source cells include their own recoil.
const cellWidth=224,cellHeight=160,columns=12;
const slotByGun=[2,0,5,4,3,1];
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

export function tintArmor(pixels,palette){
 const colors=palette.slice(0,3).map(hex=>Number.parseInt(hex.slice(1),16));
 // The atlas reserves #00ff01, #00ff02 and #00ff03 for paint, rim and shadow.
 for(let i=0;i<pixels.length;i+=4){
  if(pixels[i]!==0||pixels[i+1]!==255)continue;
  const shade=colors[pixels[i+2]-1];
  if(shade===undefined)continue;
  pixels[i]=shade>>16;pixels[i+1]=(shade>>8)&255;pixels[i+2]=shade&255;
 }
}

function drawFang(g,gun,pose,palette,time,x,bottom,scale,glow){
 const t=swing(pose),lift=Math.sin(t*Math.PI);
 const [paint,rim,shade]=palette,ink='#100c17',iron='#433945';
 const cut=pose>=0&&pose<6;
 const handX=100-158*t,handY=-48-(cut?38:-10)*lift+12*t+Math.sin(time*3)*2;
 function plate(color,...points){
  g.beginPath();
  for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
  g.closePath();g.fillStyle=color;g.fill()
 }
 g.save();g.translate(x,bottom);g.scale(scale,scale);
 if(cut&&pose>0&&pose<5){
  // The leading edge crosses the reticle during the first three frames.
  g.beginPath();g.moveTo(98,-196);
  g.quadraticCurveTo(-4,-215,handX-98*t,handY-130+94*t);
  g.quadraticCurveTo(-4,-193,98,-196);
  g.fillStyle=pose<4?'#ff8b3099':'#ff611738';g.fill()
 }
 g.translate(handX,handY);
 // Anchor the gauntlet to the wrist as the blade crosses the body.
 const elbow=60+125*t;
 plate(ink,-20,7,18,-15,elbow+48,95,elbow-30,110);
 plate(shade,-15,7,17,-10,elbow+37,95,elbow-25,105);
 plate(paint,-11,6,16,-7,elbow+32,95,elbow+3,100);
 plate(rim,11,-7,17,-8,elbow+35,95,elbow+28,94);
 // Layered wrist seal and inset brass fasteners.
 g.save();g.rotate(-Math.atan2(elbow,100));
 g.fillStyle=ink;g.fillRect(-21,9,44,13);
 g.fillStyle=shade;g.fillRect(-19,11,40,9);
 g.fillStyle=rim;g.fillRect(-18,11,38,2);
 for(const u of [-15,15]){
  g.fillStyle=ink;g.fillRect(u-2,14,5,5);
  g.fillStyle='#ffbb59';g.fillRect(u-1,15,3,2)
 }
 for(let v=26;v<=40;v+=6){
  plate(ink,-8,v,8,v,6,v+4,-10,v+4);
  g.fillStyle=shade;g.fillRect(-6,v+1,11,1)
 }
 g.restore();
 g.rotate(-.43-1.42*t+(cut?.16:-.12)*lift);
 g.save();g.rotate(-Math.PI/2);g.scale(2,-2);
 glow(42,5,21,'#ff44004d');
 g.drawImage(sideWeapon(gun),-equipment[gun].grip,-20);
 g.restore();
 // Four articulated finger plates with a contrasting thumb and cuff.
 for(let i=0;i<4;i++){
  const y=-15+8*i,w=27-Math.abs(1-i)*3;
  g.fillStyle=ink;g.fillRect(-15,y,w,10);
  g.fillStyle=iron;g.fillRect(-13,y+1,w-4,6);
  g.fillStyle=paint;g.fillRect(-12,y+1,12,5);
  g.fillStyle=rim;g.fillRect(-12,y+1,10,1)
 }
 plate(ink,0,-12,14,-19,23,-12,21,12,8,16,5,5,11,-4,1,-1);
 plate(paint,2,-11,14,-16,20,-11,18,10,10,12,8,6,15,-7,3,-4);
 plate(rim,2,-11,14,-16,20,-11,13,-13,4,-9);
 g.restore()
}

export function createWeaponView(url,surface){
 const atlas=new Image();
 atlas.src=url;
 let active=-1,paint=null,strip=null,firing=false;
 function prepare(gun,palette){
  const width=columns*cellWidth,height=2*cellHeight;
  // Retain just the equipped gun, even across a full 32-player roster.
  strip??=surface(width,height);
  strip.clearRect(0,0,width,height);
  strip.drawImage(atlas,0,slotByGun[gun]*height,width,height,0,0,width,height);
  const image=strip.getImageData(0,0,width,height);
  tintArmor(image.data,palette);
  strip.putImageData(image,0,0);
  active=gun;paint=palette[0];
 }
 return function drawWeapon(g,player,palette,time,swap,x,bottom,scale,glow,gun=player.gun){
  const {burst,ammo}=player;
  if(equipment[gun].blade){
   firing=false;
   const pose=swap||player.immune>0||player.lastGun!=null?-1:firingFrame(gun,burst);
   drawFang(g,gun,pose,palette,time,x,bottom,scale,glow);
   return
  }
  if(!atlas.naturalWidth||!atlas.complete)return;
  if(gun!==active||paint!==palette[0]){
   prepare(gun,palette);
   firing=false;
  }
  // Both solo physics and arena snapshots count burst down past zero.
  // Never start a cycle from residual cooldown on a switch or respawn.
  if(swap>0||player.immune>0)firing=false;
  else if(burst>0)firing=true;
  const age=shotAge(gun,burst);
  const shot=firingFrame(gun,burst);
  if(shot<0)firing=false;
  const frame=firing?shot:16+Math.floor(time*10)%8;
  const mirror=gun===5&&firing&&ammo[gun]%2===1;
  const top=bottom-cellHeight*scale;
  g.save();
  g.translate(x,top);
  g.scale(mirror?-scale:scale,scale);
  if(firing&&age<.105){
   const radius=(gun===1||gun===5?42:68)*(1-age/.105);
   glow(gun===5?-42:0,gun===5?67:gun===3?34:52,radius,equipment[gun].fire+'aa');
  }
  g.drawImage(strip.canvas,frame%columns*cellWidth,Math.floor(frame/columns)*cellHeight,
   cellWidth,cellHeight,-cellWidth/2,0,cellWidth,cellHeight);
  g.restore();
 };
}
