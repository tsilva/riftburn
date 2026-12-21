// Each arena supplies one square view. Blend the departing scene over the
// destination, keeping names, scores and the clock out of the artwork.
export function createRecapView({surface,rect,txt,heavy,trophy,gradient,bone,gold,fire,recapArt}){
 let backdrop;
 function compose(w,h,from,to,scale){
  const c=surface(w*scale,h*scale),center=Math.round(w*.75);
  if(scale>1)c.scale(scale,scale);
  c.imageSmoothingQuality='high';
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
  const floor=c.createLinearGradient(0,h/2+17,0,h/2+118);
  floor.addColorStop(0,'#06040a00');floor.addColorStop(.52,'#06040a95');floor.addColorStop(1,'#06040ae0');
  c.fillStyle=floor;c.fillRect(0,0,w,h);
  return {canvas:c.canvas,w,h,from,to,scale}
 }
 function caption(x,y,label){
  const half=label.length*5+5;
  for(const s of [-1,1])rect(x+s*(half+13)-13,y+4,26,1,gold);
  txt(label,x,y,1.25,'#ffce75','center',1,2)
 }
 function draw(g,w,h,current,next,result,rows,count){
  // Composite once at the screen's backing resolution. Keep the score
  // layout in logical pixels and copy the finished painting one to one.
  const detail=g.canvas?g.canvas.width/w:1;
  const from=recapArt.peek(current.sheet),to=recapArt.peek(next.sheet);
  if(!backdrop||backdrop.w!==w||backdrop.h!==h||backdrop.scale!==detail||backdrop.from!==from||backdrop.to!==to)
   backdrop=compose(w,h,from,to,detail);
  g.drawImage(backdrop.canvas,0,0,w,h);
  g.save();
  // Keep the entire ranked list visible, including the last seat in a
  // 32-player private room. Read down the left column before the right.
  const split=rows.length>12,perColumn=Math.ceil(rows.length/(split?2:1));
  const step=Math.min(19,Math.floor(166/Math.max(1,perColumn)));
  const x=Math.max(split?154:110,Math.round(w*(split?.25:.18))),gate=Math.round(w*.75);
  g.translate(0,Math.round((h-360)/2));
  caption(x,24,current.name);
  const thick=result.outcome.length>8?2:3;
  const size=Math.min(4.5,((split?268:204)/result.outcome.length-thick)/6);
  const height=Math.min(5.4,size*1.65),top=Math.round(62-3.5*height);
  txt(result.outcome,x+1,top+3,size,'#210407','center',thick,1,height);
  txt(result.outcome,x,top,size,gradient(top,height*7,bone,'#ffbd68',fire),'center',thick,1,height);
  for(let col=0;col<(split?2:1);col++){
   const left=split?x-144+col*149:x-100;
   const width=split?139:200;
   const fighterX=left+6,frags=left+(split?75:125),deathsX=left+(split?118:174);
   if(split)rect(left,90,width,18+perColumn*step,'#10090edf');
   const spacing=split?1:2;
   txt('FIGHTER',fighterX,96,1,bone,'left',1,spacing);
   txt('FRAGS',frags,96,1,bone,'center',1,spacing);
   txt('DEATHS',deathsX,96,1,bone,'center',1,spacing);
   rows.slice(col*perColumn,(col+1)*perColumn).forEach(({name,kills,deaths,self,color},i)=>{
    const y=110+i*step;
    if(self){
     rect(left,y,width,step,'#801909ae');
     rect(left,y,width,1,fire)
    }
    rect(left,y+step,width,1,self?fire:'#63331f');
    const label=name.length>12?name.replace(/^BOT /,''):name;
    const compact=step<17;
    const nameSize=self&&!compact?1.6:1,scoreSize=compact?1:1.5;
    const rowY=s=>y+Math.round((step-7*s)/2);
    heavy(label,fighterX,rowY(nameSize),nameSize,color,'left',1);
    heavy(kills,frags,rowY(scoreSize),scoreSize,bone,'center');
    heavy(deaths,deathsX,rowY(scoreSize),scoreSize,bone,'center')
   })
  }
  // A pilot who joined during the break has no personal record for this round.
  if(result.highlights){
   const {peak,newStreak,newFrags,highlights}=result;
   heavy('TOP STREAK '+peak,x-94,276,1.15,bone,'left',1);
   if(newStreak||newFrags){
    trophy(x+27,274,.75);
    txt(newStreak?'NEW BEST':'FRAG BEST',x+99,277,1,gold,'right',1)
   }
   rect(x-94,291,193,1,'#c5873a');
   const lines=highlights.length?highlights:['PLACE '+result.place];
   lines.forEach((s,i)=>heavy(s,x-94,298+i*14,1.25,'#ffce75'))
  }
  caption(gate,238,'UP NEXT');
  const tint=next.theme===1?'#74cdff':next.theme===2?'#ffaf30':fire;
  const scale=Math.min(3.75,(w*.41/next.name.length-2)/6);
  txt(next.name,gate+1,258,scale,'#090507','center',2,1);
  txt(next.name,gate,255,scale,gradient(255,scale*7,'#fffdf0',tint),'center',2,1);
  for(const s of [-1,1])rect(gate+s*34-12,306,24,1,gold);
  heavy(count,gate,295,3.3,gradient(295,24,'#ffe781',gold),'center');
  g.restore()
 }
 draw.release=()=>{backdrop=null};
 return draw
}
