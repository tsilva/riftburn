import {chestDrop} from '../src/enemy-motion.js';

// Start of the moving feet or hem. Keep the heavy tools and weapons
// with their hands above this line, including in the side views.
const hips={
 clink:101,striker:94,scrivener:94,tally:75,mintmaster:100,
 pip:103,tine:89,grafter:96,vesper:83,'the-widow':96,
 tick:100,pendulum:85,parallax:96,orrery:80,'the-astronomer':94
};
const W=160,H=128;
const {sin,cos,round,min,max,abs}=Math;
const blank=()=>new Uint32Array(W*H);
const visible=p=>(p>>>24)>=30;

// Draw one rigid part about its own attachment, with integer pixels and
// no interpolation. Limit travel before painting, never crop a wingtip.
function stamp(dst,src,mask,x0,y0,angle,dx,dy){
 const c=cos(angle),s=sin(angle);
 let left=W,right=0,top=H,bottom=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  if(!visible(src[y*W+x])||!mask(x,y))continue;
  const u=x0+c*(x-x0)-s*(y-y0),v=y0+s*(x-x0)+c*(y-y0);
  left=min(left,u);right=max(right,u);top=min(top,v);bottom=max(bottom,v)
 }
 if(left>right)return;
 dx=round(max(2-left,min(157-right,dx)));
 dy=round(max(2-top,min(125-bottom,dy)));
 for(let y=max(1,Math.floor(top)+dy-1);y<=min(126,bottom+dy+1);y++)
  for(let x=max(1,Math.floor(left)+dx-1);x<=min(158,right+dx+1);x++){
   const u=round(x0+c*(x-dx-x0)+s*(y-dy-y0)),v=round(y0+c*(y-dy-y0)-s*(x-dx-x0));
   if(u<0||u>=W||v<0||v>=H||!mask(u,v))continue;
   const p=src[v*W+u];
   if(visible(p))dst[y*W+x]=p
  }
}

// Each orb follows a different track around the fixed brass casing.
// The stepped glints mark the far and near halves of the orbit.
function satellites(dst,phase,col){
 for(let i=0;i<3;i++){
  const t=phase+i*2*Math.PI/3+col*.25;
  const x=round(80+(49-col%3*5)*cos(t)),y=round(65+25*sin(t)+13*cos(t));
  const r=sin(t)>0?6:4;
  for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){
   const d=u*u+v*v;
   if(d>r*r)continue;
   dst[(y+v)*W+x+u]=d>(r-1)**2?0xff100c25:d>(r-2)**2?0xff1366d9:
    (u+1)**2+(v+1)**2<5?0xffe6ffff:v<1?0xff18ccff:0xff013ec2
  }
 }
}

// A cut through an overlapping limb can leave a few disconnected
// texels. Only walking bodies are contiguous. Keep satellites, impact
// effects and fragments from the separate attack and death drawings.
function connectedBody(dst){
 const seen=new Uint8Array(dst.length);
 let body=[];
 for(let i=0;i<dst.length;i++){
  if(!visible(dst[i])||seen[i])continue;
  const part=[i];
  seen[i]=1;
  for(const p of part)for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
   const j=p+x+y*W;
   if(!seen[j]&&visible(dst[j])){part.push(j);seen[j]=1}
  }
  if(part.length>body.length)body=part
 }
 const result=blank();
 for(const p of body)result[p]=dst[p];
 return result
}

