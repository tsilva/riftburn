// Store just one copy of each repeating panorama. Keep the sky separate
// from wall and floor samples so filtering never crosses into the tiles.
function panorama(pixels,width=2048,height=512,repeats=1){
 return {pixels,width,height,repeats}
}

// The 512 × 256 block under the sky holds eight wall faces above four floors.
export function createFrost(sheet,surface){
 const g=surface(2048,768);
 g.drawImage(sheet,0,0);
 const horizon=panorama(new Uint32Array(g.getImageData(0,0,2048,512).data.buffer));
 const pixels=(x,y,w,h)=>new Uint32Array(g.getImageData(x,y+512,w,h).data.buffer);
 const [glacier,fracture,seal,rune,hand,sword,blocks,edge]=
  Array.from({length:8},(_,i)=>pixels(i*64,0,64,128));
 const [ice,snow,glass,stone]=Array.from({length:4},(_,i)=>
  Array.from({length:4},(_,q)=>pixels(i*128+(q&1)*64,128+(q>>1)*64,64,64)));
 const mirror=face=>face.map((_,i)=>face[i^63]);
 const cliff=[glacier,fracture,mirror(glacier),mirror(fracture)];
 const tex={'#':glacier,P:fracture,T:seal,B:rune,W:hand,edge,f:ice[0],d:snow[0],'~':ice[0]};
 function dressCell(cell){
  // All four half-cells share a face. Keep the floor pattern continuous
  // across tile boundaries, even when looking under the crossing.
  const {bx,by,kind,span,under,ceiling,tread,grate,top}=cell;
  const variant=(bx*7+by*11+(bx*by%5)*3)%13;
  cell.riserArt=cliff[variant%4];
  if(kind==='#'||kind==='P')cell.wallArt=kind==='P'&&variant<6?blocks:cell.riserArt;
  if(kind==='W')cell.wallArt=variant<7?hand:sword;
  const deck=!under&&(span?.kind==='knife'||span?.kind==='prism');
  const material=ceiling||deck?glass:kind==='~'?ice:tread||top<0?stone:grate||cell.solid?snow:ice;
  cell.floorArt=material[(bx&1)+2*(by&1)]
 }
 return {tex,horizon,dressCell}
}

// The skyline spans the top of the atlas. Below it, 64 × 128 wall faces
// flank four two-meter floor patterns. The last column holds lava and steel.
export function createFoundry(sheet,surface){
 const g=surface(2048,640);
 g.drawImage(sheet,0,0);
 const pixels=(x,y,w,h)=>new Uint32Array(g.getImageData(x,y,w,h).data.buffer);
 const horizon=panorama(pixels(0,0,2048,512));
 const face=i=>pixels(i*64,512,64,128);
 const [brace,piston,kiln,gear,furnace,gauge,vent,plating,pipes,chain,hammer,frame]=
  Array.from({length:12},(_,i)=>face(i));
 const stack=face(20),burner=face(21),duct=face(22);
 const [steel,coals,tread,grid]=Array.from({length:4},(_,i)=>
  Array.from({length:4},(_,q)=>pixels(768+i*128+(q&1)*64,512+(q>>1)*64,64,64)));
 const roof=pixels(1472,576,64,64);
 const tex={'#':brace,P:piston,T:kiln,B:gear,W:furnace,f:steel[0],d:coals[0],'~':pixels(1472,512,64,64)};
 const panels=[brace,plating,frame,hammer,plating];
 const bays=[gear,vent,gauge,chain];
 function dressCell(cell){
  const {bx,by,kind,span,under,solid,grate}=cell;
  // Pick once per world tile so the half-cells and both renderers agree.
  // Leave piston faces on tex.P so they follow the animation clock.
  const variant=bx*7+by*11+bx*by%5;
  if(kind==='#')cell.wallArt=panels[variant%panels.length];
  if(kind==='B')cell.wallArt=bays[(bx+3*by)&3];
  if(kind==='P'&&variant%3)cell.wallArt=variant%2?pipes:duct;
  if(kind==='T'&&cell.top-cell.base>5)cell.wallArt=stack;
  if(kind==='W'&&variant%4===0)cell.wallArt=burner;
  if(solid){cell.floorArt=roof;return}
  if(kind==='~'&&!cell.ceiling)return;
  const floor=cell.tread?tread:span&&!under?grid:grate?coals:steel;
  cell.floorArt=floor[(bx&1)+2*(by&1)]
 }
 return {tex,horizon,dressCell}
}

