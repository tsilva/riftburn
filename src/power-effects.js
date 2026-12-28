import {groundArt} from './ground-art.js';
// Match-only art. All motion is deterministic and independent of simulation RNG.
export function createPowerEffects(surface,powers,{foci,fireball,steam,parallaxSight,skirmisherCharge,laserFade,chargeTrack}={}){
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

 // Shift one block of background behind the intact suit silhouette.
 const mask=surface(96,128);
 function cloak(g,img,x,y,w,h,t){
  x-=w/2;y-=h/2;
  mask.clearRect(0,0,96,128);
  const shift=[3,4,3,2,-2,-3,-4,-3][Math.floor(t*12)&7];
  mask.drawImage(g.canvas,x+w*shift/96,y,w,h,0,0,96,128);
  mask.globalCompositeOperation='destination-in';
  mask.drawImage(img,0,0,96,128);
  mask.globalCompositeOperation='source-over';
  g.save();g.imageSmoothingEnabled=false;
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
   const a=tau*i/steps,r=typeof radius==='function'?radius(a):radius;
   const right=cos(a)*r,up=sin(a)*r;
   last=stroke(last,x-v*right-u*dz*up,y+u*right-v*dz*up,z+flat*up,a)
  }
 }
 // Project a short stretch of travel with the same lens as the shot. A
 // head-on approach has no sideways motion, even at the edge of the view.
 function shotTrail(o,camera,cs,sn,forward,right,rise,head,size){
  let {vx,vy,vz}=o;
  if(o.curve){
   const {angle,age,time,wing}=o.curve;
   if(age<1.5*time){
    const side=wing*(.63*PI*cos(PI*age/time)-.43)/time;
    vx-=sin(angle)*side;vy+=cos(angle)*side
   }
  }
  const t=.07,tail=camera.project(forward-t*(vx*cs+vy*sn),right-t*(vy*cs-vx*sn),rise-t*vz);
  if(!tail)return;
  const dx=tail.X-head.X,dy=tail.Y-head.Y,distance=hypot(dx,dy);
  if(distance<2)return;
  const length=min(distance,1.8*size,36);
  return {x:dx/distance,y:dy/distance,length,width:min(4,max(1.6,size*.13))}
 }
 function drawTrail(g,x,y,trail){
  const {x:u,y:v,length,width}=trail;
  function taper(l,r,color){
   g.beginPath();
   g.moveTo(x-v*r,y+u*r);g.lineTo(x+u*l,y+v*l);g.lineTo(x+v*r,y-u*r);
   g.fillStyle=color;g.fill()
  }
  taper(length,width+1,'#280f20ac');
  taper(length,width,'#ff5534ed');
  taper(length*.8,width*.5,'#fff6bb')
 }
 function projectWave(o,segment,compact,{boltSpeed:speed,range},radius){
  const dx=o.vx/speed,dy=o.vy/speed,dz=o.vz/speed;
  for(let i=0;i<(compact?2:3);i++){
   const back=i*.24;
   if(back>range-o.t*speed)break;
   attackRing(o.x-dx*back,o.y-dy*back,o.z-dz*back,dx,dy,dz,radius*(1-.23*i),compact?20:36,
    (last,x,y,z,a)=>{
     const bright=i&&cos(a*8+o.t*18)>.6;
     return segment(last,x,y,z,bright?'#ff8b0d':'#ff2029',bright?.024:i?.012:.027,bright||!i?1:.72-i*.16)
    });
   if(!i){
    // A vibrating gold waveform stays inside the leading red rim.
    attackRing(o.x,o.y,o.z,dx,dy,dz,a=>radius*(.75+.16*cos(a*8-o.t*18)),compact?24:48,
     (last,x,y,z)=>segment(last,x,y,z,'#ff8b0d',.014,1,'#ffef9f'))
   }
  }
 }
 // Barrel tips in the Meridian atlas, in windup, contact, recoil and hurt order.
 // In the rear view the rifle is hidden behind the coat.
 const rifle=[
  [null,null,null,[82,68]],[[129,71],[128,55],[129,60],[128,57]],
  [[125,70],[124,55],[125,60],[124,57]],[[127,67],[125,56],[126,59],[125,57]]
 ];
 // Match the sprite's half-turn, mirror and pitch in the camera plane.
 function laserOrigin(p,img,height,{cs,sn,c,s},tip=img.muzzle){
  const scale=height/img.height;
  const right=((tip[0]-79.5)*cos(img.yaw*PI/8)+img.yaw*5)*(img.flip?-scale:scale);
  const up=(63.5-tip[1])*scale;
  return {x:p.x-sn*right-cs*s*up,y:p.y+cs*right-sn*s*up,z:p.z+height*.5+c*up}
 }
 function projectParallax(p,segment,project,clock,pose,img,height,camera){
  const {viewX,viewY,eye,cs,sn,c,s}=camera;
  const {dx,dy,slope,range,at}=p.laser,left=at-clock,hot=left<=0;
  const fade=hot?clamp(1+left/laserFade):1;
  if(!fade||range<=0)return;
  const tip=img.muzzle??rifle[img.column]?.[img.frame-10];
  let x=p.x,y=p.y,z=p.z+.54;
  if(tip){
   ({x,y,z}=laserOrigin(pose,img,height,camera,tip));
   const stage=Math.floor(7*clamp((.75-left)/.4));
   project({x,y},z,hot?.49*fade:.32,parallaxSight[stage])
  }
  // Converge on the real ray at its hit or just in front of the eye.
  // Extending to a point behind the viewer makes a head-on sight diverge.
  const depth=((p.x-viewX)*cs+(p.y-viewY)*sn)*c+(p.z+.54-eye)*s;
  const approach=-(dx*cs+dy*sn)*c-slope*s;
  const reach=approach>0?min(range,max(0,(depth-.28)/approach)):range;
  if(!reach)return;
  const endX=p.x+dx*reach,endY=p.y+dy*reach,endZ=p.z+.54+slope*reach;
  // Even screen spacing keeps the last dash from filling the view.
  // Fall back to world steps for a ray entering from behind the camera.
  const start=segment(null,x,y,z),end=segment(null,endX,endY,endZ);
  const steps=start&&end?min(160,max(1,Math.ceil(hypot(end.X-start.X,end.Y-start.Y)/5))):
   Math.ceil(hypot(endX-x,endY-y,endZ-z)/.06);
  const width=hot?.024*fade:.008,alpha=hot?fade:left>.35?.65:1;
  let last=start;
  for(let i=1;i<=steps;i++){
   const u=start&&end?i*start.d/(i*start.d+(steps-i)*end.d):i/steps;
   const size=start&&end?width*min(1,((1-u)*start.d+u*end.d)*.4):width;
   last=segment(hot||i%3?last:null,x+(endX-x)*u,y+(endY-y)*u,z+(endZ-z)*u,
    '#4efbff',size,alpha,'#efffff')
  }
  if(hot&&depth-approach*range>.55)project({x:endX,y:endY},endZ,.24*fade,parallaxSight[7])
 }
 function projectLaser(p,segment,project,clock,origin,kind){
  const {dx,dy,slope,range,at}=p.laser,left=at-clock;
  const shears=kind==='grafter',gold=kind==='scrivener';
  const tint=shears?'#d8ff3b':gold?'#ffe442':'#ac38ff',focus=foci[shears?2:gold?1:0];
  const hot=left<=0,charge=clamp(1-left/(shears?.6:gold?.65:skirmisherCharge)),fade=hot?clamp(1+left/laserFade):1;
  if(!fade||range<=0)return;
  const unit=1/hypot(1,slope);
  const {x,y,z}=origin??{x:p.x+dx*.08*unit,y:p.y+dy*.08*unit,z:p.z+.54+slope*.08*unit};
  const frame=Math.floor(clock*16)&7;
  project({x,y},z,hot?.76*fade:.22+.36*charge,focus[frame],{jet:true});
  if(!hot)attackRing(x,y,z,dx*unit,dy*unit,slope*unit,.36-.26*charge,32,
   (last,x,y,z)=>segment(last,x,y,z,tint,.009+.01*charge,.7+.3*charge));
  if(shears&&!hot){
   // Bow the serrated spines apart in depth and height. Both cutting
   // edges snap back to the same locked ray at the instant of release.
   for(const side of [-1,1]){
    let tip,edge;
    for(let i=0;i<=24;i++){
     const u=i/24,d=range*u,base=1-clamp(d/min(.6,range||1));
     const arc=sin(PI*u),gap=side*((1-charge)*(.61*arc+.64*u-.57*u**6));
     const width=side*arc*(.066+(i%3?.012:.116))*(1-charge);
     const px=p.x+dx*d+(x-p.x)*base,py=p.y+dy*d+(y-p.y)*base,h=p.z+.54+slope*d+(z-p.z-.54)*base;
     tip=segment(tip,px-dy*(gap+width),py+dx*(gap+width),h+.64*(gap+width),'#a91538',.038*arc,fade,'#ffb363');
     edge=segment(edge,px-dy*gap,py+dx*gap,h+.64*gap,tint,.037*arc,fade,'#ffffd3')
    }
   }
  }
  // A narrow dotted sight becomes a continuous white-hot shaft on release.
  const steps=max(1,Math.ceil(range/(unit*.09)));
  let last;
  for(let i=0;i<=steps;i++){
   const t=range*(i/steps),offset=origin?1-clamp(t/min(.6,range||1)):0;
   last=segment(hot||i%3?last:null,p.x+dx*t+(x-p.x)*offset,p.y+dy*t+(y-p.y)*offset,
    p.z+.54+slope*t+(z-p.z-.54)*offset,tint,
    hot?.047*fade:.012,hot?fade:.65+.35*charge,'#fff5ff',!hot)
  }
  if(hot){
   const end={x:p.x+dx*range,y:p.y+dy*range},height=p.z+.54+slope*range;
   project(end,height,.77*fade,focus[(frame+3)&7],{jet:true,light:tint+'55'});
   if(shears){
    // Leave a short spray of cut petals on the locked seam.
    for(let i=1;i<=7;i++){
     const d=range*i/8,h=p.z+.54+slope*d,b=(1-fade)*sin(2.4*i);
     project({x:p.x+d*dx-dy*b,y:p.y+d*dy+dx*b},h+b*.62,.23*fade,focus[(frame+i)&7],{jet:true})
    }
   }
  }
 }
 // One looping field for the charged core, flying bolt and world-space wake.
 // Distort the radial bands at several scales to break up the silhouette.
 const plasma=[],violet=['#5612fe25','#6515ff60','#901affaa','#d736ffda','#8025fe',
  '#4b27ea','#7f58ff','#6bbaff','#88faff','#e9ffff','#ffffff'];
 for(let frame=0;frame<10;frame++){
  const image=surface(64,64),phase=tau*frame/10;
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const u=(x-31.5)/32,v=(y-31.5)/32,r=hypot(u,v);
   if(r>1)continue;
   const twist=sin(9*u+4*v+phase)+cos(11*v-7*u-phase);
   const eddy=sin(20*v+twist*2+phase)*cos(16*u-twist*2+phase);
   const ridge=sin(26*r+twist*3+eddy+phase*2);
   const heat=1.14-1.17*r+.12*twist+.16*eddy+.17*ridge;
   const k=Math.floor(min(10,heat*10,(1-r)*46));
   if(k<0)continue;
   image.fillStyle=violet[k];image.fillRect(x,y,1,1)
  }
  plasma.push(image.canvas)
 }
 function plasmaFrame(time){
  return plasma[Math.floor(time*24)%plasma.length]
 }
 // Jagged strands coil around the shot. Use elapsed time for the phase so
 // frame rate and skipped network updates cannot change the path.
 function filaments(g,x,y,dx,dy,r,t){
  const length=hypot(dx,dy);
  if(!length)return;
  const nx=-dy/length,ny=dx/length;
  const steps=min(48,max(12,Math.ceil(length/3)));
  g.lineJoin='round';
  for(let i=0;i<6;i++){
   const phase=i*2.4-t*36,edge=i<4;
   g.beginPath();
   for(let j=0;j<=steps;j++){
    const u=j/steps,wave=phase+u*5;
    const noise=sin(89*u+7*i+t*47)*.12+cos(31*u+i-t*38)*.17;
    const offset=r*(edge?sin(wave)+noise:noise*.6)*min(1,length/r)*(.35+.65*sin(PI*u)**.5);
    g.lineTo(x+dx*u+nx*offset,y+dy*u+ny*offset)
   }
   g.lineWidth=r*(edge?.23:.39);g.strokeStyle=edge?'#b23bff96':'#95eeffae';g.stroke();
   g.lineWidth=max(.7,r*(edge?.045:.12));g.strokeStyle=i%2?'#abffff':'#fff4ff';g.stroke()
  }
  for(let i=0;i<18;i++){
   const u=(i*.618+t*3)%1;
   const offset=(i%2?1:-1)*r*(.8+.7*sin(i*7+u*2));
   const px=x+u*dx+nx*offset,py=y+u*dy+ny*offset;
   const size=r*.12*sin(PI*u);
   g.fillStyle=i%3?'#feabff':'#8cffff';
   g.fillRect(px,py,size,size)
  }
 }
 // A split-second horizontal flare, followed by hot fragments that fan out
 // and decelerate. The muzzle and the wall impact have independent ages.
 function plasmaBurst(g,x,y,r,age){
  const t=clamp(age/.25),fade=1-t;
  if(!fade)return;
  g.save();
  const alpha=g.globalAlpha;
  g.globalCompositeOperation='lighter';
  g.globalAlpha=alpha*fade*fade;
  const span=r*(2+t*3);
  for(let i=0;i<3;i++){
   const h=r*[.36,.1,.028][i];
   g.fillStyle=['#7b29ff99','#46bcffcc','#ffffff'][i];
   g.beginPath();g.moveTo(x-span,y);g.lineTo(x,y-h);
   g.lineTo(x+span,y);g.lineTo(x,y+h);g.fill()
  }
  g.globalAlpha=alpha*fade;
  for(let i=0;i<28;i++){
   const a=i*2.4+.24*sin(i*7),speed=1.7+1.25*sin(i*13.4);
   const d=r*(.45+speed*(1-fade**3)),tail=d-r*speed*fade*.45;
   const u=cos(a),v=sin(a);
   const w=r*fade*(.04+.02*cos(i));
   g.beginPath();g.moveTo(x+u*tail,y+v*tail);
   g.lineTo(x+u*d-v*w,y+v*d+u*w);
   g.lineTo(x+u*d+v*w,y+v*d-u*w);
   g.fillStyle=i%3?'#ac59ff':'#8defff';g.fill()
  }
  g.restore()
 }
 // Bake a short loop at sprite resolution. Hot gas travels up through
 // slower swirls, breaking into separate tongues and escaping sparks.
 const fire=[],judgment=[],slam=[],embers=[];
 const sparks=['#ff8419','#ffda45','#ff3921'].map(color=>{
  const g=surface(11,15);
  g.fillStyle=color+'38';g.fillRect(2,4,7,9);g.fillRect(1,6,9,5);
  g.fillStyle=color+'88';g.fillRect(3,5,5,7);g.fillRect(4,2,3,11);
  g.fillStyle=color;g.fillRect(4,6,3,6);g.fillRect(5,3,2,4);g.fillRect(3,1,1,2);
  g.fillStyle='#fffbca';g.fillRect(5,7,1,4);g.fillRect(4,9,1,2);
  return g.canvas
 });
 const coal=['#ab240e44','#b42d10aa','#b82912','#ec3c10','#ff6819','#ff9d24','#ffd463','#fff5b4'];
 const cobalt=['#3927ff44','#2821ffaa','#203bff','#106cff','#12acff','#42e5ff','#9bfbff','#f2ffff'];
 const gold=['#ce570e44','#c35313aa','#db6211','#ff941b','#ffb82d','#ffdc56','#fff297','#fffde3'];
 for(let frame=0;frame<12;frame++){
  const t=frame*tau/12,flame=surface(32,40),pillar=surface(32,40),blast=surface(32,40),bed=surface(32,12);
  for(let y=0;y<40;y++)for(let x=0;x<32;x++){
   const h=(37-y)/36,u=(x-15.5)/15;
   const drift=u+.19*h*sin(8*h-2*t)+.09*sin(13*h-t+3*u);
   const roll=sin(12*drift+4*h+t)*.12+cos(19*drift-8*h+2*t)*.09;
   const lick=sin(23*h-3*t+5*u)*.08+sin(32*drift-11*h+t)*.055;
   const heat=1.05-h-drift*drift*(1.3+h)+roll+lick+min(0,h)*19;
   const k=min(7,Math.floor(heat*8));
   if(k<0)continue;
   // Round the root into the ember bed and split the upper tongues.
   const root=1.1-(min(0,h-.28)*3.35)**2-1.6*u*u+.48*roll;
   const fireHeat=Math.floor(8*min(root,heat+.11*sin(16*u+t-5*h)));
   if(fireHeat>=0){flame.fillStyle=coal[min(7,fireHeat)];flame.fillRect(x,y,1,1)}
   pillar.fillStyle=gold[k];pillar.fillRect(x,y,1,1);
   blast.fillStyle=cobalt[k];blast.fillRect(x,y,1,1)
  }
  // A low bed of coals fills the gaps as the incense fire settles.
  for(let y=0;y<12;y++)for(let x=0;x<32;x++){
   const k=4-((x-16)/8)**2-((y-7)/3)**2+sin(x*4+y*7+t)+cos(2*x+y-t)+sin(x*.6+t);
   if(k<0)continue;
   bed.fillStyle=coal[Math.floor(k)];bed.fillRect(x,y,1,1)
  }
  fire.push(flame.canvas);judgment.push(pillar.canvas);slam.push(blast.canvas);embers.push(bed.canvas)
 }
 const fireFrame=(time,index)=>(Math.floor(time*18)+index*5)%fire.length;
 const slamFlame=(time,index=0)=>slam[fireFrame(time,index)];
 function cinder(time,index=0,holy=false){
  return (holy?judgment:fire)[fireFrame(time,index)]
 }
 // Churning slag lit from below. Keep the hot seam at the same height
 // in every frame so adjacent pieces of the advancing front join up.
 const crests=fire.map((_,frame)=>{
  const g=surface(36,20),t=frame*tau/fire.length;
  const colors=['#521f2866','#802619bd','#ce3211','#ff5714','#ff9815','#ffdc4a','#fffbb7'];
  for(let x=0;x<36;x++){
   const u=(x-17.5)/18,edge=1-u*u;
   const roll=sin(12*u+t)+.6*sin(27*u-2*t)+.35*cos(41*u+t);
   const peak=(6+1.9*roll)*edge;
   for(let y=0;y<20;y++){
    const h=16-y,heat=edge*1.38-Math.abs(h)/(h<0?4:peak+1)+.06*sin(4*y+x+t);
    if(heat>0){g.fillStyle=colors[min(6,Math.floor(heat*6))];g.fillRect(x,y,1,1)}
   }
  }
  return g.canvas
 });
 const slag=[
  ['..333..','.32113.','3221113','3211114','.41114.','..445..','...5...'],
  ['....33.','..3321.','.32211.','321114.','41114..','.445...','..5....']
 ].map(rows=>{
  const g=surface(7,7),colors=['','#211821','#4a3339','#96716a','#ff6c14','#ffe963'];
  rows.forEach((row,y)=>[...row].forEach((v,x)=>{
   if(v!=='.'){g.fillStyle=colors[v];g.fillRect(x,y,1,1)}
  }));
  return g.canvas
 });
 // Forward attack warnings share a mirrored tile. The raised arrow,
 // inset tail and diamond stud move together inside fixed rails.
 const chevron=new Uint8Array(64*32);
 for(let y=0;y<32;y++)for(let x=0;x<64;x++){
  const cut=(x+y+Math.floor(y/3))&63;
  const grain=(x*13+y*23+x*y)%17;
  const diamond=Math.abs(x-58)+y;
  let tone;
  if(diamond<6)tone=diamond<2?11:diamond<4?8:diamond===4?5:0;
  else if(cut<4||cut>56)tone=1;
  else if(cut<12)tone=cut<6?4:cut<9?7:3;
  else if(cut<19)tone=0;
  else if(cut<25)tone=cut<21?5:cut<23?8:6;
  else if(cut<40){
   // Chip only the broad faces, leaving the hot leading edge unbroken.
   tone=(cut<31?5:6)+(y<2?2:grain<3?-1:grain>14?1:0)
  }else if(cut<47)tone=cut<42?8:cut<45?11:9;
  else tone=cut<50?5:cut<53?3:2;
  chevron[y*64+x]=tone
 }
 // RGB ramps from cut shadow to white-hot edge. Pack in floor buffer
 // order once, with a second, brighter ramp for the traveling crest.
 function enamel(colors){
  const ramp=colors.map(c=>0xff000000|((c&255)<<16)|(c&0xff00)|(c>>16));
  return Uint32Array.from([...ramp,...ramp.map((color,i)=>i<2?color:ramp[min(i+2,11)])])
 }
 const tracks={
  tusk:enamel([0x100b23,0x211038,0x37144e,0x561b70,0x84218e,0xaf31b7,0xd947df,0xfa6af6,0xff9aff,0xffbffd,0xffdbff,0xfff6ff]),
  tine:enamel([0x050e22,0x081d38,0x0b3456,0x115076,0x116c9c,0x098ebd,0x06bbe2,0x24e6fc,0x82fbff,0xadffff,0xcfffff,0xf1ffff]),
  striker:enamel([0x190b12,0x311518,0x592015,0x843414,0xad480e,0xdd680e,0xff9519,0xffbf32,0xffdc68,0xffec94,0xfff3bc,0xffffee]),
  penitent:enamel([0x190816,0x340b1c,0x591021,0x861420,0xaf1029,0xdc1328,0xff2533,0xff5244,0xff8363,0xffb594,0xffdfca,0xffffee])
 };
 // One tile every .72 m and one tile of travel per windup. Fit its
 // mirrored halves between the rails of the actual damage area.
 const rail=.12,columnsPerMeter=64/.72;
 function track(kind,length,heat,start=0){
  // Follow the tile's diagonal (four columns per three rows) to the tip.
  const rowsPerMeter=32/(chargeTrack.half-rail);
  const slope=min(rowsPerMeter*4/(3*columnsPerMeter),(length-start)/chargeTrack.half);
  return {colors:tracks[kind],length,start,slope,rowsPerMeter,
   offset:Math.floor(heat*64),crest:heat*(length+1)}
 }
 // Mix over the lit surface, including its stains and moving reflections.
 // Weights sum to 256 so the red and blue products stay in separate words.
 function tint(base,ink,alpha){
  const keep=256-alpha;
  return 0xff000000|(((base&0xff00ff)*keep+(ink&0xff00ff)*alpha)>>>8&0xff00ff)|
   (((base&0xff00)*keep+(ink&0xff00)*alpha)>>>8&0xff00)
 }
 function trackPixel({colors,rowsPerMeter,offset,crest,length,start,slope},along,across,base){
  const pulse=along<=crest&&along>crest-1?12:0;
  // Clip the same moving pattern to a point at maximum reach. Leave a
  // faint tint in the corners, which are still part of the damage area.
  const remaining=length-along,front=remaining-across*slope;
  if(front<0)return tint(base,colors[6],Math.floor(48*remaining/(chargeTrack.half*slope)));
  const edge=min(along-start,chargeTrack.half-across,front);
  if(edge<.04)return tint(base,colors[0],248);
  if(edge<.08)return tint(base,colors[10+pulse],236);
  const column=Math.floor(along*columnsPerMeter);
  if(edge<.105)return tint(base,colors[((column&15)<3?8:5)+pulse],168);
  if(edge<rail)return tint(base,colors[1],152);
  const x=(column-offset)&63;
  const y=min(31,Math.floor(across*rowsPerMeter));
  const tone=chevron[y*64+x];
  return tint(base,colors[tone+pulse],tone>=8?178:118)
 }
 function tuskLane(p,wind,range,clear){
  const {x,y,z}=p,dx=Math.cos(p.angle),dy=Math.sin(p.angle);
  let end=0;
  while(end<range){
   const d=min(end+.08,range);
   if(!clear(x+d*dx,y+d*dy,z))break;
   end=d
  }
  const paint=track('tusk',end,clamp(1+p.strike.age/wind),.18);
  function sample(u,v,height,base=0,inside=false){
   if(Math.abs(height-z)>.66)return 0;
   const d=(u-x)*dx+(v-y)*dy,b=Math.abs((v-y)*dx-(u-x)*dy);
   if(d<paint.start||d>end||b>chargeTrack.half)return 0;
   if(inside)return 1;
   return trackPixel(paint,d,b,base)
  }
  return Object.assign(sample,{x,y,z,dx,dy,paint})
 }
 const engravings=groundArt(),{pixels,tiles}=engravings;
 function texel(offset,tileSize,x,y){
  const u=min(tileSize-1,max(0,Math.floor((x+1)*tileSize*.5)));
  const v=min(tileSize-1,max(0,Math.floor((y+1)*tileSize*.5)));
  return pixels[offset+v*tileSize+u]
 }
 function portalPixel(x,y,t){
  const {offset,size}=tiles.rift0;
  return texel(offset+Math.round(t*12)*size*size,size,x,y)|0xff000000
 }
 // Index only the floor cells touched by an attack. The same coordinates
 // drive both camera angles, including the floor underneath a bridge.
 const marked=[],touched=[];
 function groundWarnings(zones,players,viewer,hazards,attacks,cells,D,sight){
  for(const i of touched)marked[i].length=0;
  touched.length=0;
  let inside=false;
  function stamp(o,reach,low,high,clearance,heat,contains,lane,ring,shape){
   function exposed(p){
    const h=p.z-o.z;
    return h>=low&&h<=high&&sight(o,p,clearance)
   }
   if(!inside&&viewer!==o&&viewer!==o.owner&&!viewer.dead&&
      contains(viewer.x-o.x,viewer.y-o.y)&&exposed(viewer))inside=true;
   const left=max(0,Math.floor((o.x-reach)*2)),right=min(D-1,Math.floor((o.x+reach)*2));
   const top=max(0,Math.floor((o.y-reach)*2)),bottom=min(D-1,Math.floor((o.y+reach)*2));
   const kind=o.strike?.kind??o.kind;
   const area={x:o.x,y:o.y,heat,contains,lane,ring,shape,step:Math.floor(heat*10)};
   if(!lane&&kind!=='piston'){
    // Local axes travel with the attacker for fans and with the cast
    // direction for stationary marks. Only the texture rotates.
    const a=shape?0:Math.atan2(o.y-o.fromY,o.x-o.fromX)||0;
    const dx=shape?shape[1]:cos(a),dy=shape?shape[2]:sin(a);
    const hand=(heat-.5)*tau/3;
    area.art={...tiles[kind],dx,dy,
     handX:kind==='pendulum'?cos(hand):0,handY:kind==='pendulum'?sin(hand):0}
   }
   for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
    const i=x+y*D,cell=cells[i];
    for(let layer=0;layer<=(cell.lower?1:0);layer++){
     const z=layer?cell.lower.top:cell.top;
     if(!exposed({x:x*.5+.25,y:y*.5+.25,z}))continue;
     const index=i+layer*D*D,list=marked[index]??=[];
     if(!list.length)touched.push(index);
     list.push(area)
    }
   }
  }
  for(const o of zones){
   const {kind,age}=o,rule=hazards[kind],r=rule.radius;
   if(kind==='the-astronomer'){
    const a=Math.atan2(o.y-o.fromY,o.x-o.fromX),dx=cos(a),dy=sin(a);
    const outer=age<0,phase=outer?age:age-.55;
    if(phase<-.9||phase>=0)continue;
    stamp(o,r,-.18,.18,.1,clamp(1+phase/(outer?.9:.55)),(x,y)=>
     Math.abs(x*dx+y*dy)<=3&&Math.abs(Math.abs(x*dy-y*dx)-(outer?1.2:0))<=.25,null,null,[1,dx,dy,outer?1.2:0]);
    continue
   }
   if(kind==='piston'){
    const front=r*age/rule.duration;
    stamp(o,min(r,front+.22),-.35,rule.height,.18,1,(x,y)=>
     Math.abs(Math.sqrt(x*x+y*y)-front)<=.22&&x*x+y*y<=r*r,null,null,[2,front,r]);
    continue
   }
   // Only burning ground continues to hurt after a stationary strike lands.
   if(age>=0&&kind!=='thurible')continue;
   const inner=rule.inner||0;
   stamp(o,r,-.35,rule.height,.54,clamp(1+age/rule.delay),(x,y)=>{
    const d=x*x+y*y;
    return d>=inner*inner&&d<=r*r
   },null,{inner,r})
  }
  for(const p of players){
   if(p.dead||!p.strike||p.strike.age>=0)continue;
   const {kind,age}=p.strike;
   const length=chargeTrack.reach[kind];
   if(!length&&kind!=='pendulum'&&kind!=='bellows')continue;
   const dx=cos(p.angle),dy=sin(p.angle),heat=clamp(1+age/attacks[kind][0]);
   if(length){
    stamp(p,length+1,-.65,.65,.54,heat,(x,y)=>{
     const along=x*dx+y*dy,side=Math.abs(x*dy-y*dx);
     return along>=0&&along<=length&&side<=chargeTrack.half
    },{dx,dy,paint:track(kind,length,heat)})
   }else{
    const sweep=kind==='pendulum',radius=sweep?2.4:5.8,limit=sweep?.5:.86;
    stamp(p,radius,sweep?-.57:-2.3,sweep?.35:.18,sweep?.35:.54,heat,(x,y)=>{
     const d=x*x+y*y;
     return d<=radius*radius&&x*dx+y*dy>=Math.sqrt(d)*limit
    },null,{inner:0,r:radius},[3,dx,dy,limit])
   }
  }
  return touched.length||inside?{marked,inside}:null
 }
 // Compare against the final lit floor, including blood and emissive trim.
 // The floor buffer stores red in its low byte.
 const linear=Float32Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
 function warningPixel(list,x,y,color){
  let mark;
  for(let i=0;i<list.length;i++){
   const a=list[i];
   if((!mark||a.heat>mark.heat)&&a.contains(x-a.x,y-a.y))mark=a
  }
  if(!mark)return color;
  const {heat,lane,ring,step}=mark,u=x-mark.x,v=y-mark.y;
  if(lane){
   const {dx,dy,paint}=lane;
   const along=u*dx+v*dy,b=Math.abs(u*dy-v*dx);
   return trackPixel(paint,along,b,color)
  }
  if(mark.art){
   const {offset,size,dx,dy,handX,handY}=mark.art;
   let along=u*dx+v*dy,side=v*dx-u*dy;
   if(mark.shape?.[0]===1){
    side=(Math.abs(side)-mark.shape[3])*4;
    along/=3
   }else{
    along/=ring.r;side/=ring.r;
    if((handX||handY)&&along*handX+side*handY>.12){
     const d=Math.abs(side*handX-along*handY);
     if(d<.039)return d<.017?0xffbeffff:0xff236cfb
    }
   }
   const ink=texel(offset,size,side,along);
   return tint(color,ink,min(256,(ink>>>24)+step*4))
  }
  // Piston retains its alternating hot and dark shockwave teeth.
  const light=.2126*linear[color&255]+.7152*linear[color>>8&255]+.0722*linear[color>>16&255];
  const high=light>.17?0xff170721:0xff9cf6ff;
  const band=(Math.floor((x+y)*48)+step*4)&31;
  const notch=Math.floor((x-y)*48)&31;
  if(band<4||band<9&&notch>12&&notch<19)return high;
  if(band<7)return 0xff136dfb;
  if(band>28)return 0xff1d123d;
  const amount=.32+.22*heat+(band<11?.18:0),keep=1-amount;
  return 0xff000000|((color&255)*keep+255*amount)|
   ((((color>>8)&255)*keep+49*amount)<<8)|((((color>>16)&255)*keep+22*amount)<<16)
 }
 // Pixel-aligned bronze border and black cutout below the reticle.
 const alert=surface(21,18);
 for(let y=0;y<18;y++){
  const half=Math.floor(y*.58);
  for(let x=-half;x<=half;x++){
   const cut=min(half-Math.abs(x),17-y);
   alert.fillStyle=cut<1?'#1e0f21':cut<2?x<0?'#ffcd72':'#ce481b':
    cut<3?'#7d201a':y<10?'#fffbd1':'#ffb333';
   alert.fillRect(10+x,y,1,1)
  }
 }
 alert.fillStyle='#280e1a';alert.fillRect(9,6,3,5);alert.fillRect(9,12,3,2);
 function groundAlert(g,x,y){
  g.drawImage(alert.canvas,Math.round(x)-10,Math.round(y)+12)
 }
 function projectStomp(o,rule,segment,project,compact,sight){
  const {x,y,z,age}=o,r=rule.radius*clamp(age/rule.duration);
  const flash=clamp(1-age/.2),fade=clamp((rule.duration-age)*9);
  const count=compact?40:64,stride=r<.6?4:r<1.6?2:1;
  let last;
  for(let i=0;i<=count;i++){
   const a=tau*i/count,dx=cos(a),dy=sin(a);
   const point={x:x+r*dx,y:y+r*dy,z};
   // Use the damage ray, including its clearance above the floor.
   if(!sight(o,point,.18)){last=null;continue}
   last=segment(last,point.x,point.y,z+.047,'#ff4409',.029,.55+.45*fade,'#fff797');
   if(i===count||i%stride)continue;
   const size=(.285+.21*flash+.047*sin(i*8+age*18))*fade;
   project(point,z+.39*size,size,crests[fireFrame(age,i)],{jet:true,aspect:compact?3.5:2.4});
   const u=(age*3.8+i*.618)%1,back=min(r,.48*u);
   project({x:point.x-back*dx,y:point.y-back*dy},z+.07+u*(1-u)*(.8+.55*sin(i*7)),
    (.012+.023*(1-u))*fade,null,{color:i%3?'#ff8b16':'#fff79a',fragment:true})
  }
  // The floor splits behind the wave. Eject hot chips at impact and
  // let gravity bring them down while the cracks cool in place.
  if(age>=.64)return;
  const heat=1-age/.64;
  for(let i=0;i<(compact?8:15);i++){
   const a=i*2.4,dx=cos(a),dy=sin(a),reach=1.35+.47*sin(i*11);
   let start=segment(null,x,y,z+.03);
   for(let j=1;j<=4;j++){
    const d=min(r,reach*j/4),b=a+.15*sin(i*14+j*4);
    const p={x:x+d*cos(b),y:y+d*sin(b),z};
    if(!sight(o,p,.18))break;
    start=segment(start,p.x,p.y,z+.03,'#c1270a',.031-.005*j,heat,flash?'#ffec68':'#ff7514');
    if(d===r)break
   }
   const d=age*(1.9+reach),lift=age*(3.6+1.4*cos(7*i)-8*age);
   const p={x:x+d*dx,y:y+d*dy,z};
   if(lift>0&&sight(o,p,.18))
    project(p,z+lift,.12*heat+.03,i%3?sparks[i%3]:slag[(i+Math.floor(age*12))%2],{fragment:true})
  }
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
   edge=segment(edge,x+dx,y+dy,z+.025,tint,.04,1,'#fff4be');
   if(warning){
    if(i<count&&i%(count/4)===0){
     const height=.36+.14*fuse+.072*sin(a*7+time*8);
     project({x:x+dx,y:y+dy},z+height,.1+.07*fuse+.033*cos(a*5-time*12),sparks[holy?1:bomb?0:2],{jet:true})
    }
    inner=segment(inner,x+dx*(1-fuse),y+dy*(1-fuse),z+.025,'#ffde82',.014,.68,'#fff2bb');
   }
  }
  // The floor can be below the view. Lift embers to eye level along
  // the perimeter so someone standing inside still sees the warning.
  for(let i=0;i<count;i+=warning?4:2){
   const u=(time*1.65+i*.618)%1,a=tau*i/count+.07*sin(i*7)+.035*sin(i+u*5);
   const h=.05+u*(warning?.42+.28*fuse:holy?2.8:.94);
   const ember={x:x+r*cos(a),y:y+r*sin(a)};
   if(warning||holy)project(ember,z+h,.012+.025*sin(PI*u),null,{color:i%3?tint:'#ffeb9c',aspect:.62,fragment:true});
   else project(ember,z+h,.04+.064*sin(PI*u),sparks[i%3],{fragment:true})
  }
  if(warning)return;
  const fade=clamp((rule.duration-age)*6);
  if(!holy&&!bomb){
   // A mortar throws a low crown of hot fragments out of the crater,
   // then leaves smoke hanging above the collapsing fireball.
   const t=clamp(age/rule.duration),frame=Math.floor(t*10);
   project(o,z+.55+.48*t,1.9-.76*t,fireball[frame],{jet:true,bodyAlpha:fade});
   for(let i=0;i<count/2;i++){
    const a=2.4*i,b=r*(.22+.78*Math.sqrt(t))*(.8+.2*cos(i*9));
    const h=(.19+.83*sin(i*7)**2)*sin(PI*t);
    const q={x:x+b*cos(a),y:y+b*sin(a)};
    if(i%3){
     const tail=segment(null,x+.77*b*cos(a),y+.77*b*sin(a),z+.12+h*.82);
     segment(tail,q.x,q.y,z+.15+h,'#ff4811',.013,fade,'#ffef9f',true)
    }
    project(q,z+.15+h,.1+.07*sin(i)**2,slag[i%2],{fragment:true,bodyAlpha:fade});
    if(i%2===0){
     project(q,z+.28+t*.6,.48+t,steam[(frame+i)&7],{jet:true,bodyAlpha:fade*.63});
     project({x:x+.66*b*cos(a),y:y+.66*b*sin(a)},z+.22,.95-.5*t,fireball[max(0,frame-i%3)],{jet:true,bodyAlpha:fade})
    }
   }
   return
  }
  const burst=1-clamp(age/.32);
  const size=bomb?.58+.84*burst:1.22;
  for(let i=0;i<count/2;i++){
   const a=2.4*i,b=r*Math.sqrt(i/(count/2));
   const point={x:x+cos(a)*b,y:y+sin(a)*b};
   if(bomb){
    const bed=embers[fireFrame(time,i)];
    project({x:x+.8*cos(a)*b,y:y+.8*sin(a)*b},z+.05,.32*fade,bed,{jet:true,aspect:compact?3.6:3})
   }
   const h=size*(.87+.16*sin(time*13+i*5)+.12*cos(i*7))*fade*(bomb?1.32-.72*b/r+.22*sin(i+time*8):1);
   project(point,z+h*.42,h,cinder(time,i,holy),{jet:true,aspect:bomb?1.32:.8})
  }
  if(holy){
   const h=rule.height*clamp(age*15)*fade;
   for(let i=0;i<5;i++){
    const a=tau*i/5+age*4;
    project({x:x+.29*cos(a),y:y+.29*sin(a)},z+h*.43,h,cinder(time,i,true),{aspect:.28,pillar:true})
   }
  }
 }
 return {portalPixel,trackArt:{engravings,chevron,columnsPerMeter,half:chargeTrack?.half},tuskLane,groundWarnings,warningPixel,groundAlert,marks,aura,cloak,overlay,windup,shotTrail,drawTrail,projectWave,projectParallax,laserOrigin,projectLaser,projectFire,projectStomp,cinder,slamFlame,
  plasmaFrame,filaments,plasmaBurst}
}
