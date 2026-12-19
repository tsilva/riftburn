import {equipment,sideWeapon,swing} from './armory.js';
// Leave space outside the 160 x 128 body tile for barrels and muzzle flashes.
const poseWidth=192,poseHeight=128;
export const modelAspect=poseWidth/poseHeight;
const cache=new Map();

// Tint just the requested expression strip or body tile, never the full
// player sheet for every color in a crowded match.
export function tintedSprites(image,surface,height=image.height,width=image.width,top=0,left=0,columns=image.width/width){
 const sheets=new Map(),masks=new Map();
 return (palette,index=0)=>{
  const key=index+'/'+palette[0]+'/'+palette[1];
  if(sheets.has(key))return sheets.get(key);
  const row=surface(width,height);
  // Multiple players can use the same stride in different colors. Reuse
  // the source pixels and dye mask, never the previous player's tint.
  let mask=masks.get(index);
  if(!mask){
   row.drawImage(image,left+index%columns*width,top+Math.floor(index/columns)*height,width,height,0,0,width,height);
   const pixels=row.getImageData(0,0,width,height),data=pixels.data;
   mask={pixels,original:data};
   if(height===128){
    const indices=[];
    for(let i=0;i<data.length;i+=4){
     if(data[i+2]-Math.max(data[i],data[i+1])>6)indices.push(i)
    }
    mask.original=data.slice();
    mask.indices=Uint32Array.from(indices);
    if(masks.size>=16)masks.delete(masks.keys().next().value);
    masks.set(index,mask)
   }
  }
  const {pixels,indices,original}=mask,data=pixels.data;
  const paint=parseInt(palette[0].slice(1),16),rim=parseInt(palette[1].slice(1),16);
  const count=indices?indices.length:data.length/4;
  for(let n=0;n<count;n++){
   const i=indices?indices[n]:n*4;
   const blue=original[i+2],chroma=blue-Math.max(original[i],original[i+1]);
   if(chroma<=6)continue;
   const light=Math.min(1,blue/145),shine=Math.max(0,(blue-145)/110),mix=Math.min(1,chroma/32);
   for(let j=0;j<3;j++){
    const shift=16-8*j;
    const tone=((paint>>shift)&255)*light*(1-shine)+((rim>>shift)&255)*shine;
    data[i+j]=original[i+j]+(tone-original[i+j])*mix
   }
  }
  row.putImageData(pixels,0,0);
  if(sheets.size>=(height===40?16:96))sheets.delete(sheets.keys().next().value);
  sheets.set(key,row.canvas);
  return row.canvas
 }
}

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
const runRows=[12,1,13,2];
function suitRow(actor,step,air,shot,blade){
 if(actor?.lifetime!=null){
  const age=actor.lifetime-actor.t;
  return age<.2?6:age<.35?8:age<.5?9:age<.7?10:11
 }
 if(actor&&(actor.immune??0)<=0){
  if(actor.hurt>0)return Math.abs(Math.sin(actor.hitAngle??0))>.5?14:6;
  if(actor.hitAngle!=null&&actor.hurt>-.14)return actor.hurt>-.07?7:15
 }
 if(air)return 3;
 if(blade&&swing(shot)>.55)return 5;
 if(actor?Math.hypot(actor.vx,actor.vy)>.15:step!==0)return runRows[Math.floor(step)&3];
 return shot>=0&&shot<4?4:0
}

// Front and profile come from the original strips. The other views share
// one strip per avatar, including the four original pilots.
const turnFrames=[null,0,null,1,2];
function drawHead(g,armor,suit,palette,row,column){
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
 if(row===14)g.rotate(-.43);
 else if(side&&bowed)g.rotate(.45);
 else if(side&&leanedBack)g.rotate(-.4);
 // All head sheets face left while the unmirrored body faces right.
 if(side)g.scale(-1,1);
 g.drawImage(strip,frame*40,0,40,40,-13,-13,26,26)
}