function tallyPress(surface){
 const g=surface(96,96);
 const gold=['#481f1c','#c77534','#fff1ad','#ec9b45','#98431f','#592719','#dc8c38','#fff199','#71351c'];
 const iron=['#180f18','#63403a','#ac7760','#583636','#2d1f24','#160f19','#673a30','#975835','#2e1b21'];
 const jade=['#071d25','#158283','#43d3ac','#146762','#0b373c','#06171b','#147879','#216d66','#11212c'];
 function metal(x,w,palette){
  const grad=g.createLinearGradient(x,0,x+w,0);
  palette.forEach((v,k)=>grad.addColorStop(k/(palette.length-1),v));return grad
 }
 function band(x,y,w,h,palette,b=2){
  const grad=metal(x,w,palette);
  g.fillStyle='#190f18';g.fillRect(x-1,y-1,w+2,h+2);
  g.fillStyle=grad;g.fillRect(x,y,w,h);
  g.fillStyle='#fff3c199';g.fillRect(x,y,w,1);
  g.fillStyle='#1f061972';g.fillRect(x,y+h-b,w,b)
 }
 function coin(x,y,r,colors){
  const grad=g.createLinearGradient(x-r*.5,y-r,x+r*.6,y+r);
  colors.forEach((v,k)=>grad.addColorStop(k/(colors.length-1),v));
  g.fillStyle=grad;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
 }
 band(30,0,36,22,iron);
 for(let x=33;x<66;x+=7)band(x,2,4,16,gold);
 band(26,0,44,5,gold);
 band(22,14,52,10,gold);
 band(16,21,64,10,iron);
 band(9,25,78,50,iron);
 band(12,32,72,37,jade);
 for(const x of [6,74]){
  band(x,29,16,45,gold);
  band(x+3,33,10,34,iron);
  band(x+5,35,6,30,gold)
 }
 band(5,24,86,8,gold);
 band(4,68,88,10,gold);
 band(2,76,92,11,iron);
 band(0,83,96,7,gold);
 band(3,90,90,6,iron,1);
 for(let x=6;x<94;x+=7){
  g.fillStyle='#180d16';g.fillRect(x,77,4,5);
  g.fillStyle='#ff5a18';g.fillRect(x+1,78,2,4);
  g.fillStyle='#ffdc63';g.fillRect(x+1,80,2,2)
 }
 for(const x of [10,21,75,86])for(const y of [28,72])coin(x,y,2.4,['#fff9b9','#d58237','#35141a']);
 coin(48,50,28,['#210d12','#452022','#160e19']);
 coin(48,50,26,['#fff6b8','#d88934','#87421d','#f4ac52','#63311b']);
 coin(48,50,23,['#53211c','#983c19','#ffb954']);
 for(let j=0;j<28;j++){
  const t=j*Math.PI/14;
  coin(48+21*Math.cos(t),50+21*Math.sin(t),1,['#ffdb7c','#85441b'])
 }
 coin(48,50,19,['#ffc46d','#ec9038','#823414']);
 coin(48,50,17,['#160f1a','#2e1720','#6c2d22']);
 // Match Tally's hanging scales.
 g.beginPath();g.moveTo(48,34);
 for(const [x,y] of [[52,40],[50,41],[61,44],[62,46],[50,45],[50,57],[56,61],[56,63],
  [40,63],[40,61],[46,57],[46,45],[34,46],[35,44],[46,41],[44,40]])g.lineTo(x,y);
 g.closePath();
 for(const x of [38,58]){
  g.moveTo(x-5,52);g.lineTo(x+5,52);g.quadraticCurveTo(x,62,x-5,52)
 }
 g.fillStyle='#ffe397';g.fill();
 g.strokeStyle='#ffb849';g.lineWidth=1.2;g.beginPath();
 for(const x of [38,58]){
  g.moveTo(x-4,52);g.lineTo(x,45);g.lineTo(x+4,52)
 }
 g.stroke();
 coin(48,43,3.2,['#ffffe0','#64ffba','#045144']);
 return g.canvas
}

