export {renderScale,depthLookup} from './render-scale.js';
export {attackArt} from './attack-art.js';
export {matchPanel} from './match-panel.js';
export {lightScale,bakeLights,weaponLights} from './lighting.js';
export {relicFrames,king,animateChamber,plumeFrames} from './relics.js';
export {createConnectionView} from './connection-view.js';
export {createRecapView} from './recap-view.js';
export {createRoundSummary} from './round-summary.js';
export {createBlood} from './blood.js';
export {drawCable} from './grapple-view.js';
export {createEnemyLighting} from './enemy-light.js';
export {combatHints,drawAttackChevron,drawCombatHud,drawMeters,highlightEnemy,bloodSplash} from './combat-hints.js';
export {badgeAnchor,badgeBoxes,badgeLoadout,markerOpacity,traceSprite} from './badges.js';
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
 function lava(x,y,d,time){
  const u=x*14,v=y*14;
  const rock=sample(crust,u+time*1.7,v-time*.9);
  const heat=sample(current,u*.73-time*4,v*.87+time*3);
  const fog=floor(31*d*d/(d*d+1156));
  return palette[(fog<<8)+max(0,min(255,floor(rock+heat-61)))]
 }
 return Object.assign(lava,{crust,current,palette})
}
