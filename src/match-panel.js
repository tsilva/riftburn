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
 bloodArt.portrait(g,p.hp,ink,avatar);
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
    const {pixels,width,height,repeats}=art.horizon;
    for(let y=0;y<144;y++){
     const row=Math.floor((74+y)*height/256)*width;
     for(let x=0;x<480;x++)dest[y*480+x]=pixels[row+Math.floor(x*width*repeats/1536)%width]
    }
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
// Construct the minimap and world pickup icons together on match entry.
function createMinimap({N,layouts,lifts,ammoColors,humanColors,black,wall,indexAt,levelOf,
 needsAmmo,rank,phantom,renderPose,powers,free,poly}){
const {abs,atan2}=Math,TAU=Math.PI*2;
const tilePixels=2,mapPixels=N*tilePixels;
// A dark outline separates minimap icons from both ice and lava.
function mapIcon(rows,color,accent=bone){
 const ctx=surface(rows[0].length+2,rows.length+2);
 for(const outline of [true,false]){
  rows.forEach((row,y)=>[...row].forEach((pixel,x)=>{
   if(pixel==='.')return;
   ctx.fillStyle=outline?black:pixel==='*'?accent:color;
   if(outline){
    ctx.fillRect(x,y+1,3,1);ctx.fillRect(x+1,y,1,3)
   }else ctx.fillRect(x+1,y+1,1,1)
  }))
 }
 return ctx.canvas
}
const mapItems={
 berserk:mapIcon(['..###..','.#####.','#*###*#','#**#**#','#######','.#####.','..###..'],'#ff1428','#fff'),
 h:mapIcon(['..#..','..#..','#####','..#..','..#..'],'#ff6565'),
 a:mapIcon(['#####','#...#','##.##','.###.','..#..'],'#60eeff'),
 portal:mapIcon(['.###.','#.*.#','#***#','#.*.#','.###.'],'#45ffff','#ca78ff'),
 ramp:mapIcon(['#..#..','.#..#.','..#..#','.#..#.','#..#..'],'#ffcf36')
};
const mapAmmo=[
 ['#.#.#','#.#.#','#.#.#','*.*.*'],['.*.*.','#####','#*#*#','#####'],
 ['..*..','.###.','.###.','#####','#...#'],['.*.*.','.#.#.','.#.#.','#####'],
 ['.###.','..*..','#####','..*..','.###.'],['.#.#.','##.##','*#.#*','##.##']
].map((rows,k)=>mapIcon(rows,ammoColors[k]));
const mapGuns=tierColors.map(c=>mapIcon(['######','#####.','.#....','.#....'],c));
const mapLifts=lifts.map(lift=>lift&&mapIcon(['..#..','.###.','#.#.#','..#..','#####'],lift.color));
const mapBots=colors.map(c=>mapIcon(['.###.','#####','#.#.#','.###.','.#.#.'],c[1]));
const mapHumans=humanColors.map(c=>mapIcon(['.###.','#####','#***#','#...#','.###.'],c[1],'#9aeaff'));
function stamp(g,icon,x,y,size=.75){
 const w=round(icon.width*size),h=round(icon.height*size);
 g.drawImage(icon,x-floor(w/2),y-floor(h/2),w,h)
}
function mapFloor(level,lower=false){
 const {id:mapId,map,terrain,steps}=level;
 const theme=layouts[mapId].theme;
 const floors=[['#483239','#956036','#326376'],['#1a3355','#376a92','#7495af'],['#393640','#8c4532','#ac6a21'],['#185566','#4a5967','#95633d'],['#62273a','#97503c','#dac291'],['#25396f','#396cb3','#ce8a42']][theme];
 const g=surface(mapPixels,mapPixels);
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 rect(0,0,mapPixels,mapPixels,'#140f17');
 for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
  const px=x*tilePixels,py=y*tilePixels;
  if(wall(x,y,map)){
   if(!wall(x,y+1,map))rect(px,py+tilePixels-1,tilePixels,1,'#856955');
   continue
  }
  const i=indexAt(x+.5,y+.5),span=level.spans[i],under=lower&&span;
  const z=under?span.low:span?.top??terrain[i];
  const tint=theme===1?'#45bada':'#932e1a';
  const color=theme===5&&z>2.16?'#239997':z<0?tint:theme===2&&z>=5?'#ffcd61':floors[levelOf(z)];
  rect(px,py,tilePixels,tilePixels,map[y][x]==='~'?(theme===3?'#23758b':theme===1?'#67cfe4':'#d34412'):color);
  if(under){
   rect(px,py,tilePixels,tilePixels,theme===5?'#44c4c8':theme===1?'#77e4f2':'#cd6736');
   continue
  }
  if(span&&span.kind!=='crypt')rect(px,py+1,tilePixels,1,'#93d1dc');
  if(steps[i]===2)rect(px+1,py,1,tilePixels,'#ffcb71');
  if(steps[i]===1)rect(px,py+1,tilePixels,1,'#ffcb71')
 }
 for(const [x,y,dx,dy] of layouts[mapId].portals)stamp(g,mapItems.portal,x*tilePixels+1+dx,y*tilePixels+1+dy);
 for(const [x,y,tier] of layouts[mapId].fields)stamp(g,mapLifts[tier],x*tilePixels+1,y*tilePixels+1);
 for(const [x,y,dx,dy] of layouts[mapId].ramps){
  g.save();g.translate(x*tilePixels+1,y*tilePixels+1);g.rotate(atan2(dy,dx));
  stamp(g,mapItems.ramp,0,0);g.restore()
 }
 return g.canvas
}
function draw(g,activeLevel,me,players,enemyDrops,powerDrop,powerArt,clock){
 const {id:mapId,terrain,steps,levelNames,drops}=activeLevel;
 const scale=tilePixels;
 g.save();g.translate(16,12);
 rect(-2,-2,mapPixels+4,mapPixels+16,'#0e0a0cbf');
 const index=indexAt(me.x,me.y),span=activeLevel.spans[index];
 const theme=layouts[mapId].theme,crypt=me.z<0&&theme===0;
 const under=span&&me.z<span.top,ravine=theme===1&&me.z<0;
 g.drawImage(theme&&(under||ravine)?activeLevel.lowerMini:activeLevel.mini,0,0);
 g.imageSmoothingEnabled=true;
 if(crypt){
  rect(16*scale,16*scale,5*scale,5*scale,'#140f17');
  for(let y=16;y<=20;y++)for(let x=16;x<=20;x++){
   if(activeLevel.spans[indexAt(x,y)])rect(x*scale,y*scale,scale,scale,'#ae4930')
  }
 }
 for(const group of [drops,enemyDrops])for(const d of group)if(d.t<=0){
  const x=floor(d.x*scale),y=floor(d.y*scale);
  g.globalAlpha=(d.x-me.x)**2+(d.y-me.y)**2>81?(d.k==='w'?.68:.4):1;
  if(d.k==='i'){
   if(needsAmmo(me,d.gun))stamp(g,mapAmmo[d.gun],x,y)
  }else stamp(g,d.k==='w'?mapGuns[rank(d.gun)-1]:mapItems[d.k],x,y)
 }
 g.globalAlpha=1;
 for(const q of players)if(q!==me&&!q.dead&&!phantom(q)){
  const pose=renderPose(q),x=floor(pose.x*scale),y=floor(pose.y*scale);
  stamp(g,q.peer?mapHumans[q.color??q.slot]:mapBots[q.id],x,y);
  if(abs(pose.z-me.z)>.48)rect(x-1,y+(pose.z>me.z?-4:4),3,1,bone)
 }
 if(powerDrop?.x!=null){
  const x=floor(powerDrop.x*scale),y=floor(powerDrop.y*scale),pulse=clock%1;
  const tint=powers[powerDrop.kind].color;
  glow(x,y,12+4*sin(clock*TAU),tint+'ee');
  g.save();g.globalAlpha=1-pulse;g.strokeStyle=tint;g.lineWidth=1.5;
  g.beginPath();g.arc(x,y,6+8*pulse,0,TAU);g.stroke();g.restore();
  stamp(g,powerArt.marks[powerDrop.kind]??mapItems.berserk,x,y)
 }
 const above=span&&me.z>=span.top;
 const z=under?span.low:above?span.top:terrain[index],layer=levelOf(z);
 const pulpit=!theme&&terrain[index]>2&&!steps[index];
 const name=crypt?'CRYPT':ravine?(under?'VAULT':'RAVINE'):
  under&&theme===5?'PASSAGE':under&&theme===2?'SERVICE':!under&&steps[index]?'STAIRS':pulpit?'PULPIT':
  above&&span.kind==='service'?'CATWALK':
  above&&!['crypt','slit','window','arch'].includes(span.kind)?span.kind.toUpperCase():levelNames[layer];
 const floorName=theme===5&&z>2.16?'L4':crypt||ravine?'B1':pulpit?'L4':theme===2&&z>2.16?(z>3.6?'L5':'L4'):'L'+(layer+1);
 txt(name,1,mapPixels+4,1,bone,'left',1);
 txt(me.air?'AIR':!free(me.x,me.y)?'ROOF':floorName,mapPixels-1,mapPixels+4,1,layer===2?'#9cf6ff':gold,'right',1);
 g.translate(me.x*scale,me.y*scale);g.rotate(me.angle);
 poly(black,7,0,-5,-5,-3,0,-5,5);poly('#fffef3',5,0,-3,-3,-2,0,-3,3);g.restore()
}
return {mapAmmo,mapItems,mapFloor,draw}
}
return {portrait,throne,paintStatus,grapnel,createMinimap}
}