function mintAttacks(surface){
 const heat=['#280f1d','#72202a','#cc3119','#ff651a','#ffb331','#fff18a','#fffde0'];
 const brass=['#100d17','#291725','#44252b','#713d32','#a45a36','#d98a42','#ffc46b','#fff5b2'];
 const iron=['#0f0b18','#201a27','#3f3140','#655360','#907578','#be9988','#ffe3aa','#fffbe1'];
 const {abs,sin,cos,hypot,round,min,max,floor}=Math;
 const tone=(metal,k)=>metal[max(0,min(7,floor(k)))];
 const grain=(x,y)=>((x*43+y*71+x*y*7)%29)/29-.5;
 // Four hooked cutters share a white-hot hub. A quarter turn loops seamlessly.
 const blades=Array.from({length:8},(_,i)=>{
  const g=surface(64,64),a=i*Math.PI/16,c=Math.cos(a),s=Math.sin(a);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   let u=(x-31.5)*c+(y-31.5)*s,v=(y-31.5)*c-(x-31.5)*s;
   if(Math.abs(v)>Math.abs(u))[u,v]=[v,-u];
   if(u<0){u=-u;v=-v}
   const r=Math.hypot(u,v),ridge=v+u*u/84-1;
   const edge=Math.min(10-u*.32+ridge,14-u*.46-ridge);
   if(r>31||r>11&&edge<0)continue;
   const n=grain(x,y),face=ridge<0;
   const stud=abs(u-8)<1.4&&abs(v)<1.4;
   const cut=abs(ridge+1+.12*u)<.65;
   const color=r<4?heat[6]:r<6?heat[4]:stud?brass[7]:
    r<10?tone(brass,4+cos(r*2)*2+n*2+(v<0?1:-1)):r<11?iron[0]:
    edge<1?heat[2]:edge<2?heat[5]:cut?heat[6]:
    face?tone(brass,5+sin(u*.52)*1.3+n*3):
    edge<3?heat[3]:tone(iron,2+abs(ridge)*.38+n*2);
   g.fillStyle=color;g.fillRect(x,y,1,1)
  }
  return g.canvas
 });
 // A fluted piston drives a riveted die. The center carries the
 // Mint's hot coin, recessed into the housing above four steel teeth.
 const ram=surface(96,96);
 for(let y=0;y<96;y++)for(let x=0;x<96;x++){
  const u=x-47.5,v=y-43,d=abs(u),n=grain(x,y)*1.65;
  const r=hypot(u,v),light=(-u-v)/max(r,1);
  let color;
  if(y<25&&d<21){
   const flute=d%7;
   color=tone(iron,2+n+4*cos((flute-2)*.7)-d*.056);
   if(y%13<4)color=tone(brass,[6,4,2,0][y%13]+n)
  }
  if(y>=16&&y<30&&d<32-abs(23-y)*.6){
   color=tone(brass,1+n+4*max(0,cos((y-19)*.82))+sin(u*.42))
  }
  if(y>=23&&y<64&&d<45-max(0,30-y, y-57)){
   const rim=min(y-23,64-y,45-d);
   color=tone(iron,2.4+n+sin(u*.52)+cos(y*.31));
   if(rim<5)color=tone(brass,[0,6,5,3,1][floor(rim)]+n);
   else if(d>18&&d<34&&abs(v)<12){
    const slat=(floor(d)+floor(y/5))%6;
    color=slat<3?tone(brass,slat*2+n):heat[abs(v)<7?4:2]
   }
   for(const offset of [-9,9]){
    const bolt=hypot(d-37,v-offset);
    if(bolt<4)color=bolt>3?iron[0]:tone(brass,4+n-(v-offset)*1.6)
   }
  }
  if(y>=59&&y<73&&d<48){
   const band=y-59;
   color=tone(brass,[0,6,4,3,1,0,1,3,5,6,3,2,1,0][band]+n);
   if(band>=4&&band<8&&d<45)color=d%12<2?iron[1]:heat[band-1]
  }
  if(y>=73){
   const z=y-73,k=x%24-11.5,w=12-z*.49;
   if(abs(k)<w){
    const bevel=w-abs(k);
    color=bevel<1.6?heat[4]:k<0?tone(iron,4+n+z*.08+cos(k*.45)):
     tone(iron,1.4+n+z*.1);
    if(abs(k)<1||z>19)color=heat[5]
   }
  }
  if(r<21){
   const tooth=cos(Math.atan2(v,u)*16);
   color=r>19?iron[0]:r>13?tone(brass,3+2*light+n+tooth+2*cos(r*2)):
    r>11?heat[4]:tone(iron,1.6+light+n);
   // Embossed pointed crown with a white-hot center.
   if(abs(v)<8&&d<8&&v>abs(d-3.5)*-2&&v<7-d*.53)color=tone(brass,5+light+n);
   if(d+abs(v+3)*.51<2.6)color=heat[6]
  }
  if(color){ram.fillStyle=color;ram.fillRect(x,y,1,1)}
 }
 // Both dies land on the same baseline and throw the same sparks.
 const impacts=press=>Array.from({length:5},(_,i)=>{
  const g=surface(192,128);
  g.drawImage(press,48,0);
  for(const side of [-1,1])for(let n=0;n<27;n++){
   const t=i+1,vx=6+n%9*1.35,vy=5+n*17%20;
   const x=96+side*(n*29%48+vx*t*.72),y=94-vy*t*.84+2.9*t*t;
   for(let j=0;j<6-i;j++){
    const c=j<1?6:j<3?4:2;
    g.fillStyle=heat[c];
    g.fillRect(round(x-side*j*vx*.14),round(y+j*(vy*.84-5.8*t)*.18),j<2?3:2,2)
   }
  }
  return g.canvas
 });
 const die=press=>({press,strike:impacts(press)});
 return {blades,tally:die(tallyPress(surface)),mintmaster:die(ram.canvas)}
}

