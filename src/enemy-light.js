import {poseEnemy,chestDrop} from './enemy-motion.js';

// Pixel anchors follow the actual atlas cells, including the shared side poses.
// Per tier: ten frontal frames, six three-quarter frames, then six profiles.
// A missing pair means that the feature is hidden (e.g. behind a raised fist).
const lamps=[
 [
  [[80,83,83,83,87,81,83,92,81,82,87,81,91,102,80,69,86,102,77,62],
   [95,81,91,81,93,92,96,86,94,80,86,79],[97,78,97,80,110,91,106,82,96,78,95,78]],
  [[82,38,84,36,78,40,78,37,84,40,84,37,85,47,90,35,83,49],
   [92,42,93,40,92,48,93,44,0,0,94,44],[97,43,98,36,107,48,105,43]],
  [[83,46,83,44,84,47,85,44,85,46,91,45,87,45,86,42,80,55,73,39],
   [91,44,93,44,91,43,96,44,99,51,90,43],[93,47,99,46,90,43,95,43,94,48,87,42]],
  [[80,72,80,82,81,83,81,82,81,78,81,84,85,81,80,78,81,81,70,80],
   [89,79,98,91,100,70,101,68,109,86,103,87],[94,82,94,88,102,73,106,69,92,88,102,80]],
  [[81,31,80,35,82,35,85,36,81,33,83,31,83,33,90,31,86,41,75,25],
   [93,34,93,35,83,34,86,34,94,43,81,34],[87,34,87,36,85,34,89,34,81,44,80,34]]
 ],
 [
  [[81,81,80,80,81,82,81,84,83,83,81,83,78,101,80,74,80,99,79,69],
   [97,85,97,90,97,86,96,83,108,93,101,74],[106,84,101,91,113,84,108,80,106,97,112,72]],
  [[85,73,85,74,81,71,81,82,85,71,92,69,87,94,83,49,83,97,72,39],
   [101,65,112,64,111,69,112,63,117,69,117,59],[125,57,120,56,126,62,126,56,119,70,135,49]],
  [[82,38,81,41,86,39,84,40,83,44,88,37,83,47,81,38,88,44,77,31],
   [92,54,94,53,92,48,93,48,92,60,87,51],[94,57,97,53,101,46,97,45,101,62,94,47]],
  [[82,40,82,50,80,53,81,46,83,35,82,40,92,41,80,40,81,38,59,35],
   [100,39,105,55,100,37,104,43,114,42,100,37],[124,43,121,59,110,36,117,40,120,57,108,36]],
  [[114,61,113,60,115,60,117,65,114,62,124,62,122,77,127,59,128,69,123,46],
   [128,69,131,72,129,67,133,67,131,74,127,65],[137,71,132,74,130,68,129,66,133,80,124,70]]
 ],
 [
  [[80,74,80,71,84,74,83,70,80,70,83,70,84,83,82,93,83,97],
   [80,72,79,71,73,70,74,65,77,81,75,73],[77,70,80,70,81,70,85,68,86,80,81,74]],
  [[81,53,79,48,82,55,82,51,81,51,80,52,80,69,0,0,0,0,90,43],
   [90,48,92,51,90,49,92,48,99,62,92,52],[94,49,98,53,103,52,106,52,105,63,100,51]],
  [[82,46,84,48,86,49,87,47,85,45,85,44,96,63,91,52,90,55,89,35],
   [94,42,95,46,96,44,102,45,102,56,93,46],[99,44,100,45,103,47,108,46,104,56,99,45]],
  [[86,48,80,47,76,59,81,65,87,53,76,56,81,53,80,42,81,53,82,50],
   [87,57,90,63,89,59,89,64,94,63,89,55],[87,55,90,65,0,0,0,0,89,67]],
  [[83,59,82,55,84,59,82,55,83,58,81,60,83,72,83,66,83,70,85,53],
   [86,61,88,62,88,61,89,59,89,77,88,61],[87,63,86,62,0,0,0,0,87,70]]
 ]
];
// Base eye locations before the baked chest drop. Recoil follows the
// extended attack painting, including its new face position.
function addAnchors(rows){
 lamps.push(rows.map(([front,angle,side,wind,hit])=>[front,angle,side].map((point,i)=>
  Array.from({length:10},(_,pose)=>!i&&(pose===7||pose===8)?hit:!i&&pose===6?wind:point).flat())))
}
addAnchors([
 [[80,86],[98,90],[103,91],[80,86],[80,83]],
 [[83,32],[99,35],[114,37],[86,35],[100,39]],
 [[86,48],[92,47],[96,47],[85,65],[85,54]],
 [[80,58],[93,58],[102,59],[80,55],[80,55]],
 [[71,22],[85,22],[89,22],[78,23],[76,23]]
]);
addAnchors([
 [[80,96],[89,97],[95,97],[80,97],[80,96]],
 [[82,60],[96,60],[114,62],[83,75],[82,61]],
 [[83,50],[86,49],[89,48],[88,57],[84,53]],
 [[80,71],[84,72],[88,72],[81,72],[80,72]],
 [[78,33],[87,31],[95,29],[78,33],[82,35]]
]);
addAnchors([
 [[80,102],[91,102],[104,105],[80,98],[80,105]],
 [[85,54],[97,54],[104,54],[88,66],[88,61]],
 [[76,48],[88,49],[89,51],[76,47],[66,51]],
 [[80,66],[88,64],[94,65],[80,65],[80,65]],
 [[80,32],[85,30],[87,31],[80,37],[81,33]]
]);
const lightingColors=[
 {tint:[1,.77,.39],glow:'#ff470c',core:'#fff2a1'},
 {tint:[.64,.8,1],glow:'#ff209c',core:'#fff4ff'},
 {tint:[.97,.87,.56],glow:'#04ffd4',core:'#dbffea'},
 {tint:[1,.94,.68],glow:'#ffe421',core:'#ffffad'},
 {tint:[1,.92,.79],glow:'#d7fa28',core:'#ffffaa'},
 {tint:[1,.94,.83],glow:'#35eaff',core:'#fff8cb'}
];
// Radius, horizontal stretch, optional half-spacing of paired eyes.
const features=[
 [[3.8,1.25,6],[3.5,2.1,7],[3,1.6],[9.5,1.3],[3,1.4,4]],
 [[9,1],[4.2,1.3,8],[7.5,.75],[8,1.5],[7,1]],
 [[5.8,1,21],[5.5,3],[5.3,3.1],[5,2.2],[7,1.6]],
 [[3,1,22],[7,1],[2,1.4,3],[8,1],[2,1,3]],
 [[6,1.8],[2,1,6],[3,2],[6,1.2],[2,1,3]],
 [[4,1.2],[5,1.5],[4,1],[6,1.2],[2,1,6]]
];