export function model(armor,suit,theta,step,air,shot,palette,gun=1,hand=1,actor){
 const turn=Math.round(theta*8/Math.PI)&15;
 const view=Math.round(theta*4/Math.PI)&7,column=Math.min(view,8-view);
 const dual=gun===5,{grip,bore,reach,fire,blade}=equipment[gun];
 const row=suitRow(actor,step,air,shot,blade),fallen=actor?.lifetime!=null;
 const lateral=row===14&&(column===0||column===4);
 // Positive theta points toward screen left, the atlas points right.
 const flip=lateral?(actor.hitAngle>0)!==(column===4):view>0&&view<4;
 const key=[equipment[gun].theme,suit,palette[0],turn,column,flip,row,fallen,gun,shot,dual&&shot>=0?hand:0].join('/');
 if(cache.has(key))return cache.get(key);
 const c=document.createElement('canvas');
 c.width=poseWidth;c.height=poseHeight;
 const g=c.getContext('2d'),layers=[];
 g.imageSmoothingEnabled=false;
 const [heads,grips]=suitPoses[row],dir=flip?-1:1;
 layers.push({x:poseWidth/2,y:0,z:0,draw(){
  g.scale(dir,1);
  g.drawImage(armor.body(palette,row*5+column),-80,0);
  if(!heads)return;
  g.translate(heads[column*2]-80,heads[column*2+1]);
  drawHead(g,armor,suit,palette,row,column)
 }});
 // Keep the weapon's 16 aim angles, including depth ordering behind the
 // shoulders, while its grip follows the hand painted into this frame.
 const angle=turn*Math.PI/8,cs=Math.cos(angle),sn=Math.sin(angle);
 const originX=poseWidth/2+dir*(grips[column*2]-80),originY=grips[column*2+1]-5;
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
  return [x+cross,down+drop-t*(.055+.036*kick),t-kick]
 }
 if(fallen){
  for(const s of dual?[-1,1]:[1])layers.push({x:poseWidth/2+s*39,y:112,z:1,draw(){
   g.scale(-s*.5,.45);g.drawImage(sideWeapon(gun,-1,0,s),-grip,-20)
  }})
 }else if(blade){
  const cut=swing(shot);
  // Carry the axe outboard of the helmet until the swing crosses the chest.
  const offset=column===1?dir*11:15-32*cut;
  part([offset,Math.max(0,43-originY),0],()=>{
   const across=column===1?dir*(.8+cut*.4):(.42-1.6*cut)*cs-.68*sn;
   g.rotate(Math.atan2(-.9+cut*.6,across));
   g.scale(.49,across>0?.52:-.52);
   g.drawImage(sideWeapon(gun),-grip,-20)
  },4)
 }
 if(!blade&&!fallen)for(const side of dual?[-1,1]:[1]){
  const frame=active(side)?shot:-1;
  const at=(t,x=0,y=0)=>mount(side,t,x,y);
  const [gx,gy]=project(at(0)),[mx,my]=project(at(reach));
  const dx=(mx-gx)/(bore-grip),dy=(my-gy)/(bore-grip);
  const height=dual||gun===1 ? .63 : .72;
  const front=dual?cs:cs-.2*sn;
  // Anchor the profile to the projected hand. The muzzle is a separate
  // layer so a rear view never puts it in front of the player's back.
  part(at(0),()=>{
   g.imageSmoothingEnabled=false;
   g.transform(dx,dy,0,height,0,0);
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
     g.rotate(t*.85+j);rect(-4,-2,8,4,ink);rect(-3,-1,6,2,'#ff4120');
     rect(-4,-1,2,2,'#ffe173')
    },4)
   }
  }
 }
 for(const layer of layers.sort((a,b)=>a.z-b.z)){
  g.save();g.translate(layer.x,layer.y);layer.draw();g.restore()
 }
 if(cache.size>=160)cache.delete(cache.keys().next().value);
 cache.set(key,c);
 return c
}
