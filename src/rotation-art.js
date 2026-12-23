// The panorama wraps into the second row of the sheet. The remaining
// 512 × 256 holds eight wall faces above four two-meter floor patterns.
export function createFrost(sheet,surface){
 const g=surface(1536,256);
 const pixels=(x,y,w,h)=>new Uint32Array(g.getImageData(x,y,w,h).data.buffer);
 g.drawImage(sheet,0,0,1024,256,0,0,1024,256);
 g.drawImage(sheet,0,256,512,256,1024,0,512,256);
 const horizon=pixels(0,0,1536,256);
 g.drawImage(sheet,512,256,512,256,0,0,512,256);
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
 return {tex,horizon,tuskLane,dressCell}
}

export function createFoundry(draw){
 const {paint,rect,poly,gradient,line,bevel,glow,circ,stud,txt,rng}=draw;
 const {floor,sin,cos,abs}=Math;
 const pick=n=>floor(rng()*n);
 function caution(y){
  rect(0,y,64,10,'#16161a');
  for(let x=-8;x<64;x+=16)poly('#d69135',x,y+9,x+6,y+1,x+14,y+1,x+8,y+9);
  rect(0,y+9,64,1,'#070d15')
 }
 function millTile(k){
  const grey='#343c47',rim='#848b89',iron='#10121c';
  if(k==='~'){
   rect(0,0,64,64,'#df380a');
   for(let i=0;i<120;i++){
    const x=pick(72)-7,y=pick(64),l=3+pick(19);
    poly(['#ff8515','#ffad31','#ffc454','#b82b08'][pick(4)],x,y,x+l,y-3,x+l-4,y,x+2,y+2)
   }
   return
  }
  bevel(0,0,64,128,rim,grey,iron);
  if(k==='f'||k==='d'){
   // Broader, darker grate openings keep the stair trim and crane stripe visible.
   bevel(0,0,64,64,'#69717a','#394556','#20232c');
   if(k==='d'){
    rect(5,5,54,54,'#221d26');
    for(let j=7;j<58;j+=9){
     rect(6,j,52,4,gradient(j,4,'#602223','#c45521','#782b19'));
     bevel(6,j+4,52,5,'#625252','#3c343b','#201a24')
    }
    for(let j=6;j<60;j+=16)bevel(j,4,4,56,'#696a70',grey,'#22232d')
   }else{
    for(let j=7;j<60;j+=9)for(let i=4;i<55;i+=10){
     const x=i+(j%18===7?0:5);
     line(x,j+2,x+3,j-1,'#252c37',2);line(x,j+1,x+3,j-2,'#59616b')
    }
   }
   for(const x of [3,60])for(const y of [3,60])stud(x,y);
   return
  }
  for(let j=4;j<128;j+=40){
   bevel(3,j,58,38,'#a17154','#613d35','#190f18');
   for(let i=0;i<27;i++)rect(4+pick(55),j+3,1+pick(3),pick(29),'#210e0918');
   for(const x of [6,57])for(const y of [j+3,j+34])stud(x,y)
  }
  if(k==='P'){
   rect(0,10,64,108,gradient(10,108,'#131622','#442224','#171320'));
   for(const x of [1,22,43]){
    for(let j=0;j<20;j++){
     const t=sin(Math.PI*j/20)**2;
     rect(x+j,0,1,128,'rgb('+(24+95*t)+','+(23+83*t)+','+(33+76*t)+')')
    }
    rect(x+4,0,2,128,'#ffb36b88');rect(x+11,0,1,128,'#ceddec99');
    for(const y of [18,94]){
     bevel(x-1,y,21,11,'#cc9060','#50454a',iron);
     rect(x,y+6,19,2,'#241e29');stud(x+3,y+3);stud(x+15,y+3)
    }
   }
  }else if(k==='B'||k==='valve'||k==='vent'){
   for(let i=6;i<60;i+=8)bevel(i,13,5,102,'#ad6846','#783825','#281821');
   bevel(4,38,56,48,'#ae805e','#29232b','#120f19');
   if(k==='B'){
    bevel(8,42,48,40,'#b77046','#8f4129','#451e19');
    txt('07',32,47,2.5,'#ffdd9e','center',2);
    txt('CINDER',32,70,1,'#e1ae76','center',1)
   }else if(k==='valve'){
    for(const [r,c] of [[22,iron],[20,rim],[18,'#42383c'],[15,iron],[13,'#c7a275']])circ(32,62,r,c);
    for(let i=-4;i<=4;i++){
     const a=i*.55;
     line(32+sin(a)*10,62-cos(a)*10,32+sin(a)*13,62-cos(a)*13,i>2?'#bb2813':iron,2)
    }
    line(32,62,39,55,'#ac1709',2);circ(32,62,3,iron)
   }else{
    for(let j=43;j<80;j+=6)bevel(10,j,44,5,'#736360','#38373f',iron)
   }
   for(const x of [7,56])for(const y of [41,82])stud(x,y)
  }else if(k==='W'||k==='T'){
   bevel(2,10,60,108,rim,iron,'#05080f');
   // Keep the glow inside the renderer's emissive range even after grain.
   const stack=k==='T',y=stack?16:28,h=stack?88:72;
   // A furnace throat behind a heavy arch. Keep the hottest colors
   // inside the aperture so the silhouette survives at long range.
   const lip=y+h-7;
   for(const [r,c] of [[28,'#865041'],[26,'#492d2d'],[23,'#1c1521'],[21,'#aa381d']]){
    circ(32,y+26,r,c);rect(32-r,y+26,2*r,h-26,c)
   }
   for(let i=-4;i<=4;i++){
    const a=i*.36;
    line(32+sin(a)*23,y+26-cos(a)*23,32+sin(a)*28,y+26-cos(a)*28,iron,2)
   }
   for(let x=13;x<51;x++){
    const edge=abs(x-31.5)/19;
    const top=y+25-floor(18*Math.sqrt(1-edge*edge));
    rect(x,top,1,lip-top,gradient(top,lip-top,'#551122','#ce3014','#ff8014',stack?'#fff469':'#ffb329'));
    const flame=4+floor(8*(1+sin(x*.48)+.45*cos(x*1.35))*(1-edge));
    rect(x,lip-flame,1,flame,gradient(lip-flame,flame,'#ffc03500','#ffed68'))
   }
   for(let x=17;x<50;x+=10)bevel(x,y+12,4,h-16,'#9b5540','#34212a',iron);
   for(const j of [y+27,lip-14,lip])bevel(8,j,48,6,'#ad6242','#4d3534',iron);
   for(const x of [6,53])bevel(x,y+25,5,h-25,rim,grey,iron);
   if(stack){caution(12);caution(100)}
  }else{
   for(let j=0;j<2;j++)for(const s of [-1,1]){
    line(32+29*s,10+j*53,32-29*s,63+j*53,iron,10);
    line(32+29*s,10+j*53,32-29*s,63+j*53,'#505363',6);
    line(32+29*s,8+j*53,32-29*s,61+j*53,'#99827b',1)
   }
   for(const y of [36,89]){bevel(25,y-7,14,14,rim,grey,iron);stud(32,y)}
   caution(57)
  }
  for(const y of [0,118]){
   bevel(0,y,64,10,rim,grey,iron);
   for(let x=5;x<64;x+=18)stud(x,y+5)
  }
 }
 function factorySky(){
  rect(0,0,1536,256,gradient(32,183,'#0c111d','#22263a','#714459','#df5f33','#ffca62'));
  for(let i=0;i<1500;i++){
   const x=pick(1536),y=pick(164),w=6+pick(90);
   poly(i%2?'#140e2238':'#e7806225',x,y,x+w,y-4,x+w+25,y-3,x+12,y+pick(5))
  }
  for(let x=0;x<1536;x+=35+pick(55)){
   const y=143+pick(56);
   rect(x,y,76,110,'#673544');
   for(let i=0;i<6;i++){
    const u=x+pick(66),v=y-pick(46),w=3+pick(8);
    rect(u,v,w,65,'#673544');rect(u,v,1,45,'#ac5344');rect(u-1,v,w+2,2,'#482937')
   }
   for(let i=0;i<24;i++)rect(x+pick(52),y+pick(42),3,2,'#b36648')
  }
  for(let base=-68;base<1536;base+=192){
   const y=89+pick(41);
   // Steel truss cranes, hanging hook and cables.
   for(let i=0;i<10;i++){
    const x=base+i*12;
    line(x,y,x+12,y+10,'#191725',2);line(x,y+10,x+12,y,'#191725',2);
    line(base+24,y+12*i,base+36,y+12*i+12,'#191725',2)
   }
   for(const h of [0,10])rect(base,y+h,124,3,'#211b25');
   for(const x of [24,36])rect(base+x,y-18,4,162,'#211b25');
   line(base+27,y-17,base+113,y,'#211b25',2);rect(base+94,y+12,1,29,'#171725');
   rect(base+92,y+41,5,7,'#171725');rect(base+23,y-20,5,3,'#ff4536');
   const x=base+148,t=98+pick(51);
   for(let i=0;i<19;i++)circ(x-i*3,t-i*4,4+pick(6)+i*.55,'#23192965');
   rect(x-10,t,20,135,'#281921');
   for(let i=1;i<6;i++)rect(x-10,t+i*16,20,6,'#673633');
   rect(x-12,t,24,5,'#120e1c');rect(x-8,t-2,16,2,'#ffffac');
   glow(x,t,32,'#ff5417c9');
   for(let i=0;i<3;i++){
    const u=base+i*61,h=159+pick(42);
    rect(u,h,62,100,'#191722');rect(u,h-4,62,2,'#191722');
    for(let j=0;j<60;j+=7)rect(u+j,h-4,1,6,'#191722');
    // Sawtooth roofs and runs of clerestory lights behind the playable walls.
    for(let j=0;j<60;j+=20)poly('#191722',u+j,h,u+j+19,h-12,u+j+19,h);
    for(let j=0;j<60;j+=6){
     if(pick(4))rect(u+j,h+5,4,5,pick(3)?'#9c4530':'#e17b39');
     rect(u+j,h+15,4,2,'#673437')
    }
   }
  }
 }
 const tex={};
 for(const k of [...'#PWBTfd~','valve','vent'])tex[k]=paint(64,128,()=>millTile(k),10);
 return {tex,horizon:paint(1536,256,factorySky,5)}
}