// Glints on the actual weapons, in atlas pixels like the eye lights above.
// Each pair of rows follows windup and contact, front through side view.
// Leave the back unlit where the body hides the striking surface.
const strikeLights=[
 {
  1:['#ff6015',17,[[94,51],[85,43],[82,48]],[[80,44],[80,48],[76,43]]],
  2:['#ff6616',17,[[54,47],[108,70],[123,68]],[[58,61],[86,69],[125,68]]],
  5:['#ffc124',15,[[125,51],[126,52],[123,53]],[[130,46],[123,51],[120,49]]]
 },
 {
  1:['#50cdff',9,[[50,77,101,64],[111,61],[112,66]],[[47,49,115,49],[106,113,139,112],[115,116,146,112]]],
  2:['#40beff',10,[[65,99,97,99],[104,83],[119,82]],[[61,49,100,49],[104,73],[119,73]]],
  5:['#55dfff',17,[[122,77],[131,74],[130,80]],[[127,59],[127,65],[124,70]]]
 },
 {
  1:['#ffaf58',8,[[67,74,95,74],[123,61],[133,62]],[[70,94,96,94],[119,80],[130,80]]],
  2:['#ff921f',14,[[61,65,101,65],[111,93],[117,91]],[[58,115,103,115],[106,115],[119,115]]],
  4:['#ff7915',15,[[62,86,80,89,98,86],[78,95,95,90,112,83],[49,94,65,94,81,94]],[[59,70,80,70,101,70],[66,85,87,83,104,80],[69,91,85,91,101,91]]],
  5:['#ff771c',13,[[67,32,93,32],[66,31,89,31],[56,25,75,25]],[[69,29,91,29],[57,17,76,17],[51,19,66,21]]]
 }
];

