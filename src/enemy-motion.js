// Skin the painted tile at native resolution on a cache miss. Project the
// torso around the vertical axis, with separate hip, knee and toe motion.
// The same mapping takes the painted light and weak point into the new pose.
export function poseEnemy(img,id,pixels,scratch){
 const {width:w,height:h,tier,column,view,yaw,frame}=img;
 if(img.motion!=null)return animateRig(img,id,pixels,scratch);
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

// Shared with the atlas packer so the live joints match the baked poses.
const {abs,cos,sin,max,sqrt}=Math;
const stride=[0,1,0,-1];

// Head pivot in the five painted views, shoulder height, wrist or wingtip
// positions, and toe spacing. Small crawlers use the mandibles as wrists.
export const rigs={
 clink:       [[80,98,103,84,80],86,77, [39,108],[121,108],28],
 striker:     [[83,99,114,89,80],32,48, [52,71],[120,73],31],
 scrivener:   [[86,92,96,92,80],48,53, [46,69],[123,59],23],
 tally:       [[80,93,102,88,80],58,53, [27,35],[133,35],25],
 mintmaster:  [[71,85,89,83,80],22,40, [43,80],[115,79],31],
 pip:         [[80,89,95,85,80],96,90, [54,110],[106,110],21],
 tine:        [[82,96,114,89,80],60,58, [53,104],[109,104],27],
 grafter:     [[83,86,89,80,80],50,62, [54,75],[110,56],23],
 vesper:      [[80,84,88,83,80],71,58, [38,42],[122,42],16],
 'the-widow': [[78,87,95,83,80],33,53, [48,82],[118,64],31],
 tick:        [[80,91,104,86,80],102,91,[39,107],[121,107],29],
 pendulum:    [[85,97,104,84,80],54,44, [46,64],[122,83],19],
 parallax:    [[76,88,89,80,80],48,57, [54,84],[107,58],19],
 orrery:      [[80,88,94,83,80],66,62, [47,86],[113,86],17],
 'the-astronomer':[[80,85,87,84,80],32,51,[61,72],[104,83],28]
};

// Pin the face for the eye lights. Drive shoulders, hands and feet with
// separate joints. Fit a local rigid transform to nearby bones, so armor
// and weapons rotate with the wrist without stretching through the elbow.
export function articulate(points){
 return (x,y)=>{
  let sum=0,u=0,v=0,X=0,Y=0,dot=0,cross=0;
  for(const p of points){
   const a=p.x-x,b=p.y-y,d=a*a+b*b+100,k=p.weight/(d*sqrt(d));
   sum+=k;u+=k*p.dx;v+=k*p.dy;X+=k*a;Y+=k*b;
   dot+=k*(a*(a-p.dx)+b*(b-p.dy));
   cross+=k*(b*p.dx-a*p.dy)
  }
  X/=sum;Y/=sum;
  dot-=X*(X*sum-u)+Y*(Y*sum-v);
  cross-=Y*u-X*v;
  const length=sqrt(dot*dot+cross*cross);
  return [x-u/sum+X-(X*dot-Y*cross)/length,y-v/sum+Y-(Y*dot+X*cross)/length]
 }
}

export function joints(name,tier,col,key,phase){
 const [heads,face,shoulder,left,right,stance]=rigs[name];
 const head=heads[col],flight=tier===4,small=tier===1;
 const wind=key===(col?4:6),strike=key===(col?5:7),hurt=key===(col?6:9);
 const recoil=!col&&key===8,recover=!col&&key===5;
 const walking=key<4,live=phase!==undefined;
 const beat=live?sin(phase):walking?stride[key]:0;
 // Shoulders lead the feet. Transfer weight twice per stride, with a
 // slower secondary sway for the wings and the hanging counterweight.
 const rise=live?(flight?sin(phase-.65)*4:beat*beat*(small?2:4)):0;
 const side=sin(col*Math.PI/4),front=cos(col*Math.PI/4);
 const pins=[];
 function pin(x,y,dx=0,dy=0,weight=1){pins.push({x:x+dx,y:y+dy,dx,dy,weight})}
 if(name==='the-widow'){
  // Keep the spreading crown inside the tile when the sickle comes up.
  pin(50,5,0,1,3);pin(110,5,0,1,3)
 }
 const load=wind?-1:strike?1:hurt||recover?-.62:0;
 const lean=load*side*(small?7:10);
 const bend=wind?5:strike?-2:recover?6:hurt?4:0;
 const swing=live?sin(phase+.48)*1.32:beat||(!walking?0:key===2?-.55:.55);
 const hip=small?104:91;
 if(recoil){
  // Follow through from the extended weapon, keeping the feet planted.
  pin(head,face,0,0,5);pin(80,hip,0,3);
  pin(left[0],left[1],8,-6);pin(right[0],right[1],-10,-7);
  pin(80-stance,121);pin(80+stance,121)
 }else{
  const sway=live?sin(phase-.3)*(small?2:3):0;
  pin(head,face,sway,-rise,5);
  if(tier===5)pin(head,24,sway,-rise*.65,4);
  pin(80,shoulder,lean*.45,bend*.55-rise);
  pin(80,hip,lean*.45+swing*3,bend-rise*.7);
  for(const sign of [-1,1]){
   const [wx,wy]=sign<0?left:right;
   // Foreshorten the reach in profile, maintaining the far shoulder
   // behind the torso. Reverse the lead on the rear-facing drawing.
   const span=.62+.38*abs(front);
   const elbow=80+(wx-80)*span;
   const lift=flight?(key===4?8:beat*13+swing*sign*6):swing*sign*4;
   const reach=load*(flight?9:small?7:12);
   const pump=swing*sign*(side*5+2);
   const ready=!col&&key===4;
   pin(80+sign*20*span,shoulder,lean*.6+sign*load*2,-lift*.28+bend*.55-rise);
   pin(elbow,wy,lean+sign*(reach*front+abs(beat)*2+(ready?5:0))+pump,
    bend-rise-lift-(wind?10:strike||ready?6:0)*(flight?sign:1));
   if(!flight){
    // Knee bend precedes heel lift. The opposite sole stays grounded.
    const toe=80+sign*stance*span,step=beat*sign;
    const spread=live?.5-5*cos(phase):walking?(key===2?4:key===0?-3:0):strike?6:wind?3:hurt?-4:2;
    const high=max(0,step)*(small?5:9)*(live?1.22:1);
    pin(toe,hip+9,lean*.6+sign*spread+side*high,bend-high*.6);
    pin(toe,121,sign*spread+step*side*(live?10:6),-high)
   }else{
    // Counter-swing the scales, abdomen or orbiting brass weights.
    pin(80+sign*stance,100,beat*6+sign*load*7,beat*sign*5+load*4)
   }
  }
  if(name==='pendulum'){
   // The ball trails its shackle and swings through on contact.
   const end=col>=3?111:51;
   pin(end,105,load*16+(live?sin(phase-.6)*12:beat*6),-abs(load)*11-abs(beat)*3)
  }
  if(name==='tine'){
   for(const sign of [-1,1])pin(head+sign*25,17,lean*.8+sign*beat*3,max(0,load*11)+abs(beat)*4)
  }
  if(name==='vesper')pin(80,89,-beat*6,bend+abs(beat)*4)
 }
 return pins
}

// Work from the closest baked stride key. Subtract the joint travel already
// present in that drawing so changing keys never restarts the motion.
const rigNames=[
 ['clink','striker','scrivener','tally','mintmaster'],
 ['pip','tine','grafter','vesper','the-widow'],
 ['tick','pendulum','parallax','orrery','the-astronomer']
];
function jointMotion({tier,column,frame,pose,motion:t},name){
 const [heads,face,shoulder,left,right,stance]=rigs[name];
 const head=heads[column],walking=frame<8;
 if(name==='orrery'){
  // Rotate the rigid rings about their aperture rather than bending them
  // like wings. Each shot starts at the contact angle.
  const key=(column?[.13,.37,-.14,-.38]:[.12,.36,-.13,-.37])[pose];
  const angle=walking?.49*Math.sin(t+.33)-key:-.4*Math.sin(t*Math.PI)+.21*t;
  const c=Math.cos(angle),s=Math.sin(angle),lift=walking?4*Math.sin(t-.7):0;
  return (x,y)=>[head+(x-head)*c+(y-face+lift)*s,face+(y-face+lift)*c-(x-head)*s]
 }
 if(walking){
  const base=joints(name,tier,column,pose);
  const target=joints(name,tier,column,pose,t);
  for(const [i,p] of target.entries()){
   p.dx=p.x-base[i].x;p.dy=p.y-base[i].y
  }
  return articulate(target)
 }
 // Coil into the tell, drive through the contact painting, then let
 // the wrists trail the shoulders on the way back. Anchor planted feet.
 const pins=[];
 function pin(x,y,dx=0,dy=0,weight=1){pins.push({x:x+dx,y:y+dy,dx,dy,weight})}
 const wind=frame===10,hit=frame===11,air=tier===4;
 const side=Math.sin(column*Math.PI/4),front=Math.cos(column*Math.PI/4);
 const arc=Math.sin(t*Math.PI);
 const reach=wind?.7-1.6*t:hit?.65*Math.sin(2*Math.PI*t)-t:frame===12?t-1:(1-t)*.45;
 const bend=wind?7*t-4:hit?5*arc:frame===12?-4*(1-t):2*(1-t);
 const lean=reach*(side*8+front*2);
 pin(head,face,lean,bend,5);
 pin(80,shoulder,lean*.8,bend*.8);
 pin(80,94,lean*.25,bend*.35);
 for(const sign of [-1,1]){
  const [x,y]=sign<0?left:right;
  const swing=reach*(side+sign*front);
  pin(x,y,swing*10,bend+reach*7+(air?sign*9*arc:0));
  pin(80+sign*stance,air?100:121,air?lean:0,air?bend:0,3)
 }
 if(name==='pendulum')pin(column>=3?111:51,105,reach*13,-arc*10);
 if(name==='tine')for(const sign of [-1,1])pin(head+sign*25,17,lean,bend+arc*6);
 return articulate(pins)
}

// Evaluate the joint solver at 8-pixel intervals on a cache miss. Interpolate
// source coordinates, never the colors of two drawings. One nearest-neighbor
// sample per output pixel keeps tiny features crisp at native resolution.
function animateRig(img,id,pixels,scratch){
 const {width:w,height:h,tier,yaw,column}=img;
 const sample=jointMotion(img,rigNames[id-3][tier-1]);
 const cols=w/8+1,rows=h/8+1;
 const grid=scratch.grid??=new Float32Array(cols*rows*2);
 const radius=[0,47,51,43,60,52][tier],depth=column===0||column===4?24:16;
 const sn=Math.sin(yaw*Math.PI/8),cs=Math.cos(yaw*Math.PI/8);
 for(let x=0;x<=w;x+=8){
  let u=x-w/2;
  if(yaw){
   for(let i=0;i<3;i++){
    const edge=Math.min(1,Math.abs(u)/radius);
    u=(x-w/2-depth*(Math.sqrt(1-edge*edge)-.22)*sn)/cs
   }
  }
  for(let y=0;y<=h;y+=8){
   const [sx,sy]=sample(u+w/2,y),k=(y/8*cols+x/8)*2;
   // Ease outward motion to zero at the tile bounds, including the
   // antlers and the Widow's tall crown. Don't stretch inward motion.
   grid[k]=x+(sx-x)*Math.min(1,(sx>x?x:w-x)/24);
   grid[k+1]=y+(sy-y)*Math.min(1,(sy>y?y:h-y)/24)
  }
 }
 const out=new Uint32Array(pixels.buffer),src=scratch.source;
 src.set(out);
 for(let y=0;y<h;y++){
  const f=(y&7)/8;
  let k=(y>>3)*cols*2;
  let u=grid[k]*(1-f)+grid[k+cols*2]*f,v=grid[k+1]*(1-f)+grid[k+cols*2+1]*f;
  for(let x=0;x<w;x+=8){
   k+=2;
   const a=grid[k]*(1-f)+grid[k+cols*2]*f,b=grid[k+1]*(1-f)+grid[k+cols*2+1]*f;
   const du=(a-u)/8,dv=(b-v)/8;
   for(let i=0;i<8;i++){
    const sx=Math.round(u+i*du),sy=Math.round(v+i*dv);
    out[y*w+x+i]=sx>=0&&sx<w&&sy>=0&&sy<h?src[sy*w+sx]:0
   }
   u=a;v=b
  }
 }
 // Invert the same mesh at the few eye, glint and weak-point anchors.
 return (x,y)=>{
  let u=x,v=y;
  for(let i=0;i<4;i++){
   const k=((v>>3)*cols+(u>>3))*2,a=u/8-(u>>3),b=v/8-(v>>3);
   const at=j=>(grid[j]*(1-a)+grid[j+2]*a)*(1-b)+(grid[j+cols*2]*(1-a)+grid[j+cols*2+2]*a)*b;
   u=Math.min(w-1,Math.max(0,u+x-at(k)));
   v=Math.min(h-1,Math.max(0,v+y-at(k+1)))
  }
  return [u,v]
 }
}
