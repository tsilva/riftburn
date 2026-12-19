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
export function model(suit,theta,step,air,shot,palette,gun=1,hand=1){
 const turn=Math.round(theta*8/Math.PI)&15;
 const stride=air?.86:[0,1,0,-1][Math.floor(step)&3];
 const key=[equipment[gun].theme,suit,palette[0],turn,stride,gun,shot,gun===5&&shot>=0?hand:0].join('/');
 if(cache.has(key))return cache.get(key);
 const c=document.createElement('canvas');
 c.width=poseWidth;c.height=poseHeight;
 const g=c.getContext('2d',{willReadFrequently:true}),layers=[];
 const angle=turn*Math.PI/8,cs=Math.cos(angle),sn=Math.sin(angle);
 const [paint,rim,shade,visor]=palette;
 const ink='#0c0912',rubber='#211e2b',iron='#413948',steel='#867987',silver='#d2c4b8',white='#fff3c9';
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
 function mirror(draw){
  for(const s of [-1,1]){g.save();g.scale(s,1);draw(s);g.restore()}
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
 function bolt(x,y){disk(x,y,2,ink);rect(x-1,y-1,2,2,steel);rect(x-1,y-1,1,1,white)}
 function shard(x,y,h){
  poly(ink,x-4,y,x-1,y-h-2,x+4,y);
  poly(steel,x-2,y-1,x,y-h,x+2,y-1);
  line(x,y-h+1,x-1,y-2,1,silver)
 }
 function skull(x,y){
  poly(ink,x-5,y-3,x+5,y-3,x+4,y+2,x+2,y+5,x-2,y+5,x-4,y+2);
  rect(x-3,y-2,6,4,silver);rect(x-2,y+2,4,2,silver);
  rect(x-3,y,2,1,ink);rect(x+1,y,2,1,ink);rect(x,y+2,1,2,ink)
 }
 // Separate joints preserve the boot silhouettes in side and jumping poses.
 for(const s of [-1,1]){
  const swing=stride*s,lift=air?(s===1?10:4):Math.max(0,swing)*6;
  const hip=[s*9,61+bob,0],knee=[s*12,77-lift,4+swing*10],ankle=[s*13,97-lift,swing*14];
  link(hip,knee,14,rubber,iron);link(knee,ankle,12,shade,steel);
  part([s*11,66+bob-lift*.35,knee[2]*.55],()=>{
   poly(ink,-7,-5,6,-6,7,3,3,8,-6,5);
   poly(shade,-6,-3,5,-4,5,3,2,6,-5,4);
   poly(paint,-5,-3,5,-4,3,0,-5,2);
   line(-5,-3,3,-4,1,rim);rect(-4,3,6,1,steel)
  },3);
  part(ankle,()=>{
   g.scale(cs<0?-1:1,1);
   const toe=round(sn*(cs<0?-1:1)*9);
   poly(ink,-8,-7,7,-7,9-toe,2,9-toe,8,-9-toe,8,-9,-1);
   rect(-8-toe,2,16,5,rubber);rect(-7-toe,2,14,2,steel);
   rect(-6-toe,3,7,1,silver);rect(-5,-2,10,2,steel);rect(-4,0,9,1,shade);
   for(let x=-6;x<=6;x+=4)rect(x-toe,6,2,2,ink)
  });
  part(knee,()=>{
   poly(ink,-9,-5,0,-9,9,-5,7,13,1,18,-7,14);
   poly(shade,-7,-4,0,-7,7,-3,5,12,1,15,-5,12);
   poly(paint,-7,-3,0,-7,7,-3,3,2,-4,2);
   poly(rim,-7,-3,-1,-7,5,-4,0,-5);
   poly(paint,-4,4,0,6,4,4,2,12,-2,13);
   rect(-3,4,1,7,rim);rect(-2,-3,4,2,iron)
  },3)
 }
 part([0,44+bob,-14],()=>{
  rect(-15,-15,30,31,ink);rect(-13,-12,26,24,iron);
  for(let j=0;j<4;j++)rect(-7,-8+j*4,14,2,ink);
  mirror(()=>{
   rect(8,-16,7,29,ink);rect(9,-13,5,21,shade);
   rect(10,-11,3,16,paint);rect(10,-10,1,13,visor);rect(10,9,3,3,'#ff892c')
  })
 });
 // Ribbed undersuit, layered cuirass and belt.
 part([0,44+bob,0],()=>{
  g.scale(.74+.26*abs(cs),1);
  mirror(()=>{
   poly(ink,-1,-18,14,-17,21,-8,16,7,16,20,7,25,-1,22);
   poly(rubber,-1,-12,15,-11,11,15,0,18);
   for(let y=2;y<15;y+=4){
    poly(iron,0,y,12,y-4,11,y,0,y+3);
    line(2,y,9,y-2,1,steel)
   }
   poly(shade,-1,-14,13,-16,19,-9,15,0,4,5,-1,2);
   poly(paint,1,-11,12,-14,17,-9,14,-4,3,0);
   poly(rim,2,-10,12,-14,16,-11,11,-11,6,-8);
   line(3,1,14,-3,1,steel);
   rect(0,14,16,6,ink);rect(5,14,8,5,iron);rect(6,14,6,1,steel);bolt(14,17)
  });
  rect(-4,14,8,6,steel);rect(-3,15,6,4,ink);rect(-2,16,4,2,paint);
  if(cs>0)skull(0,-5)
 });
 for(const s of [-1,1]){
  part([s*22,35+bob,0],()=>{
   g.scale(suit===1?1.12:suit===3 ? .87 : 1,1);
   if(suit===1)shard(1,-6,12);
   poly(ink,-12,0,-8,-9,0,-12,9,-8,13,4,9,10,-10,9);
   poly(shade,-10,-1,-7,-7,0,-10,8,-6,11,4,6,8,-8,6);
   poly(paint,-10,-1,-5,-7,2,-9,8,-5,10,1,-9,4);
   poly(rim,-8,-2,-4,-7,2,-9,7,-6,0,-6);
   line(-9,4,10,1,2,ink);line(-7,6,8,3,1,steel);
   bolt(5,-2);rect(-6,0,5,1,visor);
   if(suit===1)bolt(-5,-2)
  },7);
  if(suit===2)part([s*15,29+bob,-12],()=>{
   rect(-4,-10,8,28,ink);rect(-2,-8,4,23,paint);rect(-2,-8,2,19,rim)
  })
 }
 // Match the HUD's stripe, rivets, optic and pointed fins, respectively.
 part([0,19+bob,1],()=>{
  mirror(()=>{
   if(suit===3){
    poly(ink,7,-6,15,-15,14,2,8,9);
    poly(paint,9,-5,14,-12,12,0,9,4);line(11,-4,13,-10,1,rim)
   }
   poly(ink,-1,-13,7,-12,13,-6,14,7,7,15,-1,15);
   poly(shade,-1,-11,6,-10,11,-5,12,6,6,12,-1,13);
   poly(paint,-1,-11,6,-10,11,-5,10,-2,-1,-1);
   poly(rim,-1,-10,5,-10,10,-5,6,-7,-1,-7);
   poly(paint,7,4,12,2,10,8,5,12);
   if(suit===2){rect(11,-11,4,17,ink);rect(12,-10,2,14,rim)}
  });
  if(suit===0){rect(round(-4*sn)-3,-13,6,10,rim);rect(round(-4*sn)-2,-12,2,8,white)}
  if(cs<-.05){
   rect(-9,-2,18,8,rubber);for(let y=0;y<6;y+=3)rect(-7,y,14,1,steel);
   rect(-4,8,8,2,paint);return
  }
  g.translate(round(-6*sn),0);g.scale(.48+.52*abs(cs),1);
  poly(ink,-12,-4,0,-2,12,-4,10,4,5,6,-6,6,-11,3);
  poly(visor,-10,-2,0,0,10,-2,8,2,0,4,-8,2);
  line(-9,-1,-2,1,1,white);
  if(suit===1){rect(-12,-7,24,4,steel);bolt(-9,-5);bolt(9,-5)}
  if(suit===2){disk(6,0,5,ink);disk(6,0,4,paint);disk(5,-1,2,white)}
  if(suit===3)poly(shade,-6,-6,6,-6,0,2);
  poly(ink,-8,8,-4,4,4,4,8,8,5,14,-5,14);
  poly(steel,-6,8,-3,5,3,5,6,8,4,12,-4,12);
  for(let x=-3;x<=3;x+=3)rect(x-1,7,2,5,ink)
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
  link(shoulder,elbow,11,iron,shade);link(elbow,palm,11,shade,paint);
  part(elbow,()=>{
   disk(0,0,8,ink);disk(0,-1,7,paint);disk(0,0,5,shade);
   rect(-4,-6,8,2,rim);rect(-3,-3,6,6,rubber);
   for(let j=-2;j<=2;j+=2)rect(-2,j,4,1,steel)
  },1);
  part(palm,()=>{
   rect(-6,-5,12,11,ink);rect(-5,-4,10,9,iron);
   for(let y=-3;y<=1;y+=2)rect(-4,y,8,1,steel);
   rect(-5,2,10,4,paint);rect(-4,2,8,1,rim)
  },6)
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
