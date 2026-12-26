import {actorFacings,actorFacing,strideFrame,fallFrame,fallTicks} from './actor-frames.js';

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
 [[80,23],[75,26],[83,26]],
 [[82,30],[87,30],[99,30]],
 [[80,30],[99,31],[105,31]]
];

function strikeTime(tier){return tier>=4?.075:tier===2?.16:.11}
function enemyFrame(actor,tier,clock,phase,lock){
 if(actor.strike)return actor.strike.age<0?10:11;
 if(actor.torch)return actor.torch.phase==='prime'?10:actor.torch.phase==='burn'?11:12;
 if(lock)return 10;
 // A flinch must not substitute a lowered weapon for a live shot.
 const aiming=actor.laser||actor.shotAngle!=null&&actor.burst>0;
 if(actor.stagger>clock||!aiming&&actor.hurt>0)return 13;
 // The first tick also takes the spawn timer from zero to negative.
 // Healthy monsters stay in the walking pose prepared during loading.
 if(!aiming&&actor.hurt<0&&actor.hurt>-.06&&actor.burst<=0&&
    (actor.spawnHealth==null||actor.hp<actor.spawnHealth))return 9;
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
const samples=[1,1,1,1,1,1,1,1,2,1,5,5,3,1,1,1,1,1,1];
const chargeTimes=[.7,.7,.7,.65,.6,.75];
// Front tiles with a sideways weapon or a painted beam. Anchor the
// foreshortened muzzle, light and sight to the same grip in each pose.
// Index by theme, tier and painted tile. Tiles 6–8 are windup, contact
// and recoil. Extend across the stride when the resting barrel points out.
const frontMuzzles={
 0:{5:[[103,53],[105,56],[103,54],[103,55],[103,56],[104,55],[99,51],[98,47],[106,68]]}, // High Judge
 1:{3:{6:[110,38],7:[110,38],8:[108,38]},5:{6:[109,76],7:[103,60],8:[111,68]}}, // Mirror, Whiteout
 2:{5:{6:[39,91],7:[42,75],8:[42,83]}}, // Foreman
 3:{
  3:[[86,60],[86,63],[86,60],[86,63],[86,61],[86,65],[86,60],[86,60],[86,64],[86,60]],
  5:[[109,91],[109,94],[109,91],[109,94],[109,92],[109,96],[107,56],[106,51],[106,55],[109,91]]
 },
 5:{3:[[82,68],[82,71],[82,68],[82,71],[82,69],[82,73],[82,68],[84,70],[84,74],[82,68]]} // Parallax
};
function motionSample(actor,id,tier,frame,clock,lock){
 if(samples[frame]===1)return 0;
 let t,duration,minimum=1;
 if(actor.strike){
  const {age,kind}=actor.strike;
  const [wind,hit,repeat]=strikeWindows[kind];
  // Each discharge in a volley gets its own kick. Quantized network
  // timestamps can fall just short of an exact multiple of the interval.
  duration=age<0?wind:hit;
  if(repeat&&age>=0)minimum=2;
  const beat=age/hit;
  t=age<0?1+age/wind:repeat?beat-Math.floor(beat+1e-8):beat
 }else if(actor.torch){
  const age=clock-actor.torch.at;
  duration=frame===10?.5:frame===11?1.2:.85;
  t=(frame===10?age+.5:frame===11?age:age-1.2)/duration
 }else if(lock){
  duration=actor.gun===2?.42:.32;
  t=1-(lock.at-clock-(lock.age??0))/duration
 }else if(frame===10){
  const left=actor.windup||((actor.laser?.at??actor.charging)-clock);
  duration=actor.windup?.3:chargeTimes[id];
  t=1-left/duration
 }else{
  const age=.095-actor.burst,strike=strikeTime(tier),recoil=tier>=4?.09:.13;
  duration=frame===11?strike:frame===12?recoil:.2-recoil;
  t=(frame===11?age:frame===12?age-strike:age-strike-recoil)/duration
 }
 // Rapid volleys need a readable contact frame even at 60+ Hz.
 // Shorten the sequence, always keeping its first and last drawings.
 const count=samples[frame],beats=Math.min(count,Math.max(minimum,Math.round(duration*15)));
 const beat=Math.max(0,Math.min(beats-1,Math.floor(t*beats)));
 return beats===1?0:Math.round(beat*(count-1)/(beats-1))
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
    const key=frame>>1;
    const pose=frame<8?(id<3&&column?paintedSteps[key]:key):keys[frame-8]+(index>=count?1:0);
    const muzzle=column?undefined:frontMuzzles[id]?.[row+1]?.[pose];
    const tile=row*60+(column?15+(column-1)*11+pose:pose);
    const brow=row===4&&frame<14&&brows[id][column];
    return {sheet,tier:row+1,column,pose,frame,view,yaw,flip,brow,muzzle,sample:index,
     motion:sample,
     x:tile%20*cellWidth,y:Math.floor(tile/20)*cellHeight,
     width:cellWidth,height:cellHeight}
   })
  })
  // Use the clean mirror without the painted diagonal beam, and
  // level Scrivener's quill early. Keep the source tiles for close-ups.
  if(!column&&row===2){
   if(id===1)for(const img of views[11])img.aimPose=views[10][0];
   if(id===3)for(const img of views[10])img.aimPose=views[11][0]
  }
  // Lead into a long windup from ready, and release a sustained
  // attack into recoil. Keep short strikes on their contact painting.
  function transition(frame,from,to){
   const {x,y,pose}=views[to][0];
   return {...views[frame][from],x,y,pose,muzzle:views[to][0].muzzle,sample:10,transition:true}
  }
  const brace=transition(10,0,8),release=transition(11,4,12);
  // Alternate a painted stage with its follow-through.
  const falls=fallTicks.map((_,i)=>({
   ...views[14+(i>>1)][0],sample:i,motion:i%2
  }));
  return {views,falls,brace,release}
 }));
 return (actor,viewer,tier,clock=0,phase=actor.anim,onRay=false)=>{
  const bearing=Math.atan2(viewer.y-actor.y,viewer.x-actor.x);
  const firing=actor.lifetime==null&&!actor.strike&&!actor.torch&&actor.burst>-.07;
  const angle=actor.laser?.dx!=null?Math.atan2(actor.laser.dy,actor.laser.dx):
   firing?actor.shotAngle??actor.angle:actor.angle;
  const facing=actorFacing(angle-bearing);
  // At arm's length the locked ray can clip the viewer even from the
  // three-quarter view. Show the nearer frontal bore on that side only.
  const turn=onRay&&facing.view>1?(facing.flip?1:15):facing.turn;
  const {views,falls,brace,release}=poses[tier-1][turn];
  if(actor.lifetime!=null)return falls[fallFrame(actor.lifetime-actor.t)];
  // The High Judge and Mintmaster lock without a charge timer. The
  // next bolt's warning must not cover the previous flash or recoil.
  const lock=(id===0||id===3)&&tier===5&&!firing&&actor.intent?.at>clock&&actor.intent;
  const frame=enemyFrame(actor,tier,clock,phase,lock);
  const variants=views[frame];
  const sample=motionSample(actor,id,tier,frame,clock,lock);
  if(actor.strike){
   const [wind,hit,repeat]=strikeWindows[actor.strike.kind];
   if(frame===10&&sample===0&&wind>=.32)return brace;
   if(frame===11&&sample===4&&hit>=.5&&!repeat)return release
  }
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
 [[80,87],[80,68],[80,68],[80,61],[80,61]],
 [[80,89],[82,61],[76,71],[80,67],[80,68]]
];

