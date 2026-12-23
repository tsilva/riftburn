import {actorFacings,actorFacing,strideFrame,fallFrame,fallTicks} from './actor-frames.js';
import {equipment,sideWeapon,swing,bladeFrame,drawCasing} from './armory.js';
// Leave space outside the 160 x 128 body tile for barrels and muzzle flashes.
const poseWidth=192,poseHeight=128;
export const modelAspect=poseWidth/poseHeight;
const cache=new Map();

export {tintedSprites} from './tinted-sprites.js';

// Poses are rows of suits.webp. Columns run from front to back via the
// right profile. Helmet and grip centers use the same five columns.
// The prone tile already has its head against the ground.
const suitPoses=[
 //                 helmet x,y                         grip x,y
 [[80,18,87,18,94,18,86,16,80,16],      [80,48,96,47,105,47,110,47,80,48]], // ready
 [[82,20,96,20,101,21,93,19,80,19],      [80,48,98,47,111,46,116,46,80,48]], // right stride
 [[82,20,90,20,94,21,91,19,81,19],      [80,48,97,47,107,47,111,46,80,48]], // left stride
 [[81,23,92,23,93,22,88,21,80,21],      [80,48,96,47,103,47,106,47,80,48]], // jump
 [[80,20,87,20,93,20,86,18,80,18],      [80,38,103,37,120,37,121,37,80,38]], // fire
 [[84,27,90,26,95,26,88,24,81,24],      [61,45,115,40,126,40,123,40,110,41]], // strike
 [[74,22,60,22,51,24,58,23,82,24],      [80,64,76,60,82,61,101,59,80,62]], // hit
 [[81,45,103,45,102,47,73,43,79,43],    [80,83,86,83,96,84,102,83,80,83]], // brace
 [[82,53,93,52,105,56,85,49,80,49],     [80,102,90,103,98,103,99,104,80,102]], // knees
 [[80,48,62,49,56,52,65,49,79,49],      [80,93,90,93,98,94,99,94,80,93]], // tip back
 [[79,60,60,61,47,63,48,61,77,61],      [80,110,90,110,98,110,99,110,80,110]], // seated
 [null,                                 [80,112,90,112,98,112,99,112,80,112]], // prone
 [[80,18,87,18,98,18,86,16,79,16],      [80,48,96,47,105,46,106,46,80,48]], // pass
 [[80,18,87,18,97,18,85,16,80,16],      [80,48,96,47,105,46,106,46,80,48]], // pass
 [[49,27,58,27,58,27,60,26,65,26],      [79,53,70,53,86,55,105,53,80,53]], // stagger
 [[84,25,91,25,97,25,88,24,79,24],      [80,55,95,54,102,54,105,54,80,55]]  // rise
];
// One cycle is still four units of the server's distance-based phase.
// Between passing and full extension, articulate the existing armor at
// push-off and landing. The four extra poses need distinct cache keys.
// The rear view reverses which side carries the planted foot.
const runFrames=[
 {row:12,back:13},{row:1,pass:12,push:true},{row:1},{row:1,pass:13},
 {row:13,back:12},{row:2,pass:13,push:true},{row:2},{row:2,pass:12}
];
// Keep each boot and shin in its painted pose. The planted leg from
// the passing drawing moves under the hips while the other leg reaches.
// [split on the extended stride, inside of planted leg, push, landing]
const legCuts=[
 [[80,73,-13,6],[82,73,-15,6],[81,72,-12,7]],
 [[79,72,-11,6],[81,73,-14,5],[80,72,-11,6]]
];
function drawStride(g,armor,paint,{row,pass,push=false},column,upper){
 const tile=armor.body(paint,row*5+column);
 g.save();
 g.translate(-80,0);
 if(column===0||column===4){
  const left=(row===1)===(column===0),lead=left?0:80,trail=80-lead;
  const support=push?armor.body(paint,(left?12:13)*5+column):tile;
  g.drawImage(support,trail,60,80,68,trail,push?61:54,80,68);
  g.drawImage(tile,lead,60,80,68,lead,push?49:61,80,68)
 }else{
  const [split,inside,start,end]=legCuts[row-1][column-1];
  const support=armor.body(paint,pass*5+column);
  const x=push?split:0,width=push?160-split:split;
  g.drawImage(tile,x,62,width,66,x+(push?-4:7),push?54:58,width,66);
  g.drawImage(support,inside,62,160-inside,66,inside+(push?start:end),63,160-inside,66)
 }
 g.drawImage(upper===row?tile:armor.body(paint,upper*5+column),0,0,160,68,0,0,160,68);
 g.restore()
}
// Keep each torso and helmet together. The knees take the weight,
// then the legs kick forward before the torso lands. Row 11 already
// contains the prone head.
const pilotFalls=fallTicks.map((tick,i)=>({
 tick,row:[6,7,8,8,9,9,10,11,11][i],
 knees:i===3,extend:i===5,lift:i===7?3:0
}));

