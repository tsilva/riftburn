// One half of the king's mask, from the bridge of the nose out to the horn.
// Use the same pixels in the distant effigy and on the victory panel.
const mask=[
 '.....g............b',
 'g...yg...........bg',
 'yg..yg....g......by',
 'yg.byg...yg.....bgy',
 'ywgggy..yg.....bggb',
 'gyggyggygg...bbgygb',
 'ggyygggggbbbggggbb',
 'rygggyrgbgggggbb',
 'gyygggggbgbbbb',
 'wwyyyyyygbbb',
 'ywwwwwyyggb',
 'wywwyyyyygb',
 'ybyyygyyygb',
 'yygggbbbggb',
 'ygbbbbbbgyb',
 'ybeeeebbgyb',
 'ybbwebbgyyb',
 'bygbbgyyygb',
 'bbgyyygbbb',
 'byyyygbgyb',
 'ywywwybgyb',
 'ybybyybgyb',
 'bbbbbbyggb',
 'ygygyyygb',
 'gyyygggb',
 'bgggbbb'
];
export function king(rect,x,y,eye){
 const colors={b:'#1c101b',g:'#855038',y:'#e7a54f',w:'#fff1bc',r:'#ff4126',e:eye};
 for(let j=0;j<mask.length;j++)for(let i=0;i<mask[j].length;i++){
  const color=colors[mask[j][i]];
  if(color){rect(x+i,y+j,1,1,color);rect(x-i-1,y+j,1,1,color)}
 }
}

