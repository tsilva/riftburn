// Low-resolution landscapes for the header and map thumbnails. Draw once at
// native pixel size so the artwork stays crisp at every screen density.
export function landscape(theme='banner'){
 const wide=theme==='banner',ice=theme==='frost',spire=theme==='cinder',mint=theme==='mint';
 const canvas=document.createElement('canvas'),w=wide?480:80,h=wide?108:44;
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');
 let seed=846;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function rect(color,x,y,width=1,height=1){
  ctx.fillStyle=color;
  ctx.fillRect(Math.floor(x),Math.floor(y),Math.floor(width),Math.floor(height))
 }
 const palette=theme==='meridian'?['#090d41','#171859','#3b47a2','#cf5354','#ff9e38','#ffbd51','#ffefa1']:
  theme==='orchard'?['#140f21','#112626','#2c4525','#839324','#c0d528','#ffe893','#fffdb3']:
  ice?['#080e21','#111f38','#174771','#267baa','#5bc3ec','#b5ffff','#fff']:
  mint?['#131528','#23354b','#503b65','#ad667e','#ed9762','#ffc665','#ffebac']:
  spire?['#150d22','#301532','#67234b','#bc3861','#f56568','#ffab79','#ffebac']:
  ['#100e15','#28121c','#531723','#a92a1b','#ef511a','#ff9e26','#ffe58c'];
 const [night,dark,mid,red,fire,light,bright]=palette;
 const sx=wide?318:spire?22:47,sy=wide?50:17,r=wide?32:10;
 const sky=ctx.createRadialGradient(sx,sy,0,sx,sy,w*.43);
 [bright,fire,red,mid,dark,night].forEach((c,i)=>sky.addColorStop([0,.22,.38,.55,.78,1][i],c));
 rect(sky,0,0,w,h);
 for(let i=0;i<w*2;i++){
  const x=random()*w,y=random()*h*.6;
  ctx.globalAlpha=random()*.4;
  rect(random()<.55?mid:fire,x,y,random()*w/10,1+random()*3)
 }
 ctx.globalAlpha=1;
 for(let y=-r;y<=r;y++){
  const span=Math.round(Math.sqrt(r*r-y*y));
  rect(y<0?bright:light,sx-span,sy+y,span*2+1)
 }
 for(let i=0;i<15;i++)rect(i%2?fire:light,sx-r*1.6+random()*2*r,sy+random()*r,r*random()*1.7);
 function ridge(base,amplitude,color,scale){
  let y=base;
  for(let x=0;x<w;x++){
   const target=base+amplitude*(.55*Math.sin(x/scale)+.45*Math.sin(x/scale*2.7));
   y+=(target-y)*.34+(random()-.5)*4;
   rect(color,x,y,1,h);
   if(random()<.4)rect(mid,x,y,1,random()*4)
  }
 }
 ridge(h*.53,h*.24,red,w*.046);
 ridge(h*.6,h*.17,mid,w*.039);
 function tower(x,y,b,color,peak){
  rect(color,x,y,b,h);
  rect(color,x-1,y,b+2,2);
  if(peak){
   for(let i=0;i<b*1.6;i++)rect(color,x+Math.floor(i*.31),y-i,b-2*Math.floor(i*.31),1);
   rect(color,x+Math.floor(b/2),y-b*2,1,b);
  }else for(let i=0;i<=b;i+=3)rect(color,x-1+i,y-2,2,2);
  for(let j=3;j<15;j+=5)for(let i=1;i<b-1;i+=3)
   if(random()>.48)rect(random()>.4?fire:light,x+i,y+j,1,2);
 }
 if(wide){
  for(let i=0;i<54;i++)tower(170+random()*278,52+random()*26,3+random()*5|0,mid,random()>.6);
  for(const [x,y,b] of [[263,46,9],[285,43,9],[345,48,8],[361,33,12],[381,44,9],[408,35,12]])tower(x,y,b,dark,true);
  rect(dark,332,58,77,22);
  for(let x=332;x<410;x+=5)rect(dark,x,55,3,4);
  for(const [x,y,b] of [[333,51,9],[348,39,11],[367,28,12],[384,42,10],[399,49,9]])tower(x,y,b,night,true);
  rect(night,343,60,56,30);
  for(let i=0;i<11;i++)rect(fire,368+i,64+Math.abs(5-i),1,16);
  rect(light,371,69,5,11);
  for(const x of [256,304,419]){
   rect(dark,x,44,1,24);
   for(let i=0;i<12;i++)rect(mid,x-i,45+Math.sin(i*.6),1,6-i*.4)
  }
 }else{
  for(let i=0;i<10;i++)tower(random()*w,19+random()*9,3+random()*6|0,dark,ice||spire);
  for(const x of [8,25,55,68])tower(x,(spire?11:15)+random()*9,7,night,ice||spire);
  if(!ice&&!spire){
   rect(night,29,20,27,6);
   for(let i=0;i<10;i++)rect(night,29+i*3,18,2,2)
  }
 }
 const horizon=Math.floor(h*.72);
 for(let y=horizon;y<h;y++){
  const t=(y-horizon)/(h-horizon),center=sx+Math.sin(t*7)*w*.05;
  rect(dark,0,y,w);
  const a=w*(.1+.23*t);
  rect(mint?'#21637b':red,center-a,y,a*2);
  for(let i=0;i<24;i++)rect([light,fire,mid,bright][i%4],center+(random()-.5)*a*2,y,random()*a*.36+1);
 }
 for(const side of [-1,1]){
  const edge=wide?(side===1?408:223):(side===1?66:15);
  for(let i=0;i<60;i++){
   const x=edge+side*(random()*w*.24-w*.09);
   const y=h*.7-(x-edge)*side*(wide?.44:.82)+random()*h*.22;
   const b=2+random()*w*.055;
   rect(night,x,y,b,h);
   rect(dark,x,y,b,2);
   if(random()>.5)rect(fire,x,y,b*.6,1)
  }
 }
 for(let i=0;i<w*.55;i++)rect(random()>.5?fire:light,random()*w,random()*h,1,random()>.88?2:1);
 if(theme==='meridian'){
  for(let y=-10;y<=10;y++){
   const a=Math.round(Math.sqrt(100-y*y));
   rect(light,40-a,16+y,a*2+1);
   if(a>2)rect('#05020e',42-a,16+y,a*2-3)
  }
  for(let i=-16;i<=16;i++)rect(bright,i+40,16-i*.3)
 }
 if(theme==='orchard'){
  for(let i=0;i<27;i++)for(const side of [-1,1]){
   const x=40+side*(4+Math.sqrt(i)*3);
   rect('#331421',x-3,i,7,5);rect('#e4b795',x-1,i,3,4)
  }
  rect(dark,15,28,50,4);
  for(let y=-7;y<9;y++){
   const a=8-Math.max(0,y,-y-4);
   rect('#96102c',40-a,13+y,a*2);rect('#ff5536',39-y*.36,13+y,2)
  }
 }
 if(mint){
  for(const x of [37,57])for(let y=0;y<13;y+=2)rect(y%4?light:night,x,y,2,2);
  for(let y=-10;y<=10;y++)for(let x=-10;x<=10;x++){
   const d=x*x+y*y;
   if(d<=110&&(x<3||y<5-x*.25))
    rect(d>94?night:d>70?light:d>59?dark:'#a4572b',sx+x,sy+y)
  }
  rect(light,42,15,10,5);
  for(const x of [42,46,50])rect(light,x,12,2,3)
 }
 return canvas.toDataURL()
}
