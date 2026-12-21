export {attackArt} from './attack-art.js';
export {matchPanel} from './match-panel.js';
export {lightScale,bakeLights,weaponLights} from './lighting.js';
export {relicFrames,king,animateChamber,plumeFrames} from './relics.js';
export {createRecapView} from './recap-view.js';
export {createRoundSummary} from './round-summary.js';
export {createBlood} from './blood.js';
export {drawCable} from './grapple-view.js';
export {createEnemyLighting} from './enemy-light.js';
export {combatHints,drawCombatHud,drawMeters,highlightEnemy,bloodSplash} from './combat-hints.js';
export {badgeAnchor,badgeBoxes,badgeLoadout} from './badges.js';
export {launchArt} from './launch-art.js';

export function createCathedral({paint,rect,poly,gradient,line,bevel,glow,circ,stud,rng,skull,rgb,clamp}){
 const {floor,sin,abs}=Math;
 const cathedral={};
 for(let kind of '#PWBTf~d'){
  cathedral[kind]=paint(64,128,()=>{
  rect(0,0,64,128,'#211b20');
  for(let y=0;y<128;y+=8)for(let x=-(y%16?12:0);x<64;x+=24){
  let v=floor(64+rng()*30);
  bevel(x,y,24,8,'#796960',rgb(v+5,v-3,v-3),'#2d2529');
  rect(x+1,y+1,22,1,'#ffecdb10');rect(x+1,y+6,22,1,'#10090c55');
  for(let j=0;j<12;j++)rect(x+rng()*21,y+rng()*6,rng()*4,1,rng()<.5?'#180f1544':'#e3cfb122')
  }
  if(kind=='P'||kind=='T'){
  for(let x=0;x<64;x+=16){
  bevel(x,0,16,128,'#a39484','#443e40','#110e13');
  bevel(x+3,0,10,128,'#726864','#28252b','#151116');
  rect(x+6,0,4,128,'#141116');
  for(let y of [26,88]){rect(x+7,y,2,17,'#bc3b17');rect(x+7,y+2,1,13,'#ffae43')}
  }
  for(let y of [0,11,53,64,106,117]){bevel(0,y,64,11,'#aa8e75','#574c49','#1b1314');for(let x=4;x<64;x+=11)stud(x,y+5)}
  if(kind=='T'){
  for(let x of [1,54]){rect(x,16,9,92,'#3b1715');rect(x+2,17,5,90,'#fd400c');rect(x+3,18,3,88,'#ffcc42');rect(x+4,20,1,83,'#fff6b8')}
  rect(15,35,34,43,'#18131b');skull(32,56,1.8,'#b69067','#ff2600');
  }
  }
  if(kind=='W'){
  for(let x=4;x<64;x+=20){
  poly('#23191b',x,92,x,41,x+8,26,x+16,41,x+16,92);
  poly(gradient(33,57,'#660c08','#ff4200','#ffde54'),x+3,89,x+3,42,x+8,33,x+13,42,x+13,89);
  for(let y=42;y<85;y+=14){
   poly(y===56?'#ffeb87':'#bc1346',x+8,y-6,x+14,y+1,x+8,y+7,x+2,y+1);
   line(x+2,y+1,x+8,y-6,'#411631',2);line(x+8,y-6,x+14,y+1,'#411631',2)
  }
  rect(x+7,36,2,54,'#2a171c');rect(x+4,56,8,2,'#2a171c')
  }
  bevel(0,91,64,6,'#a6947d','#574543','#23191e')
  }
  if(kind=='B'){
  poly('#250d12',9,0,57,0,57,83,34,107,9,83);
  poly('#901420',10,0,54,0,54,80,32,104,10,80);
  for(let x=11;x<=53;x++){let v=sin(x*.48)*20+sin(x*.18)*19;rect(x,0,1,102-abs(x-32),rgb(133+v,13+v*.14,25+v*.2))}
  for(let i of [-1,1]){rect(31+i*18,0,2,80,'#c38b4e');line(32+i*18,79,32,97,'#c38b4e',2)}
  skull(32,55,1.7,'#f5c57a','#570708');poly('#e8aa50',28,70,36,70,32,87);
  }
  if('#BW'.includes(kind))for(let y of [0,8,113,121]){bevel(0,y,64,7,'#a08a78','#494041','#211b20');for(let x=5;x<64;x+=18)stud(x,y+3)}
  if(kind=='f'||kind=='d'){
  for(let x=0;x<64;x+=32)for(let y=0;y<64;y+=32){
  let v=53+rng()*20;bevel(x,y,32,32,'#696364',rgb(v,v-3,v),'#231c24');
  for(let k=0;k<32;k++)rect(x+1+rng()*25,y+1+rng()*28,rng()*5,1+rng(),rng()<.5?'#aea6961a':'#140f191a');
  if(kind=='d'){bevel(x+1,y+1,30,30,'#8a6f59','#363039','#17131c');for(let i=4;i<29;i+=4){rect(x+4,y+i,24,2,'#150c0b');rect(x+5,y+i,22,1,'#ba4116')}stud(x+2,y+2);stud(x+29,y+29)}
  }
  }
  if(kind=='~')for(let x=0;x<64;x++)for(let y=0;y<64;y++){
  let v=sin(x*.26+sin(.4*y))+sin(y*.43+sin(x*.32))+rng();
  rect(x,y,1,1,v>1.8?'#fff575':v>.9?'#ff9a19':v>0?'#f84a08':v>-.4?'#c2260b':'#651411')
  }
  },20);
 }
 const horizon=paint(1536,256,()=>{
 rect(0,0,1536,256,gradient(25,190,'#230d25','#800d26','#ff310c','#ff921a','#ffd269'));
 for(let i=0;i<1850;i++){
  let x=rng()*1536,y=rng()*170,w=4+rng()*64;
  poly(rng()<.5?'#370b2c26':'#ff521617',x,y,x+w,y-2,x+w*1.6,y-2,x+w*.4,y+2+rng()*6)
 }
 for(let j of [192,920,1350]){glow(j,135,94,'#ff8b16');circ(j,135,29,'#ffe488');circ(j-3,130,26,'#460f22')}
 for(let j=0;j<3;j++){
  let c=['#be3021','#731022','#2d0b19'][j],v=0;
  for(let x=0;x<1536;x++){
  v=clamp(v+rng()*6-3,-14,14);
  let y=176+j*20+sin(x/43)*15+sin(x/15)*8+v;
  rect(x,y,1,100,c);
  if(rng()<.025){
  let w=4+floor(rng()*6),h=10+rng()*53;
  rect(x-w,y-h,w*2,h+30,c);poly(c,x-w-2,y-h+2,x,y-h-23,x+w+2,y-h+2);
  for(let i=-1;i<=1;i++)rect(x+i*3,y-h+6,1,rng()*10,'#ff6c14')
  }
  }
 }
 },11);
 return {tex:cathedral,horizon}
}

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
   bevel(0,0,64,64,'#69717a','#3e4550','#20232c');
   if(k==='d'){
    rect(5,5,54,54,'#221d26');
    for(let j=7;j<58;j+=9){
     rect(6,j,52,4,'#883d24');rect(6,j,52,1,'#b95626');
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
   for(const x of [1,22,43]){
    for(let j=0;j<20;j++){
     const t=sin(Math.PI*j/20);
     rect(x+j,0,1,128,'rgb('+(28+128*t)+','+(25+80*t)+','+(29+49*t)+')')
    }
    rect(x+4,0,2,128,'#edc3a366');
    for(const y of [18,94])bevel(x-1,y,22,12,'#b18c74','#453f41',iron)
   }
  }else if(k==='B'){
   for(let i=6;i<60;i+=8)bevel(i,17,5,94,'#ce703d','#913b21','#2c1719');
   bevel(4,38,56,48,'#ec9c57','#af4d24','#47170d');
   txt('07',32,46,3,'#ffe7b0','center',2);
   txt('CINDER',32,72,1,'#ffdea2','center',1)
  }else if(k==='W'||k==='T'){
   bevel(2,10,60,108,rim,iron,'#05080f');
   // Keep the glow inside the renderer's emissive range even after grain.
   const stack=k==='T',y=stack?16:28,h=stack?88:72;
   rect(8,y,48,h,gradient(y,h,'#c52010','#e3590d',stack?'#ffcd50':'#f38326','#c52b0e'));
   for(let i=y;i<y+h;i+=16)bevel(6,i,52,8,'#875d49','#382f37',iron);
   for(let x=6;x<64;x+=16)bevel(x,12,5,102,'#6c6860',grey,iron);
   if(stack){caution(12);caution(100)}
  }else{
   for(let j=0;j<2;j++)for(const s of [-1,1]){
    line(32+29*s,10+j*53,32-29*s,63+j*53,iron,10);
    line(32+29*s,10+j*53,32-29*s,63+j*53,'#64616a',5)
   }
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
   rect(x,y,76,110,'#562e3a');
   for(let i=0;i<6;i++)rect(x+pick(66),y-pick(46),3+pick(8),65,'#562e3a');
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
    for(let j=0;j<8;j++)rect(u+pick(42),h+pick(31)+4,8,2,'#a04f32')
   }
  }
 }
 const tex={};
 for(const k of '#PWBTfd~')tex[k]=paint(64,128,()=>ice?iceTile(k):millTile(k),ice?13:10);
 return {tex,horizon:paint(1536,256,ice?polarSky:factorySky,ice?8:5)}
}