// Four metres of the sluice just south of the north bridge. Bake the iris
// once, then move it behind the lids and the same scrolling water as the
// rest of the channel. Both renderers sample this patch at 64 texels/m.
export function sluiceEye(pool){
 const pixels=new Uint32Array(256*192),iris=new Uint32Array(128*128);
 for(let y=-64;y<64;y++)for(let x=-64;x<64;x++){
  const r=Math.hypot(x,y),a=Math.atan2(y,x);
  const fibers=Math.sin(47*a+r*.15)*.1+Math.cos(73*a-r*.08)*.12+Math.sin(121*a-r*.2)*.08;
  const gold=Math.max(0,Math.min(1,1.21-r/63+fibers));
  const slit=Math.abs(x)-13*(1-(y/47)**2);
  const glint=(x+16)**2+(y+21)**2<32||(x+6)**2+(y+25)**2<5;
  iris[x+64+(y+64)*128]=glint?0xb7faff:slit<0||r>59?0x100806:
   slit<2?0x4abaff:r>54?0x142954:(45+gold*209)|((27+gold*136)<<8)|((18+gold*21)<<16)
 }
 let last,gazeX=0,gazeY=0;
 function update(tick,x,y){
  if(tick===last)return;
  const elapsed=last==null||tick<last?1:tick-last;
  last=tick;
  const dx=x-9.5,dy=y-15.5,dist=Math.hypot(dx,dy,2);
  const ease=1-Math.exp(-elapsed/5);
  gazeX+=(dx/dist*41-gazeX)*ease;
  gazeY+=(dy/dist*24-gazeY)*ease;
  const flow=(tick&63)*64,cx=Math.round(gazeX),cy=Math.round(gazeY);
  for(let v=0;v<192;v++){
   const ripple=Math.round(1.6*Math.sin(v*.17+tick*.6)+.6*Math.sin(v*.51-tick*.8));
   const j=v-96,iy=j-cy;
   for(let u=0;u<256;u++){
    const water=pool[((u+32)&63)+((64*v+flow)&4095)];
    const i=u-128+ripple,lid=68-i*i/193-Math.abs(j);
    const at=v*256+u;
    if(lid<=-12){pixels[at]=water;continue}
    const ix=i-cx;
    const ink=lid<1?0x251610:lid<4?0x38517b:
     Math.abs(ix)<64&&Math.abs(iy)<64?iris[64+ix+128*(64+iy)]:0x211412;
    // Let the brightest surface reflections break across the eye.
    const alpha=Math.min(1,(lid+12)/12)*(.69-(water&255)/420);
    let color=0xff000000;
    for(let shift=0;shift<24;shift+=8){
     const base=water>>shift&255;
     color|=(base+alpha*((ink>>shift&255)-base))<<shift
    }
    pixels[at]=color
   }
  }
 }
 return {pixels,update}
}

