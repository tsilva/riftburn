// Sample only the drawing. Interrupts, gravity, aim and shot events
// still use the full simulation clock, even on a missed frame.
export function poseTime(seconds,fps=20){
 return Math.floor(seconds*fps+1e-8)/fps
}
export function motionRise(t,a,b){
 const v=(t-a)/(b-a);
 return v<0?0:v>1?1:v*v*(3-2*v)
}
export function motionRamp(t,a,b,c,d){
 return motionRise(t,a,b)*(1-motionRise(t,c,d))
}

// First-person pickup gestures in the 640 x 310 reference view. The left
// pistol trails the right one. Neither wrist releases a dual weapon.
const lag={BERSERK:.014,OVERDRIVE:.06,VAMPIRE:.044,PHANTOM:.065,HASTE:.075,FROSTBITE:.034};
function pickupPose(gun,side,age,kind,weight){
 const dual=gun===5,blade=gun===6;
 const gain=1.1-.29*weight;
 const t=age-(dual&&side<0?lag[kind]:0);
 const p=(a,b,c,d)=>motionRamp(t,a,b,c,d);
 let x=0,y=0,roll=0,depth=1,hand=0,fist=0,gx=0,gy=0,tilt=0,power=0;
 if(kind==='BERSERK'){
  // Fingers close before the heavy downward punch.
  const pull=p(0,.14,.18,.27),hit=p(.18,.265,.27,.46),bounce=p(.28,.39,.39,.59);
  x=23*pull-9*hit+4*bounce;y=-19*pull+38*hit-12*bounce;
  roll=.29*pull-.19*hit+.055*bounce;depth+=.084*pull-.15*hit+.045*bounce;
  hand=p(.005,.15,.29,.51);fist=motionRise(t,.135,.18);
  gx=-124+38*pull+62*hit;gy=73-150*hand+62*hit;tilt=.12*pull+.65*hit-.33*(1-hand);
  power=.56*pull+hit+.37*bounce;
  if(dual)x=side*(38*pull-15*hit+7*bounce);
 }else if(kind==='OVERDRIVE'){
  // Ratchet twice, transferring the force from glove to receiver.
  const lift=p(0,.088,.29,.46),tap=p(.075,.124,.124,.2),tap2=p(.21,.252,.252,.378);
  const kick=tap+.86*tap2;
  x=29*lift-22*kick;y=14*lift-24*kick+5*p(.28,.36,.36,.48);
  roll=.38*lift-.31*kick;depth+=-.082*lift+.117*kick;
  hand=p(0,.084,.26,.432);fist=1;
  gx=-135+58*hand+46*kick;gy=64-111*hand+10*kick;tilt=.48*lift+.18*kick;
  power=.25*lift+.74*kick;
  if(dual){x=side*(26*lift-13*kick);roll*=side}
 }else if(kind==='VAMPIRE'){
  // Scoop and draw back to the heart in an arc.
  const lift=p(0,.23,.26,.58),draw=p(.24,.444,.47,.73),close=motionRise(t,.30,.45);
  x=47*lift+16*draw;y=15*lift-17*draw;roll=.5*lift-.12*draw;depth+=-.13*lift+.1*draw;
  hand=p(.005,.21,.4,.66);fist=close;
  gx=-165+52*lift+100*draw;gy=66-119*hand-21*lift+41*draw;tilt=-.37*lift+.61*draw;
  power=.36*lift+.9*draw;
  if(dual){x=side*(61*lift-9*draw);roll*=side}
 }else if(kind==='PHANTOM'){
  // Open, disappear in bands and reform from the wrist.
  const fan=p(0,.214,.245,.512),wake=p(.26,.45,.45,.68);
  x=52*fan-31*wake;y=-10*fan+19*wake;roll=.42*fan-.25*wake;depth+=-.16*fan+.05*wake;
  hand=p(0,.171,.255,.53);
  gx=-49-87*fan-32*wake;gy=67-139*hand;tilt=.4-.89*fan;
  power=p(.03,.218,.36,.66);
  if(dual){x=side*(82*fan-3*wake);roll*=side}
 }else if(kind==='HASTE'){
  // Snap to the outside, tuck and return through center.
  const flick=p(0,.079,.084,.18),run=p(.067,.162,.178,.331),snap=p(.20,.303,.31,.46);
  x=-34*flick+87*run-16*snap;y=-8*flick+34*run-10*snap;
  roll=-.28*flick+.57*run-.17*snap;depth+=.06*flick-.24*run+.06*snap;
  hand=p(.055,.175,.184,.366);fist=1;
  gx=-182+113*hand-31*snap;gy=65-117*hand;tilt=.37*hand-.48*snap;
  power=.36*flick+.88*run+.35*snap;
  if(dual){x=side*(-10*flick+69*run-7*snap);roll*=side}
 }else{
  // Brace the barrel until the ice fractures in a single shoulder flick.
  const lock=p(0,.185,.384,.486),crack=p(.369,.438,.44,.588),settle=p(.46,.555,.555,.74);
  const shiver=Math.sin(t*115)*p(.148,.24,.373,.404);
  x=17*lock+1.6*shiver-20*crack+6*settle;y=9*lock+1.3*shiver-24*crack+9*settle;
  roll=.16*lock+.013*shiver-.28*crack+.065*settle;depth+=-.05*lock+.087*crack-.038*settle;
  hand=p(0,.17,.418,.607);fist=p(.14,.20,.38,.433);
  gx=-131+101*lock-14*crack;gy=64-103*hand-24*crack+shiver;
  tilt=.19*lock-.41*crack;power=p(.042,.359,.397,.57);
  if(dual){x=side*(14*lock+shiver+28*crack);roll*=side}
 }
 if(dual){
  hand=0;
  if(kind==='BERSERK')roll*=side;
 }
 if(blade){x*=.79;roll*=.72;gx+=hand*(kind==='OVERDRIVE'?53:kind==='FROSTBITE'?61:-10)}
 return {x:x*gain,y:y*gain,roll:roll*gain,depth:1+(depth-1)*gain,hand,fist,gx,gy,tilt,power:Math.min(1,power)}
}

