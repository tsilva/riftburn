import {poseEnemy} from './enemy-motion.js';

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
const lightingColors=[
 {tint:[1,.77,.39],glow:'#ff470c',core:'#fff2a1'},
 {tint:[.64,.8,1],glow:'#ff209c',core:'#fff4ff'},
 {tint:[.97,.87,.56],glow:'#04ffd4',core:'#dbffea'}
];
// Radius, horizontal stretch, optional half-spacing of paired eyes.
const features=[
 [[3.8,1.25,6],[3.5,2.1,7],[3,1.6],[9.5,1.3],[3,1.4,4]],
 [[9,1],[4.2,1.3,8],[7.5,.75],[8,1.5],[7,1]],
 [[5.8,1,21],[5.5,3],[5.3,3.1],[5,2.2],[7,1.6]]
];

export function createEnemyLighting(surface){
 // Cache at native resolution, independent of distance and mirror direction.
 // Only shade visible sprites. Bound storage to 5 MiB of RGBA for one arena.
 let sheet;
 const cache=new Map();
 const scratch={source:new Uint32Array(160*128),body:new Float32Array(161),
  waist:new Float32Array(161),sole:new Float32Array(161)};
 // Reuse the projection buffer while lighting the source artwork.
 const luma=new Uint8ClampedArray(scratch.source.buffer);
 function shade(img,id){
  const {x,y,width:w,height:h}=img;
  if(img.sheet!==sheet){cache.clear();sheet=img.sheet}
  const {tier,column,pose,view,frame}=img;
  const key=(tier*9+view)*19+frame;
  if(cache.has(key))return cache.get(key);
  const c=surface(w,h),tint=lightingColors[id].tint;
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
  const project=poseEnemy(img,id,a,scratch);
  const coords=lamps[id][tier-1][column],points=[];
  if(frame<14&&coords?.[pose*2]){
   const u=coords[pose*2],v=coords[pose*2+1],spacing=features[id][tier-1][2];
   if(spacing&&!column)points.push(project(u-spacing,v),project(u+spacing,v));
   else points.push(project(u,v));
   if(!id&&tier===1&&!column&&pose<4)points.push([...project(u,v-25),7,1,.65])
  }
  const brow=img.brow&&project(...img.brow);
  const result={canvas:c.canvas,points,brow};
  c.putImageData(pixels,0,0);
  if(cache.size>=64)cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result
 }

 // The caller has already applied the wall mask, mirroring and status effects.
 function draw(g,img,id,actor,time,X,Y,wide,size,glow){
  const w=Math.max(1,Math.round(wide)),h=Math.max(1,Math.round(size));
  const left=Math.round(X-wide*.5),top=Math.round(Y-size*.5);
  const {canvas,points,brow}=shade(img,id);
  g.drawImage(canvas,left,top,w,h);
  if(!points.length||actor.immune>0&&!actor.threat)return brow;
  const [radius,aspect]=features[id][img.tier-1];
  const color=lightingColors[id],warning=actor.threat||0;
  const pulse=.88+.12*Math.sin(time*5+actor.slot*2);
  g.save();
  g.filter='none';
  function point(u,v,r=radius,stretch=aspect,strength=1){
   const px=Math.round(left+w*u/img.width),py=Math.round(top+h*v/img.height);
   const a=Math.max(1.45,size*r/img.height),reach=a*(1+warning*.64);
   g.globalCompositeOperation='lighter';
   g.globalAlpha=Math.min(1,pulse*strength+warning*.4);
   glow(px,py,reach*3.65,color.glow+'58');
   glow(px,py,reach*1.98,color.glow+'b3');
   if(warning){
    g.globalAlpha=warning*strength;
    glow(px,py,reach*1.55,color.core+'a0')
   }
   const core=a*(1+warning*.45);
   g.globalCompositeOperation='source-over';g.globalAlpha=1;
   g.fillStyle=color.core;
   g.fillRect(px-Math.floor(core*stretch/2),py-Math.floor(core/2),
    Math.max(1,Math.round(core*stretch)),Math.max(1,Math.round(core)))
  }
  for(const p of points)point(...p);
  g.restore();
  return brow
 }
 draw.prepare=(img,id)=>shade(img,id).canvas;
 return draw
}
