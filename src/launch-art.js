// Floor plates and floating markers share a 1.5 second cycle. Prepare the
// artwork once so the floor ray only has to look up a texel during play.
export function launchArt(sheet,surface,lifts){
 const size=128,turn=2*Math.PI;
 if(sheet.width!==size*2||sheet.height!==size*2)throw Error('Invalid jump plate sheet');
 const art=surface(sheet.width,sheet.height);
 art.drawImage(sheet,0,0);
 const atlas=new Uint32Array(art.getImageData(0,0,sheet.width,sheet.height).data.buffer);
 const pulse=Array.from({length:12},(_,i)=>Math.pow(.5+.5*Math.cos(turn*i/12),4));
 function plate(index,rotation=0){
  const ramp=index===3,frames=Array.from({length:12},()=>new Uint32Array(size*size));
  const origin=(index&1)*size+(index>>1)*size*sheet.width;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const pixel=atlas[origin+y*sheet.width+x],r=pixel&255,g=pixel>>8&255,b=pixel>>16&255;
   const u=x-63.5,v=y-63.5;
   // Sweep the gold chevrons from the approach edge to the takeoff edge.
   // On a lift, follow the curved spokes without moving the metal housing.
   let phase=-1;
   if(ramp){
    if(r>172&&g>66&&b<145&&y>5&&y<120)
     phase=Math.round((127-y+(Math.abs(u)<43 ? .63*Math.abs(u) : 0))*12/100)%12
   }else{
    const radius=Math.hypot(u,v);
    if(radius<49)phase=Math.round(24+Math.atan2(v,u)*24/turn-radius*.13)%12
   }
   let tx=x,ty=y;
   for(let j=0;j<rotation;j++){const old=tx;tx=size-1-ty;ty=old}
   const at=tx+ty*size;
   for(let k=0;k<12;k++){
    if(phase<0){frames[k][at]=pixel;continue}
    const light=pulse[(k+12-phase)%12],gain=.72+.58*light;
    const red=Math.min(255,r*gain+light*(ramp?48:32));
    const green=Math.min(255,g*gain+light*(ramp?78:35));
    const blue=Math.min(255,b*gain+light*(ramp?166:58));
    frames[k][at]=0xff000000|(blue<<16)|(green<<8)|red
   }
  }
  return frames
 }
 function field(color,tier,frame){
  const g=surface(96,160),t=frame/24;
  function glow(x,y,r,alpha){
   const halo=g.createRadialGradient(x,y,0,x,y,r);
   halo.addColorStop(0,color);halo.addColorStop(1,color+'00');
   g.globalAlpha=alpha;g.fillStyle=halo;g.fillRect(x-r,y-r,2*r,2*r)
  }
  function arc(x,y,r,a,b,width,ink,alpha){
   g.beginPath();g.ellipse(x,y,r,r*.18,0,a,b);
   g.lineWidth=width;g.strokeStyle=ink;g.globalAlpha=alpha;g.stroke()
  }
  const beam=g.createLinearGradient(0,0,0,160);
  beam.addColorStop(0,color+'00');beam.addColorStop(.7,color+'29');beam.addColorStop(1,color+'46');
  g.fillStyle=beam;g.fillRect(18,0,60,160);
  glow(48,154,36,.28);
  for(let j=0;j<3;j++){
   const p=(j/3+t)%1,y=153-144*p,r=30+9*Math.sin(p*Math.PI);
   const alpha=(1-p)*Math.min(1,p*16);
   arc(48,y,r,0,turn,4,color,alpha*.55);
   arc(48,y,r,0,turn,1.5,'#efffff',alpha);
   for(let i=0;i<3;i++){
    const a=turn*(t+i/3);
    arc(48,y,r+4,a,a+.9,2,color,alpha)
   }
  }
  for(let j=0;j<36;j++){
   const p=(t*(1+j%2)+j*.618)%1,angle=j*2.4+p*1.6;
   const x=Math.round(48+Math.cos(angle)*(19+j%20)),y=Math.round(156-153*p);
   const alpha=Math.sin(p*Math.PI);
   g.globalAlpha=alpha*.6;g.fillStyle=color;g.fillRect(x,y,2,4+j%11);
   g.globalAlpha=alpha;g.fillStyle='#edffff';g.fillRect(x,y,2,3);
   if(j%6===0){g.fillRect(x-2,y+1,6,1);glow(x,y,7,alpha*.8)}
  }
  // Draw each chevron with a dark keyline and a lit ridge so the count
  // stays readable against both the ice and the foundry.
  for(let j=0;j<tier;j++){
   const p=t-j*.1,y=Math.round(99-24*j-5*Math.sin(turn*p));
   const flash=.5+.5*Math.cos(turn*p);
   glow(48,y,37,.55);g.globalAlpha=1;
   function chevron(w,top,thickness,ink){
    const edge=top+w*.49;
    g.beginPath();g.moveTo(48-w,edge);g.lineTo(48,top);g.lineTo(48+w,edge);
    g.lineTo(48+w,edge+thickness);g.lineTo(48,top+thickness);g.lineTo(48-w,edge+thickness);
    g.closePath();g.fillStyle=ink;g.fill()
   }
   chevron(36,y-4,21,'#100d1c');
   chevron(34,y-2,16,'#be7733');
   chevron(33,y-1,12,'#fff0aa');
   chevron(30,y-1,15,'#161325');
   chevron(28,y+1,10,color);
   chevron(28,y+1,1+flash*2,'#f5ffff');
   chevron(28,y+9,3,'#17101c80');
   g.save();g.translate(48,y+6);g.rotate(turn/8);
   g.fillStyle='#110e1c';g.fillRect(-6,-6,12,12);
   g.fillStyle='#e99c44';g.fillRect(-5,-5,10,10);
   g.fillStyle=color;g.fillRect(-3,-3,6,6);
   g.fillStyle='#fffee6';g.fillRect(-3,-3,3,3);g.restore()
  }
  return g.canvas
 }
 // The artwork points north. The renderer indexes ramps east, south, west, north.
 const plates=[1,2,3,0].map(rotation=>plate(3,rotation));
 const fieldArt=lifts.map((lift,tier)=>lift&&({
  pixels:plate(tier-1),frames:Array.from({length:24},(_,i)=>field(lift.color,tier,i))
 }));
 return {plates,fieldArt}
}
