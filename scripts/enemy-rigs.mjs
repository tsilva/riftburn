import {chestDrop} from '../src/enemy-motion.js';

// Each part is a hard cut from a painting. The hip line separates the
// planted and swinging feet. The other cuts start at the shoulder and
// follow the inside edges of the two arms, tools or wings in each view.
// [hip, shoulder, left edges, right edges, lower limit of the sleeve]
const cuts={
 clink:           [107,94,[60,62,63,59,61],[100,112,118,101,99],122],
 striker:         [84,44,[65,70,72,61,58],[102,111,113,99,99],94],
 scrivener:       [91,53,[57,63,62,58,56],[88,90,90,89,93],79],
 tally:           [75,58,[64,74,78,72,64],[96,108,106,94,96],68],
 mintmaster:      [96,46,[53,62,67,61,56],[94,96,98,93,97],89],
 pip:             [108,99,[61,66,72,65,63],[99,101,99,99,97],122],
 tine:            [86,67,[63,65,64,60,62],[98,103,103,105,98],123],
 grafter:         [91,59,[64,63,67,66,63],[94,94,94,94,96],86],
 vesper:          [83,56,[76,78,84,86,76],[84,92,102,104,84],83],
 'the-widow':     [92,48,[59,60,63,60,59],[94,98,98,96,99],89],
 tick:            [104,90,[64,67,65,65,65],[100,109,115,98,98],122],
 pendulum:        [79,42,[60,73,81,62,57],[108,108,106,97,96],76],
 parallax:        [94,56,[64,64,67,65,65],[81,83,83,84,85],74],
 orrery:          [80,62,[60,60,60,60,60],[100,100,100,100,100],90],
 'the-astronomer':[90,53,[61,62,63,63,62],[97,99,97,99,98],87]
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

function pose(cells,name,col,key){
 const [hip,shoulder,left,right,end]=cuts[name];
 const wind=key===(col?4:6),strike=key===(col?5:7),recoil=!col&&key===8;
 if(!col&&(wind||strike))return cells[strike?6:5];
 const src=cells[recoil?6:col],dst=blank();
 const flight=name==='tally'||name==='vesper',crawl=hip>=104;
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
 const chain=name==='pendulum'?[47,55,71,113,116][col]:0;
 const wing=flight?(walk?[-.24,-.65,.18,.62][key]:swing*.77):0;
 const split=col===2&&name==='parallax'?77:80;
 const rear=col===2||col===3;
 const sleeve=rear&&!flight&&!crawl&&name!=='tine';
 const armL=sleeve?left[col]-12:left[col],armR=right[col];
 const rifle=name==='parallax'||name==='scrivener';
 const start=flight?20:rifle?45:shoulder;
 const robe=hip>=90&&!crawl;
 function part(x,y){
  if(chain&&col===2&&x<74&&y>=88)return 3;
  if(chain&&((x-chain)**2+(y-104)**2<=14**2||y>69&&y<=94&&abs(x-chain)<5))return 3;
  if(y>=start&&y<end){
   if(x<armL)return -1;
   if(x>armR)return 1
  }
  if(y>=hip)return x<split?-2:2;
  return 0
 }
 const side=col===2?1:col%2?.67:0;
 const crouch=chestDrop(col,key);
 // Leave an overlap at the joints. The chest covers the tops of the
 // boots and the sleeves cover their attachment to the chest.
 for(const sign of [-1,1]){
  const lead=sign*swing,up=walk&&lead>0;
  const lift=up?(beat?3:8):0;
  const dx=flight?sign*open*5:sign*(open*3+side*swing*4)*(robe?.56:1);
  stamp(dst,src,(x,y)=>part(x,max(y,hip))===2*sign&&part(x,y)!==3&&y>=hip-7,split+sign*16,hip,
   flight?sign*swing*.26:-sign*open*.13,dx,flight?-4+lead*4:-lift)
 }
 // Keep a backing layer under the moving joints. Take the apron,
 // shoulder caps and inner sleeves from the same unmodified drawing.
 stamp(dst,src,(x,y)=>{
  if(chain&&part(x,y)===3&&y>78)return false;
  if(y>=hip+7)return robe&&y<111&&abs(x-80)<13;
  if(y<start||y>=end||part(x,y)===0)return true;
  if(rifle&&x>armR)return x<=armR+4;
  if(flight)return x>armL-4&&x<armR+4;
  return y<start+6||y>=end-4||x>armL-10&&x<armR+10
 },0,0,0,0,crouch);
 for(const sign of [-1,1]){
  const pivot=sign<0?armL:armR,lead=sign*swing;
  const angle=flight?sign*wing:crawl?-sign*(open*.32+lead*.21):
   -sign*(open*.16+lead*.17);
  const lift=flight?0:crawl?max(0,lead)*6:lead*3+open*3;
  stamp(dst,src,(x,y)=>part(x,y)===sign,pivot,shoulder,angle,
   -sign*2+side*(strike?3:wind?-3:0),crouch-lift)
 }
 // Vesper folds both wings behind its narrow thorax. Preserve the
 // antennae and face even when the tips meet above the head.
 if(name==='vesper')stamp(dst,src,(x,y)=>x>=armL&&x<=armR&&y<hip,0,0,0,0,crouch);
 if(chain){
  // The weight hides part of the near shin in profile.
  if(col===2)stamp(dst,src,(x,y)=>x>=86&&y>=78,0,0,0,-12,0);
  stamp(dst,src,(x,y)=>part(x,y)===3,chain,69,-.59*swing,0,crouch)
 }
 return dst
}

// Knees give way, the upper body drops behind the wreck, then chunks
// separate from the shell and land. The last exposure is the painting.
function collapse(cells,name,col,stage){
 const body=cells[col],wreck=cells[7],dst=blank();
 if(stage===4)return wreck;
 const hip=cuts[name][0],height=122-hip;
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
