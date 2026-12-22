// Bake native-size animation keys. The game adds the intermediate steps,
// four intermediate headings and mirrored views when it lights a tile.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {checkSilhouettes} from './silhouettes.mjs';

const W=160,H=128;
const arenas=JSON.parse(readFileSync('src/arenas.json','utf8'));
const decode=input=>execFileSync('magick',['webp:-','-depth','8','rgba:-'],{input,maxBuffer:32e6});
const {abs,cos,sin,round,min,max,sqrt}=Math;
const stride=[0,1,0,-1];

// Head pivot in the five painted views, shoulder height, wrist or wingtip
// positions, and toe spacing. Small crawlers use the mandibles as wrists.
const rigs={
 clink:       [[80,98,103,84,80],86,77, [39,108],[121,108],28],
 striker:     [[83,99,114,89,80],32,48, [52,71],[120,73],31],
 scrivener:   [[86,92,96,92,80],48,53, [46,69],[123,59],23],
 tally:       [[80,93,102,88,80],58,53, [27,35],[133,35],25],
 mintmaster:  [[71,85,89,83,80],22,40, [43,80],[115,79],31],
 pip:         [[80,89,95,85,80],96,90, [54,110],[106,110],21],
 tine:        [[82,96,114,89,80],60,58, [53,104],[109,104],27],
 grafter:     [[83,86,89,80,80],50,62, [54,75],[110,56],23],
 vesper:      [[80,84,88,83,80],71,58, [38,42],[122,42],16],
 'the-widow': [[78,87,95,83,80],33,53, [48,82],[118,64],31],
 tick:        [[80,91,104,86,80],102,91,[39,107],[121,107],29],
 pendulum:    [[85,97,104,84,80],54,44, [46,64],[122,83],19],
 parallax:    [[76,88,89,80,80],48,57, [54,84],[107,58],19],
 orrery:      [[80,88,94,83,80],66,62, [47,86],[113,86],17],
 'the-astronomer':[[80,85,87,84,80],32,51,[61,72],[104,83],28]
};

// Pin the face for the eye lights. Drive shoulders, hands and feet with
// separate joints. Fit a local rigid transform to nearby bones, so armor
// and weapons rotate with the wrist without stretching through the elbow.
function articulate(points){
 return (x,y)=>{
  let sum=0,u=0,v=0,X=0,Y=0,dot=0,cross=0;
  for(const p of points){
   const a=p.x-x,b=p.y-y,d=a*a+b*b+100,k=p.weight/(d*sqrt(d));
   sum+=k;u+=k*p.dx;v+=k*p.dy;X+=k*a;Y+=k*b;
   dot+=k*(a*(a-p.dx)+b*(b-p.dy));
   cross+=k*(b*p.dx-a*p.dy)
  }
  X/=sum;Y/=sum;
  dot-=X*(X*sum-u)+Y*(Y*sum-v);
  cross-=Y*u-X*v;
  const length=sqrt(dot*dot+cross*cross);
  return [x-u/sum+X-(X*dot-Y*cross)/length,y-v/sum+Y-(Y*dot+X*cross)/length]
 }
}