// Reuse one transparent layer for the hands. Tinting and refraction must
// never sample the HUD or change any other player's sprite.
export function createPowerMotion(surface){
 let seen,start,layer;
 return (event,motion,blocked,gun)=>{
  if(event!==seen){
   seen=event;
   start=event&&motion?motion.now-event.elapsed:null
  }
  if(start==null)return null;
  if(!motion||blocked||event.gun!==gun||motion.now-start>=.8){
   start=null;return null
  }
  const age=poseTime(motion.now-start),{kind,color}=event;
  return (g,x,bottom,scale,weight,draw)=>{
   // Keep the 310px aiming origin, but draw through the 50px HUD area.
   // The lowered health and armor panels leave part of that area exposed.
   layer??=surface(640,360);
   const dual=gun===5,sides=dual?[-1,1]:[1];
   const pose=(side,t)=>pickupPose(gun,side,t,kind,weight);
   const right=pose(1,age),power=right.power;
   const phantom=kind==='PHANTOM',haste=kind==='HASTE';
   g.save();g.translate(x,bottom-3*scale);g.scale(scale,scale);
   if(power&&(haste||phantom)){
    g.save();g.globalCompositeOperation='lighter';
    for(let i=3;i>0;i--){
     g.globalAlpha=(.28-i*.07)*power;
     for(const side of sides)draw(g,side,pose(side,age-i*(phantom?.035:.024)),true)
    }
    g.restore()
   }
   layer.clearRect(0,0,640,360);
   layer.save();layer.translate(320,310);layer.imageSmoothingEnabled=false;
   const tips=sides.map(side=>draw(layer,side,side===1?right:pose(side,age),false));
   if(power){
    layer.globalCompositeOperation='source-atop';
    layer.globalAlpha=power*(phantom?.56:.35);layer.fillStyle=color;
    layer.fillRect(-320,-310,640,360);
    layer.globalAlpha=power*.34;layer.fillStyle='#fffee7';
    layer.fillRect(-320,-age*390,640,13)
   }
   layer.restore();
   if(phantom&&power){
    g.save();g.globalAlpha=1-.71*power;
    // The fading afterimages sell the cloak. Keep the current hand intact.
    g.drawImage(layer.canvas,-320,-310);
    g.restore()
   }else g.drawImage(layer.canvas,-320,-310);
   pickupEffects(g,kind,color,age,gun,right,tips);
   g.restore();
   const tip=tips.find(p=>p.live);
   return {x:x+tip.x*scale,y:bottom+(tip.y-3)*scale,pickupAge:age}
  }
 }
}

