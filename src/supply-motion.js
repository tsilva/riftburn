import {motionRise,motionRamp} from './power-motion.js';

const duration={health:.48,armor:.46,ammo:.39};
// The reload sheet is indexed by pose, independently of weapon slot.
export const ammoHands=[2,1,4,7,3,6];

// The left pistol is lowered first. The same hand returns to it after stowing.
function supplyPose(gun,side,age,kind,weight){
 const dual=gun===5,blade=gun===6;
 const t=age-(dual?.081:0),p=(a,b,c,d)=>motionRamp(t,a,b,c,d);
 const gain=1.06-.30*weight;
 let x=0,y=0,roll=0,depth=1,hand=0,gx=0,gy=0,tilt=0,size=1,power=0,flash=0;
 if(kind==='health'){
  // The wrist turns the kit inward as the weapon arcs out of the way.
  const open=p(-.008,.144,.17,.351),press=p(.137,.265,.27,.423),release=p(.262,.35,.35,.48);
  x=38*open+6*press-6*release;y=10*open+22*press-8*release;
  roll=.286*open-.129*press+.036*release;depth+=-.075*open-.049*press+.027*release;
  hand=p(0,.134,.185,.338);
  gx=-159+61*open+74*press;gy=94-151*hand+23*press;
  tilt=-.47+.23*open+.68*press;size=1+.14*press;
  flash=p(.135,.227,.232,.365);power=p(.125,.211,.218,.44);
 }else if(kind==='armor'){
  // Raise a guarded forearm, lock down hard, then absorb the rebound.
  const raise=p(0,.115,.156,.232),lock=p(.147,.205,.226,.36),bounce=p(.213,.29,.29,.46);
  x=39*raise+15*lock+7*bounce;y=-5*raise+32*lock-12*bounce;
  roll=.45*raise-.16*lock+.06*bounce;depth+=.04*raise-.11*lock+.037*bounce;
  hand=p(0,.109,.232,.369);
  gx=-154+87*hand+18*lock;gy=82-129*hand+20*lock-7*bounce;
  tilt=-.34+1.00*hand-.26*lock;size=1.24+.09*lock;
  flash=p(.124,.182,.195,.298);power=p(.04,.142,.197,.363);
 }else{
  // Scoop a matching pack and swing it down toward the belt, away from the breech.
  const check=p(0,.116,.14,.245),sling=p(.14,.213,.222,.327),seat=p(.24,.302,.31,.39);
  x=18*check-11*sling+3*seat;y=-13*check+11*sling-4*seat;
  roll=-.208*check+.178*sling-.025*seat;depth+=.032*check-.064*sling+.018*seat;
  hand=p(0,.108,.166,.294);
  gx=-182+85*hand-34*sling;gy=82-140*hand+30*sling;
  tilt=-.74+.68*hand-.42*sling;size=1.01+.045*check;
  flash=p(.063,.126,.138,.26);power=p(.07,.127,.146,.299);
 }
 if(blade){x*=.43;roll*=.6}
 if(dual&&side<0){
  const down=motionRamp(age,0,.087,duration[kind]+.002,duration[kind]+.12);
  x=-52*down;y=157*down;roll=-.34*down;depth=1-.12*down;
  return {x,y,roll,depth,hand:0,power:0}
 }
 if(dual){x+=8*hand;roll*=.8}
 return {x:x*gain,y:y*gain,roll:roll*gain,depth:1+(depth-1)*gain,hand,gx,gy,tilt,size,power,flash,t}
}

