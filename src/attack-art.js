// Paint each wing once, then carry a glint across the crystal facets.
function mantaWing(surface,side){
 const g=surface(48,64);
 if(side<0){g.translate(48,0);g.scale(-1,1)}
 function facet(fill,...coords){
  g.fillStyle=fill;g.beginPath();
  g.moveTo(coords[0],coords[1]);
  for(let j=2;j<coords.length;j+=2)g.lineTo(coords[j],coords[j+1]);
  g.closePath();g.fill()
 }
 const edge='#ceffff',blue='#429eff',night='#201158',sky='#44ebff',violet='#8453ff';
 g.shadowColor='#228aff';g.shadowBlur=5;
 facet(edge,3,2,27,13,39,26,43,37,41,49,32,62,33,45,24,34,16,30,19,24);
 g.shadowBlur=0;
 facet(blue,5,4,27,15,38,28,41,37,40,47,33,59,35,43,26,33,18,30,21,24);
 facet(night,6,5,31,24,35,36,33,41,26,34,17,30,20,24);
 facet(violet,6,5,31,24,21,24);
 facet('#5624be',6,5,21,24,17,29);
 facet(sky,5,4,26,15,32,24);
 facet('#e8faff',7,5,31,24,24,20);
 facet('#0063ce',26,15,38,28,32,24);
 facet(sky,38,28,41,37,31,24);
 facet('#9dfaff',41,37,40,47,36,35,31,24);
 facet('#0baaff',40,47,33,59,36,39);
 facet('#4619b0',31,24,36,35,34,52,31,39,17,30);
 facet(violet,17,30,30,31,35,43);
 facet(blue,19,29,30,31,31,24);
 facet(edge,19,29,31,24,22,25);
 facet('#f684ff',23,28,29,26,31,32);
 facet('#fffaff',25,28,29,27,30,30);
 facet('#80faff',8,26,15,31,20,39,13,35);
 facet('#5944ef',8,26,20,39,13,35);
 facet('#b8fcff',23,42,29,48,29,55);
 facet('#5449d6',23,42,29,55,25,51);
 return Array.from({length:8},(_,i)=>{
  const frame=surface(48,64),t=i*Math.PI/4;
  frame.drawImage(g.canvas,0,0);
  const x=Math.floor(27+13*Math.cos(t)),y=Math.floor(27+12*Math.cos(t)+3*Math.sin(t));
  if(side<0){frame.translate(48,0);frame.scale(-1,1)}
  frame.fillStyle='#fff';
  frame.fillRect(x-3,y,7,1);frame.fillRect(x,y-4,1,9);
  return frame.canvas
 })
}

// Vesper's wing markings rise from the ground on the same clock as the ice spires.
function vesperThorn(surface,side,i){
 const g=surface(42,64),h=[13,35,54,64,59,41,22,9][i];
 g.translate(21,0);g.scale(side<0?-.92:.92,1);g.translate(-21,64-h);
 if(side===0)g.transform(.86,0,.19,1,-7,0);
 function petal(colors,draw){
  const grad=g.createLinearGradient(10,0,30,6);
  colors.forEach((v,k)=>grad.addColorStop(k/(colors.length-1),v));
  g.fillStyle=grad;g.strokeStyle='#410e28';g.lineWidth=1.3;
  g.beginPath();draw();g.closePath();g.stroke();g.fill()
 }
 const red=['#771331','#ff344e','#a01334','#570e25','#d52440'],cream=['#fff5cf','#feceb2','#af5657','#ffebb9'];
 petal(cream,()=>{
  g.moveTo(8,64);
  g.quadraticCurveTo(19,52,13,40);g.lineTo(5,32);g.lineTo(14,35);
  g.quadraticCurveTo(20,18,35,1);
  g.quadraticCurveTo(26,20,29,32);g.lineTo(37,24);
  g.quadraticCurveTo(35,40,27,47);g.lineTo(33,64)
 });
 petal(red,()=>{
  g.moveTo(10,64);
  g.quadraticCurveTo(23,47,15,37);
  g.quadraticCurveTo(18,24,31,9);
  g.quadraticCurveTo(22,28,27,35);g.lineTo(34,30);
  g.quadraticCurveTo(31,42,23,48);g.lineTo(31,64)
 });
 petal(cream,()=>{
  g.moveTo(14,64);
  g.quadraticCurveTo(5,59,3,43);
  g.quadraticCurveTo(10,52,19,51);
  g.quadraticCurveTo(26,58,26,64)
 });
 petal(red,()=>{
  g.moveTo(16,64);
  g.quadraticCurveTo(8,59,6,49);
  g.quadraticCurveTo(13,55,18,54);g.lineTo(24,64)
 });
 petal(red,()=>{
  g.moveTo(18,64);
  g.quadraticCurveTo(26,51,39,44);
  g.quadraticCurveTo(34,60,29,64)
 });
 for(const [x,y,rx,ry,c] of [
  [21,38,6,9,'#530c27'],[21,38,4.7,6.6,'#edc857'],[21,38,3.8,5.6,'#839517'],
  [21,37,2.4,4.2,'#d7fc32'],[20,35,1.3,1.8,'#ffffcb'],[22,24,1.2,2,'#ffffd4'],[15,58,1.5,2,'#ffb285']
 ]){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,.2,0,Math.PI*2);g.fill()
 }
 for(let j=0;j<6;j++){
  const y=58-((j*17+i*7)%46);
  g.fillStyle=j%2?'#ffe9b9':'#ff4453';g.fillRect(j%2?34+j:5+j,y,2,3)
 }
 return g.canvas
}