// A seamless height field for the lava sea. Bake warped ridges once, then
// scroll the crust and the hotter material below it at different speeds.
export async function createLava(yieldPaint,now=()=>performance.now()){
 const {floor,abs,min,max}=Math;
 let seed=9327;
 const field=Uint8Array.from({length:256*256},()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed>>>24
 });
 function noise(x,y,size){
  x/=size;y/=size;
  const i=floor(x),j=floor(y),mask=256/size-1;
  let u=x-i,v=y-j;
  u*=u*(3-2*u);v*=v*(3-2*v);
  const a=i&mask,b=(i+1)&mask,c=(j&mask)<<8,d=((j+1)&mask)<<8;
  return ((field[a+c]*(1-u)+field[b+c]*u)*(1-v)+(field[a+d]*(1-u)+field[b+d]*u)*v)/255-.5
 }
 const crust=new Uint8Array(65536),current=new Uint8Array(65536);
 // Give input, paint and room updates a turn on slower devices.
 let start=now();
 for(let y=0;y<256;y++){
  if(y%8===0&&now()-start>=5){
   await yieldPaint();
   start=now()
  }
  for(let x=0;x<256;x++){
   const i=x+y*256;
   const u=x+noise(x,y,32)*31+noise(y,x,8)*6;
   const v=y+noise(y,x,32)*31+noise(x,y,8)*6;
   const ridge=abs(noise(u,v,16)+.45*noise(v,u,8)+.22*noise(u,v,4)+.09*noise(x,y,2));
   crust[i]=max(0,177-585*ridge+noise(x,y,64)*108+field[i]*.09);
   current[i]=92+105*noise(v,u,32)+52*noise(u,v,8)+20*noise(x,y,2)
  }
 }
 // Distance haze narrows the contrast at the horizon to suppress shimmer.
 const palette=new Uint32Array(256*32);
 const stops=[[24,15,24],[54,19,24],[111,25,15],[193,40,9],[250,66,8],
              [255,104,10],[255,155,22],[255,203,65],[255,247,164]];
 for(let fog=0;fog<32;fog++)for(let h=0;h<256;h++){
  const a=stops[h>>5],b=stops[(h>>5)+1],f=(h&31)/32;
  const [r,g,blue]=a.map((v,k)=>floor((v+(b[k]-v)*f)*(1-fog/31)+[193,51,13][k]*fog/31));
  palette[h+(fog<<8)]=0xff000000|(blue<<16)|(g<<8)|r
 }
 function sample(map,x,y){
  const i=floor(x),j=floor(y),u=x-i,v=y-j;
  const a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
  return (map[a+c]*(1-u)+map[b+c]*u)*(1-v)+(map[a+d]*(1-u)+map[b+d]*u)*v
 }
 return function lava(x,y,d,time){
  const u=x*14,v=y*14;
  const rock=sample(crust,u+time*1.7,v-time*.9);
  const heat=sample(current,u*.73-time*4,v*.87+time*3);
  const fog=floor(31*d*d/(d*d+1156));
  return palette[(fog<<8)+max(0,min(255,floor(rock+heat-61)))]
 }
}
