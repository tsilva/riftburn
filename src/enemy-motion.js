// Skin the painted tile at native resolution on a cache miss. Project the
// torso around the vertical axis, with separate hip, knee and toe motion.
// The same mapping takes the painted light and weak point into the new pose.
export function poseEnemy(img,id,pixels,scratch){
 const {width:w,height:h,tier,column,view,yaw,frame}=img;
 const halfStep=frame<8&&frame%2;
 const angledAction=column&&(frame===8||frame===9||frame===12||frame===14);
 if(!yaw&&!halfStep&&!angledAction)return (x,y)=>[x,y];

 const flying=tier===4,drifting=tier===3&&id===1;
 const hip=[0,89,78,74,73,76][tier];
 const side=Math.sin(view*Math.PI/8);
 const push=column?frame%4===1:frame%4===3;
 const first=column?frame<4:frame===1||frame===7;
 const lead=(first?-1:1)*(column===4?-1:1);
 const swing=halfStep?(push?1:-1):0;
 // The angled sheet has a shared stance, stride, strike and hurt drawing.
 // Settle after a volley, brace on recovery, kick back, or buckle at death.
 const drop=angledAction?{8:2,9:6,12:-3,14:10}[frame]:0;
 const lean=angledAction?{8:0,9:4,12:-7,14:-5}[frame]*side:0;
 const rise=halfStep?(flying||drifting?3:2):0;
 const radius=[0,47,51,43,60,52][tier];
 const depth=column===0||column===4?24:16;
 const sn=Math.sin(yaw*Math.PI/8),cs=Math.cos(yaw*Math.PI/8);
 const center=w/2;
 // Each strip carries projected X, lift at the hip and lift at the sole.
 // Grounded legs pivot about the hips. Only the swinging foot leaves the floor.
 const {body,waist,sole}=scratch;
 for(let x=0;x<=w;x++){
  const u=x-center,edge=Math.min(1,Math.abs(u)/radius);
  const z=depth*(Math.sqrt(1-edge*edge)-.22);
  body[x]=center+u*cs+z*sn;
  waist[x]=drop-rise;
  sole[x]=0;
  if(flying||drifting){
   // Fold the wing tips around the shoulder on the downstroke. The
   // foundry craft banks on twin fans and vectors its exhaust instead.
   const bank=flying&&id===2;
   waist[x]+=swing*(bank?u*.13:flying?11*edge:-3*edge);
   sole[x]=Math.min(0,bank?5*swing:waist[x]*.5)
  }else if(halfStep){
   const foot=column===0||column===4?lead:1;
   sole[x]=-Math.max(0,Math.min(1,.5+u*foot*swing/22))*(tier===1?6:10)
  }
 }
 function offsetX(x,y){
  const leg=Math.max(0,(y-hip)/(124-hip));
  const chest=Math.min(1,Math.max(0,(112-y)/48));
  let offset=lean*chest;
  if(halfStep){
   if(flying||drifting)offset+=swing*leg*(drifting?7:4);
   else{
    // Bend the knee before toe-off and swing the shin through on landing.
    const knee=1-Math.abs(2*leg-1);
    offset+=side*(swing*5*(knee-leg)-(x-center)*leg*.22)+lead*2*chest
   }
  }
  return offset
 }
 function projectX(x,y){return body[x]+offsetX(x,y)}
 function project(x,y){
  // Taper lift at the upper edge to keep the tallest horns and wings in frame.
  const v=y+Math.min(1,y/24)*waist[x]+Math.max(0,(y-hip)/(124-hip))*(sole[x]-waist[x]);
  return [projectX(x,v),v]
 }

 // Copy whole texels, including alpha. Adjacent columns share their rounded
 // edges, so a turn never leaves cracks or blends two silhouettes together.
 const out=new Uint32Array(pixels.buffer),src=scratch.source;
 src.set(out);out.fill(0);
 // A turn without a step or recoil projects every row identically.
 // Copy each visible strip with its original alpha and rounded edges.
 if(!halfStep&&!angledAction){
  let left=Math.max(0,Math.round(body[0]));
  for(let x=0;x<w;x++){
   const right=Math.min(w,Math.round(body[x+1]));
   for(;left<right;left++){
    for(let row=0;row<w*h;row+=w)out[row+left]=src[row+x]
   }
  }
  return project
 }
 function sourceY(x,y){
  const v=y-waist[x];
  return Math.round(v<24?y*24/(24+waist[x]):v<hip?v:hip+(v-hip)*(124-hip)/(124-hip+sole[x]-waist[x]));
 }
 const walking=halfStep&&!flying&&!drifting;
 for(let y=0;y<h;y++){
  // Only a grounded stride bends the projected columns independently
  // below the hip. Wing movement changes lift, but not horizontal sway.
  const bend=walking&&y>hip;
  const shared=!halfStep||(walking&&y<hip-rise);
  const shift=offsetX(0,y),row=shared?sourceY(0,y):0;
  let left=Math.max(0,Math.round(body[0]+shift));
  for(let x=0;x<w;x++){
   const right=Math.min(w,Math.round(bend?projectX(x+1,y):body[x+1]+shift));
   if(right<=left)continue;
   const sy=shared?row:sourceY(x,y);
   const color=sy>=0&&sy<h?src[sy*w+x]:0;
   while(left<right)out[y*w+left++]=color
  }
 }
 return project
}