function drawFall(g,armor,paint,fall,column){
 const {row,knees,extend,lift}=fall;
 const body=armor.body(paint,row*5+column);
 if(!knees&&!extend){
  g.drawImage(body,0,0,160,128,-80,-lift,160,128);
  return
 }
 // Cover the belt with the chest plate. The upper and lower halves
 // stay at native resolution even on the first frame of the bounce.
 const split=knees?91:87;
 const legs=extend?armor.body(paint,10*5+column):body;
 // The seated drawing has both palms on the ground. Leave those
 // hands out until the arms actually come down in the next pose.
 const [x,width]=extend?[[56,48],[63,66],[64,75],[70,63],[53,54]][column]:[0,160];
 g.drawImage(legs,x,split,width,128-split,x-80,split,width,128-split);
 g.drawImage(body,0,0,160,split+3,-80,knees?6:3,160,split+3)
}

function suitPose(actor,step,air,shot,blade,motion){
 if(actor&&(actor.immune??0)<=0){
  if(actor.hurt>0)return Math.abs(Math.sin(actor.hitAngle??0))>.5?14:6;
  if(actor.hitAngle!=null&&actor.hurt>-.14)return actor.hurt>-.07?7:15
 }
 if(air)return 3;
 if(blade&&shot>=0){
  if(shot<2)return 4;
  if(shot<=9)return 5;
  if(shot<=12)return 15
 }
 if(motion?Math.hypot(motion.vx,motion.vy)>.15:step!==0)return suitPoses.length+strideFrame(step);
 return shot>=0&&shot<4?4:0
}

// Half turns use a fixed, shallow perspective for the entire suit.
const suitTurns=actorFacings.slice(0,9).map(({yaw})=>{
 const width=yaw?148:160,offset=yaw*4;
 return {width,offset,project:x=>Math.round(x*width/160)+offset}
});

// Front and profile come from the original strips. The other views share
// one strip per avatar, including the four original pilots.
const turnFrames=[null,0,null,1,2];
function drawHead(g,armor,suit,palette,row,column,turn){
 let strip,frame=turnFrames[column];
 if(frame!=null)strip=armor.turns(palette,suit);
 else if(suit<4){
  strip=armor.base(palette);frame=suit+(column===2?4:0)
 }else{
  strip=armor.faces(palette,suit-4);frame=column===2?1:0
 }
 const leanedBack=row===6||row===9||row===10,bowed=row===7||row===8;
 if(column>=3){
  // Seat the rear of the head behind the collar and near shoulder.
  const rim=leanedBack?9:bowed?-1:3;
  g.beginPath();
  g.moveTo(-15,-15);g.lineTo(15,-15);
  g.lineTo(15,rim+(column===3?5:0));g.lineTo(-15,rim);
  g.closePath();g.clip()
 }
 const side=column>0&&column<4;
 // Tuck the chin into the collar or lift it with the recoil pose.
 if(row===14)g.translate(-2,1);
 else if(bowed)g.translate(side?2:0,2);
 else if(leanedBack)g.translate(side?-2:0,-1);
 // All head sheets face left while the unmirrored body faces right.
 if(side)g.scale(-1,1);
 const w=turn.offset?24:26;
 g.drawImage(strip,frame*40,0,40,40,-w/2,-13,w,26)
}