// Eight small, shared cels per resident map. All line work and glow are
// rasterized during preparation. Nothing here consumes simulation randomness.
export function relicFrames(theme,{rect,poly,bevel,line,glow,circ,stud},sprite){
 const ink='#1c1020',brass='#a35732',gold='#ffd07b',steel='#646071';
 function chain(x,y,u,v){
  line(x,y,u,v,ink,4);
  const links=Math.ceil(Math.hypot(u-x,v-y)/4);
  for(let i=0;i<links;i++){
   const a=x+(u-x)*i/links,b=y+(v-y)*i/links;
   rect(a-1,b-1,3,3,i%2?brass:steel);rect(a,b,1,2,ink);rect(a-1,b-1,2,1,gold)
  }
 }
 function altar(phase){
  // The shackles hang from an iron crossbeam.
  bevel(1,0,142,6,'#a46640','#382231',ink);
  for(let x=5;x<144;x+=11)stud(x,2);
  glow(72,40,52,'#ff6300b0');
  for(const s of [-1,1]){
   const at=n=>72+s*n;
   chain(at(14),44,at(70),0);
   chain(at(44),41,at(63),0);
   // Shoulder, elbow, fettered wrist and dangling fingers.
   line(at(5),41,at(23),46,ink,9);
   line(at(5),40,at(23),45,'#ca8347',4);
   line(at(4),39,at(23),44,gold,1);
   line(at(23),46,at(35),62,ink,8);
   line(at(23),45,at(35),61,'#df9750',4);
   line(at(24),44,at(35),59,gold,1);
   for(const i of [0,4]){
    line(at(34+i),62,at(43+i),40,ink,4);
    line(at(34+i),62,at(43+i),40,i?brass:gold,2)
   }
   for(let i=-2;i<3;i++)line(at(45+i*1.6),40,at(47+i*2),28+i*i,ink,2);
   bevel(at(45)-7,38,14,7,gold,steel,ink);
   for(let i=-1;i<2;i++)stud(at(45)+i*4,41);
   for(let j=0;j<6;j++){
    const y=45+j*5,w=16-j;
    poly(ink,72,y,at(w),y-1,at(w+1),y+5,at(6),y+8,at(w-3),y+4,72,y+4);
    line(72,y+1,at(w-2),y,gold,2);line(at(w-2),y,at(w-1),y+4,brass,2)
   }
   chain(at(15),69,at(47),92+phase*2);
   // A small iron gibbet at the end of the secondary chain.
   const x=at(48+phase*2);
   poly(ink,at(47),90+phase*2,x-7,97,x+7,97);
   for(let i=-6;i<=6;i+=3)rect(x+i,97,2,11,ink);
   rect(x-7,106,16,3,ink);rect(x-6,106,12,1,brass)
  }
  for(let i=0;i<10;i++)bevel(69,39+i*5,7,5,gold,brass,ink);
  king(rect,72,13,'#ff4800');
  for(const s of [-1,1])glow(72+s*4,29,6,'#ff2a00c0');
  chain(49,44,86,75);chain(95,44,58,75)
 }
 function heart(beat){
  glow(72,54,54,'#32daffb0');
  for(const s of [-1,1]){
   const at=n=>72+s*n;
   poly('#061a45',72,0,at(32),34,at(29),76,72,111);
   poly('#a8ffff',72,2,at(30),34,at(26),76,72,107);
   poly('#2774b9',72,5,at(28),35,at(16),65,72,102);
   poly('#102162',72,18,at(21),39,at(20),69,72,90);
   poly('#5dd9f5',at(28),36,at(25),75,72,105,at(20),68);
   line(at(21),38,at(29),35,'#ebffff',2);
   for(let j=0;j<3;j++){
    const x=at(36+j*10),y=27+j*11+beat*3;
    poly('#9fffff',x,y,x+5,y+13,x,y+34,x-5,y+12);
    poly('#2779bf',x,y+3,x+4,y+12,x,y+30)
   }
   const w=17+beat*2;
   poly('#f83084',72,46,at(6),40,at(13),40,at(w),46,at(w),54,72,74+beat*3);
   poly('#941f76',72,61,at(w),50,at(w),54,72,74+beat*3);
   line(at(5),44,at(12),43,'#fff2fd',2);
   line(at(11),46,at(6),53,'#bf126b');line(at(6),53,at(9),57,'#9b165c');
   line(at(6),53,at(3),55,'#b92264');
   poly('#94f6ff42',at(20),40,at(15),72,at(4),82,at(10),59);
   line(at(20),68,72,89,'#6adaff')
  }
  glow(72,53,22,'#ff3eaeaa');line(64,27,51,43,'#ffffff',2);line(89,62,81,73,'#ffffff')
 }
 function forge(i){
  const y=[22,17,12,8,6,12,34,52][i];
  glow(72,86,52,'#ff4600bd');
  for(const x of [19,111]){
   bevel(x,0,14,106,steel,'#342639',ink);
   for(let j=0;j<100;j+=12)bevel(x-2,j,18,5,brass,'#503138',ink);
   const cx=x+7;
   for(let j=0;j<10;j++){
    const a=(j+i/8)*Math.PI/5;
    rect(cx+16*Math.cos(a)-3,52+16*Math.sin(a)-3,6,6,ink)
   }
   circ(cx,52,16,ink);circ(cx,52,13,brass);circ(cx,52,11,'#3b2830');circ(cx,52,5,ink);
   for(let j=0;j<5;j++){
    const a=(j+i/8)*Math.PI*.4;
    stud(cx+9*Math.cos(a),52+9*Math.sin(a))
   }
  }
  for(const x of [54,77]){
   bevel(x,-2,13,y+10,'#fffad3',steel,ink);
   rect(x+2,1,3,y+1,'#afa6a1');rect(x+9,1,3,y+1,'#292032')
  }
  bevel(16,0,112,9,brass,'#352932',ink);
  for(let x=19;x<128;x+=9)stud(x,4);
  bevel(39,y,66,28,'#ffb457','#563536',ink);
  bevel(45,y+4,54,15,steel,ink,'#1d1422');
  for(let x=45;x<94;x+=10)poly('#ffac31',x,y+16,x+6,y+6,x+11,y+6,x+5,y+16);
  for(let j=0;j<20;j++)rect(41+j*3,y+20+j%4,2,1,j%2?'#a46247':'#2e1d24');
  bevel(49,y+26,46,6,gold,'#ca3b13',ink);
  bevel(34,84,76,11,gold,'#442736',ink);bevel(45,94,54,18,steel,'#322131',ink);
  for(const s of [-1,1]){
   const x=72+s*34;
   rect(x-2,85,5,27,'#f9470c');rect(x,85,2,27,'#ffca4c');
   for(let j=0;j<5;j++)rect(x,86+(i*4+j*9)%26,2,3,'#ffffb3');
   if(i===7||i<2)for(let j=0;j<16;j++)rect(x+s*((j*13+i*5)%34),84-((j*7+i*3)%23),2,2,gold)
  }
 }
 return Array.from({length:8},(_,i)=>sprite(144,112,()=>{
  const phase=Math.sin(i*Math.PI/4);
  if(!theme)altar(phase);
  else if(theme===1)heart(phase);
  else forge(i)
 }))
}

