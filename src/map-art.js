// Profiles and hands follow keyboard order, with the two pistols separate.
export const regions=[
 [[30,3,300,176],[407,3,266,176],[743,3,314,176],[21,185,318,176],
  [363,197,354,151],[731,185,337,176],[3,367,354,175],[384,367,311,176]],
 [[40,549,189,264],[350,549,109,264],[614,549,121,264],[884,549,121,264],
  [67,819,136,264],[322,819,165,264],[617,819,116,264],[875,819,140,264]],
 [[723,380,354,150],[469,560,138,76]]
];
export const motionRegions=[
 [21,1089,227,212],[299,1089,211,212],[569,1089,211,212],[823,1089,243,212],
 [18,1307,233,212],[298,1307,213,212],[565,1307,219,212],[833,1307,223,212],
 [31,1525,208,212],[282,1525,246,212],[543,1552,264,158],[838,1525,213,212]
];

// Each tier spans three rows of 20 tiles. The first 15 are the full
// frontal animation. Other angles share recovery, hit and fall poses.
const cellWidth=160,cellHeight=128;
const angledFrames=[2,0,3,1,2,3,4,5,4,6,6,7,8,9,10];
const angles=[0,1,2,3,4,3,2,1];
// Hunter forehead anchors in tile pixels. Rear views hide the weak point.
const brows=[
 [[80,26],[83,26],[86,27]],
 [[80,29],[83,30],[91,32]],
 [[80,27],[84,27]]
];

function enemyFrame(actor,tier,clock){
 if(actor.hurt>0||actor.stagger>clock)return 9;
 if(actor.hurt<0&&actor.hurt>-.06&&actor.burst<=0)return 5;
 if(actor.windup>0||actor.charging>clock)return 6;
 const age=.095-actor.burst;
 if(actor.immune<=0&&age>=0){
  // The strike starts on actual contact. Let each shot of a volley
  // recoil independently, even during the hunter's shortest burst.
  const strike=tier>=4?.075:tier===2?.16:.11;
  if(age<strike)return 7;
  if(age<strike+(tier>=4?.09:.13))return 8;
  if(age<strike+.2)return 4;
 }
 return Math.floor(actor.anim)&3
}

function enemyViews(sheet,id){
 const poses=Array.from({length:5},(_,row)=>angles.map((column,view)=>
  Array.from({length:15},(_,frame)=>{
   const tile=row*60+(column?15+(column-1)*11+angledFrames[frame]:frame);
   const point=row===4&&frame<10&&brows[id][column];
   return {sheet,tier:row+1,column,pose:column?angledFrames[frame]:frame,
    x:tile%20*cellWidth,y:Math.floor(tile/20)*cellHeight,
    width:cellWidth,height:cellHeight,flip:view>4,
    brow:point&&[point[0]/cellWidth,point[1]/cellHeight]}
  })
 ));
 return (actor,viewer,tier,clock=0)=>{
  const bearing=Math.atan2(viewer.y-actor.y,viewer.x-actor.x);
  const view=Math.round((bearing-actor.angle)*4/Math.PI)&7;
  const frames=poses[tier-1][view];
  if(actor.lifetime!=null){
   const age=actor.lifetime-actor.t;
   return frames[age<.2?10:age<.35?11:age<.5?12:age<.7?13:14]
  }
  const frame=enemyFrame(actor,tier,clock);
  return frames[frame]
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
 const [profiles,hands,[rocket,bolt]]=regions.map(row=>row.map(cell));
 const [spite]=profiles.splice(2,1),[spiteHand]=hands.splice(2,1);
 const [open,cellPack,shells,drum,core,crystal,warhead,fist,...swing]=motionRegions.map(cell);
 const art={profiles,hands,spite,spiteHand,rocket,bolt,cuts:[hands[0],...swing],
  reload:[open,cellPack,shells,core,warhead,fist,drum,crystal],
  flashes:['#ffda91','#37ecff','#ffbf32','#ff5331','#36ff72','#c34aff','#ff7219']};
 sheets.set(gear,art);
 return art
}
export function mapSprites(id,monsters,gear,surface){
 return {id,enemy:enemyViews(monsters,id),...sharedGear(gear,surface)}
}
