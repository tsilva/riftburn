// Each arena supplies one square view. Blend the departing scene over the
// destination, keeping names, scores and the clock out of the artwork.
export function createOfflineRecap({surface,rect,txt,heavy,trophy,gradient,bone,gold,fire,recapArt}){
 let backdrop;
 function compose(w,h,from,to){
  const c=surface(w,h),center=Math.round(w*.75);
  const size=Math.max(h,Math.round(w*.56));
  const top=Math.round((h-size)*.35);
  const left=center-Math.round(size/2);
  c.fillStyle='#10080b';c.fillRect(0,0,w,h);
  if(from)c.drawImage(from,left+78-size,top,size,size);
  if(to){
   const fade=c.createLinearGradient(left,0,left+78,0);
   fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
   c.globalCompositeOperation='destination-out';
   c.fillStyle=fade;c.fillRect(left,0,w-left,h);
   c.globalCompositeOperation='destination-over';
   c.drawImage(to,left,top,size,size);
   c.globalCompositeOperation='source-over'
  }
  const shade=c.createLinearGradient(0,0,w*.5,0);
  shade.addColorStop(0,'#0e0609');shade.addColorStop(.64,'#0e0609ee');shade.addColorStop(1,'#0e060900');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  const floor=c.createLinearGradient(0,h*.57,0,h*.85);
  floor.addColorStop(0,'#06040a00');floor.addColorStop(1,'#06040aa8');
  c.fillStyle=floor;c.fillRect(0,0,w,h);
  return {canvas:c.canvas,w,h,from,to}
 }
 function caption(x,y,label){
  const half=label.length*5+5;
  for(const s of [-1,1])rect(x+s*(half+13)-13,y+4,26,1,gold);
  txt(label,x,y,1.25,'#ffce75','center',1,2)
 }
 return function draw(g,w,h,current,next,result,rows,count){
  const from=recapArt.peek(current.sheet),to=recapArt.peek(next.sheet);
  if(!backdrop||backdrop.w!==w||backdrop.h!==h||backdrop.from!==from||backdrop.to!==to)
   backdrop=compose(w,h,from,to);
  g.drawImage(backdrop.canvas,0,0);
  g.save();
  const x=Math.round(w*.18),gate=Math.round(w*.75);
  g.translate(0,Math.round((h-360)/2));
  caption(x,24,current.name);
  const size=Math.min(4.5,(198/result.outcome.length-3)/6);
  txt(result.outcome,x+1,46,size,'#210407','center',3,1,5.4);
  txt(result.outcome,x,43,size,gradient(43,38,bone,'#ffbd68',fire),'center',3,1,5.4);
  const fighterX=x-94;
  txt('FIGHTER',fighterX,96,1,bone,'left',1,2);
  txt('FRAGS',x+25,96,1,bone,'center',1,2);
  txt('DEATHS',x+74,96,1,bone,'center',1,2);
  rows.forEach(({name,kills,deaths,self,color},i)=>{
   const y=110+i*19;
   if(self){
    rect(x-100,y,200,19,'#801909ae');
    rect(x-100,y,200,1,fire)
   }
   rect(x-100,y+19,200,1,self?fire:'#63331f');
   // Keep the entire monster name clear of two-digit scores.
   const label=name.length>12?name.replace(/^BOT /,''):name;
   heavy(label,fighterX,y+(self?4:6),self?1.6:1,color,'left',1);
   heavy(kills,x+25,y+4,1.5,bone,'center');
   heavy(deaths,x+74,y+4,1.5,bone,'center')
  });
  const {peak,newStreak,newFrags,highlights}=result;
  heavy('TOP STREAK '+peak,x-94,276,1.15,bone,'left',1);
  if(newStreak||newFrags){
   trophy(x+27,274,.75);
   txt(newStreak?'NEW BEST':'FRAG BEST',x+99,277,1,gold,'right',1)
  }
  rect(x-94,291,193,1,'#c5873a');
  const lines=highlights.length?highlights:['PLACE '+result.place];
  lines.forEach((s,i)=>heavy(s,x-94,298+i*14,1.25,'#ffce75'));
  caption(gate,238,'UP NEXT');
  const tint=next.theme===1?'#74cdff':next.theme===2?'#ffaf30':fire;
  const scale=Math.min(3.75,(w*.41/next.name.length-2)/6);
  txt(next.name,gate+1,258,scale,'#090507','center',2,1);
  txt(next.name,gate,255,scale,gradient(255,scale*7,'#fffdf0',tint),'center',2,1);
  for(const s of [-1,1])rect(gate+s*34-12,306,24,1,gold);
  heavy(count,gate,295,3.3,gradient(295,24,'#ffe781',gold),'center');
  g.restore()
 }
}
