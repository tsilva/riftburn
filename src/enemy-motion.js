// Dark rim, hot edge and core in native RGBA byte order. The effects
// are small, hard-edged cels drawn into the cached sprite, never tweened.
const sparkColors=[
 [0xff202f82,0xff207cff,0xffabfaff],[0xff9c4a59,0xffffac91,0xfffffaff],
 [0xff1a447a,0xff357cff,0xffa5fdff],[0xff1c4574,0xff24baff,0xffa8ffff],
 [0xff170660,0xff3447ed,0xff7bfbff],[0xff963928,0xffffa043,0xfffffbaa]
];

function sparks(img,id,out){
 const {width:w,height:h,frame,motion=0,tier}=img;
 const [rim,edge,core]=sparkColors[id];
 function dab(x,y,size,hot){
  if(x<2||x>=w-2||y<2||y>=h-2)return;
  const i=y*w+x;
  out[i]=hot?core:edge;
  out[i+w]=rim;
  if(size>=2){out[i-1]=edge;out[i+1]=rim;out[i-w]=edge}
  if(size>=3){out[i-2]=rim;out[i+2]=edge;out[i-2*w]=rim;out[i+w]=edge}
 }
 if(frame>=14){
  // The first impact throws chips up. Two shorter bounces settle
  // outward on the floor, leaving the final wreck completely clean.
  if(frame!==14&&!motion)return;
  const stage=(frame-14)*2+motion;
  for(let i=0;i<9;i++){
   const x=80+(i%2?1:-1)*(15+(i*19+tier*5)%29+stage*4);
   const y=[91,70,0,81,0,99,0,115][stage]-(i*13+id*3)%(stage===7?8:25);
   dab(x,y,stage<5?2+(i%2):1,i%3===0)
  }
  return
 }
 if(frame<8){
  // Exhaust, falling embers or wing dust on the downstroke.
  for(let i=0;i<5;i++){
   const sign=i%2?1:-1;
   dab(80+sign*(10+(i*17+frame*3)%29),98+(i*11+frame*5)%23,i%2+1,i===2)
  }
  return
 }
 // Follow the silhouette instead of cutting through barrels, beams or
 // rigid armor. Pull sparks inward to charge, scatter them on release.
 const charging=frame===10,hit=frame===11,recoil=frame===12;
 const count=charging?3+motion:hit?10-motion:recoil?6-motion:3;
 const reach=charging?17-motion*4:hit?3+motion*4:recoil?9+motion*3:4+motion*3;
 const center=tier===1?92:tier===4?66:60;
 for(let i=0;i<count;i++){
  const sign=i%2?1:-1;
  const y=center+(i*23+id*7+frame*11)%53-26;
  let x=sign>0?w-1:0;
  while(x!==80&&out[y*w+x]>>>24<128)x-=sign;
  if(x===80)x+=sign*20;
  const px=x+sign*(reach+i%4),py=y+(recoil?motion*4:0);
  dab(px,py,hit||charging&&motion>=3?3:2,i%3!==0);
  if(hit||charging)dab(px+sign*3,py+Math.sign(y-center)*2,1,false)
 }
}

// The packer and the light anchors share the baked chest position.
// The frontal windup and contact are separate paintings.
export function chestDrop(column,pose){
 return (column?[0,3,0,3,5,0,0]:[0,3,0,3,1,5,0,0,4,0])[pose]??0
}