// The mint sheet packs a sunset above a three-column material atlas and
// the chipped die. Decode only on a visit, then keep the native ray textures.
export function createMint(sheet,surface){
 function sample(w,h,draw){
  const g=surface(w,h);
  g.imageSmoothingEnabled=true;
  g.imageSmoothingQuality='high';
  draw(g);
  return new Uint32Array(g.getImageData(0,0,w,h).data.buffer)
 }
 const horizon=panorama(sample(2048,512,g=>g.drawImage(sheet,0,0)),2048,512,3);
 function tile(x,y,h=64){
  return sample(64,h,g=>g.drawImage(sheet,x,y+256,124,118,0,0,64,h))
 }
 const stone=tile(2,259),salt=tile(130,259);
 const tex={
  '#':new Uint32Array([...stone,...stone]),
  P:new Uint32Array([...stone,...salt]),
  W:tile(130,505,128),B:tile(2,505,128),
  f:tile(2,386),d:tile(258,259),drain:tile(258,386),'~':tile(130,386)
 };
 tex.T=tex.B;
 // Carry the riveted brass band from the cover blocks over the arches.
 tex.lintel=tex.B.slice(26*64,38*64);
 for(const wall of [tex['#'],tex.P])wall.set(tex.lintel,0);
 // Trace the missing quarter and chain silhouettes instead of painting a
 // rectangle of sky over the real skyline as the player changes position.
 const die=surface(384,768);
 die.translate(0,384);
 // Hang both ends out of view, including when aiming above the crown.
 for(const x of [25,371])for(let i=0;i<24;i++){
  const w=i%2?7:13;
  die.strokeStyle='#130e19';die.lineWidth=7;
  die.strokeRect(x-w/2,-16*i-20,w,21);
  die.strokeStyle=i%2?'#895331':'#d08c43';die.lineWidth=3;
  die.strokeRect(x-w/2,-16*i-20,w,21)
 }
 die.beginPath();
 die.moveTo(12,0);die.lineTo(40,0);die.lineTo(73,98);
 die.bezierCurveTo(145,17,257,22,337,97);
 die.lineTo(360,0);die.lineTo(384,0);die.lineTo(354,115);
 die.quadraticCurveTo(394,185,375,261);
 for(const [x,y] of [[342,276],[318,301],[285,316],[281,338],[249,367],[209,374]])
  die.lineTo(x,y);
 die.bezierCurveTo(59,376,-31,236,48,114);
 die.closePath();die.clip();
 die.drawImage(sheet,384,512,384,384,0,0,384,384);
 // Brass drain mouths over a barred recess and a short loop of falling water.
 const outlets=Array.from({length:8},(_,frame)=>{
  const pixels=tex.P.slice();
  for(let y=10;y<128;y++)for(let x=3;x<61;x++){
   const d=Math.hypot(x-32,Math.min(0,y-40)),i=x+y*64;
   if(d<26&&y<62)pixels[i]=d>23?0xff409fe5:d>20?0xff164469:x%7<2?0xff46515d:0xff221b18;
   if(y>54&&Math.abs(x-32)<14+(y-55)*.12){
    const t=(y-frame*4+x*11+(x>>2)*7)&31;
    pixels[i]=t<4?0xfffef3df:t<11?0xffe6c19a:t<24?0xffc3995e:0xff73501c
   }
  }
  return pixels
 });
 return {theme:3,tex,horizon,outlets,watcher:sluiceEye(tex['~']),relic:Array(8).fill(die.canvas),attacks:mintAttacks(surface)}
}

