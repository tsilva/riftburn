import {actorFacings,actorFacing,strideFrame,fallFrame} from './actor-frames.js';

// Profiles and hands follow keyboard order, with the two pistols separate.
export const regions=[
 [[30,3,300,176],[407,3,266,176],[743,3,314,176],[21,185,318,176],
  [363,197,354,151],[731,185,337,176],[3,367,354,175],[384,367,311,176]],
 [[40,549,189,264],[350,549,109,264],[614,549,121,264],[884,549,121,264],
  [67,819,136,264],[322,819,165,264],[519,819,312,264],[875,819,140,264]],
 [[723,380,354,150]]
];
export const motionRegions=[
 [21,1089,227,212],[299,1089,211,212],[569,1089,211,212],[823,1089,243,212],
 [18,1307,233,212],[298,1307,213,212],[565,1307,219,212],[833,1307,223,212],
 [31,1525,208,212],[282,1525,246,212],[543,1552,264,158],[838,1525,213,212]
];

// Side views on the first three sheets alternate passing and extended
// poses. All other views store the four steps in playback order.
const paintedSteps=[2,0,3,1];
const frontActions= [4,5,6,7,8,9,10,11,12,13,14];
const angledActions=[2,2,4,5,2,6,6,7,8,9,10];
const cellWidth=160,cellHeight=128;
// Hunter forehead anchors in tile pixels. Rear views hide the weak point.
const brows=[
 [[80,26],[83,26],[86,27]],
 [[80,29],[83,30],[91,32]],
 [[80,27],[84,27]],
 [[71,17],[83,17],[88,17]],
 [[78,27],[87,27],[94,24]],
 [[80,25],[84,26],[88,26]]
];

function strikeTime(tier){return tier>=4?.075:tier===2?.16:.11}
function enemyFrame(actor,tier,clock,phase){
 if(actor.strike)return actor.strike.age<0?10:11;
 if(actor.torch)return actor.torch.phase==='prime'?10:actor.torch.phase==='burn'?11:12;
 if(actor.hurt>0||actor.stagger>clock)return 13;
 if(actor.hurt<0&&actor.hurt>-.06&&actor.burst<=0)return 9;
 if(actor.windup>0||actor.charging>clock||actor.laser?.at>clock)return 10;
 const age=.095-actor.burst;
 if(actor.immune<=0&&age>=0){
  // The strike starts on actual contact. Let each shot of a volley
  // recoil independently, even during the hunter's shortest burst.
  const strike=strikeTime(tier);
  if(age<strike)return 11;
  if(age<strike+(tier>=4?.09:.13))return 12;
  if(age<strike+.2)return 8
 }
 return strideFrame(phase)
}

// Keep the attack clock tied to the simulation. These windows control
// anticipation and follow-through only. Zero is always the impact drawing.
const strikeWindows={
 wick:[.22,.19],penitent:[.39,.2],'high-judge':[.32,.39,true],
 skitter:[.32,.56],tusk:[.48,.88],whiteout:[.38,.26],
 clamp:[.28,.14],piston:[.54,.26],bellows:[.62,.45],
 foreman:[.38,.33,true],rotary:[.57,.09,true],
 clink:[.26,.14],striker:[.5,.8],mintmaster:[.45,.24],
 pip:[.26,.16],tine:[.65,.9],'the-widow':[.36,.5,true],
 tick:[.24,.2],pendulum:[.65,.32],orrery:[0,.22,true],'the-astronomer':[.18,.52]
};
const samples=[2,2,2,2,2,2,2,2,3,1,12,12,4,1,1,1,1,1,1];
const chargeTimes=[.7,.7,.7,.65,.6,.75];
function motionSample(actor,id,tier,frame,clock,phase){
 if(frame<8)return Math.floor(phase*4)&1;
 if(samples[frame]===1)return 0;
 let t;
 if(actor.strike){
  const {age,kind}=actor.strike;
  const [wind,hit,repeat]=strikeWindows[kind];
  // Each discharge in a volley gets its own kick. Quantized network
  // timestamps can fall just short of an exact multiple of the interval.
  const beat=age/hit;
  t=age<0?1+age/wind:repeat?beat-Math.floor(beat+1e-8):beat
 }else if(actor.torch){
  const age=clock-actor.torch.at;
  t=frame===10?1+age/.5:frame===11?age/1.2:(age-1.2)/.85
 }else if(frame===10){
  const left=actor.windup||((actor.laser?.at??actor.charging)-clock);
  t=1-left/(actor.windup?.3:chargeTimes[id])
 }else{
  const age=.095-actor.burst,strike=strikeTime(tier),recoil=tier>=4?.09:.13;
  t=frame===11?age/strike:frame===12?(age-strike)/recoil:(age-strike-recoil)/(.2-recoil)
 }
 const count=samples[frame];
 return Math.max(0,Math.min(count-1,Math.floor(t*count)))
}