// Some frontal paintings still show the side of the barrel and a jet
// leaving the tile. Finish the shortened weapon at the hand before the
// ordinary half-turn and mirror. Colors use native RGBA byte order.
function frontWeapon(img,id,out){
 const [x,y]=img.muzzle,w=img.width,hit=img.frame===11;
 const ink=0xff160b10,white=0xffedffff;
 function trim(left,top,right,bottom){
  for(let j=top;j<bottom;j++)out.fill(0,j*w+left,j*w+right)
 }
 function disk(cx,cy,r,color){
  for(let j=-r;j<=r;j++){
   const half=Math.floor(Math.sqrt(r*r-j*j)),i=(cy+j)*w+cx;
   out.fill(color,i-half,i+half+1)
  }
 }
 function rim(cx,cy,r,dark,metal,edge){
  disk(cx,cy,r,ink);disk(cx,cy,r-1,dark);
  disk(cx,cy-1,r-2,edge);disk(cx,cy,r-2,metal);disk(cx,cy,r-4,ink)
 }
 const brass=0xff2365ad,gold=0xff92deff,bronze=0xff142e5b;
 const blue=0xffffb33c,ice=0xfffff6ab;
 if(id===3){
  if(img.tier===3){
   // Keep the quill directly below the mask, between the two hands.
   trim(98,44,w,y+5);
   trim(94,y-10,98,y+4);
   const raised=img.frame>=10&&img.frame<=12;
   rim(x,y,raised?8:6,bronze,brass,gold);
   disk(x,y,hit?5:raised?3:2,0xff16bcff);
   disk(x,y,hit?4:1,white)
  }else{
   // Shorten the cannon back to the shoulder. The flared brass lip
   // surrounds a dark bore until the blade leaves the barrel.
   const raised=img.pose>=6&&img.pose<=8,r=hit?21:raised?18:15;
   // Follow the flare of the coat below the cannon.
   for(let j=raised?28:42;j<98;j++){
    const edge=raised?Math.max(100,j+25):Math.max(100,Math.floor(j*.6)+51);
    trim(edge,j,w,j+1)
   }
   const amber=0xff389bf1;
   disk(x,y,r,ink);disk(x,y,r-1,bronze);
   disk(x-1,y-2,r-2,gold);disk(x,y,r-2,brass);
   disk(x,y+1,r-4,amber);disk(x,y,r-4,bronze);
   disk(x,y+1,r-5,gold);disk(x,y,r-5,ink);
   disk(x,y+1,r-7,bronze);disk(x,y,r-8,ink);
   for(let i=0;i<8;i++){
    const a=x+Math.round(Math.cos(i*Math.PI/4)*(r-3)),b=y+Math.round(Math.sin(i*Math.PI/4)*(r-3));
    disk(a,b,2,bronze);disk(a,b-1,1,i>4?white:gold)
   }
   if(hit||img.frame===10){
    const glow=hit?r-6:4+img.motion*2;
    disk(x,y,glow,0xff116dff);disk(x,y,glow-2,0xff16dcff);
    disk(x,y,glow-4,hit?white:gold)
   }else{disk(x,y,4,brass);disk(x,y,2,0xff16dcff)}
  }
  return
 }
 if(img.tier===3){
  if(id===1){
   // The mirror is already circular. Brighten its face on discharge.
   if(hit){disk(x,y,9,0xffff64de);disk(x,y,6,white)}
   return
  }
  if(id===5&&img.pose<6){
   // Lower the rifle into the palms without cutting the pointed hood.
   trim(86,44,w,78);
   for(let j=55;j<78;j++)for(let i=82;i<98;i++)out[j*w+i]=out[j*w+150-i]
  }else if(id===5){
   trim(91,24,w,71);
   trim(x+3,y-6,91,y+6)
  }else trim(x+4,43,w,y+9);
  rim(x,y,id===5?8:6,bronze,brass,gold);
  disk(x,y,id===5?3:2,id===5?blue:gold);
  disk(x,y,hit?3:1,white);
  return
 }
 if(id===1){
  // Keep the fur behind the shortened ice cannon.
  if(hit){
   for(let j=41;j<=75;j++)for(let i=108;i<w;i++)out[j*w+i]=out[j*w+w-1-i];
  }else trim(x+10,y-12,w,y+12);
  rim(x,y,16,0xff451d13,0xffae6947,ice);
  disk(x,y,10,0xffbe4b17);disk(x,y,8,blue);disk(x,y,hit?7:5,ice)
 }else{
  const rotary=id===2;
  if(rotary){
   trim(0,y-14,x-6,y+17);
   if(hit)trim(0,91,30,96)
  }
  else if(hit){
   trim(109,24,w,65);
   trim(119,65,w,68);
   trim(x+5,32,w,61)
  }else if(img.pose<6){
   trim(x+5,35,w,y+13);
   for(let j=y+13;j<=y+23;j++)trim(x+5+j-y-13,j,w,j+1)
  }else trim(x+6,y-16,w,y+15);
  rim(x,y,15,bronze,rotary?0xff746475:brass,gold);
  disk(x,y,11,bronze);
  const ports=rotary?[[0,-8],[8,-2],[5,7],[-5,7],[-8,-2]]:[[0,-8],[8,0],[0,8],[-8,0]];
  for(const [u,v] of ports){
   disk(x+u,y+v,5,rotary?0xffaa9a9a:gold);
   disk(x+u,y+v+1,4,bronze);disk(x+u,y+v,3,ink)
  }
 }
 if(hit){
  const fire=id===1?blue:0xff116dff,hot=id===1?ice:gold;
  for(let i=-15;i<=15;i++){
   const r=Math.floor((15-Math.abs(i))*.33);
   disk(x+i,y,r,fire);disk(x,y+i,r,fire);
   if(Math.abs(i)<10){disk(x+i,y+i,r>>1,hot);disk(x+i,y-i,r>>1,hot)}
  }
  disk(x,y,7,hot);disk(x,y,4,white)
 }
}

