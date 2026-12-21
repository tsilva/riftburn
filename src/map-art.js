import {actorFacings,actorFacing,strideFrame,fallFrame} from './actor-frames.js';

// Profiles and hands follow keyboard order, with the two pistols separate.
export const regions=[
 [[30,3,300,176],[407,3,266,176],[743,3,314,176],[21,185,318,176],
  [363,197,354,151],[731,185,337,176],[3,367,354,175],[384,367,311,176]],
 [[40,549,189,264],[350,549,109,264],[614,549,121,264],[884,549,121,264],
  [67,819,136,264],[322,819,165,264],[617,819,116,264],[875,819,140,264]],
 [[723,380,354,150]]
];
export const motionRegions=[
 [21,1089,227,212],[299,1089,211,212],[569,1089,211,212],[823,1089,243,212],
 [18,1307,233,212],[298,1307,213,212],[565,1307,219,212],[833,1307,223,212],
 [31,1525,208,212],[282,1525,246,212],[543,1552,264,158],[838,1525,213,212]
];

// Every direction has eight movement frames, six combat poses and five
// fall stages. The half steps use the extended key on either side of contact.
const frontFrames= [0,0,1,2,2,2,3,0, 4,5,6,7,8,9,   10,11,12,13,14];
const angledFrames=[2,0,0,0,3,1,1,1, 2,2,4,5,2,6,   6,7,8,9,10];
const cellWidth=160,cellHeight=128;
// Hunter forehead anchors in tile pixels. Rear views hide the weak point.
const brows=[
 [[80,26],[83,26],[86,27]],
 [[80,29],[83,30],[91,32]],
 [[80,27],[84,27]]
];

function enemyFrame(actor,tier,clock,phase,column){
 if(actor.lifetime!=null)return 14+fallFrame(actor.lifetime-actor.t);
 // Only the frontal Piston has a separate raised ram and ground impact.
 if(actor.strike?.kind==='piston'&&!column)return actor.strike.age<0?11:12;
 if(actor.strike)return actor.strike.age<0?10:11;
 if(actor.torch)return actor.torch.phase==='prime'?10:actor.torch.phase==='burn'?11:12;
 if(actor.hurt>0||actor.stagger>clock)return 13;
 if(actor.hurt<0&&actor.hurt>-.06&&actor.burst<=0)return 9;
 if(actor.windup>0||actor.charging>clock)return 10;
 const age=.095-actor.burst;
 if(actor.immune<=0&&age>=0){
  // The strike starts on actual contact. Let each shot of a volley
  // recoil independently, even during the hunter's shortest burst.
  const strike=tier>=4?.075:tier===2?.16:.11;
  if(age<strike)return 11;
  if(age<strike+(tier>=4?.09:.13))return 12;
  if(age<strike+.2)return 8
 }
 return strideFrame(phase)
}

function enemyViews(sheet,id){
 const poses=Array.from({length:5},(_,row)=>actorFacings.map(({column,view,yaw,flip})=>{
  return (column?angledFrames:frontFrames).map((pose,frame)=>{
   const tile=row*60+(column?15+(column-1)*11+pose:pose);
   const brow=row===4&&frame<14&&brows[id][column];
   return {sheet,tier:row+1,column,pose,frame,view,yaw,flip,brow,
    x:tile%20*cellWidth,y:Math.floor(tile/20)*cellHeight,
    width:cellWidth,height:cellHeight}
  })
 }));
 return (actor,viewer,tier,clock=0,phase=actor.anim)=>{
  const bearing=Math.atan2(viewer.y-actor.y,viewer.x-actor.x);
  const {turn,column}=actorFacing(actor.angle-bearing);
  return poses[tier-1][turn][enemyFrame(actor,tier,clock,phase,column)]
 }
}

const sheets=new WeakMap();
function sharedGear(gear,surface){
 if(sheets.has(gear))return sheets.get(gear);
 function cell([x,y,w,h]){
  const art=surface(w,h);
  art.drawImage(gear,x,y,w,h,0,0,w,h);
  // Discard faint matte noise so it cannot pick up a rarity outline.
  const pixels=art.getImageData(0,0,w,h);
  for(let i=3;i<pixels.data.length;i+=4)if(pixels.data[i]<36)pixels.data[i]=0;
  art.putImageData(pixels,0,0);
  return art.canvas
 }
 const [profiles,hands,[rocket]]=regions.map(row=>row.map(cell));
 const [spite]=profiles.splice(2,1),[spiteHand]=hands.splice(2,1);
 const [open,cellPack,shells,drum,core,crystal,warhead,fist,...swing]=motionRegions.map(cell);
 const art={profiles,hands,spite,spiteHand,rocket,cuts:[hands[0],...swing],
  reload:[open,cellPack,shells,core,warhead,fist,drum,crystal],
  flashes:['#ffda91','#37ecff','#ffbf32','#ff5331','#36ff72','#c34aff','#ff7219']};
 sheets.set(gear,art);
 return art
}
// Center a split on the mass of the torso or hull, including crouched
// swarms whose heads sit well above the center of their bodies.
const torsos=[
 [[80,85],[80,63],[76,66],[77,68],[80,61]],
 [[80,84],[80,66],[78,60],[76,55],[79,62]],
 [[80,74],[82,67],[80,71],[80,54],[81,64]]
];

