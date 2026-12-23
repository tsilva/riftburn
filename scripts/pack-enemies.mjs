// Bake native-size animation keys. The game adds the intermediate steps,
// four intermediate headings and mirrored views when it lights a tile.
import {paintCell} from './enemy-rigs.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {checkSilhouettes} from './silhouettes.mjs';

const W=160,H=128;
const arenas=JSON.parse(readFileSync('src/arenas.json','utf8'));
const decode=input=>execFileSync('magick',['webp:-','-depth','8','rgba:-'],{input,maxBuffer:32e6});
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
  const cells=Array.from({length:8},(_,col)=>{
   const cell=new Uint32Array(W*H);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    cell[y*W+x]=source.readUInt32LE(((row*H+y)*8*W+col*W+x)*4)
   }
   return cell
  });
  for(let i=0;i<59;i++){
   const col=i<15?0:1+Math.floor((i-15)/11),key=col?(i-15)%11:i;
   const cell=paintCell(cells,name,col,key),tile=row*60+i;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const to=((Math.floor(tile/20)*H+y)*20*W+tile%20*W+x)*4;
    pixels.writeUInt32LE(cell[y*W+x],to)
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