function pose(cells,name,col,key){
 const hip=hips[name];
 const wind=key===(col?4:6),strike=key===(col?5:7),recoil=!col&&key===8;
 if(!col&&(wind||strike))return cells[strike?6:5];
 const src=cells[recoil?6:col],dst=blank();
 const flight=name==='tally'||name==='vesper',crawl=hip>=100&&name!=='mintmaster';
 const walk=key<4,beat=[0,1,0,-1][key];
 // Pass, plant, pass, plant. In profile the far leg travels behind
 // the cloak. In front the raised boot breaks the line of the hem.
 const swing=walk?[.25,1,-.25,-1][key]:wind?-.85:strike?1.32:recoil?-.7:key===4?.54:key===5?-.4:-1.15;
 const open=walk?[-.15,.42,.16,.48][key]:wind?-.52:strike?1:recoil?.28:key===4?.68:key===5?-.45:.85;
 if(name==='orrery'){
  dst.set(src);
  satellites(dst,[0,.49,1.04,1.57,1.86,.24,.83,1.31,1.73,.74][key],col);
  return dst
 }
 const crouch=chestDrop(col,key);
 if(flight){
  // Separate the wing roots from the eye and the hanging scales.
  // In profile both moth wings sweep behind the same shoulder.
  const scales=name==='tally';
  const pivot=(scales?[80,87,97,82,80]:[80,94,112,112,80])[col];
  const shoulder=scales?51:45;
  const flap=walk?[-.16,-.51,.12,.43][key]:swing*.49;
  function wing(x,y){
   if(scales)return y<58&&abs(x-pivot)>18;
   const near=col===2||col===3;
   // Follow the sloping gap between the antennae and the wings.
   if(y<41&&abs(x-pivot)<(46-y)*1.2)return false;
   if(near)return x<pivot-5&&y<65-.7*(x-70);
   return y<83&&abs(x-pivot)>(7+max(0,y-54)*.35)
  }
  for(const sign of [-1,1]){
   const root=pivot+sign*(scales?19:8);
   stamp(dst,src,(x,y)=>wing(x,y)&&(x-pivot)*sign>0,root,shoulder,sign*flap,0,crouch)
  }
  stamp(dst,src,(x,y)=>!wing(x,y)||abs(x-pivot)<(scales?22:11),0,0,0,0,crouch);
  return connectedBody(dst)
 }
 // The ball follows the wrist. Its radius and attachment point change
 // as the foreshortened chain passes in front of the near leg.
 const chain=name==='pendulum'&&!recoil&&[
  [43,105,17,75],[56,105,18,74],[75,105,19,74],[119,101,15,76],[124,103,15,77]
 ][col];
 function weight(x,y){
  if(!chain)return false;
  const [u,v,r,top]=chain;
  return (x-u)**2+(y-v)**2<=r*r||y>=top&&y<v&&abs(x-u)<=6
 }
 // Turn the visible weapon as one piece with the grip, leaving an
 // overlap at the wrist. The rear view hides the tip under the cloak.
 const rifle=col>0&&col<4&&(name==='parallax'||name==='scrivener');
 const grip=name==='parallax'?[0,86,87,99][col]:[0,95,96,98][col];
 const tool=(x,y)=>rifle&&x>grip&&y>=48&&y<=78;
 const split=col===2&&name==='parallax'?77:80;
 const robe=hip>=94&&!crawl&&name!=='striker';
 const side=col===2?1:col%2?.67:0;
 // Overlap the two halves under the belt. Keep a bridge of cloth
 // between the feet so a long robe never opens into a transparent slit.
 for(const sign of [-1,1]){
  const lead=sign*swing,up=walk&&lead>0;
  const lift=up?(beat?3:crawl?4:7):0;
  const dx=sign*(open*2+side*swing*3)*(robe?.5:1);
  stamp(dst,src,(x,y)=>!weight(x,y)&&y>=hip-6&&(x-split)*sign>=-4,
   split+sign*16,hip,-sign*open*(crawl?.28:.12),dx,-lift)
 }
 stamp(dst,src,(x,y)=>!weight(x,y)&&(!tool(x,y)||x<=grip+4)&&(y<hip+(crawl?0:5)||robe&&y<113&&abs(x-80)<12),0,0,0,0,crouch);
 if(rifle){
  const pitch=wind?.13:strike?-.13:swing*.07;
  stamp(dst,src,tool,grip,67,pitch,0,crouch)
 }
 if(chain){
  const [u,,,top]=chain;
  // Continue the hidden boot behind the swinging weight.
  if(col===1||col===2)stamp(dst,src,(x,y)=>x>=86&&y>=84&&weight(x-25,y),0,0,0,-25,0);
  stamp(dst,src,weight,u,top,-.53*swing,0,crouch)
 }
 return connectedBody(dst)
}

// Knees give way, the upper body drops behind the wreck, then chunks
// separate from the shell and land. The last exposure is the painting.
function collapse(cells,name,col,stage){
 const body=cells[col],wreck=cells[7],dst=blank();
 if(stage===4)return wreck;
 const hip=hips[name],height=122-hip;
 const offset=[0,5,9,-6,-3][col];
 if(stage===0){
  stamp(dst,body,(x,y)=>y>=hip,0,0,0,0,0);
  stamp(dst,body,(x,y)=>y<hip,0,0,0,offset,round(height*.55))
 }else{
  // Discard the lower body on contact. Its replacement covers the cut.
  if(stage===1)stamp(dst,body,(x,y)=>y<hip-12,0,0,0,offset,round(height*.94));
  stamp(dst,wreck,()=>true,0,0,0,0,0)
 }
 // Sample actual material so the fragments carry each monster's trim.
 // A fixed spread makes the same death reproducible from every angle.
 const debris=[];
 for(let y=8;y<113;y+=10)for(let x=22;x<140;x+=11){
  if(body[y*W+x]>>>24>=200)debris.push([x,y])
 }
 for(let i=0;i<10;i++){
  const [u,v]=debris[(i*7+col*3)%debris.length],sign=i%2?1:-1;
  const t=stage,reach=18+(i*11+col*7)%29+t*8;
  const x=80+sign*reach,y=col&&stage===3?119+(i+col)%3:
   [80,55,72,98][t]-((i*23+col*9)%29);
  const size=[3,5,6,4][stage]-(i%3);
  for(let b=-size;b<=size;b++)for(let a=-size;a<=size;a++){
   if(abs(a)+abs(b)>size+1)continue;
   const p=body[(v+b)*W+u+a];
   if(visible(p))dst[(y+b)*W+x+a]=p
  }
 }
 return dst
}

export function paintCell(cells,name,col,key){
 const stage=key-(col?7:10);
 return stage<0?pose(cells,name,col,key):collapse(cells,name,col,stage)
}
