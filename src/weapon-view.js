import {equipment} from './armory.js';
// Two rows per slot in arsenal.webp. The first 16 cells form the shot,
// the last eight loop at rest. Source cells include their own recoil.
const cellWidth=224,cellHeight=160,columns=12;
const slotByGun=[2,0,5,4,3,1];
const shotDuration=[.5,.32,.74,.66,.5,.32];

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
 return function drawWeapon(g,player,palette,time,swap,x,bottom,scale,glow){
  if(!atlas.naturalWidth||!atlas.complete)return;
  const {gun,burst,ammo}=player;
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
