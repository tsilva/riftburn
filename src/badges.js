// Test the helmet and shoulders against the same depth buffer as the sprite.
// A ledge can hide the torso while the helmet is still visible above it.
export function badgeAnchor(X,Y,size,d,depth,width,height,nearer=[]){
 for(const [dx,dy] of [[0,-.34],[-.14,-.18],[.14,-.18],[0,0],[0,.18]]){
  const x=Math.floor(X+dx*size),y=Math.floor(Y+dy*size);
  if(x<0||x>=width||y<0||y>=height||depth[y*width+x]+.002<d)continue;
  // Hide a second label when a closer fighter covers the entire silhouette.
  if(nearer.some(p=>Math.abs(p.X-x)<p.s*.18&&Math.abs(p.Y-y)<p.s*.37))continue;
  return {x,y:Math.max(0,Math.round(Y-size*.48))}
 }
}

// Place nearest players first. Stack labels when opponents share a sightline.
export function badgeBoxes(labels,width,height){
 const boxes=[];
 for(let i=labels.length-1;i>=0;i--){
  const {anchor,q}=labels[i];
  const w=q.name.length*7+16,h=15;
  const x=Math.max(2,Math.min(width-w-2,anchor.x-Math.floor(w/2)));
  let y=Math.max(2,Math.min(height-h-6,anchor.y-h-5));
  const overlap=()=>boxes.find(b=>x<b.x+b.w+2&&x+w+2>b.x&&y<b.y+h+2&&y+h+2>b.y);
  let other;
  while((other=overlap()))y=other.y-h-2;
  if(y<2){
   y=2;
   while((other=overlap()))y=other.y+h+2
  }
  if(y+h<height)boxes.push({x,y,w,h,anchor,q})
 }
 return boxes
}
