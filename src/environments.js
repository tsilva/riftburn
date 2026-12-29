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

// The panorama fills the upper 512 rows. The last row holds eleven wall
// faces, two small tiles and six floor patterns, each covering two meters.
export function createCathedral(sheet,surface){
 const g=surface(2048,640);
 g.drawImage(sheet,0,0);
 const pixels=(x,y,w,h)=>new Uint32Array(g.getImageData(x,y,w,h).data.buffer);
 const horizon={width:2048,height:512,repeats:1,pixels:pixels(0,0,2048,512)};
 const [stone,column,skull,banner,window,rose,crown,chain,judge,bones,arch]=
  Array.from({length:11},(_,i)=>pixels(i*64,512,64,128));
 const lava=pixels(704,512,64,64),cap=pixels(704,576,64,64);
 const [flags,grille,inlay,vertical,horizontal,corner]=Array.from({length:6},(_,i)=>
  Array.from({length:4},(_,q)=>pixels(768+i*128+(q&1)*64,512+(q>>1)*64,64,64)));
 const tex={'#':stone,P:column,T:skull,B:banner,W:window,f:flags[0],d:grille[0],'~':lava};
 function dressCell(cell){
  const {bx,by,kind,solid,top,under,span,grate}=cell;
  // The crypt faces the foundations around the walkway and under the lift.
  if((bx===18&&by>=16&&by<=18)||((bx===15||bx===21)&&by>=18&&by<=20)||
     ((by===15||by===21)&&bx>=16&&bx<=20))cell.riserArt=bones;
  if(solid){
   // Share the face across all four half-cells. Unassigned banners keep
   // the moving highlights from the current animation frame.
   const variant=bx*7+by*11;
   if(kind==='#'&&variant%3===0)cell.wallArt=arch;
   if(kind==='P'&&variant%3===1)cell.wallArt=chain;
   if(kind==='B'){
    if(by<=12&&bx>=13&&bx<=23)cell.wallArt=crown;
    else if(variant%5===1)cell.wallArt=judge;
    else if(variant%5===3)cell.wallArt=bones
   }
   if(kind==='W'&&variant%2)cell.wallArt=rose;
   if(kind==='T'&&(bx<16||bx>20))cell.wallArt=judge;
   cell.floorArt=cap;
   return
  }
  if(kind==='~'&&!cell.ceiling)return;
  // Follow the turn from the west stairs onto the pulpit. Keep the
  // pattern continuous across each pair of tiles, including stair treads.
  if(by>=13&&by<=14&&bx>=4&&bx<=13){
   cell.floorArt=(bx>=12?corner:horizontal)[(bx&1)+2*(by-13)]
  }else if(by>=15&&by<=17&&bx>=12&&bx<=13){
   cell.floorArt=vertical[(bx&1)+2*((by-15)&1)]
  }else{
   const material=grate?grille:(top>1.08||under&&span?.kind==='crypt')?inlay:flags;
   cell.floorArt=material[(bx&1)+2*(by&1)]
  }
 }
 return {tex,horizon,dressCell}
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
