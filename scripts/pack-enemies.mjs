// Bake native-size animation keys. The game adds the intermediate steps,
// four intermediate headings and mirrored views when it lights a tile.
import {rigs,articulate,joints} from '../src/enemy-motion.js';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {checkSilhouettes} from './silhouettes.mjs';

const W=160,H=128;
const arenas=JSON.parse(readFileSync('src/arenas.json','utf8'));
const decode=input=>execFileSync('magick',['webp:-','-depth','8','rgba:-'],{input,maxBuffer:32e6});
const {abs,cos,sin,round,min,max}=Math;
function pose(name,tier,col,key){
 const [heads,face]=rigs[name],head=heads[col];
 const wind=key===(col?4:6),strike=key===(col?5:7),hurt=key===(col?6:9);
 const recoil=!col&&key===8;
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
 return [recoil?6:col,articulate(joints(name,tier,col,key))]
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
