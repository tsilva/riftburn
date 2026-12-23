// Side elevations for the player rig. Coordinates are in
// 88 x 44 art pixels. The grip and bore marks anchor the model's hands.
export const equipment=[
 {grip:25,bore:80,reach:36,fire:'#ff921c'}, // Gravebell
 {grip:24,bore:70,reach:26,fire:'#18edff'}, // Ghostlight
 {grip:24,bore:79,reach:33,fire:'#ff5514'}, // Hellmouth
 {grip:23,bore:81,reach:37,fire:'#d76cff'}, // Kingslayer
 {grip:22,bore:80,reach:33,fire:'#36ff93'}, // Black Halo
 {grip:24,bore:70,reach:25,fire:'#ff5422'}, // Spite & Malice
 {grip:14,fire:'#ff5219',blade:true}         // Chainbreaker
];
// Fast cut across the body, brief follow-through, then a slower return.
export function swing(frame){
 return [0,.28,.68,.94,1,1,.97,.92,.84,.73,.60,.46,.32,.19,.08,.02][frame]??0
}
const bladeFrames=[1,1,1,2,2,2,3,3,3,3,4,4,4,4,0,0];
export function bladeFrame(shot){return bladeFrames[shot]??0}
const profiles=new Map();
export function pumpTravel(frame){
 return frame<0?0:[0,0,0,0,0,1,3,6,9,10,10,3,0,0,0,0][frame];
}
// Both the view weapon and the pilot rig sample the same three
// exposures. Keep a white center at the bore even at sprite scale.
export function muzzleFrames(surface,gun,color){
 const {abs,atan2,cos,floor,hypot,max,min,sin}=Math;
 const ramp=[
  ['#8e1824','#ff5123','#ff9c25','#ffe462'],
  ['#1735a5','#138eff','#4dfaff','#bdffff'],
  ['#a31e10','#ff6513','#ffa326','#ffe183'],
  ['#5315bd','#a849ff','#f18bff','#99ecff'],
  ['#086052','#10c06c','#63ff92','#c2ffcd'],
  ['#b7461b','#fc8a0d','#ffcd38','#fff397']
 ][gun];
 const shades=[color+'42',...ramp,'#fffdec'];
 return [0,1,2].map(frame=>{
  const g=surface(64,64);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const u=x-31.5,v=y-31.5,r=hypot(u,v),a=atan2(v,u);
   const grit=((x*43+y*71+x*y*13)%31)/31-.5;
   const wave=sin(a*9+frame+r*.35)+cos(a*13-frame*2);
   let edge;
   switch(gun){
    // Wide scatter, forked electric arc, ragged ignition, rail
    // cross, split coil ring and a narrow twin-pistol plume.
    case 0:edge=15+5*wave+7*cos(6*a+frame*.3)-r;break;
    case 1:edge=9+19*max(0,cos(4*a+frame*.24))**9+2*wave-r;break;
    case 2:edge=19+5*sin(5*a-r*.34+frame)+3*wave-r;break;
    case 3:edge=max(13-r,30-abs(u)-abs(v)*6,22-abs(v)-abs(u)*5)+2*wave;break;
    case 4:edge=max(11-r,4-abs(r-19-frame*3)+wave*2);break;
    case 5:edge=12+14*max(0,cos(3*a+frame*.28-1.57))**4+wave*2-r;break
   }
   const d=edge+grit*4;
   if(d< -2||r>31)continue;
   const heat=1+d*.35+grit*2+sin(r*.73+wave+frame);
   const k=r<6?5:d<0?0:min(5,max(1,floor(heat)));
   g.fillStyle=shades[k];g.fillRect(x,y,1,1)
  }
  return g.canvas
 })
}

// Keep the rig's grip and bore coordinates stable across changes of map.
export function equipArt(art,slots,surface){
 if(equipment[5].profile!==art.profiles[2])profiles.clear();
 equipment[5].leftProfile=art.spite;equipment[5].leftHand=art.spiteHand;
 for(const [tier,gun] of slots.entries()){
  const weapon=equipment[gun],fire=art.flashes[tier];
  if(!weapon.blade&&(!weapon.flash||weapon.fire!==fire))weapon.flash=muzzleFrames(surface,gun,fire);
  Object.assign(weapon,{theme:art.id,fire,profile:art.profiles[tier],hand:art.hands[tier],
   reload:art.reload,cuts:art.cuts})
 }
}

export function sideWeapon(gun,frame=-1,beat=0,side=1){
 const ivory=gun===5&&side===-1;
 const key=gun+(ivory?'/ivory':'')+'/'+(frame<0?'rest'+beat:frame);
 if(profiles.has(key))return profiles.get(key);
 const canvas=document.createElement('canvas');
 canvas.width=88;canvas.height=44;
 const g=canvas.getContext('2d');
 const {fire,bore=85,blade}=equipment[gun];
 const profile=ivory?equipment[gun].leftProfile:equipment[gun].profile;
 const recoil=blade?0:[2,5,5,4,3,2,1,1][frame]??0;
 const height=Math.min(40,Math.round((bore-3)*profile.height/profile.width));
 g.imageSmoothingQuality='high';
 g.drawImage(profile,3-recoil,Math.round(20-height*.45),bore-3,height);
 if(gun===0&&pumpTravel(frame)){
  const pump=pumpTravel(frame);
  g.drawImage(canvas,48,25,22,10,48-pump,25,22,10)
 }
 if(!blade){
  g.globalCompositeOperation='source-atop';
  g.fillStyle=fire;g.globalAlpha=frame>=0&&frame<3?.52:.16;
  g.fillRect(frame<0?beat*12:0,0,frame<0?4:88,44)
 }
 profiles.set(key,canvas);
 return canvas
}

