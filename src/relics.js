// Crop the bowed head and cowl from the same still used above the altar.
export function king(sheet){
 return g=>g.drawImage(sheet,48,0,85,59,-29,-20,58,40)
}

export function frostCrystal(g,sheet,x,y,size){
 g.drawImage(sheet,192,0,128,128,x,y,size,size)
}

export function relicFrames(theme,sheet,surface){
 // The king hangs motionless. Share a single canvas across the animation loop.
 if(theme===0){
  const g=surface(192,128);
  g.imageSmoothingEnabled=false;
  for(const x of [6,185]){
   g.fillStyle='#1b101c';g.fillRect(x-4,2,9,119);
   g.fillStyle='#663233';g.fillRect(x-2,3,4,116);
   g.fillStyle='#c37c4a';g.fillRect(x-2,4,1,113);
   for(const y of [0,11,45,79,107,116]){
    g.fillStyle='#291929';g.fillRect(x-5,y,11,6);
    g.fillStyle='#945235';g.fillRect(x-5,y,11,2);
    g.fillStyle='#e9b360';g.fillRect(x-1,y+2,3,1)
   }
  }
  g.drawImage(sheet,0,0,192,128,0,0,192,128);
  return Array(8).fill(g.canvas)
 }
 // Bake animated cels once per resident chamber.
 return Array.from({length:8},(_,i)=>{
  const g=surface(128,128);
  g.imageSmoothingEnabled=false;
  function light(x,y,r,color){
   const fill=g.createRadialGradient(x,y,0,x,y,r);
   fill.addColorStop(0,color);fill.addColorStop(1,color.slice(0,7)+'00');
   g.fillStyle=fill;g.fillRect(x-r,y-r,r*2,r*2)
  }
  function glint(x,y,r,color){
   g.fillStyle=color;
   g.fillRect(x-r,y,2*r+1,1);g.fillRect(x,y-r,1,2*r+1)
  }
  if(theme===1){
   // A reflection sweeps up the amethyst and catches the outer ice.
   frostCrystal(g,sheet,0,0,128);
   g.globalCompositeOperation='lighter';
   light(64,84-i*7,15,'#803bff78');
   const [x,y]=[[54,73],[64,60],[76,43],[62,17]][i>>1];
   glint(x,y,i%2?2:4,'#d7ffff');
   g.globalCompositeOperation='source-over'
  }else{
   // In the third cell the ram occupies columns 35..92. Keep the
   // guides and anvil fixed. Only the polished shaft changes length.
   const travel=[10,4,0,-4,-7,-6,3,15][i];
   const part=(x,y,w,h,top=y)=>g.drawImage(sheet,320+x,y,w,h,x,top,w,h);
   part(0,0,128,29);
   part(0,29,35,66);
   part(93,29,35,66);
   part(0,95,128,33);
   // Reveal full bands of metal behind the ram as the shaft descends.
   for(let top=29;top<37+travel;top+=8)part(35,29,58,Math.min(8,37+travel-top),top);
   part(35,37,58,44,37+travel);
   light(64,95,30,travel>=10?'#ff720087':'#ff400044');
   if(i===7||i<2){
    const t=(i+1)%8;
    for(const side of [-1,1])for(let n=0;n<11;n++){
     const x=64+side*(20+n*2+t*(2+n%4));
     const y=95-(n*7%11+2)*(t+1)+4*t*t;
     g.fillStyle=n%2?'#ff7514':'#fff79a';
     g.fillRect(x,y,2,1)
    }
   }
   for(let n=0;n<4;n++)glint(62+n%3,99+(i*4+n*7)%29,1,'#fff380')
  }
  return g.canvas
 })
}