// Shift the cloth hem, drive the foundry pistons and animate the molten
// surface at texture resolution. Only the changing tiles get extra frames.
export function animateChamber({tex,horizon},theme){
 const frames=Array.from({length:8},(_,i)=>{
  const phase=Math.sin(i*Math.PI/4),tiles={...tex};
  if(!theme){
   const b=tiles.B=tex.B.slice();
   for(let y=1;y<108;y++){
    const dx=Math.round(3*y/108*Math.sin(i*Math.PI/4+y*.06));
    for(let x=6;x<58;x++)b[y*64+x]=tex.B[y*64+x+dx]
   }
  }else if(theme===2){
   const p=tiles.P=tex.P.slice();
   for(let x=2;x<62;x++){
    const bottom=49+Math.round((x<22||x>=43?phase:-phase)*18);
    for(let y=30;y<94;y++){
     const at=y*64+x;
     if(y<bottom)p[at]=tex.P[at]&0xfffefefe;
     else if(y<bottom+8)p[at]=tex.P[(y-bottom+18)*64+x];
     else p[at]=0xff111021
    }
   }
  }
  if(theme!==1){
   const lava=tiles['~']=tex['~'].slice();
   for(let n=0;n<12;n++){
    const x=4+n*23%56,y=4+n*37%56,r=(i+n)%8;
    if(r>4)continue;
    for(let j=0;j<16;j++){
     const u=x+Math.round(r*Math.sin(j*.393)),v=y+Math.round(r*.55*Math.cos(j*.393));
     lava[u+v*64]=j<8?0xff67eaff:0xff002cb3
    }
   }
  }
  return tiles
 });
 // Update the small moving silhouettes in the panorama in place, restoring
 // only pixels touched by the previous frame. The skyline never scrolls.
 let last=-1;
 const saved=[];
 function update(tick){
  if(last===tick)return;
  last=tick;
  while(saved.length){const color=saved.pop();horizon[saved.pop()]=color}
  function dot(x,y,c){
   const k=y*1536+(x+1536)%1536;
   saved.push(k,horizon[k]);horizon[k]=c
  }
  if(theme===1){
   for(let x=0;x<1536;x+=3){
    const y=108+Math.round(11*Math.sin(x*.034+tick*.12)+6*Math.sin(x*.07));
    for(let j=0;j<10;j++)dot(x,y-j,0xffa99938)
   }
  }else if(!theme){
   for(let j=0;j<18;j++){
    const x=(j*307+tick*2+j%3*13)%1536,y=158-j%3*4+Math.round(7*Math.sin(tick*.12+j));
    const flap=[-1,0,1,0][(tick+j)%4];
    for(let i=-5;i<=5;i++){
     const v=y+Math.round(flap*Math.abs(i)*.67);
     dot(x+i,v,0xff24132e);if(Math.abs(i)<3)dot(x+i,v+1,0xff24132e)
    }
   }
   if(tick%107===83)for(let y=47;y<166;y++){
    const x=320+Math.round(6*Math.sin(y*.19)+2*Math.sin(y*1.7));
    dot(x,y,0xffccedff);dot(x+1,y,0xff477dff)
   }
  }
 }
 // Pulse a sparse set of samples around the braziers, without writing
 // over the baked base or affecting the six combat-light slots.
 const pulse=[1,.94,1.08,.96,1.04,.92,1.02,1.09];
 function flicker(lighting,tick,scale){
  if(lighting.tick===tick)return;
  lighting.tick=tick;
  const {torches,floor,walls}=lighting,side=Math.sqrt(floor.length);
  if(!lighting.spill){
   const points=[];
   for(let i=0;i<torches.length;i++){
    const p=torches[i],cx=Math.floor(p.x*scale),cy=Math.floor(p.y*scale);
    for(let y=-10;y<=10;y++)for(let x=-10;x<=10;x++){
     const radius=100-x*x-y*y;
     if(radius<=0||cx+x<0||cy+y<0||cx+x>=side||cy+y>=side)continue;
     const k=(cy+y)*side+cx+x;
     points.push(k,floor[k],walls[k],i,radius)
    }
   }
   lighting.spill=new Uint32Array(points)
  }
  const a=lighting.spill;
  for(let i=0;i<a.length;i+=5){
   const k=a[i],light=Math.round((pulse[(tick+a[i+3])&7]-.91)*a[i+4]);
   const tint=light+((light>>1)<<10);
   floor[k]=a[i+1]+tint;walls[k]=a[i+2]+tint
  }
 }
 return {frames,update,flicker,pulse}
}

// Short loops near vents and channels, drawn through the actor depth mask.
export function plumeFrames(theme,{rect,circ},sprite){
 return Array.from({length:8},(_,frame)=>sprite(64,48,()=>{
  for(let i=0;i<10;i++){
   const t=((frame+i*3)%8)/8;
   if(theme===0){
    rect(10+i*13%44,44-128*t*(1-t),2,3,i%2?'#ff8b29':'#fff492')
   }else if(theme===1){
    const x=10+i*5+Math.round(4*Math.sin(t*6.28));
    rect(x-9,24+(i*11)%18,18,3,'#b4ffff24');
    rect(x-6,21+(i*11)%18,12,3,'#79abde28')
   }else{
    const x=31+Math.sin(i*7+t*4)*(4+t*8);
    circ(x,42-37*t,3+6*t,t>.64?'#fffbd313':'#fcecdb28');
    rect(x-2,42-37*t,5,2,'#ffd9a922')
   }
  }
 }))
}
