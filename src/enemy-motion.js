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

export function poseEnemy(img,id,pixels,scratch){
 const {width:w,height:h,tier,yaw,frame}=img;
 const out=new Uint32Array(pixels.buffer,pixels.byteOffset,w*h),src=scratch.source;
 // Parallax's frontal paintings include a sideways gold muzzle flash.
 // Stop at the barrel so the projected shot supplies the only flash.
 if(id===5&&tier===3&&!img.column&&(frame===11||frame===12)){
  for(let y=22;y<73;y++)out.fill(0,y*w+106,(y+1)*w)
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
