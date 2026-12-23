import {frostCrystal} from './relics.js';

// Seven-bit rows, nine pixels high. The large arcade face has its own
// diagonals and open counters so it doesn't need a faux-bold overprint.
const arcade={
 '’':'1c1c08100000000000',
 A:'1c3e63637f7f636363',B:'7e7f63637e63637f7e',C:'3e7f63606060637f3e',
 D:'7c7e67636363677e7c',E:'7f7f60607e60607f7f',F:'7f7f60607e60606060',
 G:'3e7f63606f67637f3e',H:'636363637f7f636363',I:'3e3e1c1c1c1c1c3e3e',
 J:'1f1f03030303637f3e',K:'63666c7870786c6663',L:'606060606060607f7f',
 M:'63777f6b6b63636363',N:'6373737b6b6f676763',O:'3e7f63636363637f3e',
 P:'7e7f63637f7e606060',Q:'3e7f6363636b677e3b',R:'7e7f63637e7c6e6763',
 S:'3e7f60603e03037f3e',T:'7f7f1c1c1c1c1c1c1c',U:'636363636363637f3e',
 V:'636363636336361c08',W:'6363636b6b6b7f3614',X:'6363361c081c366363',
 Y:'636336361c1c1c1c1c',Z:'7f7f03060c18307f7f',
 0:'3e7f63676b73637f3e',1:'0c1c3c0c0c0c0c3f3f',2:'3e7f63030e38707f7f',
 3:'7e7f03031e03037f7e',4:'060e1e3666667f0606',5:'7f7f607e7f03037f3e',
 6:'3e7f60607e7f637f3e',7:'7f7f03060c18181818',8:'3e7f63633e63637f3e',
 9:'3e7f637f3f03037f3e'
};
// Group adjacent pixels into strips once, including the lit upper edges.
function strips(rows){
 const runs=[];
 rows.forEach((bits,y)=>{
  for(let x=0;x<7;){
   if(!(bits&(64>>x))){x++;continue}
   const start=x;
   while(x<7&&bits&(64>>x))x++;
   runs.push([start,y,x-start])
  }
 });
 return runs
}
for(const [ch,data] of Object.entries(arcade)){
 const rows=data.match(/../g).map(pair=>parseInt(pair,16));
 arcade[ch]={face:strips(rows),edge:strips(rows.map((bits,y)=>bits&~rows[y-1]))}
}

// Work in backing pixels so each block has the same width, even at 2x
// and 3x detail. Only the space between letters changes with tracking.
export function arcadeHeading({rect,gradient},g,value,x,y,height,limit,colors,d,center=true){
 const text=String(value).toUpperCase();
 const advance=ch=>ch===' '?4:ch==='I'?6:8;
 let width=-1;
 for(const ch of text)width+=advance(ch);
 const unit=Math.max(1,Math.floor(d*Math.min(height/9,limit/width)));
 const top=Math.round(y*d-4.5*unit),depth=Math.max(1,Math.round(unit*.65));
 g.save();g.scale(1/d,1/d);
 const paint=gradient(top,9*unit,...colors);
 let left=Math.round(x*d-(center?width*unit/2:0));
 for(const ch of text){
  const glyph=arcade[ch];
  if(glyph){
   const origin=ch==='I'?left-unit:left;
   for(const [u,v,len] of glyph.face)rect(origin+u*unit,top+v*unit+depth,len*unit,unit,'#260d0a');
   for(const [u,v,len] of glyph.face)rect(origin+u*unit,top+v*unit,len*unit,unit,paint);
   for(const [u,v,len] of glyph.edge)rect(origin+u*unit,top+v*unit,len*unit,Math.ceil(unit/4),'#fff9d682')
  }
  left+=advance(ch)*unit
 }
 g.restore();
 return width*unit/d
}