strikeLights.push({
 1:['#ffdf31',9,[[80,88]],[[80,97]]],
 2:['#ffcb41',16,[[56,71]],[[55,62]]],
 5:['#fff043',16,[[119,70]],[[120,62]]]
});

strikeLights.push({
 1:['#ff5a14',8,[[80,97]],[[80,96]]],
 2:['#ffd638',9,[[47,19,116,19]],[[44,12,112,12]]],
 5:['#ff2247',14,[[77,54]],[[87,66]]]
});
strikeLights.push({
 1:['#37cfff',8,[[81,92]],[[80,93]]],
 2:['#ffb526',10,[[36,65]],[[111,93]]],
 5:['#ff8b18',14,[[80,53]],[[63,87]]]
});

// The Foreman's spin-up and mortar attack use the same poses. The
// rotating hot spot belongs on the barrel, separate from the launch tubes.
const rotaryMuzzle=[[[40,91],[65,97],[139,65]],[[43,75],[74,79],[120,73]]];

// Find the bulk of the painted body before adding sparks or projecting a
// half turn. Short crawlers, hovering enemies and collapsed poses can occupy
// very different parts of a tile. Ignore outlying wings and long barrels.
function woundSpots(pixels){
 const data=pixels.data;
 let n=0,sx=0,sy=0,xx=0,yy=0;
 for(let y=1;y<128;y+=3)for(let x=32;x<128;x+=3){
  if(data[4*(y*160+x)+3]<180)continue;
  n++;sx+=x;sy+=y;xx+=x*x;yy+=y*y
 }
 if(!n)return;
 const cx=sx/n,cy=sy/n;
 const dx=Math.round(Math.min(24,Math.sqrt(xx/n-cx*cx)));
 const dy=Math.round(Math.min(13,Math.sqrt(yy/n-cy*cy)*.48));
 const x=Math.round(cx),y=Math.round(cy);
 return [x-dx,y-dy,x,y+dy,x+dx,y-dy+3]
}

// Use the painted brow or eyes before the half-turn projection. Rear
// views and obscured faces have no lights, so find the crown between
// the shoulders, skipping isolated sparks and narrow horn tips.
function stainHead({data,head},stage,img,id,coords,pose,drop,cx){
 const {tier,column,frame,brow}=img;
 const r=tier===1?5:7;
 if(brow)return head(brow[0],brow[1]+drop+(id===2?9:0),stage,r);
 if(frame<14&&coords?.[pose*2]){
  let x=coords[pose*2],y=coords[pose*2+1]+drop-6;
  // The flier lamps sit on the lantern and abdomen. The sniper's
  // profile lens projects beyond the brim of its helmet.
  if(tier===4&&id===0)y-=19;
  if(tier===4&&id===4){x+=column*6;y-=17}
  if(id===1&&tier===2&&!column)y-=7;
  if(id===5&&tier===3&&column===2){x-=11;y-=6}
  return head(x,y,stage,r)
 }
 const x=column===3?cx+7:cx;
 // Skip the flame rising above the Crucible crawler.
 const top=!id&&tier===1&&frame<14?60:0;
 for(let y=top;y<123;y++){
  let count=0,sum=0;
  for(let u=x-10;u<=x+10;u++){
   if((data[y*160+u]>>>24)>=180){count++;sum+=u}
  }
  if(count>=10){
   const crown=Math.round(sum/count);
   return head(crown,y+7,stage,Math.min(r,Math.floor(count/3)),column<3?crown:null)
  }
 }
}

