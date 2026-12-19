// Side profiles, rocket, first-person views and bolt, in slot order.
export const regions=[
 [
  [[34,42,237,170],[319,45,259,139],[607,46,246,132],[905,44,273,127]],
  [[24,242,207,166],[277,251,309,144],[610,242,278,158],[918,272,257,97]],
  [[35,456,262,202],[395,452,110,256],[695,452,109,256],[989,452,121,256]],
  [[86,712,128,256],[305,712,290,256],[680,712,139,256],[984,756,133,129]]
 ],
 [
  [[31,27,245,190],[352,51,207,138],[653,43,194,149],[899,54,289,121]],
  [[18,238,231,165],[290,262,302,116],[609,267,288,132],[939,280,218,93]],
  [[47,455,237,204],[365,452,170,256],[665,452,170,256],[965,452,170,256]],
  [[66,712,167,256],[365,712,170,256],[663,712,174,256],[939,760,235,130]]
 ],
 [
  [[22,37,262,155],[342,53,230,136],[648,34,171,166],[888,54,302,130]],
  [[19,262,267,132],[308,265,267,125],[617,254,267,137],[947,277,219,89]],
  [[58,452,235,208],[387,452,126,256],[689,452,122,256],[988,452,124,256]],
  [[77,712,145,256],[388,712,123,256],[670,712,160,256],[962,768,164,107]]
 ]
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
   return {sheet,x:tile%20*cellWidth,y:Math.floor(tile/20)*cellHeight,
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

// Open glove, small charge, pair, orb, warhead, fist, then five melee poses.
export const motionRegions=[
 [[2,996,196,176],[202,981,196,191],[409,976,182,196],[602,986,196,186],[804,976,192,196],[1002,1023,196,149],[2,1228,196,144],[226,1176,149,196],[402,1197,196,175],[602,1297,196,75],[832,1176,137,196]],
 [[2,995,196,177],[202,985,196,187],[413,976,175,196],[602,991,196,181],[816,976,168,196],[1002,1020,196,152],[2,1241,196,131],[211,1176,179,196],[402,1190,196,182],[602,1289,196,83],[816,1176,169,196]],
 [[2,992,196,180],[202,977,196,195],[408,976,185,196],[602,978,196,194],[812,976,177,196],[1002,1014,196,158],[2,1242,196,130],[210,1176,180,196],[402,1204,196,168],[602,1306,196,66],[818,1176,165,196]]
];

// Color by equipment slot, independent of the rarity outline on loot.
const flashes=[
 ['#ff4a26','#ff3834','#ff8470','#ff5e29','#ff3529','#ff2038','#ff3c18'],
 ['#55dfff','#6cfaff','#ff579e','#b9efff','#29deff','#c34aff','#3cdcff'],
 ['#ffaa32','#ffa03a','#ffce64','#ff7414','#19ffec','#ff940f','#ff5109']
];

export function mapSprites(id,monsters,gear,surface){
 const guns=regions[id];
 function cell(source,[x,y,w,h]){
  const art=surface(w,h);
  art.drawImage(source,x,y,w,h,0,0,w,h);
  // Discard faint matte noise so it cannot pick up a rarity outline.
  const pixels=art.getImageData(0,0,w,h);
  for(let i=3;i<pixels.data.length;i+=4)if(pixels.data[i]<36)pixels.data[i]=0;
  art.putImageData(pixels,0,0);
  return art.canvas
 }
 const parts=guns.flat().map(rect=>cell(gear,rect));
 const motion=motionRegions[id].map(rect=>cell(gear,rect));
 return {id,reload:motion.slice(0,6),cuts:motion.slice(6),enemy:enemyViews(monsters,id),profiles:parts.slice(0,7),hands:parts.slice(8,15),
  rocket:parts[7],bolt:parts[15],flashes:flashes[id]}
}