// Bake the two small pickup sprites once, independently of the player's tint.
function supplySprite(surface,w,h,sample){
 const g=surface(w,h),pixels=g.getImageData(0,0,w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const c=sample(x-(w>>1),y-(h>>1));
  if(c==null)continue;
  const i=4*(y*w+x);
  pixels.data[i]=c>>16;pixels.data[i+1]=c>>8&255;pixels.data[i+2]=c&255;pixels.data[i+3]=255
 }
 g.putImageData(pixels,0,0);
 return g.canvas
}
function kitPixel(i,j){
 const {abs}=Math;
 const u=abs(i),v=abs(j)
 if(j< -22&&u<=15){
  if(j>-29&&u<10)return
  return j===-32||u===15?0x170e15:j===-31||i===-14?0xd9cdad:0x67636a
 }
 if(u>36||v>23||u+v>56)return
 if(u>=35||v>=22||u+v>=55)return 0x190f16
 if(j>18)return j===19?0x797374:0x42343b
 if(u>=31||j< -19||j>15)return i<=-32||j<=-21?0xfffadc:i>=33?0x554445:0xc9ae87
 if((u===28||u===27)&&v<17)return 0x877363
 if(u>=18&&u<=24&&j<-6)return j<-17?0x383342:j<-13?0xffcf72:j<-10?0xb78349:0x473633
 if((u<=5&&abs(j+2)<=15)||(u<=15&&abs(j+2)<=5)){
  if(j===13||i===15||j===3&&u>5)return 0x8a1323
  return j<-6?0xff4541:0xdd1527
 }
 if(u>=21&&u<=23&&j>9&&j<13)return 0x473634
 if(j===-18||i===-30)return 0xfffee7
 return j>7?0xd3c39f:(i*17+j*57)%31===0?0xdaccaa:0xf2e5c4
}
function platePixel(i,j,seat){
 const {abs,min,max}=Math;
 const u=abs(i),v=j+u*.48
 const d=min(33-u,36-v,j+24+.24*u,32-u-.18*max(0,j))
 if(d<0||j<-30)return
 if(d<2)return 0x0b121e
 if(d<4)return j<0||i<0?0xc2ecfc:0x29648e
 if(d<7)return j<0||i<0?0x488ba6:0x14283a
 if(d<9)return 0x122336
 if(u>19&&abs(j+14)<2)return 0xffd790
 if(abs(v-20)<2||abs(v-12)<2)return seat>.4?0xbbffff:0x5bc5db
 if(abs(v-24)<2||abs(v-16)<2||v<-13)return 0x102e52
 if(v<6){
  if(u<2)return 0xd1ffff
  if(v<-9)return 0xaafaff
  if(v<-4)return 0x23dbef
  return i>0?0x148db4:0x1bc5d2
 }
 return i>0?0x134263:0x18628a
}

function supplyEffects(g,kind,ink,pose,x,y){
 const {t,flash}=pose,{sin,cos,PI}=Math;
 function streak(x,y,u,v,color,width,alpha){
  g.globalAlpha=alpha;g.strokeStyle=color;g.lineWidth=width;
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 function glow(x,y,r,alpha){
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,ink);light.addColorStop(1,ink+'00');
  g.fillStyle=light;g.globalAlpha=alpha;g.fillRect(x-r,y-r,2*r,2*r)
 }
 g.save();g.globalCompositeOperation='lighter';
 if(flash)glow(x,y,53,.36*flash);
 if(kind==='health'){
  for(let i=0;i<9;i++){
   const u=(t-.132-i*13%9*.013)/.29;
   if(u<=0||u>=1)continue;
   const alpha=sin(u*PI),px=-65+(i*79%222-111)*(.55+.55*u);
   const py=-24-u*(60+i*49%84)-alpha*15;
   if(Math.hypot(px,py+152)<22)continue;
   glow(px,py,13,.78*alpha);
   const r=Math.round((4+i%4)*(.6+.4*alpha)),w=Math.floor(r*.37);
   g.globalAlpha=alpha;g.fillStyle='#ffe6d8';
   g.fillRect(px-w,py-r,2*w+1,2*r+1);g.fillRect(px-r,py-w,2*r+1,2*w+1)
  }
 }else if(kind==='armor'){
  const u=(t-.167)/.208;
  if(u>0&&u<1){
   const alpha=sin(PI*u);
   glow(x,y,73,.35*alpha);
   for(let i=0;i<18;i++){
    const a=i*2.4,r=22+(24+i*29%51)*u,px=x+r*cos(a),py=y+r*sin(a)+u*u*29;
    streak(px,py,px+9*cos(a),py+9*sin(a),ink,2,alpha);
    g.fillStyle='#f3ffff';g.fillRect(px,py,2,2)
   }
  }
  const v=(t-.085)/.238;
  if(v>0&&v<1)for(const side of [-1,1]){
   const px=side*(42+119*v),py=-58+49*v;
   streak(px,py,px+side*25,py-14,ink,4,sin(v*PI));
   streak(px,py+10,px+side*25,py-4,'#c0fcff',2,sin(v*PI)*.75)
  }
 }else{
  for(let i=0;i<7;i++){
   const u=(t-.099-i*.012)/.165;
   if(u<=0||u>=1)continue;
   const alpha=sin(PI*u),px=-51-i*12-85*u,py=-79-i*7+114*u*u;
   streak(px,py,px+6,py-9,ink,2,alpha);
   streak(px,py,px+4,py-6,'#ffface',1,alpha)
  }
 }
 g.restore()
}