// Crystal growth, a split face, then two chips and a scattering of frost.
// Coordinates are fixed to the screen so the lit edge always faces up.
const frostChips=[
 [[-3,1,0,-5,1,2],[0,-5,4,0,1,2]],
 [[-5,2,-2,-11,1,4],[-2,-11,5,-2,1,4]],
 [[-5,2,2,-18,0,5],[2,-18,6,-3,0,5],[-5,2,-9,-4,-4,-2]],
 [[-6,1,-2,-8,0,4],[2,-15,6,-4,1,1],[-4,-10,2,-19,0,-11]],
 [[-8,3,-4,-5,-3,4],[4,-11,9,-6,4,-3],[-4,-10,0,-14,-1,-9]],
 [[-9,5,-6,0,-5,5],[7,-6,11,-4,8,-2],[1,-10,4,-12,2,-9]]
];
// All particle paths use the gesture clock, never simulation randomness.
function pickupEffects(g,kind,color,t,gun,pose,tips){
 const {sin,cos,PI}=Math,dual=gun===5;
 const x=dual?0:pose.gx+29,y=dual?-68:pose.gy+(kind==='BERSERK'?4:-14);
 function line(x,y,u,v,ink,width,alpha){
  g.globalAlpha=alpha;g.strokeStyle=ink;g.lineWidth=width;
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 function orb(x,y,size,alpha){
  if(!alpha)return;
  const r=size*4,light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,color+'00');
  g.globalAlpha=alpha;g.fillStyle=light;g.fillRect(x-r,y-r,2*r,2*r);
  g.fillStyle='#fff4dd';g.beginPath();g.arc(x,y,size*alpha*.64,0,PI*2);g.fill()
 }
 g.save();g.globalCompositeOperation='lighter';
 if(kind==='BERSERK'){
  orb(x,y,16,motionRamp(t,.055,.137,.175,.218));
  const u=(t-.186)/.31;
  if(u>0&&u<1){
   const burst=sin(PI*u);
   g.globalAlpha=burst;g.strokeStyle=color;g.lineWidth=1;
   g.beginPath();g.ellipse(0,-22,u*207,u*70,0,0,PI*2);g.stroke();
   for(let i=0;i<36;i++){
    const a=i*2.39996,r=(i*67%79+65)*Math.sqrt(u);
    const px=r*cos(a),py=-26+.84*r*sin(a)+u*u*35;
    line(px,py,px+cos(a)*(1-u)*18,py+sin(a)*(1-u)*18,color,4,burst);
    g.fillStyle='#ffeb9c';g.fillRect(px,py,2,2)
   }
  }
 }else if(kind==='OVERDRIVE'){
  for(const tip of tips)for(const start of [.092,.219]){
   const u=(t-start-(tip.side<0?lag.OVERDRIVE:0))/.145;
   if(u<=0||u>=1)continue;
   const f=sin(PI*u),cx=dual?tip.side*39:gun===6?67:3;
   orb(cx,-49,12,f);
   for(let i=0;i<11;i++){
    const a=i*2.4,r=u*(30+i*37%52);
    line(cx+r*cos(a),-49+r*sin(a),cx+(r+9)*cos(a),-49+(r+9)*sin(a),'#ffd26b',2,f)
   }
   for(const side of [-1,1]){
    let px=cx;
    for(let j=1;j<=7;j++){
     const nx=cx+side*(j*2+10*sin(j*77+Math.floor(t*49)));
     line(px,-39-j*10,nx,-49-j*10,color,4,.8*f);
     line(px,-39-j*10,nx,-49-j*10,'#ffffca',1,f);px=nx
    }
   }
  }
 }else if(kind==='VAMPIRE'){
  for(let i=0;i<22;i++){
   const u=(t-.028-i*7%13*.015)/.344;
   if(u<=0||u>=1)continue;
   let px,py;
   for(let j=9;j>=0;j--){
    const v=Math.max(0,u-j*.015),a=i*2.4+1.92*v,r=(1-v)**1.37*(295+i*21%100);
    const dx=x+cos(a)*r,dy=y+sin(a)*r*.58;
    if(j<9)line(dx,dy,px,py,color,2,sin(PI*u)*(.94-j*.08));
    px=dx;py=dy
   }
   g.fillStyle='#f390ff';g.fillRect(px-2,py-2,5,5)
  }
  orb(x,y,13,motionRamp(t,.11,.34,.373,.488))
 }else if(kind==='PHANTOM'||kind==='HASTE'){
  const fast=kind==='HASTE';
  for(let i=0;i<(fast?20:34);i++){
   const u=(t*(fast?4:2)+i*(fast?.39:.316))%1,s=i%2?1:-1;
   const px=s*(fast?44+u*242:i*17%123+u*47),py=fast?-24-i*41%93:-i*23%117-u*47;
   line(px,py,px+s*(fast?70:4+i%17),py+(fast?8:0),color,fast?2:1,pose.power*(1-u))
  }
 }else if(kind==='FROSTBITE'){
  g.globalCompositeOperation='source-over';
  const hold=motionRise(t,.095,.34);
  for(const tip of tips){
   const u=Math.min(1,Math.max(0,(t-.38-(tip.side<0?lag.FROSTBITE:0))/.338));
   if(!hold||u===1)continue;
   for(let i=0;i<18;i++){
    const a=i*2.4,r=12+(i*11%23)+u*(95+i*7%61);
    const frame=u?Math.min(5,3+Math.floor(u*3)):Math.floor(hold*2);
    const x=Math.round(tip.x+cos(a)*r),y=Math.round(tip.y+50+sin(a)*r+u*u*86);
    g.save();g.translate(x,y);g.globalAlpha=hold*(1-u*u);
    const dir=i%2?1:-1;
    for(const [j,[x1,y1,x2,y2,x3,y3]] of frostChips[frame].entries()){
     g.fillStyle=j===0?'#1987ee':j===1?'#cdf9ff':'#6bcfff';
     g.beginPath();g.moveTo(dir*x1,y1);g.lineTo(dir*x2,y2);g.lineTo(dir*x3,y3);g.fill()
    }
    if(frame>=3){
     g.fillStyle='#eefeff';
     g.fillRect(dir*(frame+3),frame*2-10,2,2);g.fillRect(-dir*frame,-frame*3,2,2)
    }
    g.restore()
   }
  }
 }
 g.restore()
}
