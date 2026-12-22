// Bake native-size animation keys. The game adds the intermediate steps,
// four intermediate headings and mirrored views when it lights a tile.
import {rigs,articulate,joints} from './enemy-rigs.mjs';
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

// Tip the intact drawing, then rock the painted wreck on landing. A
// single rotation per key keeps round armor and weapon barrels rigid.
function collapse(source,row,col,stage,amount=1){
 if(stage===4)return [7,(x,y)=>[x,y]];
 const wreck=stage>=2,cell=wreck?7:col;
 const angle=[
  [-.10,-.14,-.17,-.13,-.08],
  [.38,.53,.66,.49,.32],
  [.14,.18,.22,-.18,-.14],
  [-.07,-.09,-.11,.09,.07]
 ][stage][col]*amount;
 const c=cos(angle),s=sin(angle),flip=wreck&&col>=3?-1:1;
 // Keep the lowest opaque pixel planted and leave a transparent margin.
 let left=W,right=0,top=H,bottom=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  if(source[((row*H+y)*8*W+cell*W+x)*4+3]<128)continue;
  const u=(x-80)*flip*c-(y-64)*s,v=(x-80)*flip*s+(y-64)*c;
  left=min(left,u);right=max(right,u);top=min(top,v);bottom=max(bottom,v)
 }
 // Tall crowns can graze an edge mid-turn. Reduce the tip, never the art.
 assert(amount>.001,'No room for collapse pose');
 if(bottom-top>123||right-left>155)return collapse(source,row,col,stage,amount*.85);
 const cx=max(2-left,min(157-right,80+(wreck?0:sin(angle)*34)));
 const cy=max(2-top,121-bottom);
 return [cell,(x,y)=>[80+flip*((x-cx)*c+(y-cy)*s),64+(y-cy)*c-(x-cx)*s]]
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
   const [cell,sample]=stage<0?pose(name,row+1,col,key):collapse(source,row,col,stage);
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
 checkSilhouettes(pixels,enemies);
 const png=execFileSync('magick',['-size','3200x1920','-depth','8','rgba:-','-define','png:compression-level=1','png:-'],{input:pixels,maxBuffer:32e6});
 const webp=execFileSync('cwebp',['-quiet','-q','92','-sharp_yuv','-m','6','-o','-','--','-'],{input:png,maxBuffer:8e6});
 checkSilhouettes(decode(webp),enemies);
 writeFileSync(file,webp);
 console.log(sheet,webp.length)
}
