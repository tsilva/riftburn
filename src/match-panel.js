// Only load the in-match panel and end-of-round artwork on match intent.
export function matchPanel({rect,glow,bevel,gradient,bronze,skull,surface,sprite,txt,heavy,
 armorCap,slots,tierColors,supply,reloading,boosted,dim,
 palette,frenzy,empowered,human,pilotRow,bloodArt,king,colors,gold,bone,fire,breakSeconds}){
const {round,floor,sin,cos,min}=Math;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi));
// The grapnel's two hooked blades flank a central spike. Bake each palette
// once at HUD resolution so the only moving part is the recharge gauge.
const grapnel=[false,true].map(ready=>sprite(29,30,()=>{
 const colors=ready
  ?{'#':'#190e09',W:'#fff5cc',C:'#ffdc73',S:'#f9a526',s:'#913e0c',G:'#ffe594'}
  :{'#':'#100f15',W:'#d9d4ca',C:'#a39a91',S:'#716777',s:'#443e4a',G:'#b97937'};
 const rows=[
  '..............#',
  '..............W',
  '..............W',
  '.............#W#',
  '......###....#W#....###',
  '......W#.....CWC.....#W',
  '....#WS......CWC......SW#',
  '...#WW#.....#CWC#.....#WW#',
  '..#WWS#.....#SWS#.....#SWW#',
  '.#WWSS#.....#SWS#.....#SSWW#',
  '.#WCssS.....#SWS#.....SssCW#',
  '.WWC#.#......SWS......#.#CWW',
  '#CCS#........SWS........#SCC#',
  '#CCSS........SWS........sSCC#',
  '#CsSW.......#SSS#.......SSsC#',
  '#ssSWW#....##CSC##....#WWSss#',
  '.#ssSWW##.##WCSCW##.##WWSss#',
  '..#ssSSCCWWSCsSsCCWWCCSSss#',
  '...#ssssSSSSSsSsSSSSSssss#',
  '.....##sssssssssssssss##',
  '...........#sSSSs#',
  '............#SSss',
  '...........#GGGGG#',
  '...........#GGGGG#',
  '............#SSs#',
  '............#SSs#',
  '...........#WS#SW#',
  '...........#S#.#S#',
  '...........#sW#Ws#',
  '............#sss#'
 ];
 rows.forEach((row,y)=>[...row].forEach((key,x)=>{
  if(key!=='.')rect(x,y,1,1,colors[key])
 }))
}));
function paintStatus(g,p,capacity,streak,ammo){
 const fang=slots[0];
 statusPlate(g,p.hp/capacity,p.armor/armorCap);
 if(p.gun===fang||reloading(p)){
  heavy(p.gun===fang?'MELEE':'RELOAD',265,109,4.5,gold,'center')
 }else{
  const magazine=p.mag?.[p.gun];
  const icon=ammo[p.gun],scale=min(54/icon.width,46/icon.height);
  const w=round(icon.width*scale),h=round(icon.height*scale);
  g.drawImage(icon,175-round(w/2),126-round(h/2),w,h);
  statusCounter(258,magazine??p.ammo[p.gun],null,'ammo');
  if(magazine!=null)txt(boosted(p)?'INF':'/'+(p.ammo[p.gun]-magazine),338,116,3.3,bone,'center',3,1,3.6)
 }
 statusCounter(887,p.hp,'HEALTH','health');
 statusCounter(1232,p.armor,'ARMOR','armor');
 statusCounter(1918,p.kills,streak>=2?streak+' STREAK':'FRAGS','frags');
 for(const [j,k] of slots.entries()){
  const x=172+j*38,selected=k===p.gun;
  if(selected)bevel(x-17,164,34,27,'#ffe48a','#ffb41e','#7c4509');
  else rect(x-17,164,34,27,'#211d1d');
  txt(j,x,167,3,selected?'#2d1907':k===fang?bone:supply(p,k)?tierColors[j-1]:p.owned&(1<<k)?dim:'#8d8381','center',4)
 }
}
function statusPlate(g,hp,armor){
 g.clearRect(0,0,2111,201);
 g.drawImage(statusFrame,0,0);
 // Both gauges empty toward the portrait. Crop instead of compressing
 // the segments, so the illuminated divisions never shift.
 const red=round(350*clamp(hp)),blue=round(350*clamp(armor));
 if(red)g.drawImage(bronze,350-red,201,red,37,801-red,152,red,37);
 if(blue)g.drawImage(bronze,350,201,blue,37,1312,152,blue,37)
}
// Bake the lowered bronze plates once. Only the bevels between plates
// slope. Both meter recesses and their moving fills stay horizontal.
function makeStatusFrame(){
 const g=surface(2111,201);
 for(const right of [false,true]){
  // Measure from each outer edge, preserving the original lighting.
  const x=(i,w)=>right?2111-i-w:i;
  function plate(start,end,drop){
   const w=end-start,left=x(start,w);
   g.drawImage(bronze,left,0,w,201-drop,left,drop,w,201-drop)
  }
  function join(start,end,from,to){
   for(let i=start;i<end;i++)plate(i,i+1,round(from+(to-from)*(i-start)/(end-start)))
  }
  plate(0,411,40);
  join(411,448,40,54);
  plate(448,802,54);
  join(802,825,54,33);
  plate(825,951,33);
  // Continue the flat lip to the inner bevel using the same bronze texture.
  g.clearRect(x(473,287),54,287,98);
  for(let i=473;i<760;i++){
   const trim=i<632?i:1264-i,rise=round(10*clamp((i-744)/16));
   g.drawImage(bronze,x(trim,1),80,1,18,x(i,1),134-rise,1,18+rise)
  }
  g.drawImage(bronze,x(950,1),85,1,81,x(951,105),96,105,105)
 }
 // Keep the original portrait rim above the lowered health and armor panels.
 g.beginPath();
 for(const [x,y] of [[944,0],[1167,0],[1167,54],[1155,71],[1155,172],[1180,201],[931,201],[956,172],[956,71],[944,54]])g.lineTo(x,y);
 g.closePath();g.clip();g.drawImage(bronze,0,0);
 return g.canvas
}
// Build the hundreds of narrow bevel strips during match preparation.
const statusFrame=bronze&&makeStatusFrame();
const digitPaint={
 ammo:['#79350e','#fff4ba','#ffdb71','#ffb125','#d57812'],
 health:['#74050c','#ffaca1','#ff4034','#ff1012','#c30710'],
 armor:['#074573','#dcffff','#70faff','#24d4f1','#1290c4'],
 frags:['#715340','#ffffff','#fffde3','#ffe8be','#d5b38f']
};
function statusCounter(x,n,label,kind){
 const [shade,edge,top,middle,base]=digitPaint[kind];
 const ammo=kind==='ammo',y=ammo?104:kind==='frags'?103:96;
 // Leave room for three digits and shrink only a signed or longer score.
 const size=min(ammo?5:5.4,18/String(n).length),thick=round(size*1.6),sy=ammo?6:7;
 const digits=(dx,dy,color)=>txt(n,x+dx,y+dy,size,color,'center',thick,1.3,sy);
 digits(3,5,'#090507');digits(0,3,shade);digits(0,-1,edge);
 digits(0,0,gradient(y,sy*7,top,middle,base));
 if(label){
  const scale=min(2.8,17/label.length);
  txt(label,x,y+63,scale,bone,'center',round(scale),1,3)
 }
}
const eyeLines=[13,12,16,16],lipLines=[27,25,30,30];
function portrait(g,p,clock,medal,pain,smirk,streak,yawHit,ink){
 const rage=!p.dead&&frenzy(p),heat=p.heat||0;
 const revenge=medal?.revenge&&clock-medal.time<1.6;
 const escape=p.hp<=20&&pain<=0&&smirk<=0;
 const hurt=pain>0&&!p.dead&&!rage,grin=!hurt&&!escape&&(smirk>0||heat>=50||streak>=3||revenge);
 const frame=p.dead?3:hurt||rage||revenge?2:grin?1:0;
 const side=hurt?Math.sign(sin(yawHit-p.angle)):0;
 g.save();g.translate(978,34);g.scale(156/44,138/40);
 g.beginPath();
 for(const [x,y] of [[3,0],[41,0],[44,3],[44,37],[41,40],[3,40],[0,37],[0,3]])g.lineTo(x,y);
 g.closePath();g.clip();
 if(!pilotRow){
  rect(0,0,44,40,palette(p)[2]);skull(22,20,1.4,palette(p)[1]);g.restore();return
 }
 const avatar=p.suit??p.id,strip=pilotRow(palette(p),avatar);
 if(hurt){
  rect(0,0,44,40,'#b52110');
  g.translate(2*side,1)
 }
 // Keep wounds, eye movement and knockback in the original 44 × 40 space.
 const width=strip.width/4;
 g.imageSmoothingEnabled=false;
 g.drawImage(strip,width*frame,0,width,strip.height,0,0,44,40);
 if(!p.dead){
  if(heat>=25||rage){
   const intensity=rage?1:heat/125;
   g.save();g.globalCompositeOperation='lighter';g.globalAlpha=intensity;
   for(const x of [0,44])glow(x,21,24,'#ff4400ac');
   g.restore()
  }
  if(escape){
   const y=8+floor(clock*12)%16;
   rect(38,y,2,4,'#1a415c');rect(38,y+2,1,2,'#9ccff5')
  }
  if(revenge)for(const x of [1,41])rect(x,3,2,34,'#ff501b');
  // The new sheets include nonhuman faces. Preserve their painted eyes and mouths.
  const y=eyeLines[avatar]??16,gaze=round(sin(clock*2.35)*.72);
  for(const x of [14,29]){
   if(empowered(p)||rage||revenge){
    glow(x,y,8,'#ff1500');rect(x-3,y,7,2,'#ff501d');rect(x-2,y,5,1,'#fffada')
   }else if(avatar<4&&!hurt&&!(avatar===2&&x===14)){
    if(heat>=75){
     glow(x,y,6,'#ff3e00');rect(x-2,y,5,1,'#ffef7a')
    }else if(clock%3.2<.11||p.hp<25&&x===29){
     rect(x-3,y-1,7,3,'#451811');rect(x-3,y,7,1,'#170909')
    }else{
     rect(x-2,y,5,1,'#ffdea6');
     rect(x-1+gaze,y-1,3,3,'#1d0d0a');rect(x+gaze,y-1,1,1,'#b77948')
    }
   }
  }
  if(avatar<4&&!hurt&&!grin&&(heat>=25||p.burst>0||p.hp<28)){
   // Show clenched teeth without changing the open eyes or the jawline.
   const lip=lipLines[avatar];
   rect(17,lip,10,2,'#390b09');rect(18,lip,8,1,'#f1bc8c')
  }
 }
 // Rebuild wounds from health so healing never leaves marks in the cache.
 bloodArt.portrait(g,p.hp,ink);
 g.restore()
}
// The server owns the five-second countdown. Interpolate within each
// accepted second so late joins and skipped snapshots catch up immediately.
let coronation,scenePreview;
function throne(g,center,h,W,solo,tNow,recap,roundId,mapId,nextIn,winner,champion,upcoming){
 const {art}=upcoming;
 const elapsed=solo?0:breakSeconds-nextIn;
 if(!coronation||coronation.result!==recap.result||coronation.round!==roundId||coronation.map!==mapId){
  coronation={round:roundId,map:mapId,result:recap.result,start:tNow-elapsed}
 }
 const age=solo?tNow-coronation.start:clamp(tNow-coronation.start,elapsed,elapsed+1);
 const open=solo?0:clamp((age-4.06)/.88);
 if(!solo){
  rect(0,0,W,h,'#0e061699');
  if(open&&art){
   if(scenePreview?.map!==upcoming.theme){
    const c=surface(480,144),data=c.createImageData(480,144),dest=new Uint32Array(data.data.buffer);
    for(let i=0;i<144;i++)dest.set(art.horizon.subarray((74+i)*1536,(74+i)*1536+480),i*480);
    c.putImageData(data,0,0);
    scenePreview={map:upcoming.theme,canvas:c.canvas}
   }
   const gap=round(W*.5*open);
   g.save();g.beginPath();g.rect(W/2-gap,0,gap*2,h);g.clip();
   g.drawImage(scenePreview.canvas,0,0,W,h);g.restore();
   for(const side of [-1,1])rect(W/2+side*gap,0,2,h,'#fff0aa')
  }else if(!open)scenePreview=null
 }
 if(!winner&&!champion)return;
 const y=solo?20:round(h/2)-125;
 const paint=winner?palette(winner):colors[0],accent=paint[1];
 // Keep the sockets dark. Only the backdrop takes the winner’s color.
 const k=clamp((age-.48)*2.1),height=round(40*k);
 g.save();g.translate(round(center),y);
 const strip=winner&&pilotRow&&human(winner)&&pilotRow(paint,winner.suit??winner.id,true);
 if(strip&&height<40){
  const scale=strip.height/40;
  g.drawImage(strip,0,height*scale,44*scale,(40-height)*scale,-22,height-20,44,40-height)
 }
 if(height||!strip){
  g.save();g.beginPath();g.rect(-30,-20,60,strip?height:40);g.clip();
  glow(0,1,29,accent+'82');
  king(g);
  g.restore()
 }
 for(const side of [-1,1]){
  const pull=round(clamp((age-1.3)*.65)*10);
  for(let i=0;i<11;i++){
   const x=side*(34+i*12+pull),v=round((11-i)*(.92-pull*.087));
   bevel(x-8,v-4,17,8,'#ceaf84','#59434b','#180f22');
   rect(x-5,v-2,10,3,'#211624');rect(x+4,v-1,8,2,'#947060')
  }
 }
 if(age>=2.6){
  const n=clamp((age-2.6)*2);
  for(const s of [-1,1]){
   const x=s*44;
   for(let j=0;j<round(9*n);j++)rect(x+(j%3)-1,j-4,2,1,'#ffcb5c');
   if(age<3.6)for(let i=0;i<12;i++){
    const d=(age-2.6)*28;
    rect(x+cos(i*2.4)*d,sin(i*2.4)*d+d*d*.025,2,2,i%2?gold:fire)
   }
  }
 }
 g.restore()
}
return {portrait,throne,paintStatus,grapnel}
}
