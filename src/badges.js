// Test the helmet and shoulders against the same depth buffer as the sprite.
// A ledge can hide the torso while the helmet is still visible above it.
const samples=[[0,-.34],[-.14,-.18],[.14,-.18],[0,0],[0,.18]];
export function badgeAnchor(X,Y,size,d,depthAt,width,height,nearer=[],start=0){
 sample:for(const [dx,dy] of samples){
  const x=Math.floor(X+dx*size),y=Math.floor(Y+dy*size);
  if(x<0||x>=width||y<0||y>=height||depthAt(x,y)+.002<d)continue;
  // Hide a second label when a closer fighter covers the entire silhouette.
  for(let i=start;i<nearer.length;i++){
   const p=nearer[i];
   if(Math.abs(p.X-x)<p.s*.18&&Math.abs(p.Y-y)<p.s*.37)continue sample
  }
  return {x,y:Math.max(0,Math.round(Y-size*.48))}
 }
}

// Place nearest players first. Stack labels when opponents share a sightline.
export function badgeBoxes(labels,width,height){
 const boxes=[];
 for(let i=labels.length-1;i>=0;i--){
  const {anchor,q,marked}=labels[i];
  const w=q.name.length*7+51+(marked?10:0),h=19;
  const x=Math.max(2,Math.min(width-w-2,anchor.x-Math.floor(w/2)));
  let y=Math.max(2,Math.min(height-h-6,anchor.y-h-5));
  const overlap=()=>boxes.find(b=>x<b.x+b.w+2&&x+w+2>b.x&&y<b.y+h+2&&y+h+2>b.y);
  let other;
  while((other=overlap()))y=other.y-h-2;
  if(y<2){
   y=2;
   while((other=overlap()))y=other.y+h+2
  }
  if(y+h<height)boxes.push({x,y,w,h,anchor,q,marked})
 }
 return boxes
}

// A back view can hide both the face and the barrel. Use the same tinted
// head and weapon profiles as the player sprite, even at long range.
export function badgeLoadout(g,x,y,w,actor,paint,armor,art,tier,avatar=actor.suit??actor.id){
 const strip=avatar<4?armor.base(paint):armor.faces(paint,avatar-4);
 g.drawImage(strip,avatar<4?avatar*40:0,0,40,40,x+4,y+1,16,16);
 const gun=art.profiles[tier];
 if(tier===2){
  g.drawImage(art.spite,x+w-24,y+2,17,9);
  g.drawImage(gun,x+w-19,y+7,17,9)
 }else g.drawImage(gun,x+w-24,y+3,22,12)
}

// The list is drawn back to front. Let a fighter show through a nearer
// pickup or lift, with a soft transition as the two silhouettes cross.
export function markerOpacity(X,Y,wide,s,fighters,depthAt,w,h){
 const {abs,min,max}=Math;
 let overlap=0;
 for(const p of fighters){
  const across=wide*.5+p.s*.33-abs(X-p.X),down=s*.5+p.s*.4-abs(Y-p.Y);
  const amount=min(across,down)/max(1,min(s,p.s)*.45);
  if(amount<=overlap||!badgeAnchor(p.X,p.Y,p.s,p.d,depthAt,w,h))continue;
  overlap=amount;
  if(overlap>=1)break
 }
 return 1-.64*min(1,overlap)
}
// Trace the posed silhouette inside the same depth clip as the fighter.
// One scratch mask also works for pilots, whose pose canvases are recycled.
let fighterMask;
export function traceFighter(g,pose,X,Y,wide,s,pilot){
 const {min,max,round}=Math;
 const x=round(X-wide*.5),y=round(Y-s*.5),w=max(1,round(wide)),h=max(1,round(s));
 const mask=fighterMask??=document.createElement('canvas').getContext('2d');
 if(mask.canvas.width<pose.width)mask.canvas.width=pose.width;
 if(mask.canvas.height<pose.height)mask.canvas.height=pose.height;
 const mw=min(w,pose.width),mh=min(h,pose.height);
 mask.globalCompositeOperation='copy';
 mask.imageSmoothingEnabled=false;
 mask.drawImage(pose,0,0,mw,mh);
 mask.globalCompositeOperation='source-in';
 function edge(color,r){
  mask.fillStyle=color;
  mask.fillRect(0,0,mw,mh);
  g.drawImage(mask.canvas,0,0,mw,mh,x-r,y,w,h);
  g.drawImage(mask.canvas,0,0,mw,mh,x+r,y,w,h);
  g.drawImage(mask.canvas,0,0,mw,mh,x,y-r,w,h);
  g.drawImage(mask.canvas,0,0,mw,mh,x,y+r,w,h)
 }
 edge('#200f21',2);
 edge(pilot?'#9aeaff':'#ffdbb0',1)
}