// Follow the lower silhouette on each side. A leg, a cloak hem and a
// hovering body can all end at different heights in the same atlas row.
function enemyRunoff({data,streak,splash},stage,[x,y,u,v,a,b],tier,id){
 const dx=u-x,dy=Math.round((v-y)/2),wide=stage===3;
 const small=tier===1,jets=id===2&&tier===4;
 streak(x,y,x-3,y+Math.min(16,dy*2),1,-1);
 if(stage===1)return;
 if(!jets)streak(u,v,u+3,v+dy+4,wide?3:2,1);
 const reach=Math.round(dx*2.2);
 for(const side of [-1,1]){
  if(side===1&&!wide)continue;
  const sx=side<0?x:a,sy=side<0?y:b;
  const width=wide&&!small?(side<0?4:3):2;
  if(wide){
   // Stain the shoulder and split off an outer drip.
   const top=sy-dy-(side<0?5:0),outer=sx+side*Math.round(dx*.65);
   streak(sx-side*3,top,sx,sy,width,side);
   streak(sx,sy,outer,v,width-1,side);
   if(!jets)streak(outer,v,outer-side*2,v+dy,2,side);
   if(side<0&&!small)splash(sx+3,top,side)
  }
  // The gunship's lowest painted pixels are exhaust flames.
  if(jets)continue;
  // Ignore stray flecks. Aim for the middle of the lowest substantial
  // strip of pixels, so a moving foot pulls the stream along with it.
  function center(py){
   let total=0,n=0;
   for(let d=3;d<=reach;d++){
    const px=u+side*d;
    if(px<0||px>=160)break;
    if((data[py*160+px]>>>24)>=180){total+=px;n++}
   }
   if(n>=5)return Math.round(total/n)
  }
  for(let py=Math.min(126,v+4*dy);py>v;py--){
   const foot=center(py);
   if(foot==null)continue;
   const knee=Math.round(v+(py-v)*(side<0 ? .55 : .4));
   const mid=center(knee)??Math.round((sx+foot)/2);
   streak(sx,sy,mid,knee,width,side);
   if(wide){
    if(side>0)streak(u,v,mid,knee,width-1,side);
    if(side<0&&!small&&knee-v>9)splash(mid,knee,side);
    streak(mid,knee,foot,Math.max(knee,py-(side<0?2:6)),width-1,side)
   }
   break
  }
 }
}