// Each arena supplies one square view. Blend the departing scene over the
// destination, keeping names, scores and the clock out of the artwork.
export function createRecapView({surface,rect,txt,trophy,gradient,bone,gold,fire,recapArt,breakSeconds,landmarks,previewPage,portraitPage}){
 const heading=(...args)=>arcadeHeading({rect,gradient},...args,backdrop.scale);
 let backdrop;
 const requested=new Set(),faces=new Map();
 // Cache the downsampled idle frame, independent of snapshot objects and rank.
 function portrait(g,id,paint,x,y,w,h){
  const scale=Math.max(2,backdrop.scale),key=[id,paint[0],paint[1],w,h,scale].join('/');
  let face=faces.get(key);
  if(!face){
   const page=id>>3,idle=previewPage?.peek(page);
   if(previewPage&&!idle&&!requested.has(page)){
    requested.add(page);
    previewPage(page).catch(()=>{})
   }
   // The HUD page can supply the same idle frame offline or during loading.
   const strip=idle?idle(paint,id%8):portraitPage.peek(id>>2)?.(paint,id%4);
   if(!strip)return;
   const c=surface(w*scale,h*scale);
   c.imageSmoothingQuality='high';
   c.drawImage(strip,0,0,44*strip.height/40,strip.height,0,0,w*scale,h*scale);
   face=c.canvas;
   faces.set(key,face)
  }
  g.drawImage(face,x,y,w,h)
 }
 function compose(w,h,from,to,scale,current,next){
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
  // Use the arena's amethyst in the arch on both sides of the transition.
  // Coordinates follow the square illustration through cropping and scaling.
  function crystal(origin){
   const unit=size/1024;
   frostCrystal(c,landmarks,origin+402*unit,top+198*unit,240*unit)
  }
  if(from&&current.sheet==='frost')crystal(left+78-size);
  if(to&&next.sheet==='frost')crystal(left);
  const shade=c.createLinearGradient(0,0,w*.5,0);
  shade.addColorStop(0,'#0e0609');shade.addColorStop(.64,'#0e0609ee');shade.addColorStop(1,'#0e060900');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  const floor=c.createLinearGradient(0,h/2+17,0,h/2+118);
  floor.addColorStop(0,'#06040a00');floor.addColorStop(.45,'#06040abf');floor.addColorStop(1,'#06040ae0');
  c.fillStyle=floor;c.fillRect(0,0,w,h);
  return {canvas:c.canvas,w,h,from,to,scale}
 }
 function label(g,value,x,y,size,color,align,width,spacing=0){
  const d=backdrop.scale,n=String(value).length;
  const cell=Math.max(1,Math.min(Math.round(size*d),Math.floor(width*d/(6*n-1))));
  const tracking=Math.round(spacing*d),weight=cell>=3?1:0;
  const extra=Math.max(0,Math.floor((width*d-cell*(6*n-1))/n));
  const bold=Math.min(weight,extra),gap=Math.min(tracking,extra-bold);
  g.save();g.scale(1/d,1/d);
  txt(value,Math.round(x*d),Math.round(y*d-cell*3.5),cell,color,align,bold,1+gap/cell);
  g.restore();
  return (cell*(6*n-1)+bold*n+gap*(n-1))/d
 }
 function caption(g,x,y,text){
  const half=label(g,text,x,y,1.35,'#ffce75','center',156,2)/2+8;
  for(const s of [-1,1])rect(x+s*(half+11)-11,y,22,1,gold)
 }
 function draw(g,w,h,current,next,result,rows,count){
  const detail=g.canvas?g.canvas.width/w:1;
  const from=recapArt.peek(current.sheet),to=recapArt.peek(next.sheet);
  if(!backdrop||backdrop.w!==w||backdrop.h!==h||backdrop.scale!==detail||backdrop.from!==from||backdrop.to!==to)
   backdrop=compose(w,h,from,to,detail,current,next);
  g.drawImage(backdrop.canvas,0,0,w,h);
  g.save();
  // Read down the left column first in rooms with up to 32 seats.
  const split=rows.length>12,perColumn=Math.ceil(rows.length/(split?2:1));
  const step=Math.min(19,Math.floor(166/Math.max(1,perColumn)));
  const faceH=Math.min(step-2,split?12:16),faceW=Math.round(faceH*44/40);
  const x=Math.max(split?154:110,Math.round(w*(split?.25:.18))),gate=Math.round(w*.75);
  g.translate(0,Math.round((h-360)/2));
  caption(g,x,28,current.name);
  heading(g,result.outcome,x,62,38,split?280:200,[bone,'#ffbd68',fire]);
  for(let col=0;col<(split?2:1);col++){
   const left=split?x-144+col*149:x-100;
   const width=split?139:200;
   const fighterX=left+5,frags=left+(split?80:127),deathsX=left+(split?118:175);
   if(split)rect(left,90,width,20+perColumn*step,'#10090edf');
   const spacing=split?0:1;
   label(g,'FIGHTER',fighterX,99,1,bone,'left',58,spacing);
   label(g,'FRAGS',frags,99,1,bone,'center',split?32:42,spacing);
   label(g,'DEATHS',deathsX,99,1,bone,'center',split?38:46,spacing);
   rows.slice(col*perColumn,(col+1)*perColumn).forEach(({name,kills,deaths,self,color,avatar,paint},i)=>{
    const y=110+i*step;
    if(self){
     rect(left,y,width,step,'#801909ae');
     rect(left,y,width,1,fire)
    }
    rect(left,y+step,width,1,self?fire:'#63331f');
    const fighter=name.length>12?name.replace(/^BOT /,''):name;
    const size=split?1:step<17?1.25:1.4,middle=y+step/2;
    const inset=avatar==null?0:faceW+(split?2:4);
    if(inset)portrait(g,avatar,paint,fighterX,Math.round(middle-faceH/2),faceW,faceH);
    label(g,fighter,fighterX+inset,middle,size,color,'left',(split?62:102)-inset,.3);
    label(g,kills,frags,middle,size,bone,'center',32);
    label(g,deaths,deathsX,middle,size,bone,'center',32)
   })
  }
  // A pilot who joined during the break has no personal record for this round.
  if(result.highlights){
   const {peak,newStreak,newFrags,highlights}=result;
   label(g,'TOP STREAK '+peak,x-95,281,1.15,bone,'left',106,.6);
   if(newStreak||newFrags){
    trophy(x+25,274,.75);
    label(g,newStreak?'NEW BEST':'FRAG BEST',x+99,281,1,gold,'right',63,.5)
   }
   rect(x-95,291,194,1,'#c5873a');
   const lines=highlights.length?highlights:['PLACE '+result.place];
   lines.forEach((s,i)=>label(g,s,x-95,303+i*15,1.25,'#ffce75','left',194,.8))
  }
  if(current.theme===5)for(let i=0;i<5;i++){
   const lit=i<=breakSeconds-count;
   rect(gate-33+i*15,219,6,lit?9:4,lit?'#ffca4c':'#5b6497')
  }
  caption(g,gate,241,'UP NEXT');
  const tint=next.theme===5?'#7ecaff':next.theme===4?'#efbb53':next.theme===3?'#75e4c4':next.theme===1?'#74cdff':next.theme===2?'#ffaf30':fire;
  heading(g,next.name,gate,269,30,w*.41,['#fffdf0',tint]);
  for(const s of [-1,1])rect(gate+s*34-12,306,24,1,gold);
  heading(g,count,gate,306,23,22,['#ffe781',gold]);
  g.restore()
 }
 draw.release=()=>{backdrop=null;faces.clear();requested.clear()};
 return draw
}