export function createSupplyMotion(surface){
 let seen,start,kit,plate,litPlate;
 function collect(g,event,pose,paint,reload,ammoColor){
  const {kind,item}=event,{hand,gx,gy,tilt,size,flash,t}=pose;
  const armor=kind==='armor',health=kind==='health';
  const ink=armor?'#57e6ff':health?'#ff595e':ammoColor;
  const image=paint(reload[armor?5:health?0:ammoHands[item]]);
  const w=(armor?118:health?124:127)*size,h=w*image.height/image.width;
  const co=Math.cos(tilt),si=Math.sin(tilt);
  const y=Math.max(gy,3-co*h*.5+Math.min(0,si*w*.38));
  const dx=w*(armor?-.036:.19),dy=h*(armor?.022:-.16);
  const px=gx+dx*co-dy*si,py=y+dx*si+dy*co;
  if(hand>0){
   g.save();g.translate(gx,y);g.rotate(tilt);
   if(armor){
    // Continue the cuff below the frame as the wrist turns sideways.
    g.save();g.translate(0,h*.46);g.transform(1,0,-.54*w/h,1,0,0);
    g.drawImage(image,0,image.height*.962,image.width,3,-w/2,0,w,h);g.restore()
   }
   g.drawImage(image,-w/2,-h/2,w,h);
   if(health){
    kit??=supplySprite(surface,77,65,kitPixel);
    g.save();g.translate(dx,dy);g.rotate(.027);g.drawImage(kit,-38,-32);g.restore();
    // Wrap the actual fingertips and thumb back over the case.
    g.beginPath();g.rect(-w/2,-h/2,w*.82,h*.226);
    g.rect(.10*w,-.045*h,.4*w,.205*h);g.rect(-w/2,-.19*h,.44*w,.69*h);
    g.clip();g.drawImage(image,-w/2,-h/2,w,h)
   }
   g.restore();
   if(armor){
    plate??=supplySprite(surface,71,81,(i,j)=>platePixel(i,j,false));
    litPlate??=supplySprite(surface,71,81,(i,j)=>platePixel(i,j,true));
    const slide=1-motionRise(t,.074,.179);
    g.save();g.translate(px-35*slide,py+26*slide);g.rotate(tilt-.57+.44*slide);
    g.drawImage(flash>.4?litPlate:plate,-35,-40);g.restore()
   }
  }
  supplyEffects(g,kind,ink,pose,px,py)
 }
 return (event,motion,blocked,gun)=>{
  if(event!==seen){
   seen=event;
   start=event&&motion?motion.now-event.elapsed:null
  }
  if(start==null)return null;
  if(!motion||blocked||event.gun!==gun||motion.now-start>=duration[event.kind]+(gun===5?.12:0)){
   start=null;return null
  }
  const age=motion.now-start;
  return (g,x,bottom,scale,weight,draw,paint,reload,ammoColor)=>{
   const right=supplyPose(gun,1,age,event.kind,weight);
   g.save();g.translate(x,bottom-3*scale);g.scale(scale,scale);
   if(right.power){
    const color=event.kind==='health'?'#ff595e':event.kind==='armor'?'#57e6ff':ammoColor;
    const edge=g.createLinearGradient(0,-198,0,0);
    edge.addColorStop(0,color+'00');edge.addColorStop(1,color+'44');
    g.save();g.globalAlpha=right.power;g.globalCompositeOperation='lighter';
    g.fillStyle=edge;g.fillRect(-320,-198,640,198);g.restore()
   }
   const left=gun===5?draw(g,-1,supplyPose(gun,-1,age,event.kind,weight),true):null;
   const tip=draw(g,1,right,true),live=left?.live?left:tip;
   collect(g,event,right,paint,reload,ammoColor);
   g.restore();
   return {x:x+live.x*scale,y:bottom+(live.y-3)*scale}
  }
 }
}
