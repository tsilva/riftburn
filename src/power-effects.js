// Match-only art. All motion is deterministic and independent of simulation RNG.
export function createPowerEffects(surface,powers,{prism,skirmisherCharge,laserFade}={}){
 const {PI,sin,cos,min,max,hypot}=Math,tau=2*PI;
 const icons={
  OVERDRIVE:['..##.','.##..','#####','..##.','.##..'],
  VAMPIRE:['##.##','#####','#####','.###.','..#..'],
  PHANTOM:['.###.','#####','#.#.#','#####','#.#.#'],
  HASTE:['#.#.#','.##.#','..###','.##.#','#.#.#'],
  FROSTBITE:['#.#.#','.###.','#####','.###.','#.#.#']
 };
 const marks={};
 for(const [kind,rows] of Object.entries(icons)){
  const {color}=powers[kind],m=surface(9,9);
  m.fillStyle='#100914';m.fillRect(1,1,7,7);
  m.fillStyle=color;
  rows.forEach((row,y)=>[...row].forEach((v,x)=>{
   if(v==='#')m.fillRect(x+2,y+2,1,1)
  }));
  marks[kind]=m.canvas
 }

 // Build a hollow rim from the current pilot pose, including its weapon.
 // Reuse it until the pose, drop or projected stroke width changes.
 const rim=surface(216,152);
 let lastImage,lastKind,lastStroke;
 function aura(g,img,kind,x,y,w,h,t){
  const color=powers[kind].color,ghost=kind==='PHANTOM';
  const stroke=min(12,max(ghost?2:4,Math.round(155/h)));
  if(img!==lastImage||kind!==lastKind||stroke!==lastStroke){
   lastImage=img;lastKind=kind;lastStroke=stroke;
   rim.clearRect(0,0,216,152);
   for(let i=0;i<8;i++){
    const a=i*tau/8;
    rim.drawImage(img,12+Math.round(stroke*cos(a)),12+Math.round(stroke*sin(a)),192,128)
   }
   rim.globalCompositeOperation='destination-out';
   rim.drawImage(img,12,12,192,128);
   rim.globalCompositeOperation='source-in';
   rim.fillStyle=color;rim.fillRect(0,0,216,152);
   rim.globalCompositeOperation='source-over'
  }
  // Draw inside the same depth clip as the pilot. Leave the torso clear
  // for hit flashes, armor colors and the refracted view through Phantom.
  const pulse=.5+.5*sin(t*6),px=max(1,Math.round(h/44));
  const padX=w/16,padY=h*12/128;
  g.save();g.filter='none';g.imageSmoothingEnabled=true;
  g.globalAlpha=ghost?.46+.2*pulse:.9+.1*pulse;
  g.shadowColor=color;g.shadowBlur=min(24,max(3,h*(.09+.05*pulse)));
  g.drawImage(rim.canvas,x-w/2-padX,y-h/2-padY,w+2*padX,h+2*padY);
  g.fillStyle=color;g.shadowBlur=px*2;
  for(let i=0;i<(ghost?6:14);i++){
   const u=(t*.84+i*.381966)%1;
   const side=(i%2?1:-1)*(.26+.08*sin(i*7+t*4)+.07*u);
   g.globalAlpha=(ghost?.6:1)*sin(PI*u);
   g.fillRect(Math.round(x+h*side),Math.round(y+h*(.48-u)),px,px*(1+i%3))
  }
  g.restore()
 }

 // Sample the scene already drawn behind this fighter. Keep the distortion
 // inside the animated suit silhouette and the caller's wall clip.
 const mask=surface(96,128);
 function cloak(g,img,x,y,w,h,t){
  x-=w/2;y-=h/2;
  mask.clearRect(0,0,96,128);
  for(let i=0;i<32;i++){
   const shift=sin(i*.51+t*6)*.035+cos(i*.22-t*4)*.025;
   mask.drawImage(g.canvas,x+w*shift,y+h*i/32,w,h/32,0,i*4,96,4)
  }
  mask.globalCompositeOperation='destination-in';
  mask.drawImage(img,0,0,96,128);
  mask.globalCompositeOperation='source-over';
  g.save();g.imageSmoothingEnabled=true;g.filter='blur(1.3px)';
  g.shadowColor='#adffec66';g.shadowBlur=3;
  g.drawImage(mask.canvas,x,y,w,h);g.restore()
 }
 function overlay(g,kind,w,h,t,elapsed,revealed){
  const c=powers[kind].color;
  g.save();
  const edge=g.createRadialGradient(w/2,h/2,h*.11,w/2,h/2,w*.56);
  edge.addColorStop(0,c+'15');edge.addColorStop(.63,c+'4a');edge.addColorStop(1,c+'a8');
  g.fillStyle=edge;g.fillRect(0,0,w,h);
  g.translate(w/2,h/2);g.scale(w/640,h/310);
  g.strokeStyle=c;g.fillStyle=c;g.lineCap='round';
  if(kind==='OVERDRIVE'){
   // Opposed ammunition belts running through the margins.
   for(const side of [-1,1]){
    g.save();g.scale(side,side);g.translate(318,0);g.rotate(-.08);
    for(let i=-12;i<=12;i++){
     g.save();g.translate(-12,i*17+(t*110)%17);
     g.rotate(-.16);g.fillStyle='#66321088';g.fillRect(-7,-8,14,17);
     g.fillStyle='#ffae44d6';g.fillRect(-9,-5,18,10);g.fillRect(11,-5,2,10);
     g.fillStyle='#fff2ba';g.fillRect(-9,-4,17,2);
     g.beginPath();g.moveTo(-9,-5);g.lineTo(-16,0);g.lineTo(-9,5);g.fill();g.restore()
    }
    g.restore()
   }
  }else if(kind==='PHANTOM'){
   // Traveling bands bend toward the center, breaking apart while exposed.
   for(const side of [-1,1])for(let i=0;i<5;i++){
    g.beginPath();
    for(let y=-160;y<=160;y+=5){
     const x=314-i*9+12*sin(y*.035+t*3+i*.55)+6*sin(y*.08-t*5);
     g.lineTo(side*x,y)
    }
    g.strokeStyle=revealed?'#f0fff9':'#81ffe3';g.globalAlpha=(5-i)*.083;
    g.lineWidth=revealed?1:4;g.stroke()
   }
  }else for(let i=0;i<44;i++){
   // Evenly distributed on a rectangle, leaving the central sight line open.
   const a=i*2.39996,u=(t*.86+i*.414)%1;
   const r=1/max(Math.abs(cos(a))/320,Math.abs(sin(a))/155);
   g.save();g.rotate(a);
   if(kind==='HASTE'){
    g.globalAlpha=.72*sin(PI*u);
    g.strokeStyle=i%3?c:'#fffbd1';g.lineWidth=1+i%3;
    g.beginPath();g.moveTo(r*(.55+.45*u),0);g.lineTo(r*(.58+.6*u),0);g.stroke()
   }else if(kind==='VAMPIRE'){
    g.globalAlpha=.8*sin(PI*u);
    g.translate(r*(1.04-.48*u),sin(u*PI)*18);
    g.lineWidth=1+i%3;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(13,-6,36,0);g.stroke();
    g.fillStyle='#f0b5ff';g.beginPath();g.arc(0,0,1.5+i%3,0,tau);g.fill()
   }else{
    const length=(15+i%7*6)*min(1,elapsed*1.6/(1+i%5*.25));
    g.translate(r,0);g.globalAlpha=.55+.19*sin(t*3+i);
    g.fillStyle='#cbf4ff';g.beginPath();g.moveTo(0,7);g.lineTo(-length,0);g.lineTo(1,-6);g.fill();
    g.fillStyle='#348bff';g.beginPath();g.moveTo(0,6);g.lineTo(-length,0);g.lineTo(0,0);g.fill();
    for(const side of [-1,1]){
     g.strokeStyle='#e7fcff';g.beginPath();g.moveTo(-length*.38,0);g.lineTo(-length*.68,side*9);g.stroke()
    }
   }
   g.restore()
  }
  g.restore()
 }
 function windup(ac,bus,volume){
  const gain=ac.createGain(),now=ac.currentTime;
  gain.connect(bus);gain.gain.value=volume*.035;
  for(let i=0;i<8;i++){
   const tone=ac.createOscillator(),start=now+i*.104-i*i*.005;
   tone.type='square';tone.frequency.setValueAtTime(175+31*i,start);
   tone.frequency.exponentialRampToValueAtTime(70,start+.032);
   tone.connect(gain);tone.start(start);tone.stop(start+.035)
  }
 }
 // Both skirmishers use rings perpendicular to their aim.
 const clamp=n=>min(1,max(0,n));
 function attackRing(x,y,z,dx,dy,dz,radius,steps,stroke){
  const flat=hypot(dx,dy),u=flat?dx/flat:1,v=flat?dy/flat:0;
  let last;
  for(let i=0;i<=steps;i++){
   const a=tau*i/steps,right=cos(a)*radius,up=sin(a)*radius;
   last=stroke(last,x-v*right-u*dz*up,y+u*right-v*dz*up,z+flat*up)
  }
 }
 function projectWave(o,segment,compact,{boltSpeed:speed,range},radius){
  const dx=o.vx/speed,dy=o.vy/speed,dz=o.vz/speed;
  for(let i=0;i<(compact?2:3);i++){
   const back=i*.24;
   if(back>range-o.t*speed)break;
   attackRing(o.x-dx*back,o.y-dy*back,o.z-dz*back,dx,dy,dz,radius*(1-.23*i),compact?20:36,
    (last,x,y,z)=>segment(last,x,y,z,'#ff182e',i?.012:.024,1-i*.32))
  }
 }
 function projectLaser(p,segment,project,clock,tint='#ac38ff',shears=false){
  const {dx,dy,slope,range,at}=p.laser,left=at-clock;
  const hot=left<=0,charge=clamp(1-left/skirmisherCharge),fade=hot?clamp(1+left/laserFade):1;
  const unit=1/hypot(1,slope);
  const x=p.x+dx*.08*unit,y=p.y+dy*.08*unit,z=p.z+.54+slope*.08*unit;
  project({x,y},z,(hot?1.12*fade:.24+.46*charge),prism);
  if(!hot)attackRing(x,y,z,dx*unit,dy*unit,slope*unit,.36-.26*charge,32,
   (last,x,y,z)=>segment(last,x,y,z,tint,.009+.01*charge,.7+.3*charge));
  if(shears&&!hot){
   // The open blades converge on the fixed line of the cut.
   for(const side of [-1,1]){
    let tip;
    for(let i=0;i<=12;i++){
     const d=range*i/12,b=side*.34*(1-charge)*i/12;
     tip=segment(tip,p.x+dx*d-dy*b,p.y+dy*d+dx*b,p.z+.54+slope*d,tint,.02,.9)
    }
   }
  }
  // A narrow dotted sight becomes a continuous white-hot shaft on release.
  const steps=max(1,Math.ceil(range/(unit*.09)));
  let last;
  for(let i=0;i<=steps;i++){
   const t=range*i/steps;
   last=segment(hot||i%3?last:null,p.x+dx*t,p.y+dy*t,p.z+.54+slope*t,tint,
    hot?.047*fade:.006,hot?fade:.38+.42*charge)
  }
  if(hot)project({x:p.x+dx*range,y:p.y+dy*range},p.z+.54+slope*range,.64*fade,prism)
 }
 // Bake a short loop at sprite resolution. Hot gas travels up through
 // slower swirls, breaking into separate tongues and escaping sparks.
 const fire=[],judgment=[],embers=[];
 const sparks=['#ff8419','#ffda45','#ff3921'].map(color=>{
  const g=surface(11,15);
  g.fillStyle=color+'38';g.fillRect(2,4,7,9);g.fillRect(1,6,9,5);
  g.fillStyle=color+'88';g.fillRect(3,5,5,7);g.fillRect(4,2,3,11);
  g.fillStyle=color;g.fillRect(4,6,3,6);g.fillRect(5,3,2,4);g.fillRect(3,1,1,2);
  g.fillStyle='#fffbca';g.fillRect(5,7,1,4);g.fillRect(4,9,1,2);
  return g.canvas
 });
 const coal=['#ab240e44','#b42d10aa','#b82912','#ec3c10','#ff6819','#ff9d24','#ffd463','#fff5b4'];
 const gold=['#ce570e44','#c35313aa','#db6211','#ff941b','#ffb82d','#ffdc56','#fff297','#fffde3'];
 for(let frame=0;frame<12;frame++){
  const t=frame*tau/12,flame=surface(32,40),pillar=surface(32,40),bed=surface(32,12);
  for(let y=0;y<40;y++)for(let x=0;x<32;x++){
   const h=(37-y)/36,u=(x-15.5)/15;
   const drift=u+.19*h*sin(8*h-2*t)+.09*sin(13*h-t+3*u);
   const roll=sin(12*drift+4*h+t)*.12+cos(19*drift-8*h+2*t)*.09;
   const lick=sin(23*h-3*t+5*u)*.08+sin(32*drift-11*h+t)*.055;
   const heat=1.05-h-drift*drift*(1.3+h)+roll+lick+min(0,h)*19;
   const k=min(7,Math.floor(heat*8));
   if(k<0)continue;
   flame.fillStyle=coal[k];flame.fillRect(x,y,1,1);
   pillar.fillStyle=gold[k];pillar.fillRect(x,y,1,1)
  }
  // A low bed of coals fills the gaps as the incense fire settles.
  for(let y=0;y<12;y++)for(let x=0;x<32;x++){
   const k=4-((x-16)/8)**2-((y-7)/3)**2+sin(x*4+y*7+t)+cos(2*x+y-t)+sin(x*.6+t);
   if(k<0)continue;
   bed.fillStyle=coal[Math.floor(k)];bed.fillRect(x,y,1,1)
  }
  fire.push(flame.canvas);judgment.push(pillar.canvas);embers.push(bed.canvas)
 }
 const fireFrame=(time,index)=>(Math.floor(time*18)+index*5)%fire.length;
 function cinder(time,index=0,holy=false){
  return (holy?judgment:fire)[fireFrame(time,index)]
 }
 function projectFire(o,rule,segment,project,compact,time){
  const {kind,x,y,z,age}=o,holy=kind==='high-judge',bomb=kind==='thurible';
  const r=rule.radius,tint=holy?'#ffcd32':bomb?'#ff7014':'#ff3521';
  const warning=age<0,fuse=warning?clamp(1+age/rule.delay):1;
  const count=compact?16:32;
  // Keep the outside edge on the damage radius. A second seam burns
  // inward during the countdown, leaving the center open for aiming.
  let edge,inner;
  for(let i=0;i<=count;i++){
   const a=tau*i/count,dx=r*cos(a),dy=r*sin(a);
   const heat=.5+.5*sin(i*7-time*16);
   edge=segment(edge,x+dx,y+dy,z+.04,tint,.018+.014*heat,.9,'#ffdd77');
   if(warning){
    if(i<count&&i%(count/16)===0){
     const height=.36+.14*fuse+.072*sin(a*7+time*8);
     project({x:x+dx,y:y+dy},z+height,.1+.07*fuse+.033*cos(a*5-time*12),sparks[holy?1:bomb?0:2],{jet:true})
    }
    inner=segment(inner,x+dx*(1-fuse),y+dy*(1-fuse),z+.04,'#ffde82',.014,.86,'#fff2bb');
    if(holy&&i%(count/8)===0&&i<count){
     const start=segment(null,x+dx,y+dy,z+.04);
     segment(start,x+r*cos(a+3*tau/8),y+r*sin(a+3*tau/8),z+.04,tint,.012,.76,'#ffdd77')
    }
   }
  }
  // The floor can be below the view. Lift embers to eye level along
  // the perimeter so someone standing inside still sees the warning.
  for(let i=0;i<count;i++){
   const u=(time*1.65+i*.618)%1,a=tau*i/count+.07*sin(i*7)+.035*sin(i+u*5);
   const h=.05+u*(warning?.42+.28*fuse:holy?2.8:.94);
   project({x:x+r*cos(a),y:y+r*sin(a)},z+h,.012+.025*sin(PI*u),null,
    {color:i%3?tint:'#ffeb9c',aspect:.62,fragment:true})
  }
  if(warning)return;
  const fade=clamp((rule.duration-age)*6);
  const burst=1-clamp(age/.32);
  const size=bomb?.62+.92*burst:holy?1.22:1.04+.72*burst;
  for(let i=0;i<count/2;i++){
   const a=2.4*i,b=r*Math.sqrt(i/(count/2));
   const point={x:x+cos(a)*b,y:y+sin(a)*b};
   if(bomb){
    const bed=embers[fireFrame(time,i)];
    project({x:x+.8*cos(a)*b,y:y+.8*sin(a)*b},z+.05,.32*fade,bed,{jet:true,aspect:compact?3.6:3})
   }
   const h=size*(.87+.16*sin(time*13+i*5)+.12*cos(i*7))*fade;
   project(point,z+h*.42,h,cinder(time,i,holy),{jet:true,aspect:bomb?1.06:.8})
  }
  if(holy){
   const h=rule.height*clamp(age*15)*fade;
   for(let i=0;i<5;i++){
    const a=tau*i/5+age*4;
    project({x:x+.29*cos(a),y:y+.29*sin(a)},z+h*.43,h,cinder(time,i,true),{aspect:.28,pillar:true})
   }
  }
 }
 return {marks,aura,cloak,overlay,windup,projectWave,projectLaser,projectFire,cinder}
}