// Trace the Cantor's cowl, the Mirror's hood and the Welder's mask.
// The last edge runs across the neck, clear of the gear on either side.
const heads=[
 [[66,54],[65,46],[70,35],[75,20],[81,25],[84,36],[79,48],[74,54]],
 [[68,34],[65,31],[66,23],[72,17],[80,21],[87,30],[84,40]],
 [[75,48],[75,39],[81,24],[100,24],[106,38],[104,50],[94,51]]
];

export function mapSprites(id,monsters,gear,surface){
 const enemy=enemyViews(monsters,id);
 // Close-ups keep the world frame's registration at four times the density.
 // Debris on the floor always uses the ordinary sheet.
 const hurt=(tier,closeups)=>closeups?
  {sheet:closeups,x:(tier-1)*cellWidth*4,y:0,width:cellWidth*4,height:cellHeight*4}:
  enemy({x:0,y:0,angle:0,hurt:1},{x:1,y:0},tier);
 function drawSevered(g,head,ink,tile=hurt(3)){
  const {sheet,x,y,width:w,height:h}=tile;
  const outline=heads[id], [l,top]=outline[0],[r,bottom]=outline.at(-1);
  g.save();
  g.beginPath();
  if(!head)g.rect(0,0,cellWidth,cellHeight);
  g.moveTo(l,top);
  for(const [u,v] of outline)g.lineTo(u,v);
  g.closePath();g.clip('evenodd');
  g.drawImage(sheet,x,y,w,h,0,0,cellWidth,cellHeight);
  for(let u=l;u<r;u++){
   const v=Math.round(top+(bottom-top)*(u-l)/(r-l));
   g.fillStyle=u%3?ink.dark:ink.body;
   g.fillRect(u,v,1,(head?-1:1)*(2+u%4))
  }
  g.restore()
 }
 // Cut the exact close-up pose once. Tight bounds keep the resting edge
 // on the floor, without retaining a full atlas cell for each piece.
 function half({tier,angle,side,ink,kind,piece}){
  const {sheet,x,y,width:w,height:h}=hurt(tier);
  const [cx,cy]=torsos[id][tier-1],nx=-Math.sin(angle),ny=Math.cos(angle);
  const frame=surface(w,h);
  if(kind==='head'||kind==='body')drawSevered(frame,kind==='head',ink);
  else frame.drawImage(sheet,x,y,w,h,0,0,w,h);
  const data=frame.getImageData(0,0,w,h),pixels=new Uint32Array(data.data.buffer);
  let left=w,right=-1,top=h,bottom=-1;
  for(let v=0;v<h;v++)for(let u=0;u<w;u++){
   const i=u+v*w;
   if((pixels[i]>>>24)<36||kind==='wreck'&&Math.floor(u/40)!==piece){pixels[i]=0;continue}
   if(kind==='half'){
    const d=(u+.5-cx)*nx+(v+.5-cy)*ny;
    if((d<0?-1:1)!==side){pixels[i]=0;continue}
    const edge=Math.abs(d);
    if(edge<2+(u+v*7)%3)pixels[i]=0xff000000+(edge<1?ink.wet:ink.pool)
   }
   left=Math.min(left,u);right=Math.max(right,u);
   top=Math.min(top,v);bottom=Math.max(bottom,v)
  }
  const crop=surface(right-left+1,bottom-top+1);
  crop.putImageData(data,-left,-top);
  return crop.canvas
 }
 // Keep all light, weak point and motion coordinates in logical tile units.
 // The denser atlas omits the fall sequence and packs 12 tiles per row.
 function combatFrame(img,pixels){
  if(!art.combat||pixels<=cellHeight||img.frame>=14)return img;
  const tile=(img.tier-1)*38+(img.column?10+(img.column-1)*7:0)+img.pose;
  return {...img,sheet:art.combat,density:2,x:tile%12*320,y:Math.floor(tile/12)*256}
 }
 const art={id,enemy,combatFrame,hurt,half,drawSevered,torsos:torsos[id],...sharedGear(gear,surface)};
 return art
}