// One mirrored meter of faceted ice, in the floor buffer's ABGR format.
// Bake a second, brighter row of colors for the traveling crest.
const frostMarks=new Uint32Array(2*64*64);
for(let y=0;y<64;y++)for(let x=0;x<45;x++){
 const edge=44-x,tip=y+x*.77,grain=(x*13+y*23+x*y)%17;
 const vein=(x*2+y+Math.round(2*Math.sin(y*.6)))%21;
 const pale=vein<3||grain>14;
 let cut=0;
 if(edge<3)cut=1;
 else if(edge<7)cut=6;
 else if(edge<10)cut=pale?5:3;
 else if(edge<17-(y%32)*.56)cut=vein<7?4:2;
 else if(x<26&&tip>32&&tip<56-x*.21){
  const bevel=56-x*.21-tip;
  cut=bevel<3?6:tip<35?1:bevel<8?pale?6:5:tip<41?2:pale?4:3
 }
 if(!cut)cut=2;
 const i=y*64+x;
 frostMarks[i]=[0,0xff200917,0xff591448,0xffcc36c6,0xffe455ee,0xffff8dfb,0xffffeaff][cut];
 frostMarks[i+4096]=[0,0xff200917,0xff8d1b78,0xfff788ea,0xffffc5ff,0xffffecff,0xffffffff][cut]
}
export function tuskLane(p,wind,range,clear){
 const {x,y,z}=p,dx=Math.cos(p.angle),dy=Math.sin(p.angle);
 let end=0;
 for(let d=.08;d<=range+.001;d+=.08){
  if(!clear(x+d*dx,y+d*dy,z))break;
  end=d
 }
 const crest=(1+p.strike.age/wind)*(end+1);
 return (u,v,height,inside=false)=>{
  if(Math.abs(height-z)>.66)return 0;
  const d=(u-x)*dx+(v-y)*dy,b=Math.abs((v-y)*dx-(u-x)*dy);
  if(d<.18||d>end||b>.7)return 0;
  if(inside)return 1;
  const pulse=d<=crest&&d>crest-1?4096:0;
  const column=end-d<.08?39:Math.floor(b*64);
  return frostMarks[pulse+((d*64&63)<<6)+column]
 }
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
 const strike=Array.from({length:5},(_,i)=>{
  const g=surface(192,128);
  g.drawImage(ram.canvas,48,0);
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
 return {blades,press:ram.canvas,strike}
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
 const horizon=sample(1536,256,g=>{
  for(let i=0;i<3;i++)g.drawImage(sheet,0,0,768,256,i*512,58,512,186);
  g.fillStyle='#1f1437';g.fillRect(0,0,1536,59);
  g.fillStyle='#211c38';g.fillRect(0,244,1536,12)
 });
 function tile(x,y,h=64){
  return sample(64,h,g=>g.drawImage(sheet,x,y,124,118,0,0,64,h))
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
 die.drawImage(sheet,384,256,384,384,0,0,384,384);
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
 return {theme:3,tex,horizon,outlets,relic:Array(8).fill(die.canvas),attacks:mintAttacks(surface)}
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
 const horizon=sample(1536,256,g=>{
  g.fillStyle='#484e19';g.fillRect(0,0,1536,54);
  for(let i=-1;i<4;i++)g.drawImage(sheet,0,0,1536,384,192+i*384,53,384,203)
 });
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
 return {theme:4,tex,horizon,paintTrees:orchardCanopy(trees)}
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
 const horizon=sample(1536,256,g=>{
  g.fillStyle='#08074c';g.fillRect(0,0,1536,142);
  for(let i=-1;i<4;i++)g.drawImage(sheet,0,0,1536,384,192+i*384,141,384,102)
 });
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