export function model(armor,suit,theta,step,air,shot,palette,gun=1,hand=1,actor,motion=actor){
 const {turn,view,column,flip:mirror}=actorFacing(theta),between=suitTurns[view];
 const dual=gun===5,{grip,bore,reach,fire,blade}=equipment[gun];
 // The rig and weapon profile share the last recoil position on frames
 // 6 and 7, then hold still. Keep every pump, shell and axe position.
 if(!blade&&gun!==0&&shot>=6)shot=shot<8?6:8;
 const fallen=actor?.lifetime!=null?pilotFalls[fallFrame(actor.lifetime-actor.t)]:null;
 const pose=fallen?.row??suitPose(actor,step,air,shot,blade,motion);
 const run=runFrames[pose-suitPoses.length];
 const row=column===4&&run?.back?run.back:run?.row??pose;
 const lateral=row===14&&(view===0||view===8);
 // Positive theta points toward screen left, the atlas points right.
 const flip=lateral?(actor.hitAngle>0)!==(column===4):mirror;
 const key=[equipment[gun].theme,suit,palette[0],turn,flip,pose,fallen?.tick,gun,shot,dual&&shot>=0?hand:0].join('/');
 const hit=cache.get(key);
 if(hit){
  cache.delete(key);cache.set(key,hit);
  return hit
 }
 // The scene copies each pose immediately. Repaint the least recently
 // used canvas instead of allocating a new backing store on every miss.
 let c;
 const recycle=cache.size>=160;
 if(recycle){
  const oldest=cache.keys().next().value;
  c=cache.get(oldest);cache.delete(oldest)
 }else{
  c=document.createElement('canvas');
  c.width=poseWidth;c.height=poseHeight
 }
 const g=c.getContext('2d'),layers=[];
 if(recycle)g.clearRect(0,0,poseWidth,poseHeight);
 g.imageSmoothingEnabled=false;
 const firingRun=run&&!blade&&shot>=0&&shot<4;
 const upper=firingRun?4:row;
 const [heads,grips]=suitPoses[upper],dir=flip?-1:1;
 // Anchors are x,y pairs spaced 45 degrees apart in the painted sheet.
 const lo=Math.floor(view/2)*2,hi=Math.ceil(view/2)*2;
 const anchor=(points,axis)=>Math.round((points[lo+axis]+points[hi+axis])/2);
 // Move helmet, body and weapon together halfway toward the passing pose.
 const rise=run?.pass?-1:0;
 const lean=run?.pass&&!firingRun?dir*Math.round((anchor(suitPoses[run.pass][0],0)-anchor(heads,0))/2):0;
 layers.push({x:poseWidth/2+lean,y:rise,z:0,draw(){
  g.scale(dir,1);
  if(fallen||run?.pass||firingRun){
   g.save();g.translate(between.offset,0);g.scale(between.width/160,1);
   if(fallen)drawFall(g,armor,palette,fallen,column);
   else if(run.pass)drawStride(g,armor,palette,run,column,upper);
   else{
    // Keep the stride phase under the firing shoulders.
    g.drawImage(armor.body(palette,row*5+column),0,62,160,66,-80,62,160,66);
    g.drawImage(armor.body(palette,upper*5+column),0,0,160,68,-80,0,160,68)
   }
   g.restore()
  }else g.drawImage(armor.body(palette,row*5+column),0,0,160,128,between.offset-between.width/2,0,between.width,128);
  if(!heads)return;
  const sink=fallen?.knees?6:fallen?.extend?3:0;
  g.translate(between.project(heads[column*2]-80),heads[column*2+1]+sink);
  drawHead(g,armor,suit,palette,upper,column,between)
 }});
 // Keep the weapon's 16 aim angles, including depth ordering behind the
 // shoulders, while its grip follows the hand painted into this frame.
 const angle=turn*Math.PI/8,cs=Math.cos(angle),sn=Math.sin(angle);
 const handX=grips[column*2]-80;
 const originX=poseWidth/2+lean+dir*between.project(handX);
 const originY=grips[column*2+1]-5+rise;
 const openHands=row===6||row===14;
 const round=Math.round,ink='#0c0912',iron='#413948',steel='#867987',silver='#d2c4b8',white='#fff3c9';
 const project=([x,y,z])=>[round(originX+x*cs-z*sn),round(originY+y+.105*(x*sn+z*cs)),x*sn+(z+24)*cs];
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(round(x),round(y),round(w),round(h))}
 function poly(color,...p){
  g.beginPath();
  for(let i=0;i<p.length;i+=2)g.lineTo(round(p[i]),round(p[i+1]));
  g.closePath();g.fillStyle=color;g.fill()
 }
 function disk(x,y,r,color){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()
 }
 function line(x,y,u,v,width,color){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=width;g.stroke()
 }
 function part(pos,draw,offset=0){
  const [x,y,z]=project(pos);
  layers.push({x,y,z:z+offset,draw})
 }
 function link(a,b,w,color,edge){
  const [x,y,z]=project(a),[u,v,t]=project(b);
  layers.push({x,y,z:(z+t)/2,draw:()=>{
   g.lineCap='round';
   line(0,0,u-x,v-y,w+4,ink);line(0,0,u-x,v-y,w,color);
   line(-1,-w*.22,u-x-1,v-y-w*.22,Math.max(1,w*.26),edge)
  }})
 }

 const recoil=[2,4,4,3,2,2,1,1][shot]??0;
 const active=side=>!dual||side===hand;
 function mount(side,t,cross=0,down=0){
  const kick=active(side)?recoil:0;
  const stagger=row===14&&column===0;
  const spread=stagger?32:openHands?41:15;
  const x=dual?side*spread:(openHands?spread:4)-t*.15;
  const drop=stagger?5-dir*side*10:0;
  return [x+cross,down+drop-t*.055-kick,t-kick]
 }
 if(fallen){
  // Release from the impact grip, independently of the collapsing body.
  // Stagger the two pistols and lose most of the energy on the first bounce.
  const releaseGrip=suitPoses[6][1];
  for(const s of dual?[-1,1]:[1]){
   const age=Math.max(0,fallen.tick-(s<0?2:0));
   const drop=Math.min(1,age/11),slide=Math.min(1,age/17);
   const bounce=Math.max(0,1-((age-14)/3)**2);
   const start=dir*(anchor(releaseGrip,0)-80)+(dual?s*18:0);
   const x=poseWidth/2+start+(s*39-start)*slide*(2-slide);
   const y=112-(117-anchor(releaseGrip,1))*(1-drop*drop)-7*bounce;
   layers.push({x,y,z:1,draw(){
    if(age>=11&&age<18){
     const t=age-11;
     for(const sign of [-1,1]){
      rect(sign*(12+t*2),6-t,3,2,steel);
      rect(sign*(8+t),3-t,2,1,white)
     }
    }
    g.scale(-s*.5,.5);g.drawImage(sideWeapon(gun,-1,0,s),-grip,-20)
   }})
  }
 }else if(blade){
  // The striking arm uses the same four painted axe poses as the
  // first-person swing. Register the knuckles on the suit's grip.
  const phase=bladeFrame(shot);
  const cut=swing(shot);
  const forward=column===0||column===4?(cut>.55?-1:1):dir;
  const x=originX+forward*(column===0||column===4?12:3);
  const y=originY+(phase===1?-4:phase===3?4:0);
  layers.push({x,y,z:column===4?-1:4,draw(){
   if(!phase){
    g.scale(forward,1);g.rotate(-.97);
    g.drawImage(sideWeapon(gun),-grip*.5,-10,44,22);
    return
   }
   const image=equipment[gun].cuts[phase];
   // The cuff is painted on the body. Stop the crop inside the glove.
   const [u,v]=[[0,0],[104,94],[111,102],[141,63],[107,94]][phase];
   g.scale(-forward,1);
   g.drawImage(image,0,0,u+25,v+22,-Math.round(u*.29),-Math.round(v*.29),
    Math.round((u+25)*.29),Math.round((v+22)*.29));
   if(phase===3){
    const t=shot-6;
    poly('#fff3bc',-42,0,-36+t*2,4,-21+t*3,11,-36+t*2,7)
   }
  }})
 }
 if(!blade&&!fallen)for(const side of dual?[-1,1]:[1]){
  const frame=active(side)?shot:-1;
  const at=(t,x=0,y=0)=>mount(side,t,x,y);
  // Only facing determines perspective. Recoil translates the whole
  // grip and muzzle together, so straight barrels never shear.
  const dx=-reach*(sn+.15*cs),dy=reach*(.105*(cs-.15*sn)-.055);
  const length=Math.hypot(dx,dy)/(bore-grip);
  const facing=dx<0?-1:1;
  const height=dual||gun===1 ? .63 : .72;
  const front=dual?cs:cs-.2*sn;
  // Anchor the profile to the projected hand. The muzzle is a separate
  // layer so a rear view never puts it in front of the player's back.
  part(at(0),()=>{
   g.imageSmoothingEnabled=false;
   g.rotate(Math.atan2(dy*facing,Math.abs(dx)));
   g.scale(facing*length,height);
   g.drawImage(sideWeapon(gun,frame,0,side),-grip,-20)
  },4);
  // At shallow angles the long side collapses. Show the top of the
  // receiver behind the bore to keep the weapon attached to the grip.
  if(front>.68){
   const radius=gun===2?8:gun===0||gun===4?7:5;
   part(at(1),()=>{
    rect(-radius-1,-radius-1,2*radius+2,2*radius+4,ink);
    rect(-radius,-radius,2*radius,2*radius+1,iron);
    rect(-radius,-radius,2*radius,2,steel);
    rect(1-radius,1-radius,2*radius-2,1,fire)
   },2);
   if(gun!==4&&gun!==3){
    const from=at(2,0,-radius+1),to=at(reach-2,0,-radius+1);
    link(from,to,3,steel,gun===0?silver:fire)
   }
  }
  if(front>.28){
   const cap=(pos,r,accent,hole)=>{
    part(pos,()=>{
     g.scale(Math.max(.24,front),1);
     disk(0,0,r+1,ink);disk(0,0,r,steel);disk(0,-1,r-1,silver);
     disk(0,0,r-1,accent);disk(0,0,hole,ink);rect(-1,1,2,1,fire)
    },3)
   };
   if(gun===0){
    for(const s of [-1,1])cap(at(reach,s*5),5,'#c27a26',3.3);
    part(at(reach,0,-6),()=>rect(-1,-1,2,3,'#ff401e'),4)
   }else if(gun===3){
    if(front>.65)part(at(7,0,-7),()=>{
     poly('#e7aa3f',-6,1,-7,-5,-3,-2,0,-8,3,-2,7,-5,6,1);
     disk(0,-2,1.5,fire)
    },4);
    for(const s of [-1,1]){
     const gap=s*(5+Math.round(recoil/2));
     const y=gap*(1-Math.min(1,front));
     const tip=at(reach,gap,y);
     if(front>.68)link(at(7,gap,y),tip,4,steel,fire);
     part(tip,()=>{
      g.scale(Math.max(.25,front),1);
      rect(-4,-5,8,10,ink);rect(-3,-4,6,8,steel);
      rect(-2,-3,4,6,iron);rect(-s-1,-3,2,6,fire)
     },4)
    }
   }else if(gun===4&&front>.55){
    part(at(reach),()=>{
     g.scale(front,1);
     for(let i=0;i<8;i++){
      g.rotate(Math.PI/4);
      poly(ink,-5,-9,-3,-12,0,-15,3,-12,5,-9,4,-7,-4,-7);
      poly(steel,-4,-9,0,-13,4,-9);
      if(i%2)line(0,-7,0,0,fire,1)
     }
     disk(0,0,4+recoil*.5,fire);disk(0,0,2,white)
    },6)
   }else if(gun===2){
    cap(at(reach),10,fire,6);
    part(at(reach),()=>{
     g.scale(front,1);
     for(const s of [-1,1])for(const x of [-6,-2,2,6]){
      const y=s*(8+recoil*.6);
      poly('#ffe1ac',x-2,y,x+2,y,x,y-s*4)
     }
    },4)
   }else if(gun!==4){
    cap(at(reach),4,dual?(side<0?'#fff0c8':iron):fire,2);
    part(at(reach,0,-6),()=>rect(-2,-1,4,2,fire),4)
   }
  }
  if(frame>=0&&frame<3&&cs>-.75)part(at(reach+3),()=>{
   const r=[9,12,6][frame]*(dual ? .74 : 1);
   g.scale(r/10,r/10);
   poly(fire,-10,0,-4,-3,-5,-11,0,-5,7,-9,4,-2,11,2,3,3,2,10,-3,4);
   disk(0,0,5,white)
  },5);
  if(gun===0&&frame>=8){
   for(let j=0;j<2;j++){
    const t=frame-8-j;
    if(t<0)continue;
    part(at(4,8+t*4,-3-t*(8-j*2)+.98*t*t),()=>{
     drawCasing(g,t+2*j,gun,1)
    },4)
   }
  }
 }
 for(const layer of layers.sort((a,b)=>a.z-b.z)){
  g.save();g.translate(layer.x,layer.y);layer.draw();g.restore()
 }
 cache.set(key,c);
 return c
}