export function createEnemyLighting(surface,palette){
 // Cache at native resolution, independent of distance and mirror direction.
 // Keep 64 final poses and at most 12 lit source tiles for one arena.
 let sheet;
 const cache=new Map(),litTiles=new Map();
 const scratch={source:new Uint32Array(160*128)};
 // Reuse the projection buffer while lighting the source artwork.
 const luma=new Uint8ClampedArray(scratch.source.buffer);
 function lightTile(c,{x,y,width:w,height:h},id){
  // Half steps and adjacent view angles often use the same atlas cell.
  // The projection mutates its input, so start each pose with a fresh copy.
  const key=y*sheet.width+x,lit=litTiles.get(key);
  if(lit){
   const pixels=c.createImageData(w,h);
   pixels.data.set(lit);
   return pixels
  }
  const tint=lightingColors[id].tint;
  c.drawImage(sheet,x,y,w,h,0,0,w,h);
  const pixels=c.getImageData(0,0,w,h),a=pixels.data;
  for(let i=0;i<a.length;i+=4)luma[i/4]=a[i+3]<220?0:a[i]*.29+a[i+1]*.6+a[i+2]*.11;
  for(let i=0;i<a.length;i+=4){
   if(a[i+3]<30)continue;
   const k=i/4,u=(k%w)/w,v=Math.floor(k/w)/h;
   const l=(a[i]*.29+a[i+1]*.6+a[i+2]*.11)/255;
   // Restore fine relief in the softer WebP keys. Limit the contrast
   // boost to opaque interiors to avoid halos on horns, fur and chains.
   const detail=luma[k]&&luma[k-1]&&luma[k+1]&&luma[k-w]&&luma[k+w]?
    Math.max(-14,Math.min(14,(4*luma[k]-luma[k-1]-luma[k+1]-luma[k-w]-luma[k+w])*.1)):0;
   const high=Math.max(0,.76-v)*Math.min(1,1.3-u);
   // A warm or icy rim along the lit edge, baked once per facing.
   const rim=a[i+3]>175&&(!luma[k-w]||!luma[k-1]);
   const light=(high*66-14)*4*l*(1-l)+(rim?68:0);
   for(let j=0;j<3;j++)a[i+j]+=(a[i+j]-112)*.125+light*tint[j]+detail
  }
  if(litTiles.size>=12)litTiles.delete(litTiles.keys().next().value);
  litTiles.set(key,a.slice());
  return pixels
 }
 function shade(img,id,actor){
  // A half-health swarm enemy is already one Ghostlight hit from death.
  const hp=img.frame>=14?0:actor?.hp/actor?.spawnHealth;
  return bake(img,id,hp<.3||img.tier===1&&hp<=.5?3:hp<.65?2:hp<1?1:0)
 }
 function bake(img,id,damage){
  if(img.sheet!==sheet){cache.clear();litTiles.clear();sheet=img.sheet}
  const {tier,column,view,frame}=img,source=img.aimPose??img,{pose}=source;
  const key=(((tier*9+view)*19+frame)*32+img.sample)*4+damage;
  if(cache.has(key))return cache.get(key);
  const c=surface(img.width,img.height),pixels=lightTile(c,source,id);
  const coords=lamps[id][tier-1][column],points=[];
  const drop=id<3||id===5&&tier===4?0:chestDrop(column,pose);
  const ink=damage&&palette?.(id);
  if(ink){
   const spots=woundSpots(pixels);
   // Keep the small swarm silhouettes recognizable under the heavy stains.
   if(spots)ink.wounds(pixels,damage,spots,tier===1?1.5:2,brush=>{
    enemyRunoff(brush,damage,spots,tier,id);
    stainHead(brush,damage,img,id,coords,pose,drop,spots[2])
   })
  }
  const project=poseEnemy(img,id,pixels.data,scratch);
  if(frame<14&&coords?.[pose*2]){
   // Whiteout's primary lamp lives inside the ice cannon.
   const [u,v]=id===1&&tier===5&&img.muzzle?img.muzzle:[coords[pose*2],coords[pose*2+1]+drop];
   const spacing=features[id][tier-1][2];
   if(spacing&&!column)points.push(project(u-spacing,v),project(u+spacing,v));
   else points.push(project(u,v));
   if(!id&&tier===1&&!column&&pose<4)points.push([...project(u,v-25),7,1,.65])
  }
  const brow=img.brow&&project(img.brow[0],img.brow[1]+drop);
  // The projection scratch space belongs to the next pose after this bake.
  const light=strikeLights[id][tier],glints=[];
  let muzzle;
  if(light&&!img.transition&&frame>=10&&frame<=12){
   const wind=frame===10;
   const coords=id!==2&&img.muzzle||light[wind?2:3][column];
   if(id===2&&tier===5&&coords)muzzle=project(...(img.muzzle??rotaryMuzzle[wind?0:1][column]));
   if(coords)for(let i=0;i<coords.length;i+=2)glints.push(project(coords[i],coords[i+1]))
  }
  const result={canvas:c.canvas,points,brow,glints,muzzle,wounded:!!ink};
  c.putImageData(pixels,0,0);
  if(cache.size>=64)cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result
 }

 // Bake the orange palette once per stunned pose. Preserve transparent edges
 // and map the painted shadows and highlights onto the same ramp on every map.
 function stunSprite(canvas,clean){
  const {width:w,height:h}=canvas,c=surface(w,h);
  const pixels=canvas.getContext('2d').getImageData(0,0,w,h),a=pixels.data;
  // Blended wounds have no fixed RGB. Compare the same projected pose
  // without damage, once per flash sprite, to keep just the stains intact.
  const base=clean&&new Uint32Array(clean.getContext('2d').getImageData(0,0,w,h).data.buffer);
  const normal=new Uint32Array(a.buffer);
  for(let i=0;i<a.length;i+=4){
   if(!a[i+3]||base&&normal[i>>2]!==base[i>>2])continue;
   const l=a[i]*.29+a[i+1]*.6+a[i+2]*.11;
   a[i]=165+l*1.6;
   a[i+1]=39+l*.7;
   a[i+2]=Math.max(0,l-145)*.65
  }
  c.putImageData(pixels,0,0);
  return c.canvas
 }

 // The caller has already applied the wall mask and mirroring.
 function draw(g,img,id,actor,time,X,Y,wide,size,glow,blur=0,stunAlpha=0){
  const w=Math.max(1,Math.round(wide)),h=Math.max(1,Math.round(size));
  const left=Math.round(X-wide*.5),top=Math.round(Y-size*.5);
  const pose=actor.peer?null:shade(img,id,actor);
  // Cast from the final pose once. Keep the paint, eye lights and hit effects sharp.
  if(blur){
   g.save();
   g.shadowColor=actor.peer?'#9aeaffe6':'#ffdbb0e6';
   g.shadowBlur=blur
  }
  g.drawImage(pose?pose.canvas:img,left,top,w,h);
  if(blur)g.restore();
  if(!pose)return;
  if(stunAlpha){
   g.save();
   g.globalAlpha=stunAlpha;
   g.drawImage(pose.stun??=stunSprite(pose.canvas,pose.wounded&&bake(img,id,0).canvas),left,top,w,h);
   g.restore()
  }
  const {points,brow,glints,muzzle}=pose;
  const strike=actor.strike,light=glints.length&&strike&&strikeLights[id][img.tier];
  if((!points.length&&!light)||actor.immune>0&&!actor.threat)return brow;
  const [radius,aspect]=features[id][img.tier-1];
  const color=lightingColors[id],warning=actor.threat||0;
  const pulse=.88+.12*Math.sin(time*5+actor.slot*2);
  g.save();
  g.filter='none';
  function point(u,v,r=radius,stretch=aspect,strength=1){
   const px=Math.round(left+w*u/img.width),py=Math.round(top+h*v/img.height);
   const a=Math.max(1.45,size*r/img.height*(light?.65:1)),reach=a*(1+warning*.64);
   g.globalCompositeOperation='lighter';
   g.globalAlpha=Math.min(1,pulse*strength+warning*.4);
   glow(px,py,reach*3.65,color.glow+'58');
   glow(px,py,reach*1.98,color.glow+'b3');
   if(warning){
    g.globalAlpha=warning*strength;
    glow(px,py,reach*1.55,color.core+'a0')
   }
   const core=a*(1+warning*.72);
   g.globalCompositeOperation='source-over';g.globalAlpha=1;
   // The existing eye or weapon light sharpens just before the strike.
   if(warning>.55){
    g.globalAlpha=(warning-.55)*2;
    g.fillStyle='#45101c';
    g.fillRect(px-Math.floor(core*stretch/2)-1,py-Math.floor(core/2)-1,
     Math.round(core*stretch)+2,Math.round(core)+2);
    g.globalAlpha=1
   }
   g.fillStyle=warning>.55?'#fffbd1':color.core;
   g.fillRect(px-Math.floor(core*stretch/2),py-Math.floor(core/2),
    Math.max(1,Math.round(core*stretch)),Math.max(1,Math.round(core)))
  }
  for(const p of points)point(...p);
  if(muzzle&&strike?.kind==='rotary'){
   const [u,v]=muzzle,r=h/img.height,t=strike.age;
   const phase=t*(t<0?41+26*t:41);
   const cx=left+w*u/img.width,cy=top+h*v/img.height;
   g.globalCompositeOperation='lighter';
   g.globalAlpha=t<0?.35+.65*warning:.9;
   glow(cx,cy,14*r,'#ff4400b0');
   glow(cx+7*r*Math.cos(phase),cy+7*r*Math.sin(phase),6*r,'#ffed91')
  }else if(light){
   const [tint,r]=light;
   const power=strike.age<0?.3+.7*warning:Math.max(0,1-strike.age*7);
   g.globalCompositeOperation='lighter';
   g.globalAlpha=power;
   for(const [u,v] of glints){
    const px=left+w*u/img.width,py=top+h*v/img.height,reach=r*h/img.height;
    glow(px,py,reach*1.6,tint+'99');
    glow(px,py,reach*.65,tint+'d0');
    if(strike.kind==='tusk'&&strike.age<0){
     // A narrow ice glint builds on each visible horn before the rush.
     const r=Math.max(1,Math.round(reach*power));
     g.fillStyle='#cef7ff';
     for(let i=-2;i<=2;i++){
      const length=Math.max(1,Math.round(r*(1-Math.abs(i)*.42)));
      g.fillRect(Math.round(px)-length,Math.round(py)+i,length*2,1)
     }
     g.fillRect(Math.round(px),Math.round(py)-r,1,2*r)
    }
   }
  }
  g.restore();
  return brow
 }
 draw.prepare=(img,id,actor)=>shade(img,id,actor).canvas;
 return draw
}