// Light the cloth folds, drive the foundry pistons and animate the molten
// surface at texture resolution. Only the changing tiles get extra frames.
export function animateChamber({tex,horizon},theme){
 const {width,pixels}=horizon;
 const frames=Array.from({length:8},(_,i)=>{
  const phase=Math.sin(i*Math.PI/4),tiles={...tex};
  if(!theme){
   const b=tiles.B=tex.B.slice();
   // Cast the moving firelight along the folds. Keep the crest intact.
   for(let y=1;y<108;y++){
    const ridge=12+((i*6+Math.floor(y/9))%42);
    for(let x=6;x<58;x++){
     const k=y*64+x,c=tex.B[k],d=Math.abs(x-ridge);
     if(d<5)b[k]=(c&0xffff0000)|(Math.min(255,((c>>8)&255)+5-d)<<8)|Math.min(255,(c&255)+15-d*3)
    }
   }
  }else if(theme===2){
   const p=tiles.P=tex.P.slice();
   for(let x=2;x<62;x++){
    const bottom=49+Math.round((x<22||x>=43?phase:-phase)*11);
    for(let y=30;y<94;y++){
     const at=y*64+x;
     if(y<bottom)p[at]=tex.P[at]&0xfffefefe;
     else if(y<bottom+8)p[at]=tex.P[(y-bottom+18)*64+x];
     else{
      // Expose a narrower polished shaft as the piston retracts.
      const u=(x-1)%21;
      p[at]=u>=5&&u<15?tex.P[at+u-5]:
       u===4||u===15?0xff293a80:y%9===0?0xff282334:0xff171322
     }
    }
   }
  }
  if(theme!==1){
   const lava=tiles['~']=tex['~'].slice();
   for(let n=0;n<(theme===2?6:12);n++){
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
 // Index the teal curtains once. Vary only the original green and blue
 // channels, leaving the skyline, stars and bright snow untouched.
 // The GPU refreshes this band only. Include the lowest wing tips
 // as well as the lightning bolt when restoring last frame's sky.
 const skyBand=theme===0?{start:94,end:338}:theme===1?{start:192,end:338}:null;
 const aurora=[];
 if(theme===1){
  for(let x=0;x<width;x++)for(let y=skyBand.start;y<skyBand.end;y++){
   const k=y*width+x,c=pixels[k],r=c&255,g=(c>>8)&255,b=(c>>16)&255;
   if(g>50&&g>r*2&&g>b*.66&&g<240&&b<240)aurora.push(k,c)
  }
 }
 // Update the small moving silhouettes in the panorama in place, restoring
 // only pixels touched by the previous frame. The skyline never scrolls.
 let last=-1;
 const saved=[];
 function update(tick){
  if(last===tick)return;
  last=tick;
  while(saved.length){const color=saved.pop();pixels[saved.pop()]=color}
  function dot(x,y,c){
   const k=y*2*width+(x+width)%width;
   saved.push(k,pixels[k],k+width,pixels[k+width]);
   pixels[k]=pixels[k+width]=c
  }
  if(theme===1){
   let column=-1,light=0;
   for(let i=0;i<aurora.length;i+=2){
    const k=aurora[i],x=k%width;
    if(column!==x){
     column=x;
     light=Math.round(10*Math.sin(x*12*Math.PI/width+tick*.06))
    }
    pixels[k]=aurora[i+1]+light*0x010100
   }
  }else if(!theme){
   for(let j=0;j<18;j++){
    const x=Math.round((j*307+tick*2+j%3*13)*width/1536)%width,y=158-j%3*4+Math.round(7*Math.sin(tick*.12+j));
    const flap=[-1,0,1,0][(tick+j)%4];
    for(let i=-5;i<=5;i++){
     const v=y+Math.round(flap*Math.abs(i)*.67);
     dot(x+i,v,0xff24132e);if(Math.abs(i)<3)dot(x+i,v+1,0xff24132e)
    }
   }
   if(tick%107===83)for(let y=47;y<166;y++){
    const x=Math.round((320+6*Math.sin(y*.19)+2*Math.sin(y*1.7))*width/1536);
    dot(x,y,0xffccedff);dot(x+1,y,0xff477dff)
   }
  }
 }
 // Pulse a sparse set of samples around the braziers, without writing
 // over the baked base or affecting the six combat-light slots.
 const pulse=[1,.97,1.04,.98,1.02,.96,1.01,1.045];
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
 return {frames,update,flicker,pulse,skyBand}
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