// Bake the color into the silhouette once. The middle stays untinted so
// small painted details survive against both ice and lava.
function outlined(surface,image,color,r){
 const w=image.width+2*r,h=image.height+2*r;
 const out=surface(w,h);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  out.drawImage(image,r+Math.round(r*Math.cos(a)),r+Math.round(r*Math.sin(a)))
 }
 out.globalCompositeOperation='source-in';out.fillStyle=color;out.fillRect(0,0,w,h);
 out.globalCompositeOperation='source-over';out.drawImage(image,r,r);
 return out.canvas
}

// Paint in a 48-pixel grid. The enamel stays fixed while the stones
// shed sparks and the light catches the raised metal edges.
function sparkle(g,x,y,w,h,color,orb,time){
 const frame=Math.floor(time*12)&7;
 const unit=Math.max(1,Math.round(h/68));
 function star(u,v,r){
  r=Math.min(r,Math.ceil(h/14));
  const px=Math.round(x+w*u),py=Math.round(y+h*v);
  g.fillStyle=color;
  g.fillRect(px-unit,py-r*unit,unit*3,unit*(2*r+1));
  g.fillRect(px-r*unit,py-unit,unit*(2*r+1),unit*3);
  g.fillStyle='#fffee6';
  g.fillRect(px,py-(r-1)*unit,unit,unit*(2*r-1));
  g.fillRect(px-(r-1)*unit,py,unit*(2*r-1),unit)
 }
 const r=[1,2,4,3,2,1,0,0][frame];
 if(r)star(-.22,-.31,r);
 if(orb){
  for(let i=0;i<5;i++){
   const k=(i*3+frame)&7;
   const u=(i&1?1:-1)*(.46+.06*Math.sin(i+k));
   star(u,.39-k*.125,k===3?3:1)
  }
 }else if(frame>4)star(.29,.2,frame===6?3:1)
}

// Tight crop rectangles in the 768px sheet. Ammo follows internal weapon
// IDs, not keyboard slots. Keep orb names independent of spawn order.
export function collectibleArt(surface,sheet,ammoColors,powers,supplyColors){
 function crop(x,y,w,h){
  const cell=surface(w,h);
  cell.drawImage(sheet,x,y,w,h,0,0,w,h);
  return cell.canvas
 }
 const ammo=[
  [398,37,164,141],[587,6,173,179],[36,194,122,184],
  [222,196,132,182],[407,204,146,170],[578,220,188,140]
 ].map((rect,i)=>outlined(surface,crop(...rect),ammoColors[i],7));
 const orbs={};
 const kinds=['BERSERK','OVERDRIVE','VAMPIRE','PHANTOM','HASTE','FROSTBITE'];
 kinds.forEach((kind,i)=>{
  const jewel=crop(i%4*192+4,i<4?385:577,184,184);
  orbs[kind]=outlined(surface,jewel,powers[kind].color,5)
 });
 return {
  h:outlined(surface,crop(14,18,166,165),supplyColors.h,7),
  a:outlined(surface,crop(197,9,180,180),supplyColors.a,7),
  ammo,orbs,sparkle,plate:crop(401,578,158,184),kit:crop(579,596,184,144)
 }
}

// Sample the original profiles directly. The smaller player rig would
// otherwise downsample the engraving twice before the camera sees it.
export function pickupFrames(gun,tier,surface){
 const {profile,leftProfile}=equipment[gun];
 const art=surface(276,138);
 art.translate(138,69);art.rotate(-.11);
 art.imageSmoothingQuality='high';
 if(gun===5){
  art.drawImage(leftProfile,-45,-54,158,88);
  art.drawImage(profile,-113,-29,158,84)
 }else{
  const w=Math.min(246,110*profile.width/profile.height);
  const h=w*profile.height/profile.width;
  art.drawImage(profile,-w/2,-h/2,w,h)
 }
 const base=outlined(surface,art.canvas,tier,6);
 return Array.from({length:8},(_,beat)=>{
  const frame=surface(base.width,base.height);
  frame.drawImage(base,0,0);
  frame.globalCompositeOperation='source-atop';
  frame.fillStyle='#fff9df38';
  frame.fillRect(26+beat*32,0,12,base.height);
  return frame.canvas
 })
}

// End-over-end exposures, from the brass primer to the dark open mouth.
// The world model uses one pixel per cell and the close-up uses two.
const casings=[
 ['########','#G++++c#','#Gccccd#','########'],
 ['  ######',' #G+++c#','#G+cccd#','#Gccd##',' ####'],
 [' ### ','#G++#','#GdG#','#dGG#',' ### '],
 ['######','#c+++G#','#dcc+GG#',' ##ccdG#','   ####'],
 ['########','#c++++G#','#dccccG#','########'],
 ['  #####',' #d++G#','#c+ccG#','#ddcd#',' ####'],
 [' ### ','#c++#','#d#c#','#dcc#',' ### '],
 ['#####','#G++c#','#Gccc+#',' ##cdd#','   ###']
];
export function drawCasing(g,frame,gun,pixel){
 const rows=casings[frame&7];
 const body=gun===0?'#d3371d':gun===1?'#53bdf9':'#cb7d28';
 const shadow=gun===0?'#771a0c':gun===1?'#2762ac':'#87471e';
 for(let y=0;y<rows.length;y++){
  const row=rows[y];
  for(let x=0;x<row.length;x++){
   const cell=row[x];
   if(cell===' ')continue;
   g.fillStyle=cell==='#'?'#1b1017':cell==='+'?'#fff2b8':cell==='G'?'#ffbb48':cell==='c'?body:shadow;
   g.fillRect((x-(rows.length===4?4:3))*pixel,(y-2)*pixel,pixel,pixel)
  }
 }
}
