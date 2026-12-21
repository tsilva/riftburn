// Only load the in-match panel and end-of-round artwork on match intent.
export function matchPanel({rect,glow,bevel,gradient,stud,skull,sprite,surface,txt,heavy,
 palette,frenzy,empowered,human,pilotRow,bloodArt,king,colors,gold,bone,fire,breakSeconds}){
const {round,floor,sin,cos,min}=Math;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi));
// Bake the mottled metal once. Clip the end plates to the viewport, but
// keep all the hardware and markings at the native pixel resolution.
const bar=sprite(640,50,()=>{
 rect(0,0,640,50,gradient(0,50,'#595456','#403c41','#302e36'));
},24);
function statusPlate(g,left,right){
 const width=right-left;
 bevel(left,0,width,50,'#c5b7a3','#847d77','#100e12');
 bevel(left+1,1,width-2,48,'#938c85','#3c373d','#242027');
 for(let x=left+2;x<right-2;x+=bar.width){
  const w=min(bar.width,right-2-x);
  g.drawImage(bar,0,2,w,46,x,2,w,46)
 }
 for(let j=0;j<width/9;j++){
  const x=left+3+(j*37+width)%(width-9),y=3+(j*19+width)%41;
  rect(x,y,4,1,'#17101c72');rect(x+1,y+1,3,1,'#efcb9940');
  if(j%3===0){rect(x,y-2,1,3,'#170f1877');rect(x,0,4,1,'#504041')}
 }
 for(const x of [left+5,right-6])for(const y of [5,44])stud(x,y)
}
const digitPaint={
 ammo:['#79350e','#fff4ba','#ffdb71','#ffb125','#d57812'],
 health:['#74050c','#ffaca1','#ff4034','#ff1012','#c30710'],
 armor:['#074573','#dcffff','#70faff','#24d4f1','#1290c4'],
 frags:['#715340','#ffffff','#fffde3','#ffe8be','#d5b38f']
};
function statusCounter(x,n,label,kind='ammo'){
 const [shade,edge,top,middle,base]=digitPaint[kind];
 const size=n==='MELEE'?2.5:3;
 // A hard shadow and one bright upper edge keep the digits legible on steel.
 txt(n,x+2,10,size,'#100a0e','center',4,1,3.5);
 txt(n,x,8,size,shade,'center',4,1,3.5);
 txt(n,x,6,size,edge,'center',4,1,3.5);
 txt(n,x,7,size,gradient(7,24,top,middle,base),'center',4,1,3.5);
 heavy(label,x,36,1,bone,'center',label.length>12?1:1.5)
}
const eyeLines=[13,12,16,16],lipLines=[27,25,30,30];
function portrait(g,p,clock,medal,pain,smirk,streak,yawHit){
 const rage=!p.dead&&frenzy(p),heat=p.heat||0;
 const revenge=medal?.revenge&&clock-medal.time<1.6;
 const escape=p.hp<=20&&pain<=0&&smirk<=0;
 const hurt=pain>0&&!p.dead&&!rage,grin=!hurt&&!escape&&(smirk>0||heat>=50||streak>=3||revenge);
 const frame=p.dead?3:hurt||rage||revenge?2:grin?1:0;
 const side=hurt?Math.sign(sin(yawHit-p.angle)):0;
 g.save();g.translate(298,5);g.beginPath();g.rect(0,0,44,40);g.clip();
 if(!pilotRow){
  rect(0,0,44,40,palette(p)[2]);skull(22,20,1.4,palette(p)[1]);g.restore();return
 }
 const avatar=p.suit??p.id,strip=pilotRow(palette(p),avatar);
 if(hurt){
  rect(0,0,44,40,'#b52110');
  g.translate(2*side,1)
 }
 g.drawImage(strip,44*frame,0,44,40,0,0,44,40);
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
 bloodArt.portrait(g,p.hp);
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
 // Wipe through the portrait in whole rows, then ignite the eyes.
 const k=clamp((age-.48)*2.1),height=round(40*k);
 g.save();g.translate(round(center),y);
 const strip=winner&&pilotRow&&human(winner)&&pilotRow(paint,winner.suit??winner.id,true);
 if(strip&&height<40)g.drawImage(strip,0,height,44,40-height,-22,height-20,44,40-height);
 if(height||!strip){
  g.save();g.beginPath();g.rect(-30,-20,60,strip?height:40);g.clip();
  glow(0,1,29,paint[0]+'9a');
  g.scale(1.37,1.37);king(rect,0,-13,age>1?accent:'#29111a');
  if(age>1)for(const side of [-1,1])glow(side*4,2,5,accent+'df');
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
return {portrait,throne,statusPlate,statusCounter}
}
