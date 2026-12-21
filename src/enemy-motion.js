// Skin the painted tile at native resolution on a cache miss. Project the
// torso around the vertical axis, with separate hip, knee and toe motion.
// The same mapping takes the painted light and weak point into the new pose.
export function poseEnemy(img,id,pixels,scratch){
 const {width,height,tier,column,view,yaw,frame,density=1}=img;
 const w=width*density,h=height*density;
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
 const center=width/2;
 // Each strip carries projected X, lift at the hip and lift at the sole.
 // Grounded legs pivot about the hips. Only the swinging foot leaves the floor.
 const {body,waist,sole}=scratch;
 for(let x=0;x<=w;x++){
  const u=x/density-center,edge=Math.min(1,Math.abs(u)/radius);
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
 function projectX(x,y){
  const leg=Math.max(0,(y-hip)/(124-hip));
  const chest=Math.min(1,Math.max(0,(112-y)/48));
  let offset=lean*chest;
  if(halfStep){
   if(flying||drifting)offset+=swing*leg*(drifting?7:4);
   else{
    // Bend the knee before toe-off and swing the shin through on landing.
    const knee=1-Math.abs(2*leg-1);
    offset+=side*(swing*5*(knee-leg)-(x/density-center)*leg*.22)+lead*2*chest
   }
  }
  return body[x]+offset
 }
 function project(x,y){
  x*=density;
  // Taper lift at the upper edge to keep the tallest horns and wings in frame.
  const v=y+Math.min(1,y/24)*waist[x]+Math.max(0,(y-hip)/(124-hip))*(sole[x]-waist[x]);
  return [projectX(x,v),v]
 }

 // Copy whole texels, including alpha. Adjacent columns share their rounded
 // edges, so a turn never leaves cracks or blends two silhouettes together.
 const out=new Uint32Array(pixels.buffer),src=scratch.source;
 src.set(out);out.fill(0);
 for(let y=0;y<h;y++){
  const row=y/density;
  let left=Math.max(0,Math.round(projectX(0,row)*density));
  for(let x=0;x<w;x++){
   const right=Math.min(w,Math.round(projectX(x+1,row)*density));
   if(right<=left)continue;
   const v=row-waist[x];
   const sy=Math.round(density*(v<24?row*24/(24+waist[x]):v<hip?v:hip+(v-hip)*(124-hip)/(124-hip+sole[x]-waist[x])));
   const color=sy>=0&&sy<h?src[sy*w+x]:0;
   while(left<right)out[y*w+left++]=color
  }
 }
 return project
}