// Keep the same five landmarks as the pilot fall. At 30 Hz the monster
// reaches its resting drawing after 21 intervals. Sample by elapsed time
// so skipped updates and late corpse snapshots don't restart a fall.
const fallRate=30,restTick=21;
const fallStages=Array.from({length:restTick+1},(_,tick)=>fallFrame(tick/fallRate));
const fallTicks=[0,1,2,3,4].map(stage=>fallStages.indexOf(stage));
function fallPoses(views,id,column){
 // Rear impacts on the packed sheets face left. Keep the final wreck
 // facing the same way when it changes to the common resting drawing.
 views[18][0].reverseWreck=id>=3&&column>=3;
 return fallStages.map((stage,tick)=>{
  const a=fallTicks[stage],b=fallTicks[stage+1];
  const t=b?(tick-a)/(b-a):0;
  const from=views[14+stage][0],to=views[15+stage]?.[0];
  const key=t<=.5?from:to;
  return {...key,sample:tick,motion:stage+t,
   neighbor:t===0?null:t<=.5?to:from,travel:Math.min(t,1-t)}
 })
}

function enemyViews(sheet,id){
 const poses=Array.from({length:5},(_,row)=>actorFacings.map(({column,view,yaw,flip})=>{
  const keys=column?angledActions:frontActions;
  const views=samples.map((count,frame)=>{
   // The Piston has its own raised and grounded ram drawings, separate
   // from ordinary weapon fire. Cache both sets for the frontal views.
   const ram=id===2&&row===1&&!column&&(frame===10||frame===11);
   return Array.from({length:ram?2*count:count},(_,index)=>{
    const sample=index%count;
    const step=frame*2+sample;
    const key=Math.round(step/4)&3;
    const pose=frame<8?(id<3&&column?paintedSteps[key]:key):keys[frame-8]+(index>=count?1:0);
    const tile=row*60+(column?15+(column-1)*11+pose:pose);
    const brow=row===4&&frame<14&&brows[id][column];
    return {sheet,tier:row+1,column,pose,frame,view,yaw,flip,brow,sample:index,
     motion:count===1?null:frame<8?step*Math.PI/8:sample/(count-1),
     x:tile%20*cellWidth,y:Math.floor(tile/20)*cellHeight,
     width:cellWidth,height:cellHeight}
   })
  })
  // Each painted in-between follows the nearest of the four drawings
  // toward its neighbor, including the wrap from the last step to first.
  if(id<3)for(let step=0;step<16;step++){
   const offset=step%4;
   if(!offset)continue;
   const near=views[step>>1][step&1];
   const other=(Math.floor(step/4)+(offset===1?1:0))%4;
   near.neighbor=views[other*2][0];
   near.travel=offset===2?.5:.25
  }
  return {views,falls:fallPoses(views,id,column)}
 }));
 return (actor,viewer,tier,clock=0,phase=actor.anim)=>{
  const bearing=Math.atan2(viewer.y-actor.y,viewer.x-actor.x);
  const {turn,column}=actorFacing(actor.angle-bearing);
  const {views,falls}=poses[tier-1][turn];
  if(actor.lifetime!=null){
   const tick=Math.floor((actor.lifetime-actor.t)*fallRate+1e-8);
   return falls[Math.max(0,Math.min(restTick,tick))]
  }
  const frame=enemyFrame(actor,tier,clock,phase);
  const variants=views[frame];
  const sample=motionSample(actor,id,tier,frame,clock,phase);
  return variants[variants.length>samples[frame]&&actor.strike?sample+samples[frame]:sample]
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
 [[80,74],[82,67],[80,71],[80,54],[81,64]],
 [[80,89],[80,67],[73,69],[80,61],[77,65]],
 [[80,95],[80,68],[80,68],[80,61],[80,61]],
 [[80,95],[82,61],[76,71],[80,67],[80,68]]
];

// Trace the Cantor's cowl, the Mirror's hood and the Welder's mask.
// The last edge runs across the neck, clear of the gear on either side.
const heads=[
 [[66,54],[65,46],[70,35],[75,20],[81,25],[84,36],[79,48],[74,54]],
 [[68,34],[65,31],[66,23],[72,17],[80,21],[87,30],[84,40]],
 [[75,48],[75,39],[81,24],[100,24],[106,38],[104,50],[94,51]],
 [[78,58],[71,43],[78,31],[88,30],[96,46],[90,58]],
 [[73,57],[74,42],[86,18],[95,21],[90,52],[85,59]],
 [[66,44],[45,28],[80,1],[115,28],[93,45],[80,50]]
];

export function mapSprites(id,monsters,gear,surface){
 const enemy=enemyViews(monsters,id);
 const hurt=tier=>enemy({x:0,y:0,angle:0,hurt:1},{x:1,y:0},tier);
 function drawSevered(g,head,ink){
  const {sheet,x,y,width:w,height:h}=hurt(3);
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
 return {id,enemy,hurt,half,drawSevered,torsos:torsos[id],...sharedGear(gear,surface)}
}