export function poseEnemy(img,id,pixels,scratch){
 const {width:w,height:h,tier,yaw,frame}=img;
 const out=new Uint32Array(pixels.buffer,pixels.byteOffset,w*h),src=scratch.source;
 if(img.muzzle)frontWeapon(img,id,out);
 if(id===2&&tier===3&&!img.column&&frame===11){
  // Brace the torch between the gauntlets so the spark stays centered
  // as the sweep crosses the two mirrored front views.
  const spark=p=>(p>>>16&255)>Math.max(90,(p&255)+32);
  src.set(out);
  for(let y=69;y<=112;y++){
   for(let x=80;x<137;x++){
    const i=y*w+x;
    if(spark(src[i])||y>75&&y<100&&x<110)out[i]=src[y*w+159-x]
   }
   // Retain the painted white core and the fine blue rays around it.
   for(let x=66;x<136;x++){
    const p=src[y*w+x];
    if(spark(p)||y>78&&y<95&&x>89&&x<110)out[y*w+x-20]=p
   }
  }
 }
 const flying=tier===4||id===1&&tier===3;
 // The four stride drawings alternate with a boot or claw lifting
 // in front of the ankle. Hold the opposite sole on its painted row.
 const step=frame<8&&frame%2;
 const foot=step&&!flying?[4,2,-4,-2][frame>>1]:0;
 const ankle=tier===1?110:103;
 if(foot){
  const first=foot>0?0:80,last=first+80,lift=Math.abs(foot);
  for(let y=ankle;y<h;y++)for(let x=first;x<last;x++){
   const p=out[y*w+x];
   out[y*w+x]=0;
   if(p>>>24)out[(y-lift)*w+x]=p
  }
 }
 // Whole-cel offsets only for airborne actors. Keep the attack and
 // death paintings intact all the way through the held exposures.
 const drift=step&&flying?[1,-2,-3,2][frame>>1]:0;
 if(drift){
  src.set(out);
  out.fill(0);
  const start=Math.max(0,-drift*w),end=Math.min(out.length,out.length-drift*w);
  out.set(src.subarray(start,end),start+drift*w)
 }
 if(drift||frame>=8&&frame!==13&&frame!==18)sparks(img,id,out);
 // A half-facing always uses the same horizontal projection. No
 // animation frame can change its orientation or scale.
 const scale=yaw?Math.cos(Math.PI/8):1,cx=(w-1)/2;
 if(yaw){
  src.set(out);
  for(let x=0;x<w;x++){
   const u=Math.round(cx+(x-cx-yaw*5)/scale);
   for(let i=0;i<w*h;i+=w)out[i+x]=u>=0&&u<w?src[i+u]:0
  }
 }
 return (x,y)=>[cx+(x-cx)*scale+yaw*5,y+drift-
  (foot&&y>=ankle&&(x<80)===(foot>0)?Math.abs(foot):0)]
}
