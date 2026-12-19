import {equipment,sideWeapon,pumpTravel,swing} from './armory.js';
// Orthographic sprite rig. Project each joint, then paint from back to front.
// The same coordinates drive both the forearms and the held equipment.
const poseWidth=152,poseHeight=112;
export const modelAspect=poseWidth/poseHeight;
const cache=new Map(),wearBySuit=new Map();
// Each suit has the same wear pattern at every angle and animation step.
function armorWear(suit){
 if(wearBySuit.has(suit))return wearBySuit.get(suit);
 const wear=new Int8Array(poseWidth*poseHeight);
 let seed=315+suit;
 for(let i=0;i<wear.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  wear[i]=(seed>>>28)-8
 }
 wearBySuit.set(suit,wear);
 return wear
}
// The HUD caches one expression strip per pilot, the rig one atlas per color.
export function tintedSprites(image,surface,height=image.height){
 const sheets=new Map();
 return (palette,index=0)=>{
  const key=index+'/'+palette[0];
  if(sheets.has(key))return sheets.get(key);
  const row=surface(image.width,height);
  row.drawImage(image,0,index*height,image.width,height,0,0,image.width,height);
  // The blue enamel is the dye mask. Keep the warm metal trim, skin and
  // reflections, shading the plates from black through paint to the rim.
  const [paint,rim]=palette.map(hex=>parseInt(hex.slice(1),16));
  const pixels=row.getImageData(0,0,image.width,height),data=pixels.data;
  for(let i=0;i<data.length;i+=4){
   const blue=data[i+2],chroma=blue-Math.max(data[i],data[i+1]);
   if(chroma<=6)continue;
   const light=Math.min(1,blue/145),shine=Math.max(0,(blue-145)/110),mix=Math.min(1,chroma/32);
   for(let j=0;j<3;j++){
    const shift=16-8*j;
    const tone=((paint>>shift)&255)*light*(1-shine)+((rim>>shift)&255)*shine;
    data[i+j]+=(tone-data[i+j])*mix
   }
  }
  row.putImageData(pixels,0,0);
  sheets.set(key,row.canvas);
  return row.canvas
 }
}
export function model(armor,suit,theta,step,air,shot,palette,gun=1,hand=1){
 const turn=Math.round(theta*8/Math.PI)&15;
 const stride=air?.86:[0,1,0,-1][Math.floor(step)&3];
 const key=[equipment[gun].theme,suit,palette[0],turn,stride,gun,shot,gun===5&&shot>=0?hand:0].join('/');
 if(cache.has(key))return cache.get(key);
 const plates=armor.body(palette);
 const c=document.createElement('canvas');
 c.width=poseWidth;c.height=poseHeight;
 const g=c.getContext('2d',{willReadFrequently:true}),layers=[];
 const angle=turn*Math.PI/8,cs=Math.cos(angle),sn=Math.sin(angle);
 const [paint,rim,shade]=palette;
 const ink='#0c0912',iron='#413948',steel='#867987',silver='#d2c4b8',white='#fff3c9';
 const bob=air?-3:-Math.abs(stride)*2;
 const abs=Math.abs,round=Math.round;
 const project=([x,y,z])=>[round(76+x*cs-z*sn),round(y+.105*(x*sn+z*cs)),x*sn+z*cs];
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
 // Front and side heads occupy the first two rows. Mirror profiles and
 // limbs in local space so the hand and muzzle anchors stay in world space.
 function tile(index,x,y,w,h,flip=false,sheet=plates){
  if(flip){g.save();g.scale(-1,1)}
  g.drawImage(sheet,index%4*40,Math.floor(index/4)*40,40,40,x,y,w,h);
  if(flip)g.restore()
 }
 // Center each plate on its projected limb, including foreshortened poses.
 function limb(a,b,shin=false){
  const [x,y,z]=project(a),[u,v,t]=project(b);
  layers.push({x,y,z:(z+t)/2+(shin?2:1),draw:()=>{
   const length=round(Math.hypot(u-x,v-y));
   g.rotate(Math.atan2(v-y,u-x)-(shin?Math.PI/2:0));
   if(shin)tile(12,-9,-7,18,length+5);
   else tile(15,-7,-8,length+11,16)
  }})
 }
 for(const s of [-1,1]){
  const swing=stride*s,lift=air?(s===1?10:4):Math.max(0,swing)*6;
  const hip=[s*9,61+bob,0],knee=[s*12,77-lift,4+swing*10],ankle=[s*13,97-lift,swing*14];
  limb(hip,knee);limb(knee,ankle,true);
  const toe=round(abs(sn)*6);
  part(ankle,()=>tile(13,-11-toe,-10,19+toe,19,toe?sn<0:s>0),3)
 }
 part([0,45+bob,0],()=>{
  const width=round(34+10*abs(cs));
  tile(cs<0?10:9,-round(width/2),-21,width,44,sn<0)
 });
 for(const s of [-1,1]){
  const width=[27,32,25,24][suit%4];
  part([s*22,35+bob,0],()=>tile(11,-round(width/2),-14,width,26,s<0),7);
  if(suit===2)part([s*15,29+bob,-12],()=>{
   rect(-4,-10,8,28,ink);rect(-2,-8,4,23,paint);rect(-2,-8,2,19,rim)
  })
 }
 part([0,19+bob,1],()=>{
  const x=-14-round(2*sn);
  if(suit>=4&&cs>=-.5){
   // Share the articulated body. The second tile is the mirrored profile.
   tile(cs>.7?0:1,x,-15,29,31,cs<=.7&&sn<0,armor.faces(palette,suit-4))
  }else{
   const head=cs<-.5?8:cs>.7?suit:suit+4;
   tile(head,x,-15,29,31,sn<0&&head>=4)
  }
 },3);
 // A single profile drives the side silhouette and the hand placement.
 // Project its grip and bore independently, then cap the exposed barrel.
 const dual=gun===5,{grip,bore,reach,fire,blade}=equipment[gun];
 const recoil=blade?0:[2,4,4,3,2,2,1,1][shot]??0;
 const cut=blade?swing(shot):0;
 const active=side=>!dual||side===hand;
 const pump=gun===0?pumpTravel(shot):0;
 function mount(side,t,cross=0,down=0){
  const kick=active(side)?recoil:0;
  const x=dual?side*14:6-t*.2;
  return [x+cross,41+bob+down+(dual?side*1.5:0)-t*(.055+.036*kick),20+t-kick]
 }
 for(const s of [-1,1]){
  const shoulder=[s*21,38+bob,1],elbow=[s*22,53+bob,8-(active(s)?recoil:0)];
  const support=gun===0?(55-pump-grip)*reach/(bore-grip):gun===1?8:16;
  const palm=blade
   ?s===1?[21-35*cut,48+bob-9*Math.sin(cut*Math.PI),20+13*cut]:[-17,52+bob,15]
   :dual||s===1?mount(s,1,0,10):mount(s,support,-5,gun===2?12:9);
  if(blade&&s===1)part(palm,()=>{
   const across=(.42-1.6*cut)*cs-.68*sn;
   g.rotate(Math.atan2(-.9+cut*.6,across));
   g.scale(.49,across>0?.52:-.52);
   g.drawImage(sideWeapon(gun),-grip,-20)
  },4);
  link(shoulder,elbow,11,iron,shade);limb(elbow,palm);
  part(elbow,()=>tile(12,-7,-7,14,14),5);
  part(palm,()=>tile(14,-7,-7,14,14,s>0),6)
 }
 if(!blade)for(const side of dual?[-1,1]:[1]){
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
   g.drawImage(sideWeapon(gun,frame),-grip,-20)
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
  if(front>.08){
   const cap=(pos,r,accent,hole)=>{
    part(pos,()=>{
     g.scale(Math.max(.24,front),1);
     disk(0,0,r+1,ink);disk(0,0,r,steel);disk(0,-1,r-1,silver);
     disk(0,0,r-1,accent);disk(0,0,hole,ink);rect(-1,1,2,1,fire)
    },3)
   };
   if(gun===0){
    for(const s of [-1,1])cap(at(reach,s*4),4,iron,2.4);
    part(at(reach,0,-6),()=>rect(-1,-1,2,3,'#ff401e'),4)
   }else if(gun===3){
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
    const gap=8+recoil;
    for(const s of [-1,1]){
     link(at(8,s*4,2),at(22,s*gap,-5),4,'#b96526','#ffe391');
     link(at(22,s*gap,-5),at(reach,s*6,-1),3,'#ffb343','#fff0bc')
    }
    part(at(22),()=>{
     disk(0,0,8,ink);disk(0,0,7,'#058257');disk(0,-1,6-recoil*.5,fire);
     disk(-2,-3,2,white)
    },6)
   }else if(gun===2){
    cap(at(reach),9,fire,5);
    part(at(reach),()=>{
     for(let i=0;i<6;i++){
      const a=i*Math.PI/3+Math.max(0,frame)*Math.PI/48;
      rect(7*front*Math.cos(a)-1,7*Math.sin(a)-1,2,2,'#ffdf67')
     }
    },4)
   }else if(gun!==4){
    cap(at(reach),4,fire,2);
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
 // One-pixel chips break up large plates without changing the game RNG.
 const pixels=g.getImageData(0,0,c.width,c.height),data=pixels.data;
 const wear=armorWear(suit);
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  const noise=wear[i>>2];
  for(let j=0;j<3;j++)data[i+j]+=noise
 }
 g.putImageData(pixels,0,0);
 if(cache.size>=160)cache.delete(cache.keys().next().value);
 cache.set(key,c);
 return c
}
