import {motionRise,motionRamp} from './power-motion.js';

// Face and throat anchors on the frontal hurt frame of each map's atlas.
// The gunships use the center of the hull. Hunters use a chest offset.
const faces=[
 [[79,67],[78,32],[72,44],[75,72],[78,26]],
 [[79,75],[75,43],[71,35],[67,50],[78,32]],
 [[82,60],[84,49],[89,43],[78,55],[82,44]]
];

// Camera space is 310 units high. All the action shares one impact point,
// so the grip follows the monster while it rises, twists or hits the floor.
export function drawExecution(g,art,paint,tier,w,h,age,landed,shake,glow){
 const rise=(a,b)=>motionRise(age,a,b);
 const rush=motionRamp(age,0,.05,.14,.23),grab=rise(.09,.225);
 const pull=rise(.19,.29),strike=rise(.275,.38),release=rise(.44,.595);
 const recoil=rise(.44,.56),burst=landed?1-rise(.44,.6):0;
 const swarm=tier===1,charger=tier===2,cut=tier===3,flying=tier===4,armor=tier===5;
 // Pull the swarm monster into a right cross. Hold contact for 60 ms,
 // then carry the whole body back along the punch instead of warping it.
 const knock=swarm&&landed?1-(1-recoil)**2:0;
 const [cx,cy]=faces[art.id][tier-1];
 const jawOffset=swarm?[18,26,6][art.id]:0;
 const hitY=flying?-58-30*pull+188*strike:armor?10:cut?-24:-32;
 const pitch=flying?-.22*pull+.44*strike:charger?.09*pull-.25*strike:cut?-.14*pull:0;
 const size=(swarm?4.6:flying?2.45:3.85)*(1+.19*pull)*(.68+.32*grab)*(1-.55*knock);
 const width=w*310/h;
 const tile=art.enemy({x:0,y:0,angle:0,hurt:1},{x:1,y:0},tier);
 g.save();g.translate(w/2,h/2);g.scale(h/310,h/310);
 g.imageSmoothingEnabled=false;
 const shade=motionRamp(age,.025,.18,.43,.59);
 g.fillStyle='rgba(12,4,14,'+(.66*shade)+')';
 g.fillRect(-width/2,-155,width,310);
 if(rush&&shake){
  g.save();g.globalAlpha=rush;
  for(let i=0;i<38;i++){
   const a=i*2.4,r=.15+((i*.317+age*3)%.45),x=Math.cos(a)*width,y=Math.sin(a)*310;
   g.strokeStyle=i%3?'#ffa1368c':'#fff4c9d9';g.lineWidth=i%4+1;
   g.beginPath();g.moveTo(x*r,y*r);g.lineTo(x*(r+.18),y*(r+.18));g.stroke()
  }
  g.restore()
 }
 // The world sprite hands off to the close-up as the dash reaches it.
 if(age>=.16&&age<.57){
  const drawPart=(y,height)=>g.drawImage(tile.sheet,tile.x,tile.y+y,160,height,-cx,y-cy,160,height);
  g.save();g.translate(-125*knock,hitY+(armor?-78:0)+(charger?-44*strike:0)-47*knock);
  g.rotate(pitch-.87*knock);g.scale(size,size);
  g.globalAlpha=1-recoil;
  if(cut&&landed){
   // The shoulder stays pinned while the severed head tumbles away.
   drawPart(cy+8,120-cy);
   g.translate(-13-44*recoil,-10-28*recoil);g.rotate(-.35-recoil*1.6);drawPart(0,cy+8)
  }else drawPart(0,128);
  g.restore()
 }
 // Extend the edge of the arm below the view so high grabs stay attached.
 function arm(image,x,y,width,angle,mirror=false,gauntlet=false){
  const height=width*image.height/image.width;
  g.save();g.translate(x,y);if(mirror)g.scale(-1,1);
  g.rotate(angle);
  const left=-width*.63,top=-height*.26;
  // The last four rows of most atlas cells are transparent padding.
  const wrist=top+height-6;
  g.save();g.translate(left,wrist);g.transform(1,0,gauntlet?-.43:.28,1,0,0);
  g.drawImage(image,0,image.height-10,image.width,5,0,0,width,245);g.restore();
  g.drawImage(image,left,top,width,height);g.restore()
 }
 function grip(side,x,y,closed){
  arm(paint(art.reload[closed?5:0]),side*(x+(1-grab)*125+release*138),
   y+(1-grab)*235+release*240,closed?178:187,.22+.18*pull,side>0,true)
 }
 if(age>.08&&release<1){
  const gripX=swarm?92-24*pull:charger?48:flying?97:cut?89:78;
  const gripY=hitY+(charger?-19-38*strike:cut?52:flying?0:armor?-36:65);
  grip(-1,gripX,gripY,age>.207&&age<.48);
  if(swarm){
   const wind=rise(.16,.27),punch=rise(.285,.38);
   const x=126+63*wind-186*punch-49*knock+175*release;
   const y=hitY+85+48*wind-(128+jawOffset)*punch+(1-grab)*235+246*release;
   arm(paint(art.reload[5]),x,y,193+48*wind-41*punch,.15+.58*punch,true,true)
  }else if(flying)grip(1,gripX,gripY,age>.216&&age<.48);
  else if(armor&&age<.29){
   const punch=motionRamp(age,.145,.243,.252,.29);
   arm(paint(art.reload[5]),142-129*punch,224-214*punch,193,.47,true,true)
  }else{
   // Brace the charger under the jaw, sweep across the skirmisher's
   // neck, or plunge through the gap left by the armor punch.
   const swing=motionRise(age,armor?.293:.25,.38);
   const x=charger?102-81*swing:cut?240-296*swing:128-99*swing;
   const y=charger?184-226*swing:cut?-76+73*swing:188-165*swing;
   const angle=charger?.3*swing:cut?.84-.83*swing:1.04-.64*swing;
   arm(paint(art.cuts[cut?2:0]),x+108*release,y+265*release+(1-grab)*330,cut?269:188,angle)
  }
 }
 if(armor&&age>=.24&&age<.52){
  // Break the actual breastplate into rotating shards, exposing a hot core.
  const crack=rise(.24,.38);
  g.save();g.globalAlpha=1-rise(.4,.52);
  glow(0,hitY,78,'#ff6300ed');
  for(const side of [-1,1])for(let i=0;i<3;i++){
   const x=side*(15+crack*(112+i*46)),y=hitY+24*(i-1)+crack*(i-1)*90;
   g.save();g.translate(x,y);g.rotate(side*(i+1)*crack);g.scale(side,1);
   g.beginPath();g.moveTo(-17,-18);g.lineTo(22,-12);g.lineTo(28,10);
   g.lineTo(-8,21);g.lineTo(-22,5);g.closePath();
   g.fillStyle='#ffae48';g.fill();g.clip();
   g.drawImage(tile.sheet,tile.x+cx-5+side*7,tile.y+cy+9+i*6,12,10,-19,-16,48,40);
   g.restore()
  }
  g.restore()
 }
 if(burst){
  const y=hitY+(cut?28:0)-jawOffset;
  glow(0,y,114*burst,'#ff5410ca');
  g.save();g.translate(0,y);g.globalAlpha=burst;
  if(swarm){
   g.rotate(.32);g.strokeStyle='#ffdc84';g.lineWidth=5*burst;
   g.beginPath();g.ellipse(-9,0,39+104*knock,51+89*knock,0,0,Math.PI*2);g.stroke()
  }
  if(cut||charger||armor){
   g.rotate(cut?.39:charger?-1.35:-.78);
   g.fillStyle='#fff9cd';g.beginPath();g.moveTo(-210,0);g.lineTo(0,-6);
   g.lineTo(190,0);g.lineTo(0,6);g.fill()
  }
  if(flying){
   g.strokeStyle='#ffcb68';g.lineWidth=7*burst;
   g.beginPath();g.ellipse(0,12,116+220*recoil,23+46*recoil,0,0,Math.PI*2);g.stroke()
  }
  for(let i=0;i<44;i++){
   const a=2.4*i,r=(28+((i*37)%109))*(1+1.6*recoil);
   g.fillStyle=i%4===0?'#fff5b4':i%3?'#d72413':'#ff922f';
   g.fillRect(Math.cos(a)*r,Math.sin(a)*r-(flying?64:0)+70*recoil*recoil,3+i%6,3+i%8)
  }
  g.restore()
 }
 g.restore()
}