function pose(name,tier,col,key){
 const [heads,face,shoulder,left,right,stance]=rigs[name];
 const head=heads[col],flight=tier===4,small=tier===1;
 const wind=key===(col?4:6),strike=key===(col?5:7),hurt=key===(col?6:9);
 const recoil=!col&&key===8,recover=!col&&key===5;
 const walking=key<4,beat=walking?stride[key]:0;
 const side=sin(col*Math.PI/4),front=cos(col*Math.PI/4);
 const pins=[];
 function pin(x,y,dx=0,dy=0,weight=1){pins.push({x:x+dx,y:y+dy,dx,dy,weight})}
 if(name==='the-widow'){
  // Keep the spreading crown inside the tile when the sickle comes up.
  pin(50,5,0,1,3);pin(110,5,0,1,3)
 }
 // Keep the execution cut, head and torso aligned to the front hurt cell.
 if(!col&&hurt)return [0,(x,y)=>[x+4,y]];
 if(!col&&(wind||strike))return [strike?6:5,(x,y)=>[x,y]];
 // The orrery is a rigid brass mechanism. Roll about the aperture while
 // its outer weights accelerate into position for the volley.
 if(name==='orrery'){
  const angle=col?[.13,.37,-.14,-.38,-.58,.65,-.31][key]:[.12,.36,-.13,-.37,.22,-.47,0,0,.32][key];
  const cx=recoil?80:head,cy=recoil?65:face;
  return [recoil?6:col,(x,y)=>[cx+(x-cx)*cos(angle)+(y-cy)*sin(angle),
   cy+(y-cy)*cos(angle)-(x-cx)*sin(angle)]]
 }
 const load=wind?-1:strike?1:hurt||recover?-.62:0;
 const lean=load*side*(small?7:10);
 const bend=wind?5:strike?-2:recover?6:hurt?4:0;
 const swing=beat||(!walking?0:key===2?-.55:.55);
 const hip=small?104:91;
 if(recoil){
  // Follow through from the extended weapon, keeping the feet planted.
  pin(head,face,0,0,5);pin(80,hip,0,3);
  pin(left[0],left[1],8,-6);pin(right[0],right[1],-10,-7);
  pin(80-stance,121);pin(80+stance,121)
 }else{
  pin(head,face,0,0,5);
  if(tier===5)pin(head,24,0,0,4);
  pin(80,shoulder,lean*.45,bend*.55);
  pin(80,hip,lean*.45+swing*3,bend);
  for(const sign of [-1,1]){
   const [wx,wy]=sign<0?left:right;
   // Foreshorten the reach in profile, maintaining the far shoulder
   // behind the torso. Reverse the lead on the rear-facing drawing.
   const span=.62+.38*abs(front);
   const elbow=80+(wx-80)*span;
   const lift=flight?(key===4?8:beat*13+swing*sign*6):swing*sign*4;
   const reach=load*(flight?9:small?7:12);
   const pump=swing*sign*(side*5+2);
   const ready=!col&&key===4;
   pin(80+sign*20*span,shoulder,lean*.6+sign*load*2,-lift*.28+bend*.55);
   pin(elbow,wy,lean+sign*(reach*front+abs(beat)*2+(ready?5:0))+pump,
    bend-lift-(wind?10:strike||ready?6:0)*(flight?sign:1));
   if(!flight){
    // Knee bend precedes heel lift. The opposite sole stays grounded.
    const toe=80+sign*stance*span,step=beat*sign;
    const spread=walking?(key===2?4:key===0?-3:0):strike?6:wind?3:hurt?-4:2;
    const high=max(0,step)*(small?5:9);
    pin(toe,hip+9,lean*.6+sign*spread+side*high,bend-high*.6);
    pin(toe,121,sign*spread+step*side*6,-high)
   }else{
    // Counter-swing the scales, abdomen or orbiting brass weights.
    pin(80+sign*stance,100,beat*6+sign*load*7,beat*sign*5+load*4)
   }
  }
  if(name==='pendulum'){
   // The ball trails its shackle and swings through on contact.
   const end=col>=3?111:51;
   pin(end,105,load*16+beat*6,-abs(load)*11-abs(beat)*3)
  }
  if(name==='tine'){
   for(const sign of [-1,1])pin(head+sign*25,17,lean*.8+sign*beat*3,max(0,load*11)+abs(beat)*4)
  }
  if(name==='vesper')pin(80,89,-beat*6,bend+abs(beat)*4)
 }
 return [recoil?6:col,articulate(pins)]
}

// The legs buckle, then the upper body pitches toward the ground. On
// contact the same illustrated wreck settles along the direction of fall.
function collapse(col,stage){
 const yaw=col*Math.PI/4,side=sin(yaw),front=cos(yaw);
 if(stage<2){
  const pitch=stage?.91:.38;
  return [col,(x,y)=>{
   const height=(121-y)/cos(pitch);
   const bend=min(1,max(0,height/47));
   return [80+(x-80)/(1+.09*bend)-height*sin(pitch)*side*.37,121-height]
  }]
 }
 const impact=stage===2;
 if(stage===4)return [7,(x,y)=>[x,y]];
 const angle=side*(impact?.105:.045)*(col>2?-1:1);
 const width=1-.19*side+.025*front,height=(impact?1.02:.86)-.035*front;
 return [7,(x,y)=>{
  const u=(x-80)*(col>=3?-1:1),v=y-121+abs(angle)*54;
  return [80+(u*cos(angle)+v*sin(angle))/width+side*v*.23,
   121+(v*cos(angle)-u*sin(angle))/height]
 }]
}

for(const sheet of ['mint','orchard','meridian']){
 const {enemies}=arenas.find(arena=>arena.sheet===sheet);
 const file='src/'+sheet+'-enemies.webp';
 if(process.argv.includes('--check')){
  checkSilhouettes(decode(readFileSync(file)),enemies);
  console.log(sheet,'59 silhouettes per enemy');
  continue
 }
 const source=decode(readFileSync('image-assets/enemies/'+sheet+'.webp'));
 assert.equal(source.length,W*8*H*5*4);
 const pixels=Buffer.alloc(W*20*H*15*4);
 for(const [row,name] of enemies.entries()){
  for(let i=0;i<59;i++){
   const col=i<15?0:1+Math.floor((i-15)/11),key=col?(i-15)%11:i;
   const stage=key-(col?7:10);
   const [cell,sample]=stage<0?pose(name,row+1,col,key):collapse(col,stage);
   const tile=row*60+i;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const [u,v]=sample(x,y),sx=round(u),sy=round(v);
    if(sx<0||sx>=W||sy<0||sy>=H)continue;
    const from=((row*H+sy)*8*W+cell*W+sx)*4;
    const to=((Math.floor(tile/20)*H+y)*20*W+tile%20*W+x)*4;
    pixels.writeUInt32LE(source.readUInt32LE(from),to)
   }
  }
 }
 const png=execFileSync('magick',['-size','3200x1920','-depth','8','rgba:-','-define','png:compression-level=1','png:-'],{input:pixels,maxBuffer:32e6});
 const webp=execFileSync('cwebp',['-quiet','-q','92','-sharp_yuv','-m','6','-o','-','--','-'],{input:png,maxBuffer:8e6});
 checkSilhouettes(decode(webp),enemies);
 writeFileSync(file,webp);
 console.log(sheet,webp.length)
}