export function mapSprites(id,monsters,gear,surface){
 const enemy=enemyViews(monsters,id);
 const hurt=tier=>enemy({x:0,y:0,angle:0,hurt:1},{x:1,y:0},tier);
 // Cut the exact close-up pose once. Tight bounds keep the resting edge
 // on the floor, without retaining a full atlas cell for each piece.
 function half({tier,angle,side,ink}){
  const {sheet,x,y,width:w,height:h}=hurt(tier);
  const [cx,cy]=torsos[id][tier-1],nx=-Math.sin(angle),ny=Math.cos(angle);
  const frame=surface(w,h);
  frame.drawImage(sheet,x,y,w,h,0,0,w,h);
  const data=frame.getImageData(0,0,w,h),pixels=new Uint32Array(data.data.buffer);
  let left=w,right=-1,top=h,bottom=-1;
  for(let v=0;v<h;v++)for(let u=0;u<w;u++){
   const i=u+v*w;
   if((pixels[i]>>>24)<36){pixels[i]=0;continue}
   const d=(u+.5-cx)*nx+(v+.5-cy)*ny;
   if((d<0?-1:1)!==side){pixels[i]=0;continue}
   const edge=Math.abs(d);
   if(edge<2+(u+v*7)%3)pixels[i]=0xff000000+(edge<1?ink.wet:ink.pool);
   left=Math.min(left,u);right=Math.max(right,u);
   top=Math.min(top,v);bottom=Math.max(bottom,v)
  }
  const width=right-left+1,height=bottom-top+1;
  const crop=surface(width,height);
  crop.putImageData(data,-left,-top);
  // Let broken armor separate in clumps. Stagger the short fall of
  // each piece onto the pile, retaining the native size of every chip.
  // Keep only the current exposure and release the source upon landing.
  let last=0,image=crop.canvas;
  const sample=progress=>{
   const step=Math.min(7,Math.floor(progress*8));
   if(step===last)return image;
   last=step;
   const fall=[0,0,1,2,4,7,9,10][step];
   const block=Math.max(5,Math.ceil(height/5));
   const drop=Math.floor((height-block)*fall/12);
   const out=surface(width+block*2,height-drop);
   for(let y=0;y<height;y+=block)for(let x=0;x<width;x+=block){
    const j=(x/block*7+y/block*13+side+7)%5;
    const dx=Math.round((j-2)*block*step/16);
    const dy=Math.round((height-block-y)*fall/12)-drop;
    const w=Math.min(block,width-x),h=Math.min(block,height-y);
    out.drawImage(crop.canvas,x,y,w,h,x+block+dx,y+dy,w,h)
   }
   image=out.canvas;
   return image
  };
  return sample
 }
 return {id,enemy,hurt,half,torsos:torsos[id],...sharedGear(gear,surface)}
}
