// Side elevations for the player rig and floating loot. Coordinates are in
// 88 x 44 art pixels. The grip and bore marks anchor the model's hands.
export const equipment=[
 {grip:25,bore:80,reach:36,fire:'#ff921c'}, // Scatter
 {grip:24,bore:70,reach:26,fire:'#18edff'}, // Pulse
 {grip:24,bore:79,reach:33,fire:'#ff5514'}, // Nova
 {grip:23,bore:81,reach:37,fire:'#d76cff'}, // Railgun
 {grip:22,bore:80,reach:33,fire:'#36ff93'}, // Arc
 {grip:24,bore:70,reach:25,fire:'#ff5422'}, // Reapers
 {grip:14,fire:'#ff5219',blade:true}         // Fang
];
// Fast cut across the body, brief follow-through, then a slower return.
export function swing(frame){
 return [0,.28,.68,.94,1,1,.97,.92,.84,.73,.60,.46,.32,.19,.08,.02][frame]??0
}
const profiles=new Map();
export function pumpTravel(frame){
 return frame<0?0:[0,0,0,0,0,1,3,6,9,10,10,3,0,0,0,0][frame];
}
export function sideWeapon(gun,frame=-1,beat=0){
 const key=gun+'/'+(frame<0?'rest'+beat:frame);
 if(profiles.has(key))return profiles.get(key);
 const canvas=document.createElement('canvas');
 canvas.width=88;canvas.height=44;
 const g=canvas.getContext('2d');
 const ink='#0b0812',black='#211924',iron='#463c50',steel='#958ca0',silver='#dcd6df',white='#fffae7';
 const rust='#72272a',copper='#c25423',gold='#ffac40',cream='#ffe699';
 const hot=equipment[gun].fire;
 const recoil=frame<0?0:[2,5,5,4,3,2,1,1][frame]??0;
 const cycle=frame<0?beat:frame%8;
 function box(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function poly(color,...p){
  g.beginPath();
  for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.closePath();g.fillStyle=color;g.fill()
 }
 function disk(x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill()
 }
 function plate(x,y,w,h,body=iron,edge=silver){
  box(x,y,w,h,ink);box(x+1,y+1,w-2,h-2,body);
  box(x+1,y+1,w-2,1,edge);box(x+1,y+2,1,h-3,steel);box(x+2,y+h-3,w-3,2,black)
 }
 function crest(x,y,r=8){
  disk(x,y,r+1,ink);disk(x,y,r,gold);disk(x,y,r-1,rust);disk(x,y,r-2,black);
  box(x-4,y-3,8,5,cream);box(x-3,y-4,6,2,white);box(x-2,y+2,4,2,cream);
  box(x-3,y-1,2,2,ink);box(x+1,y-1,2,2,ink);box(x-1,y+1,2,1,ink);
  box(x,y+3,1,2,rust)
 }
 function grip(x,y){
  poly(ink,x-5,y,x+8,y,x+2,y+16,x-11,y+16);
  poly(iron,x-4,y+1,x+5,y+1,x,y+14,x-8,y+14);
  for(let i=0;i<3;i++)box(x-5-i,y+5+i*3,7,2,ink);
  box(x-9,y+13,11,2,steel)
 }
 if(equipment[gun].blade){
  // The hooked spine, vented fuller and hot edge share one silhouette
  // between the first-person hand and the projected fighter.
  plate(1,16,29,9,black);plate(1,14,6,13);
  for(let i=8;i<22;i+=4)box(i,17,2,6,rust);
  poly(ink,21,10,42,6,39,11,65,10,86,3,80,20,69,29,50,33,22,29);
  poly(hot,24,13,39,8,36,13,67,12,83,6,78,19,68,27,50,31,24,28);
  poly(cream,25,15,68,14,82,8,76,19,65,26,50,29,25,27);
  poly(iron,24,12,40,8,37,12,67,11,82,7,70,19,56,24,26,24);
  poly(silver,25,12,40,8,37,12,67,11,82,7,67,14,31,15);
  poly(black,27,16,69,15,55,22,27,22);
  for(let x=32;x<55;x+=6){
   poly(copper,x,17,x+4,17,x+1,21,x-3,21);
   box(x,17,2,2,gold)
  }
  poly(ink,18,4,25,7,28,17,26,26,31,35,23,34,19,27);
  poly(steel,20,7,24,9,26,19,24,26,28,33,24,32,21,26);
  crest(23,20,7)
 }else if(gun===1||gun===5){
  const dual=gun===5;
  grip(23,23);
  plate(19,17,45,11,dual?rust:iron);
  plate(27,25,15,7,black,steel);box(30,26,8,3,ink);
  plate(53,12,18,12);box(65,13,3,10,hot);
  g.save();g.translate(-recoil,0);
  plate(13,10,52,15,dual?rust:iron);
  box(17,12,43,2,dual?copper:steel);
  box(30,15,31,7,ink);
  for(let j=0;j<5;j++){
   const x=32+6*j;
   poly(j===cycle||recoil>2?white:hot,x,20,x+2,16,x+6,16,x+4,20)
  }
  plate(55,6,6,6);box(57,7,2,3,hot);
  plate(12,7,9,7);box(14,9,3,2,hot);
  if(dual){
   plate(11,14,20,16,rust,gold);box(16,16,10,10,black);crest(21,22,7)
  }else{
   box(19,25,10,2,hot);crest(22,20)
  }
  g.restore()
 }else if(gun===0){
  poly(ink,3,26,21,16,39,16,35,28,21,28,5,36);
  poly(rust,5,27,22,19,29,25,18,26,6,33);
  poly(copper,5,27,19,20,19,23,6,30);
  box(5,26,2,8,iron);grip(26,23);
  for(const y of [11,18]){
   plate(27,y,54,8,steel,white);
   box(30,y+2,49,1,silver);box(32,y+4,47,2,iron);
   box(75,y+1,3,6,ink);box(76,y+1,1,4,silver)
  }
  plate(67,7,6,6);box(69,8,2,3,'#ff401e');
  plate(15,13,24,16,rust,gold);plate(22,11,14,8);
  box(31,16,8,9,black);box(32,18,5,2,copper);
  crest(23,21);
  const x=45-pumpTravel(frame);
  plate(x,22,23,9,copper,gold);
  for(let i=0;i<5;i++)box(x+3+i*4,24,2,5,black);
  const glint=40+cycle*4;
  for(const y of [12,19])box(glint,y,3,3,white)
 }else if(gun===4){
  grip(22,22);
  plate(6,12,36,19,'#155143','#7bd6ac');
  for(let x=28;x<40;x+=4)box(x,15,2,12,'#51eda1');
  for(const s of [-1,1]){
   const gap=10+recoil;
   g.save();g.translate(0,20);g.scale(1,s);
   poly(ink,25,2,43,gap-2,68,gap+5,82,3,67,gap-3,47,gap-9,28,11);
   poly('#bb6526',28,5,44,gap-1,67,gap+3,78,6,66,gap-1,47,gap-5,30,9);
   poly(gold,31,5,45,gap-1,67,gap+2,78,6,68,gap,46,gap-3);
   poly(cream,42,gap,66,gap+3,72,gap-1,66,gap+1);
   g.restore()
  }
  crest(18,21);
  const y=20+Math.round(1.5*Math.sin(cycle*Math.PI/4)),r=10-recoil;
  disk(56,y,r+2,ink);disk(56,y,r+1,'#097354');disk(56,y,r,hot);
  disk(54,y-2,r*.65,'#99ffc1');disk(53,y-3,r*.31,white);
  for(const s of [-1,1]){
   const v=20+s*(8+cycle%4);
   poly('#a0ffeb',56,v,63,v-s*4,65,v,75,20+s*7,64,v+s*2,62,v-s)
  }
 }else if(gun===3){
  // The split muzzle stays open at pickup scale. The coils slide back
  // with the rails, while the capacitor drains and recharges in place.
  const charged=frame<0||frame>=13,flash=frame>=0&&frame<3;
  const light=flash?white:charged?hot:'#71329c';
  grip(22,22);
  poly(ink,3,13,16,11,40,13,44,28,16,29,3,33);
  plate(5,14,18,14);plate(30,12,15,20);
  box(5,16,3,14,steel);box(9,18,9,3,light);
  for(const s of [-1,1]){
   const y=20+s*(7+Math.round(recoil/2)),end=81-recoil;
   plate(33,y-4,end-32,9,iron,silver);
   box(35,y-2,end-36,2,steel);
   box(36,y-s*3,end-35,2,light);
   for(let i=0;i<3;i++){
    const x=43+i*11-recoil;
    box(x-1,y-4,9,8,ink);
    for(let j=0;j<3;j++){
     box(x+j*2,y-3,2,6,copper);box(x+j*2,y-3,1,5,gold);
     box(x+j*2,y-3,1,1,cream)
    }
   }
   plate(end-5,y-5,7,10);
   box(end-3,y-2,4,3,light);
   if(charged)box(38+cycle*5,y-s*3,4,1,white)
  }
  if(flash){box(34,18,49,5,hot);box(34,19,49,2,white)}
  else if(charged){
   const x=42+cycle*4;
   poly(white,x,15,x+2,15,x,19,x+4,20,x+1,25,x+1,21,x-3,20)
  }
  plate(11,10,26,20);
  for(const [r,color] of [[12,ink],[10,silver],[9,iron],[8,ink],[7,light],[5,'#390e5a']])disk(24,20,r,color);
  if(charged||flash){disk(24,20,4,hot);disk(24,20,2,white)}
  for(let i=0;i<4;i++)box(35,25-i*4,4,2,charged||frame>=6+i*2?hot:ink)
 }else{
  grip(21,24);
  plate(5,12,36,17,rust);plate(15,7,24,25);
  plate(34,8,42,24,black,steel);
  for(let i=0;i<5;i++){
   const x=39+i*6;
   plate(x-2,8,5,24);
   box(x+2,11,3,17,hot);box(x+2,13,2,12,i===cycle||recoil?white:gold)
  }
  plate(69,6,11,28);box(75,9,3,22,hot);
  plate(42,4,14,7);box(45,6,8,2,gold);
  disk(25,20,14,ink);disk(25,20,12,steel);disk(25,20,11,black);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4+(frame<0?cycle:frame)*Math.PI/32;
   box(24+Math.round(10*Math.cos(a)),19+Math.round(10*Math.sin(a)),3,3,gold)
  }
  crest(25,20)
 }
 profiles.set(key,canvas);
 return canvas
}

// A pickup is the same profile at a slight tilt. Keep the rarity outline
// outside the art so the weapon's own identification colors stay intact.
export function pickupFrames(gun,tier,surface){
 return Array.from({length:8},(_,beat)=>{
  const art=surface(96,50);
  art.imageSmoothingEnabled=false;
  art.translate(48,25);art.rotate(-.11);
  const source=sideWeapon(gun,-1,beat);
  if(gun===5){
   art.drawImage(source,-42,-23,98,40);
   art.drawImage(source,-57,-11,98,40)
  }else art.drawImage(source,-44,-22);
  const out=surface(100,54);
  for(const [x,y] of [[0,2],[4,2],[2,0],[2,4]])out.drawImage(art.canvas,x,y);
  out.globalCompositeOperation='source-in';out.fillStyle=tier;out.fillRect(0,0,100,54);
  out.globalCompositeOperation='source-over';out.drawImage(art.canvas,2,2);
  return out.canvas
 })
}
