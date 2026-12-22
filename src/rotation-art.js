// Bake small pixel-art texture sets once, on first visit. The gallery and
// foundry share the raycaster's tile alphabet, but no surface artwork.
export function createEnvironment(ice,draw){
 const {paint,rect,poly,gradient,line,bevel,glow,circ,stud,txt,rng}=draw;
 const {floor,sin,cos,abs}=Math;
 const pick=n=>floor(rng()*n);
 function fissure(x,y,steps){
  for(let i=0;i<steps;i++){
   const u=x+pick(13)-6,v=y+2+pick(6);
   line(x+1,y,u+1,v,'#13234e9a');
   line(x,y,u,v,'#d7ffff92');
   if(i%4===0)line(x,y,x-9,y+3,'#b1fdff77');
   x=u;y=v
  }
 }
 function iceTile(k){
  if('fd~'.includes(k)){
   const river=k==='~',snow=k==='d';
   rect(0,0,64,64,river?'#165383':snow?'#8aacc9':'#426493');
   for(let j=0;j<90;j++){
    const x=pick(80)-12,y=pick(70)-5;
    poly(j%2?'#99ffff26':'#051e4d24',x,y,x+8+pick(19),y-3,x+4,y+pick(6))
   }
   for(let j=0;j<(snow?1:3);j++)fissure(pick(64),-2,14);
   if(river){
    for(let i=0;i<12;i++){
     const x=pick(64),y=pick(64);
     line(x,y,x+pick(16),y-2,'#8de7ff77')
    }
   }
   if(snow)for(let i=0;i<90;i++)rect(pick(64),pick(64),pick(6)+1,1,'#ecffff4b');
   return
  }
  rect(0,0,64,128,gradient(0,128,'#83cef1','#24509c','#111d4a','#3962a3'));
  // Long fractured prisms with a bright edge and a deep blue shadow.
  for(let x=-3;x<64;){
   const w=7+pick(18),y=25+pick(60),dx=pick(11)-5;
   poly('#14254c90',x,0,x+w,0,x+w+dx,y,x+w-5,128,x-3,128,x+dx,y);
   poly(gradient(0,115,'#a8f5ff','#3361a4','#172452'),x,0,x+w-2,0,x+dx+w-3,y,x+dx,y);
   poly('#91cffe66',x,0,x+dx,y,x-3,128,x+w-4,128,x+dx+3,y);
   poly('#5dd7ff5e',x+w-2,0,x+dx+w-3,y,x+dx,y);
   line(x,0,x+dx,y,'#b9ffffcc');line(x+dx,y,x-3,128,'#417dcd');
   x+=w
  }
  fissure(8+pick(38),10,20);
  if(k==='W'||k==='P'){
   if(k==='W'){
    // A memory sealed behind two layers of refracted ice.
    glow(32,56,35,'#83fbff9c');
    const shadow='#101e4cbf';
    circ(33,38,7,shadow);
    poly(shadow,27,45,38,45,46,53,52,40,56,42,49,65,41,60,
     39,76,45,101,39,103,32,82,27,108,21,106,25,76,23,57,15,68,9,52,13,51,17,59);
    poly('#28417c',25,38,27,31,38,31,41,38,38,44,35,39,29,39,28,44);
    line(28,37,38,37,'#86cded');line(12,66,50,45,'#456299',3);
    for(const s of [-1,1])poly('#2c4884',33+s*3,45,33+s*10,44,33+s*15,52,33+s*5,51);
    poly('#9cefff55',8,20,47,45,31,76,48,108,15,79,29,53);
    line(11,12,42,56,'#bdefffad');line(42,56,31,81,'#7effffbe')
   }
   for(let i=0;i<7;i++){
    const x=pick(64),y=24+pick(94);
    poly('#081f4d84',x-24,y,x+8,y-7,x+32,y-17,x+29,y-8,x+4,y-2);
    line(x-21,y,x+7,y-7,'#adffffac')
   }
  }
  if(k==='B'||k==='T'){
   // An inset, six-armed ice seal cut into a dark monolith.
   poly('#0c1941',4,22,32,8,60,22,60,96,32,116,4,96);
   for(const side of [-1,1]){
    for(const n of [24,28]){
     const x=32+n*side;
     line(32,38-n,x,48-n,'#81b5fe',2);line(x,48-n,x,72+n,'#81b5fe',2);
     line(x,72+n,32,84+n,'#81b5fe',2)
    }
   }
   glow(32,60,38,'#00cbffe0');
   for(let j=0;j<6;j++){
    const a=j*Math.PI/3,b=cos(a),c=sin(a);
    line(32,60,32+21*b,60+28*c,'#bdffff',2);
    for(const s of [-1,1])line(32+11*b,60+15*c,32+16*b+s*5*c,60+21*c-s*6*b,'#a9ffff',2)
   }
   circ(32,60,5,'#ffffff')
  }
  for(let i=0;i<64;i+=4){
   const h=7+pick(8);
   rect(i,0,4,h,'#ceeaff');rect(i,h-3,4,3,'#91cee9');
   poly('#d7ffffc9',i,h-3,i+4,h-3,i+2,h+pick(18))
  }
  rect(0,0,64,5,'#f5ffff')
 }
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
 function polarSky(){
  rect(0,0,1536,256,gradient(25,190,'#030822','#100e3c','#075273','#52cbd3','#f1f7ff'));
  for(let i=0;i<1800;i++)rect(pick(1536),pick(175),1,1+pick(2),'#dbffff98');
  for(let band=0;band<2;band++)for(let x=0;x<1536;x++){
   const a=x*Math.PI/768;
   const y=129+band*14+15*sin(a*7)+9*cos(a*14)+3*sin(a*37);
   const length=33+10*sin(a*27)+pick(23);
   rect(x,y-length,1,length,gradient(y-length,length,'#03edba00',band?'#7d71ee42':'#2ae89d9e','#22ffdc00'))
  }
  for(const x of [266,894,1450]){
   glow(x,123,75,'#68eaffac');circ(x,123,23,'#ddffff');
   for(let j=0;j<20;j++){
    const a=pick(360),r=pick(16);
    circ(x+sin(a)*r,123+cos(a)*r,1+pick(5),'#84c4ef52')
   }
  }
  for(let layer=0;layer<3;layer++){
   for(let x=-90;x<1536;x+=42+pick(38)){
    const y=112+layer*26+pick(47),w=43+pick(59);
    poly(['#618fc8','#2e5690','#162d60'][layer],x-w,231,x,y,x+w,231);
    poly(['#355292','#1b3366','#0c1a39'][layer],x,y,x+w,231,x-14,231,x+6,y+34,x-3,y+22);
    const v=w/(231-y);
    poly('#c0f1ff',x,y,x+12*v,y+12,x+6*v,y+9,x+5*v,y+19,x-2*v,y+8,x-22*v,y+28,x-18*v,y+18);
    for(let i=0;i<13;i++){
     const n=pick(40)+10;
     line(x-n*v,y+n,x-n*v+pick(14),y+n-pick(11),'#a4d6ff80')
    }
   }
  }
  rect(0,222,1536,34,'#0c1a39');
  for(let x=0;x<1536;x+=3+pick(5)){
   const h=14+pick(28)+sin(x*.057)*11;
   for(let j=0;j<4;j++)poly('#061627',x,221-h+j*6,x-3-j,239-h+j*7,x+3+j,239-h+j*7)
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
 for(const k of '#PWBTfd~')tex[k]=paint(64,128,()=>ice?iceTile(k):millTile(k),ice?13:10);
 if(!ice)for(const k of ['valve','vent'])tex[k]=paint(64,128,()=>millTile(k),10);
 return {tex,tuskLane,horizon:paint(1536,256,ice?polarSky:factorySky,ice?8:5)}
}

// One mirrored meter of faceted ice, in the floor buffer's ABGR format.
// Bake a second, brighter row of colors for the traveling crest.
const frostMarks=new Uint32Array(2*64*64);
for(let y=0;y<64;y++)for(let x=0;x<45;x++){
 const edge=44-x,tip=y+x*.77,grain=(x*13+y*23+x*y)%17;
 const vein=(x*2+y+Math.round(2*Math.sin(y*.6)))%21;
 const pale=vein<3||grain>14;
 let cut=0;
 if(edge<2)cut=1;
 else if(edge<5)cut=6;
 else if(edge<9)cut=pale?5:3;
 else if(edge<17-(y%32)*.56)cut=vein<7?4:2;
 else if(x<26&&tip>32&&tip<56-x*.21){
  const bevel=56-x*.21-tip;
  cut=bevel<3?6:tip<35?1:bevel<8?pale?6:5:tip<41?2:pale?4:3
 }
 if(!cut)continue;
 const i=y*64+x;
 frostMarks[i]=[0,0xff481638,0xff8a3374,0xffcc36c6,0xffe455ee,0xffff8dfb,0xffffeaff][cut];
 frostMarks[i+4096]=[0,0xff743548,0xffbe64b5,0xfff788ea,0xffffc5ff,0xffffecff,0xffffffff][cut]
}
export function tuskLane(p,wind,range,clear){
 const {x,y,z}=p,dx=Math.cos(p.angle),dy=Math.sin(p.angle);
 let end=0;
 for(let d=.08;d<=range+.001;d+=.08){
  if(!clear(x+d*dx,y+d*dy,z))break;
  end=d
 }
 const crest=(1+p.strike.age/wind)*(end+1);
 return (u,v,height)=>{
  if(Math.abs(height-z)>.66)return 0;
  const d=(u-x)*dx+(v-y)*dy,b=Math.abs((v-y)*dx-(u-x)*dy);
  if(d<.18||d>end||b>.7)return 0;
  const pulse=d<=crest&&d>crest-1?4096:0;
  const column=end-d<.08?42:Math.floor(b*64);
  return frostMarks[pulse+((d*64&63)<<6)+column]
 }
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
 const coin=surface(64,64);
 coin.beginPath();coin.arc(32,32,31,0,2*Math.PI);coin.clip();
 coin.drawImage(sheet,258,506,124,128,0,0,64,64);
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
 return {theme:3,tex,horizon,outlets,relic:Array(8).fill(die.canvas),coin:coin.canvas}
}

// The top strip spans one quarter turn. The lower atlas holds the nine
// Orchard materials at left and the transparent crown at right.
export function createOrchard(sheet,surface){
 function sample(w,h,draw){
  const g=surface(w,h);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  draw(g);
  return new Uint32Array(g.getImageData(0,0,w,h).data.buffer)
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
  const pixels=new Uint32Array(g.getImageData(0,0,w,h).data.buffer);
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