// Bake at native sprite resolution. Every highlight and chip is fixed to a
// texel, so zooming in cannot smooth the edge or change the grain.
export function attackArt(surface){
 const {abs,atan2,cos,floor,hypot,max,min,sin}=Math;
 const ice=['#110f36','#23175e','#3b238f','#4140c1','#266ce3','#249eff','#4fe6ff','#a2faff','#f4ffff'];
 const heat=['#731327','#a62118','#db3313','#ff5910','#ff8e14','#ffb622','#ffdf5b','#fff49d','#fffdeb'];
 const metal=['#140d18','#2e1920','#532926','#87412a','#ab6032','#de944d','#faca80','#fff4ba'];
 const shade=(colors,i)=>colors[max(0,min(colors.length-1,floor(i)))];
 function sprite(w,h,pixel){
  const g=surface(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const grain=((x*43+y*71+x*y*13)%31)/31-.5;
   const color=pixel(x-(w-1)/2,y-(h-1)/2,grain);
   if(color){g.fillStyle=color;g.fillRect(x,y,1,1)}
  }
  return g.canvas
 }

 // A long split face, a reflected ridge and short fractures on the dark
 // side. Tilt the outer spires away from the center of each rupture.
 function shard(lean){
  return sprite(36,64,(x,y,grain)=>{
   const t=(y+30)/60;
   if(t<0||t>1)return;
   const u=x-lean*(1-t)+sin(11*t)*.65;
   const w=min(17*t,56*(1-t))+sin(19*t)*.6;
   const edge=w-abs(u);
   if(edge<0)return;
   const ridge=u+w*(.23+.19*sin(6*t)),cut=y+u*.88;
   if(edge<1)return ice[u<0?7:5];
   if(abs(ridge)<.8||abs(cut-13)<.65)return ice[8];
   const vein=sin(cut*.47+sin(u*.9)*.6);
   const facet=ridge<0?6-edge*.38:cut>13?4:1+3*ridge/w;
   const shine=vein>.88?2:0;
   return shade(ice,facet+shine+1.6*grain+1.6*cos(9*t+u*.17))
  })
 }
 // Expose the tip first, then chip away at the ridge as the ice breaks.
 const spires=[-11,2,10].map(lean=>{
  const base=shard(lean);
  return [12,34,53,64,58,39,19,6].map((h,i)=>{
   if(i===3)return base;
   const g=surface(36,64);
   g.drawImage(base,0,0,36,h,0,64-h,36,h);
   for(let j=0;j<7;j++){
    const x=2+j*5,y=63-((j*11+i*7)%(i>3?54:15));
    g.fillStyle=ice[5+j%4];g.fillRect(x,y,2,3);
    if(i>3)g.fillRect(x-1,y+1,4,1)
   }
   return g.canvas
  })
 });
 // The Widow keeps her hooked projectiles separate from Manta's crystals.
 const crescent=[1,-1].map(side=>sprite(48,64,(x,y,grain)=>{
  const t=abs(y)/31;
  if(t>1)return;
  const edge=21-41*t*t-side*x;
  const width=23*(1-t*t)-4*abs(sin(t*11));
  if(edge<0||edge>width)return;
  if(edge<1.6)return ice[8];
  if(edge<3.6)return ice[6];
  if(width-edge<1.3)return ice[2];
  const facet=abs(y)-edge*.7;
  if(abs(facet)<.8||abs(facet-12)<.6)return ice[7];
  return shade(ice,3+1.4*grain+2*cos(facet*.25)+1.4*sin(edge*.58)-edge*.04)
 }));

 // The crest lights one facet at a time. Chips split from the trailing
 // edge and disappear before the next wave reaches the tip.
 function loop(draw){
  return Array.from({length:8},(_,i)=>draw(i))
 }
 function frost(base,side){
  const w=base.width;
  return loop(i=>{
   const g=surface(w,64),y=55-i*7;
   g.drawImage(base,0,0);
   g.globalCompositeOperation='source-atop';
   g.fillStyle='#54edff77';g.fillRect(0,y-3,w,8);
   g.fillStyle='#ffffff';g.fillRect(0,y,w,2);
   g.globalCompositeOperation='source-over';
   for(let j=0;j<4;j++){
    const t=(i+3*j)&7;
    const x=side?24-side*(2+t*2):18+(j%2?1:-1)*(6+t);
    const v=side?32+(j%2?1:-1)*(5+t*2):48-j*9+t*2;
    g.fillStyle=t<5?ice[6]:ice[4];
    g.fillRect(x-1,v-1,3,3);
    if(t<5){
     g.fillStyle=ice[8];g.fillRect(x,v-3,1,6);g.fillRect(x-2,v,5,1)
    }
   }
   return g.canvas
  })
 }
 // The Widow's hooked canes push through the seed coat. Stagger the
 // ivory barbs and the leaves on opposite sides of the stem.
 const bark=['#230b23','#540d30','#911333','#d31b37','#ff4146','#ff8870','#ffddaa','#fff7cc'];
 const briars=[-1,0,1].map(side=>loop(i=>sprite(44,64,(x,y,grain)=>{
  const h=[12,33,53,64,59,42,23,9][i],v=y+h-31.5;
  if(v<0)return;
  const t=v/64,bend=side*14*(1-t)*(1-t)-4*sin(t*7+side);
  const u=x-bend,w=min(18*t,5+4*t);
  for(const sign of [-1,1]){
   const barb=v-(sign<0?21:34),tip=sign*u;
   if(tip>2&&tip<14&&abs(barb-6+.74*tip)<(14-tip)*.52)
    return shade(bark,barb-6+.74*tip<0?7:4+grain*3);
   const leaf=sign*x-(63-v)*.68;
   if(v>40&&abs(leaf)<(v-40)*.47)return abs(leaf)<1?'#e1ff69':leaf>0?'#971438':'#ff414b'
  }
  if(abs(u)>w)return;
  if(abs(u)>w-1)return bark[0];
  const eye=hypot(u/4,(v-42)/7);
  if(eye<1)return eye<.36?bark[7]:eye<.74?'#cefa46':bark[1];
  return shade(bark,(v<14?7:4)+grain*2-2*sin(u*.53+v*.17)-abs(u)*.21)
 })));
 // A sheet of sunfire. Neighboring tongues overlap at the roots and
 // break apart into blue fringe, gold filaments and incandescent flecks.
 const corona=loop(i=>sprite(40,64,(x,y,grain)=>{
  const t=i*Math.PI/4,h=(31-y)/63,u=x/20;
  const drift=u+.14*h*sin(10*h-t)+.05*sin(18*h+3*u+t);
  const ray=sin(22*drift+3*h+t)*.12+cos(10*drift-5*h-t)*.16;
  const light=1-1.33*h-abs(drift)*.9+ray+.1*grain-14*max(0,.15-h+u*u*.16);
  if(light<-.18)return;
  if(light<-.09)return light>-.13&&grain>.39?'#fffbd1':'#2479ff36';
  if(light<0)return '#38d9ff99';
  return shade(heat,3+light*10)
 }));
 // A new flare breaks through between each pair of long cardinal rays.
 const raysA=[11,10,7,6,9,10,8,7],raysB=[3,6,10,8,5,4,3,2];
 const sun=loop(i=>sprite(48,48,(x,y,grain)=>{
  const r=hypot(x,y),a=atan2(y,x);
  const sector=floor(a*4/Math.PI+8.5)&7,t=(i+sector*3)&7;
  const rays=max(0,cos(4*a))**14*raysA[t]+
   max(0,-cos(4*a))**9*raysB[t];
  const rim=12+sin(a*16)*1.3+rays+grain*2-r;
  if(rim<0){
   if(abs(r-15-t)<1.4&&cos(8*a)>.64)return heat[7-(t>>1)];
   return r<19?'#ff8b0033':null
  }
  if(r<6||min(abs(x),abs(y))<1&&r<16)return heat[8];
  return shade(heat,3+rim*.45+cos(r*1.3+a*2-i*1.57)+grain*3)
 }));

 // Eleven exposures over 440 ms. A hard flash splits into rising lobes.
 // Dark pockets open between them, leaving only ash and escaping embers.
 const soot=['#5942573a','#62485663','#75485098','#8d403dbb','#a53120dd'];
 const fireball=Array.from({length:11},(_,i)=>{
  const size=[9,16,22,22,20,16,13,9,5,0,0][i];
  const lobes=Array.from({length:9},(_,j)=>{
   const a=j*2.4,r=(5+j%3*3)*min(1,i*.4)+i*.96;
   return [cos(a)*r,sin(a)*r-i*.63,[1,5,8,11,12,12,11,10,8,6,3][i]+2*cos(j*7)]
  });
  const g=surface(64,64);
  for(let y=-32;y<32;y++)for(let x=-32;x<32;x++){
   const grain=((x*43+y*71+x*y*13)&31)/10;
   let d=size-hypot(x,y+i);
   for(const [u,v,r] of lobes){
    const dx=u-x,dy=v-y;
    if(abs(dx)<r+3&&abs(dy)<r+3)d=max(d,r-hypot(dx,dy))
   }
   d+=grain-2+sin(x*.65+y*.51+i)*1.4;
   if(d<0)continue;
   const hot=d+2*cos(x*.34-y*.65+i)+6-i*2;
   g.fillStyle=hot>0?shade(heat,hot*.7):shade(soot,5+hot*.34-i*.13);
   g.fillRect(x+32,y+32,1,1)
  }
  for(let j=0;j<23;j++){
   const a=j*2.4,r=3+j%7+i*(1.9+(j%5)*.49);
   const x=32+Math.round(r*cos(a)),y=32+Math.round(r*sin(a))-i;
   if(i>6&&j%4<i-6)continue;
   g.fillStyle=heat[i>7?3:5];g.fillRect(x-1,y-1,3,3);
   g.fillStyle=heat[i>7?6:8];g.fillRect(x,y,1,2)
  }
  return g.canvas
 });
 // The nozzle is seen from every direction, including on fragments
 // of a rocket burst. Roll bright knots around an open, torn flame.
 const nozzle=loop(i=>sprite(48,48,(x,y,grain)=>{
  const t=i*Math.PI/4,r=hypot(x,y),a=atan2(y,x);
  const twist=3*a-r*.41+t*2+sin(5*a+t)*.7;
  const tongue=sin(twist)+.52*cos(7*a+r*.24-t)+.3*sin(13*a+t*3);
  const edge=13+4*tongue+grain*3-r;
  if(edge<0){
   if(r<22&&grain>.42&&sin(a*19+t-r*.45)>.76)return heat[6];
   return edge>-3?'#ec350237':null
  }
  const knot=cos(r*.82+sin(twist)*2-t*3);
  return shade(heat,1+edge*.53+knot*1.35+grain*2.7+max(0,7-r))
 }));
 // Twin tongues of cold fire break into thin blue filaments.
 const torch=loop(i=>sprite(48,48,(x,y,grain)=>{
  const t=i*Math.PI/4,h=(y+22)/44;
  const u=x+sin(y*.23+t)*3*(1-h),v=abs(u);
  const curl=sin(y*.42+t*2+u*.16)*3;
  const ridge=abs(v-(1-h)*(7+curl)+sin(t+y*.4));
  const edge=11-abs(y-4)*.43-ridge*.96+grain*3;
  const vein=sin(v*1.15+y*.27+curl*.7+t);
  if(edge<0)return edge>-3&&vein>.5?'#268aff66':null;
  return shade(ice,1+edge*.67+vein+grain*2+(ridge<1.4?2:0))
 }));
 // Light the tops of overlapping vapor curls. The wisps rise at
 // different rates and dissolve before their cycle wraps.
 const vapor=['#41507132','#596b8958','#7588a679','#91a6bd92','#b2c7d9a8','#d4e4efbe','#eefaffcb'];
 const steam=loop(i=>{
  const t=i*Math.PI/4;
  const puffs=Array.from({length:8},(_,j)=>{
   const a=j*2.4+t,r=4+j%4*2;
   return [cos(a)*r,sin(a)*r-2*sin(t+j),6+2*cos(j+t)+j%3]
  });
  return sprite(48,48,(x,y,grain)=>{
   const u=x+sin(y*.42+t)*1.4,v=y+cos(x*.55-t)*.9;
   let depth=-30,light=0;
   for(const [cx,cy,r] of puffs){
    const dx=u-cx,dy=v-cy,d=r-hypot(dx,dy);
    if(d>depth){depth=d;light=(-dy-dx*.4)/r}
   }
   depth+=grain*1.9+sin(x*.6+y*.71+t*3);
   if(depth< -2)return;
   return shade(vapor,min(depth+2.3,2.6+light*3.2+grain*1.8+.65*sin(v*.52+t*2)))
  })
 });
 // The end-on views carry the side sprite's bronze fins, riveted collar,
 // scorched steel and the cracks in the tip of the warhead.
 function rocketEnd(motor,i){
  return sprite(64,64,(x,y,grain)=>{
   const r=hypot(x,y),a=atan2(y,x),edge=min(abs(x),abs(y));
   const light=cos(a+2.25),stud=cos(a*8);
   if(r>23){
    if(edge>4-(r-23)*.3||r>30)return;
    return shade(metal,6-edge*2+grain)
   }
   if(r>21.8||r>17&&r<18)return metal[0];
   if(r>=18){
    if(stud>.9&&abs(r-20)<1.4)return r<20?metal[1]:metal[6];
    return shade(metal,4+light*2+grain*2+(r>20?-1:1))
   }
   if(motor){
    if(r>13)return shade(metal,1+stud+grain+light);
    return shade(heat,12-r*.85+stud*.65+grain+2*sin(r*.57-i*Math.PI/4+a*3))
   }
   const crack=cos(a*8+sin(r*1.7)*.4+grain);
   if(r<5||crack>.86&&r<15)return shade(heat,9-r*.37+1.6*cos(i*.785+r*.5));
   return shade(metal,1+light+crack+grain*2+r*.05)
  })
 }
 const rocketNose=loop(i=>rocketEnd(false,i)),rocketMotor=loop(i=>rocketEnd(true,i));
 const reach=[17,22,18,14,16,19,23,20];
 const prism=loop(i=>sprite(48,48,(x,y,grain)=>{
  const u=abs(x),v=abs(y),r=hypot(x,y);
  if(u+v<8||min(u,v)<1&&r<14)return '#ffffff';
  if(u+v*5<reach[i]||v+u*5<reach[(i+3)&7])return '#da97ff';
  if(abs(r-9-i*2)<1&&abs(u-v)<4)return '#b396ff';
  return r+grain<14?'#992aff99':r<21?'#8424ff40':null
 }));
 // Four sight marks close over the rifle lens. Hold the last cel at lock.
 const parallaxSight=loop(i=>sprite(48,48,(x,y)=>{
  const r=hypot(x,y),u=max(abs(x),abs(y)),v=min(abs(x),abs(y));
  const mark=20-i,core=2+i*.45;
  if(r<core)return '#efffff';
  if(r<core+2||abs(u-mark)<1.5&&v<3)return '#4efbff';
  if(abs(u-mark)<2.5&&v<4)return '#06223c';
  if(i===7&&v<1&&u<20)return '#bfffff';
  return r<10?'#00cbff99':r<16?'#087aff44':null
 }));
 // The axis follows the shot. Use fixed exposures for the body, with
 // the end cap hiding more of the cylinder as it turns towards us.
 function drawRocket(g,img,x,y,s,view,threat,trace,frame){
  const {angle,length,end,exposure}=view;
  g.translate(x,y);
  const nose=end===rocketNose;
  if(exposure){
   g.rotate(angle);
   const w=s*length,full=s*img.width/img.height;
   g.save();g.beginPath();g.rect(-w/2,-s/2,w,s);g.clip();
   const center=(nose?1:-1)*(full-w)/2;
   if(threat)trace(g,img,center,0,full,s,'#ff6745');
   g.drawImage(img,center-full/2,-s/2,full,s);
   g.restore();
   if(nose||exposure===4){
    const flame=s*.65;
    g.drawImage(nozzle[frame],-w/2-flame*.57,-flame/2,flame,flame)
   }
  }
  if(exposure<4){
   const cap=end[frame],offset=(nose?1:-1)*(length-1)*s*.5;
   if(threat)trace(g,cap,offset,0,s,s,'#ff6745');
   g.drawImage(cap,offset-s/2,-s/2,s,s)
  }
 }
 return {iceShard:frost(shard(4),0),spires,briars,corona,
  mantaBlades:[1,-1].map(side=>mantaWing(surface,side)),
  thorns:[-1,0,1].map(side=>loop(i=>vesperThorn(surface,side,i))),
  crescent:crescent.map((blade,i)=>frost(blade,i?-1:1)),sun,fireball,
  nozzle,torch,steam,prism,parallaxSight,rocketNose,rocketMotor,drawRocket}
}