// The top strip spans one quarter turn. The lower atlas holds the nine
// Orchard materials at left and the transparent crown at right.
export function createOrchard(sheet,surface){
 // Keep the bright bone and saturated reds for the living monsters. Grade
 // bark, tiles and sky once at load time, preserving canopy transparency.
 function sceneryPixels(g){
  const {width,height}=g.canvas;
  const data=g.getImageData(0,0,width,height).data;
  for(let i=0;i<data.length;i+=4){
   const gray=(data[i]+2*data[i+1]+data[i+2])*.25;
   data[i]=data[i]*.43+gray*.19+15;
   data[i+1]=data[i+1]*.43+gray*.19+12;
   data[i+2]=data[i+2]*.43+gray*.19+24
  }
  return new Uint32Array(data.buffer)
 }
 function sample(w,h,draw){
  const g=surface(w,h);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  draw(g);
  return sceneryPixels(g)
 }
 const horizon=panorama(sample(1536,512,g=>{
  g.fillStyle='#484e19';g.fillRect(0,0,1536,108);
  for(const x of [-768,768])g.drawImage(sheet,0,0,1536,384,x,106,1536,406)
 }),1536,512,4);
 function tile(x,y,h=64){
  return sample(64,h,g=>g.drawImage(sheet,x*128+1,385+y*128,126,126,0,0,64,h))
 }
 const stone=tile(0,0),bark=tile(1,0,128),chest=tile(2,0,128);
 const tex={'#':new Uint32Array([...stone,...stone]),P:new Uint32Array([...stone,...stone]),
  T:bark,B:chest,W:tile(1,2,128),f:tile(0,1),d:tile(1,1),'~':tile(2,1)};
 const strap=chest.slice(19*64,28*64);
 for(const wall of [tex.P,tex['#']])wall.set(strap);
 tex.P.set(strap,119*64);
 tex.banner=sample(64,128,g=>g.drawImage(sheet,0,768,96,192,0,0,64,128));
 tex.harvest=sample(64,128,g=>{
  g.drawImage(sheet,0,384,128,128,0,0,64,128);
  g.drawImage(sheet,96,768,96,192,0,25,64,79)
 });
 // Break up the rows of identical staples on the great trees.
 tex.trunk=sample(64,128,g=>{
  g.drawImage(sheet,130,385,124,126,0,0,64,128);
  g.drawImage(sheet,130,385,124,39,0,37,64,52)
 });
 const tree=surface(768,384);
 tree.drawImage(sheet,384,384,1152,576,0,0,768,384);
 // Mirror the leafy outer bough to make freestanding trees on each side.
 const ash=surface(360,384);
 for(let i=0;i<2;i++){
  ash.save();
  if(i){ash.translate(360,0);ash.scale(-1,1)}
  ash.drawImage(tree.canvas,0,0,180,384,0,0,180,384);
  ash.restore()
 }
 const roots=[0,1].map(side=>{
  const g=surface(244,256);
  g.drawImage(tree.canvas,side?524:0,128,244,256,0,0,244,256);
  return g
 });
 const trees=[];
 function planter(g,base,width,height){
  const {width:w,height:h}=g.canvas;
  const pixels=sceneryPixels(g);
  return (x,y,axis)=>trees.push({x,y,base,width,height,axis,w,h,pixels})
 }
 // Two fixed arches meet at the heart, one over each approach.
 const arch=planter(tree,1.51,14.33,5.62);
 arch(18.5,18.5,'x');arch(18.5,18.5,'y');
 const sapling=planter(ash,-.1,4.92,5.25);
 for(const y of [14.5,22.5])for(const x of [14.2,22.8])sapling(x,y);
 for(const side of [0,1]){
  const root=planter(roots[side],-.05,2.04,2.14);
  for(const y of [17.12,19.88])root(side?20.84:16.16,y)
 }
 return {theme:4,tex,horizon,trees,paintTrees:orchardCanopy(trees)}
}

// Project the bark and foliage onto fixed vertical planes. The world depth
// clips each texel, but a decorative branch never hides a fighter or a shot.
export function orchardCanopy(trees){
 function mix(a,b,t,mask){
  return (((a&mask)*t+(b&mask)*(256-t))>>>8)&mask
 }
 return (buf,depth,rw,rh,dx,dy,width,camera,x,y,eye,cs,sn)=>{
  const {f,mid,c,s}=camera;
  const distance=t=>(t.x-x)**2+(t.y-y)**2;
  trees.sort((a,b)=>distance(b)-distance(a));
  for(const tree of trees){
   const {base,height,axis,w,h,pixels}=tree,alongY=axis==='y';
   const X=tree.x-x,Y=tree.y-y,half=tree.width/2;
   const plane=alongY?X:Y,origin=alongY?Y:X;
   // Fade the edge-on arch before its narrow trunk bisects the heart.
   // Turning in place never changes visibility or the position of a root.
   const opacity=axis?Math.min(1,3*Math.abs(plane)/Math.max(.01,Math.abs(origin))-2):1;
   if(opacity<=0||Math.abs(plane)<.01)continue;
   const forward=cs*X+sn*Y,right=cs*Y-sn*X;
   const du=alongY?sn:cs,dv=alongY?cs:-sn;
   // Reject offscreen planes before the near-plane fallback below.
   const far=(forward+Math.abs(du)*half)*c+(base-eye)*s+Math.max(0,height*s);
   if(far<=.12||(Math.abs(right)-Math.abs(dv)*half)*f>width*.5*far)continue;
   let left=rw,end=0,top=rh,bottom=0,behind=0;
   for(const u of [-half,half])for(const z of [base,base+height]){
    const p=camera.project(forward+du*u,right+dv*u,z-eye);
    if(!p){behind++;continue}
    left=Math.min(left,Math.floor(p.X/dx));end=Math.max(end,Math.ceil(p.X/dx));
    top=Math.min(top,Math.floor(p.Y/dy));bottom=Math.max(bottom,Math.ceil(p.Y/dy))
   }
   if(behind===4)continue;
   // A corner crossing the near plane can extend beyond the viewport.
   if(behind){left=top=0;end=rw;bottom=rh}
   left=Math.max(0,left);end=Math.min(rw,end);
   const normal=alongY?cs:sn,side=alongY?-sn:cs;
   const alpha=Math.round(256*opacity),scaleX=w/tree.width,scaleY=h/height;
   for(let j=Math.max(0,top);j<Math.min(rh,bottom);j++){
    const down=(j+.5)*dy-mid,F=f*c+down*s,rise=f*s-down*c;
    for(let i=left;i<end;i++){
     const R=(i+.5)*dx-width/2,at=j*rw+i;
     const t=plane/(F*normal+R*side),d=f*t;
     if(!(d>.12&&d<depth[at]))continue;
     const v=(base+height-eye-t*rise)*scaleY;
     if(v<0||v>=h)continue;
     const u=(t*(alongY?F*sn+R*cs:F*cs-R*sn)-origin+half)*scaleX;
     if(u<0||u>=w)continue;
     const color=pixels[(v|0)*w+(u|0)];
     if((color>>>24)<128)continue;
     if(alpha===256)buf[at]=color|0xff000000;
     else buf[at]=0xff000000|mix(color,buf[at],alpha,0xff00ff)|mix(color,buf[at],alpha,0xff00)
    }
   }
  }
 }
}

// The observatory sheet packs one sky quadrant over the material chart,
// brass armillary, telescope and dome. Keep the three silhouettes transparent.
export function createMeridian(sheet,surface){
 function sample(w,h,draw){
  const g=surface(w,h);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  draw(g);
  return new Uint32Array(g.getImageData(0,0,w,h).data.buffer)
 }
 const horizon=panorama(sample(1536,1024,g=>{
  g.fillStyle='#08074c';g.fillRect(0,0,1536,568);
  for(const x of [-768,768])g.drawImage(sheet,0,0,1536,384,x,564,1536,408)
 }),1536,1024,4);
 function tile(x,y,h=64){
  return sample(64,h,g=>g.drawImage(sheet,x*128+3,387+y*128,122,122,0,0,64,h))
 }
 const stone=tile(0,0),wall=new Uint32Array([...stone,...stone]),star=tile(1,0,128);
 const trim=star.slice(0,8*64);
 wall.set(trim);wall.set(trim,120*64);
 const floor=tile(0,1),line=tile(1,1);
 // Gold expansion joints and a brass sight line from the south stairs.
 for(let i=0;i<4096;i++){
  const x=i%64,y=i>>6;
  if(!x||!y)floor[i]=0xff478acb;
  if(x===1||y===1)floor[i]=0xff19314e
 }
 const tex={'#':wall,P:tile(0,2,128),T:star,W:tile(1,2,128),B:tile(2,0,128),
  f:floor,d:tile(2,1),'~':floor,line,gear:tile(2,2,128)};
 function cut(x,w,h){
  const g=surface(w,h);
  g.drawImage(sheet,x,384,w,h,0,0,w,h);
  return g.canvas
 }
 return {theme:5,tex,horizon,eclipse:cut(384,427,370),scope:cut(815,330,384),dome:cut(1192,344,384)}
}
