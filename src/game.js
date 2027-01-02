import {validName,allowedName} from './nicknames.js';
import {loadLayout,loadEnemySamples} from 'virtual:riftburn-maps';
import {pageCache} from './page-cache.js';
import {enemyTiers,weaponTiers,combatRoster,collection} from './combat-catalog.js';
import {previewMode,toggleFullscreen} from './device.js';
import {drawControlPrompt} from './control-prompt.js';
import {readHighScores,inviteCode} from './lobby.js';
import {tintedSprites} from './tinted-sprites.js';
import {rosterLoader,decodeSheet} from './match-art.js';
import {matchLoader} from './match-loader.js';
import {createFrameRecovery} from './frame-recovery.js';
import {startMonitoring} from './monitoring.js';
import roster from '../image-assets/avatars/roster.json';
import {createScore} from './soundtrack.js';
// FreeDM 0.13.0 audio credits and license are in public/Freedoom.txt.

'use strict';
// The standalone build replaces public matchmaking with a bot race.
const offline=false;
// Only the arena Worker and simulation tests manage remote pilots and
// serialize world state. Keep those handlers out of browser downloads.
const arenaHost=false;
if(!offline&&location.pathname==='/stats')import('./stats.js');
else startGame();

function startGame(){
const showcase=previewMode(window);
const track=(import.meta.env.PROD ? startMonitoring(showcase) : null) ?? (()=>{});
const media=async name=>(await import('./media.js')).media(name);
const screenEl=document.getElementById('screen'),ctx=screenEl.getContext('2d',{alpha:false});
const cover=document.querySelector('#join img');
const coverArt=matchMedia('(max-width: 800px)').matches
 ?import('./cover-small.webp?inline'):import('./cover.webp?inline');
coverArt.then(art=>{cover.src=art.default;if(!showcase)document.querySelector('#invite img').src=art.default}).catch(()=>{});
const TAU=Math.PI*2,{sin,cos,abs,min,max,floor,round,sqrt,hypot,atan2,pow}=Math;
const clamp=(n,l=0,h=1)=>max(l,min(n,h)),wrap=a=>atan2(sin(a),cos(a)),dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
let seed=5583;function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const rand=()=>Math.random();
const choice=arr=>arr[floor(rand()*arr.length)];
function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})}
let g=ctx,scene=ctx,W,H,OX,OY,menuTransform,menuCanvas=true,showingRecap=false;
const hudCanvas=document.getElementById('hud'),pixelText=new WeakSet();
let overlay=ctx,uiDetail=1,statusWidth=2111,density;
let records;
function uiSurface(w,h,width=w*uiDetail,height=h*uiDetail){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const layer=canvas.getContext('2d');
 layer.scale(width/w,height/h);
 pixelText.add(layer);
 return layer
}
function resizeUI(w,h,detail){
 density=devicePixelRatio;
 const width=max(1,round(screenEl.clientWidth*density)),height=max(1,round(screenEl.clientHeight*density));
 statusWidth=clamp(width,2111,6144);
 // Only allocate a separate transparent layer when the weapon pass would
 // enlarge the HUD. Bound the allocation at roughly a 5K display.
 const scale=min(1,6144/max(width,height),sqrt(15000000/(width*height)));
 const wide=max(1,floor(width*scale)),high=max(1,floor(height*scale));
 const menu=menuCanvas&&!showingRecap;
 const separate=!menuCanvas&&!showingRecap&&(wide>w*detail||high>h*detail);
 hudCanvas.hidden=!separate;
 const x=separate?wide:1,y=separate?high:1;
 if(hudCanvas.width!==x)hudCanvas.width=x;
 if(hudCanvas.height!==y)hudCanvas.height=y;
 overlay=separate?hudCanvas.getContext('2d'):ctx;
 uiDetail=menu||separate?Math.ceil(max(wide/w,high/h)):detail;
 if(separate){
  overlay.setTransform(x/w,0,0,y/h,0,0);
  overlay.imageSmoothingEnabled=false;overlay.lineJoin='round';
  pixelText.add(overlay)
 }
 // The menu owns the main canvas. Keep pause backgrounds on the scene grid.
 if(menu)pixelText.add(ctx);else pixelText.delete(ctx);
 return menu?[max(w,wide),max(h,high)]:[w*detail,h*detail]
}
function resize(){
 const a=max(1,screenEl.clientWidth)/max(1,screenEl.clientHeight);
 // Keep every one-pixel glyph stroke.
 const full=menuCanvas||showingRecap;
 const h=round(max(360,(full?640:550)/a));
 const w=max(full?640:0,round(h*a));
 // Three samples per axis preserve the 264px weapon art at a ~100px
 // logical height. Bound the final pass on wide and high-density screens.
 const detail=menuCanvas&&!showingRecap?1:max(1,min(3,Math.ceil(screenEl.clientHeight*devicePixelRatio/h),
  floor(sqrt(2600000/(w*h)))));
 const [width,height]=resizeUI(w,h,detail);
 if(W===w&&H===h&&screenEl.width===width&&screenEl.height===height)return;
 W=w;H=h;
 screenEl.width=width;screenEl.height=height;
 ctx.scale(width/w,height/h);
 // Keep depth tests, cloak sampling and the adaptive scenery pass on
 // the original grid. Only composite at display resolution after actors.
 if(width===w&&height===h)scene=ctx;
 else{
  const layer=document.createElement('canvas');
  layer.width=w;layer.height=h;
  // WebGPU leaves the sky transparent behind the actors and terrain.
  scene=layer.getContext('2d');
  scene.imageSmoothingEnabled=false;scene.lineJoin='round'
 }
 OX=round((W-640)/2);OY=round((H-360)/2);
 if(records)layoutRecords();
 menuTransform=null;
 ctx.imageSmoothingEnabled=false;ctx.lineJoin='round';
}
if(!showcase){resize();addEventListener('resize',resize)}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h))}
function poly(c,...p){g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fillStyle=c;g.fill()}
function line(x,y,u,v,c,t=1){g.strokeStyle=c;g.lineWidth=t;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
function circ(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
function glow(x,y,r,c){let grd=g.createRadialGradient(x,y,0,x,y,r);grd.addColorStop(0,c);grd.addColorStop(1,c.slice(0,7)+'00');rect(x-r,y-r,r*2,r*2,grd)}
function gradient(y,h,...cs){let a=g.createLinearGradient(0,y,0,y+h);cs.forEach((v,i)=>a.addColorStop(i/(cs.length-1),v));return a}
const letters={
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101711110f',H:'1111111f111111',I:'0e04040404040e',J:'0702020212120c',K:'11121418141211',L:'1010101010101f',M:'111b1515111111',N:'11191915131311',O:'0e11111111110e',P:'1e11111e101010',Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',U:'1111111111110e',V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',Y:'11110a04040404',Z:'1f01020408101f',
 0:'0e11111111110e',1:'040c040404040e',2:'1e01010e10101f',3:'1e01010e01011e',4:'02060a121f0202',5:'1f10101e01011e',6:'0e10101e11110e',7:'1f010204080808',8:'0e11110e11110e',9:'0e11110f01010e',
 '’':'06060408000000','&':'0c12140815120d','-':'0000001f000000','+':'0004041f040400',':':'00040400040400','.':'00000000000606','/':'01010204081010','%':'19190204081313','>':'00100804081000','<':'00010204020100','!':'04040404040004','[':'0e08080808080e',']':'0e02020202020e','?':'0e110204040004','=':'00001f001f0000'
};
for(let l in letters)letters[l]=letters[l].match(/../g).map(a=>parseInt(a,16));
const bone='#ffe7bc',gold='#ffb549',fire='#ff4a21',dim='#b09c91',ink='#110c10';
function txt(str,x,y,size=1,color=bone,align='left',thick=0,space=1,sy=size){
 str=String(str).toUpperCase();let adv=size*(5+space)+thick,w=str.length*adv-space*size;
 x=round(x-(align=='center'?w/2:align=='right'?w:0));y=round(y);g.fillStyle=color;
 // Snap shared glyph edges in backing pixels so fractional UI scales
 // keep even strokes without hairline gaps between neighboring cells.
 const transform=pixelText.has(g)&&g.getTransform();
 const px=transform?v=>(round(v*transform.a+transform.e)-transform.e)/transform.a:round;
 const py=transform?v=>(round(v*transform.d+transform.f)-transform.f)/transform.d:round;
 for(const l of str){
  const a=letters[l];
  if(a)for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(a[j]&(16>>i)){
   const left=px(x+i*size),top=py(y+j*sy);
   g.fillRect(left,top,px(x+(i+1)*size+thick)-left,py(y+(j+1)*sy)-top)
  }
  x+=adv
 }
}
function heavy(str,x,y,s,c,align='left',space=1.5){txt(str,x+1,y+2,s,'#090507',align,1,space);txt(str,x,y,s,c,align,1,space)}
// Draw split, chiseled letterforms for the title.
const logo=surface(330,102);
function forge(){
 g=logo;
 const forms={
 R:[[0,0,31,0,38,7,38,31,30,39,39,66,23,61,15,41,14,41,14,69,0,80],[14,12,24,12,24,27,14,29]],
 I:[[0,0,15,0,15,60,0,65]],
 F:[[0,0,36,0,32,12,14,12,14,25,30,25,27,36,14,36,14,57,0,61]],
 T:[[0,0,40,0,40,12,27,12,27,55,13,55,13,12,3,12]],
 B:[[0,0,30,0,38,7,38,23,32,28,39,34,39,49,32,57,0,55],[14,11,24,11,24,22,14,22],[14,33,25,34,25,45,14,44]],
 U:[[0,0,14,0,14,47,24,49,24,0,38,0,38,54,30,62,7,58,0,51]],
 N:[[0,0,13,0,25,31,25,0,39,0,39,80,25,69,14,39,14,65,0,61]]};
 let x=0;
 for(let l of 'RIFTBURN'){
 let f=forms[l];g.save();g.translate(11+x,5);g.transform(1,0,-.12,1,0,0);g.beginPath();
 for(let p of f){g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath()}
 g.fillStyle='white';g.fill('evenodd');g.restore();x+=max(...f[0].filter((v,i)=>i%2===0))+3;
 }
 let dat=g.getImageData(0,0,330,102).data,inside=(x,y)=>x>=0&&y>=0&&dat[(y*330+x)*4+3]>125;
 g.clearRect(0,0,330,102);
 for(let y=0;y<100;y++)for(let x=0;x<329;x++){
 let v=y/((abs(155-x)/155)**2*20+53),t=rng();
 if(inside(x,y)){
 let c=v<.43?[255,249-v*120,212-v*160]:[255-120*(v-.43),162-260*(v-.43),54-110*(v-.43)];
 let b=(!inside(x,y-2)||!inside(x-2,y))?62:(!inside(x+2,y)||!inside(x,y+2))?-88:0;
 b+=(t-.5)*34-(t<.065?rng()*115:0);
 rect(x,y,1,1,'rgb('+c.map(n=>clamp(round(n+b),0,255)).join(',')+')');
 }else if(inside(x,y-5)||inside(x+2,y-6)||inside(x+1,y-3))rect(x,y,1,1,t<.5?'#67140e':'#50100a');
 else if(inside(x,y+1)||inside(x-1,y)||inside(x+1,y))rect(x,y,1,1,'#461d13')
 }
 g=ctx;
}
forge();
if(showcase){
 const message=document.createElement('p');
 message.textContent='Open Riftburn on a computer with a keyboard and mouse to play.';
 document.body.replaceChildren(message);
 if(!offline)import('./showcase.js').then(({show})=>show(logo.canvas,cover,
  ()=>import('./trailer.mp4?inline'))).catch(()=>{message.textContent+=' Reload to try the preview again.'});
 return
}
function skull(x,y,s,c=bone,eye='#29100a'){
 g.save();g.translate(x,y);g.scale(s,s);
 for(let i of [-1,1]){g.save();g.scale(i,1);
 poly(c,0,-6,4,-6,6,-4,6,-1,5,0,5,3,3,4,3,6,0,6,0,3,-1,3,-1,-6);
 poly(c,4,-4,8,-5,9,-9,10,-4,7,0,4,0);
 poly(eye,1,0,5,-2,4,1,2,2,1,2);
 rect(1,4,1,2,eye);g.restore()}
 rect(-1,2,2,1,eye);g.restore()
}

// Each arena cycles through these maps. Each tile is one navigation square.
const roundSeconds=120,breakSeconds=5,arenaMinimum=8,impSeats=12;
const roundDurations=[60,roundSeconds,180,300,600];
const roundLength=()=>room?.duration??roundSeconds;
const perimeterAt=28;
// Digits are fixed ammo stations in weapon slot order. '=' marks a return
// lane kept clear of randomized gun caches. The pickup timer count is fixed.
const ammoTile=k=>'123456'.includes(k);
// Portal coordinates mark the clear approach tile, then the step into its wall.
// Opposite faces let players keep their heading and momentum through the pair.
const avatarCount=4+roster.characters.length;
const layouts=__ARENAS__;
let requestLayout;
// The old 21-tile courtyards sit eight tiles inside the new perimeter.
const N=layouts[0].tiles.length,centerTile=floor(N/2),inset=centerTile-10;
const D=N*2,indexAt=(x,y)=>floor(x*2)+D*floor(y*2);
// A span leaves an open passage between the lower floor and the soffit.
// Terrain remains the default layer for spawns, pickups and launch plates.
const bodyHeight=.92;
let mapId,activeLevel,map,terrain,steps,levelNames,locations,drops,caches,legacyDropCount;
const nextMap=(id=mapId)=>room?.fixedMap??room?.upNext??(id+1)%layouts.length;
const wall=(x,y,tiles=map)=>'#BPWT'.includes(tiles[floor(y)]?.[floor(x)]||'#');
// Treads run along y (1) or x (2). Both physics and rendering sample this grid.
function elevations(id,tiles=layouts[id].tiles){
 id=layouts[id].theme;
 const terrain=new Float64Array(D*D),steps=new Uint8Array(D*D),spans=[];
 // Half-cell treads share the same bounds as full-tile landings. Lay down
 // the lower route first, then put the playable deck over it. The authored
 // surface holds pickups and starts, including those on elevated catwalks.
 function floorBox(x,y,w,h,z,kind=null,direction=null){
  const axis=!direction?0:direction==='N'||direction==='S'?1:2;
  for(let j=2*y;j<2*(y+h);j++)for(let i=2*x;i<2*(x+w);i++){
   const k=j*D+i,col=i>>1,row=j>>1;
   if((axis||kind)&&wall(col,row,tiles)){
    if(kind==='shelf')terrain[k]=z;
    continue
   }
   let top=z;
   if(axis){
    const offset=direction==='N'?2*(y+h)-1-j:direction==='S'?j-2*y:
     direction==='W'?2*(x+w)-1-i:i-2*x;
    top=.18*(round(z/.18)+(kind==='flight'?offset>>1:offset))
   }
   if(kind){
    const low=terrain[k];
    if(top-low>=bodyHeight+.3)spans[k]={low,bottom:top-.26,top,kind}
   }
   // The detached prisms are jump targets. Bots and supplies use the floor below.
   if(kind!=='prism'&&kind!=='arch')terrain[k]=top;
   steps[k]=axis
  }
 }
 // Specify the uphill direction and the lowest tread. Suspended industrial
 // flights have one deep tread per tile, all other stairs have two.
 function stairs(x,y,w,h,direction,lowest,suspended=false){
  floorBox(x,y,w,h,lowest,suspended?'flight':null,direction)
 }
 if(id===5){
  // The brass ring carries the outer walk above a sunken dial. Four
  // radial flights let runners cut across it instead of circling the rim.
  for(let y=9;y<=27;y++){
   const dy=abs(y-18),reach=min(9,13-dy);
   floorBox(18-reach,y,2*reach+1,1,1.08);
   if(dy<=5){
    const inner=min(5,7-dy);
    floorBox(18-inner,y,2*inner+1,1,0)
   }
  }
  stairs(17,13,3,3,'N',.18);
  stairs(17,21,3,3,'S',.18);
  stairs(13,17,3,3,'W',.18);
  stairs(21,17,3,3,'E',.18);
  // Raised north sightline and the east telescope spur.
  floorBox(13,5,11,4,2.16);
  stairs(16,9,5,3,'N',1.26);
  stairs(7,5,6,2,'E',.18);
  stairs(24,5,6,3,'W',.18);
  floorBox(27,15,7,7,1.08);
  stairs(29,12,3,3,'S',.18);
  stairs(29,22,3,3,'N',.18);
  stairs(16,28,5,3,'N',.18);
  for(const x of [11,24]){
   stairs(x,10,2,3,'S',.18);
   stairs(x,24,2,3,'N',.18)
  }
  // The gallery has a separate stair at each end and a passage below.
  floorBox(4,15,5,7,1.08);
  floorBox(4,16,1,1,0);
  floorBox(5,7,4,2,1.08);
  floorBox(4,28,5,3,1.08);
  stairs(2,7,3,2,'E',.18);
  stairs(4,31,5,3,'N',.18);
  stairs(5,9,4,6,'S',1.26);
  stairs(5,22,4,6,'N',1.26);
  stairs(1,17,3,3,'E',.18);
  floorBox(5,15,4,7,3.24,'gallery');
  for(const span of spans)if(span)span.bottom=2.94;
  // Author the health pack and shotgun on the passage floor. The rest
  // of the deck carries the armor, heavy rifle and its ammunition.
  floorBox(5,17,1,1,1.08);
  floorBox(6,18,1,1,1.08)
 }else if(id===4){
  // The western boughs fork around the roots. Each winds up from a
  // nursery and leaves a second route through the grove underneath.
  for(const y of [4,29]){
   floorBox(11,y,11,4,1.08);
   stairs(8,y,3,4,'E',.18);
   stairs(22,y,3,4,'W',.18)
  }
  stairs(17,8,3,3,'N',.18);
  stairs(17,26,3,3,'S',.18);
  stairs(11,8,3,3,'S',1.26);
  stairs(11,26,3,3,'N',1.26);
  for(let i=0;i<6;i++){
   const x=11-floor((i+1)/2);
   for(const y of [11+i,25-i])floorBox(x,y,3,1,2.16,'bough')
  }
  stairs(25,11,4,6,'S',.18);
  stairs(25,20,4,6,'N',.18);
  // Loot sits on Heart Bridge. The Graft House stocks the arcade below its roof.
  floorBox(7,17,8,3,2.16);
  floorBox(22,17,8,3,2.16);
  floorBox(15,17,7,3,2.16,'bridge');
  floorBox(31,10,5,17,3,'arch');
  for(const span of spans)if(span)span.bottom=span.top-.30
 }else if(id===3){
  // A flooded U wraps around the press floor. Two through bridges
  // connect the west bank to the gallery, above both arms of the sluice.
  floorBox(0,0,N,N,.54);
  floorBox(7,10,5,17,0);
  floorBox(12,11,13,3,0);
  floorBox(12,23,13,3,0);
  stairs(7,10,5,2,'N',0);
  stairs(7,25,5,2,'S',0);
  stairs(7,17,1,3,'W',.18);
  stairs(11,17,1,3,'E',.18);
  stairs(17,10,3,2,'N',0);
  stairs(17,25,3,2,'S',0);
  for(const x of [14,20]){
   stairs(x,14,3,2,'S',0);
   stairs(x,21,3,2,'N',0)
  }
  floorBox(25,11,6,15,1.62);
  stairs(26,8,3,3,'S',.72);
  stairs(26,26,3,3,'N',.72);
  for(const y of [12,23]){
   stairs(2,y,5,2,'E',.54);
   floorBox(7,y,18,2,2.16,'bridge');
   stairs(25,y,2,2,'W',1.62)
  }
  // The suspended die marks the arched entrance above the north flight.
  floorBox(17,9,3,1,2.88,'arch');
  for(const [i,span] of spans.entries())if(span?.kind==='arch'){
   const x=(i%D+.5)/2;
   span.bottom-=abs(x-18.5)**2*.31
  }
 }else if(id===1){
  // The Fracture. Offset the banks so the entire channel is never in sight.
  floorBox(8,7,15,2,-1.44);
  stairs(17,3,2,4,'N',-1.26);
  floorBox(14,9,9,4,-1.44);
  floorBox(15,13,5,1,-1.44);
  floorBox(23,11,2,2,-1.44);
  stairs(25,11,4,2,'E',-1.26);
  floorBox(15,14,4,3,-1.44);
  floorBox(16,17,5,3,-1.44);
  floorBox(18,20,5,3,-1.44);
  floorBox(20,23,5,2,-1.44);
  stairs(22,25,2,4,'S',-1.26);
  // Sixteen treads behind the ridge. The outside flight faces the caves.
  stairs(8,9,2,8,'S',-1.26);
  floorBox(10,9,4,13,1.44);
  floorBox(8,17,2,5,1.44);
  for(const y of [11,13]){
   floorBox(10,y,4,1,y===11?-.36:.18);
   floorBox(10,y,4,1,1.44,'slit')
  }
  stairs(4,20,4,2,'E',.18);
  stairs(10,22,2,4,'N',0);
  // A broad roof over the three-way fork and a narrow, exposed crossing.
  floorBox(11,7,12,2,1.44,'shelf');
  floorBox(14,9,9,4,1.44,'shelf');
  stairs(23,8,4,2,'W',0);
  floorBox(23,11,2,2,.72,'prism');
  floorBox(14,17,11,1,1.44,'knife');
  stairs(23,18,2,4,'N',0);
  floorBox(15,19,1,1,1.8,'prism');
  floorBox(21,16,1,1,1.8,'prism');
  floorBox(28,14,2,2,1.8,'prism');
  floorBox(30,12,2,2,2.52,'prism');
 }else if(id===2){
  // Three eight-tread flights coil clockwise around the mill. Stairs below
  // walking clearance have solid foundations. Higher treads become spans.
  stairs(7,20,2,2,'E',.18);
  floorBox(9,19,5,4,.72);
  stairs(14,20,2,2,'W',0);
  floorBox(24,16,4,2,.72);
  stairs(24,18,4,2,'N',0);
  stairs(10,11,2,8,'N',.9,true);
  floorBox(9,9,7,2,2.16,'depot');
  stairs(16,9,8,2,'E',2.34,true);
  floorBox(24,9,3,2,3.6,'gantry');
  stairs(25,11,2,8,'S',3.78,true);
  floorBox(23,19,5,3,5.04,'crown');
  // A low service passage links the dock steps to the drop chute.
  floorBox(14,22,11,2,1.44,'service');
  stairs(16,24,2,4,'N',0);
  // Keep the drop at the west lip and the Sky Lift beside it open to sky.
  floorBox(15,11,1,5,2.16,'crane');
  floorBox(16,15,4,1,2.16,'crane');
 }else{
  for(let j=0;j<D;j++)for(let i=0;i<D;i++){
   const x=(i+.5)/2-inset,y=(j+.5)/2-inset,v=min(y,21-y),u=min(x,21-x),idx=j*D+i;
   if(u>=8&&v>=8)terrain[idx]=.72;
   if(u>=9&&v>=6&&v<8){steps[idx]=1;terrain[idx]=.18*(1+floor((v-6)*2))}
   if(u>=0&&(u<5&&v>=7||u<6&&v>=9))terrain[idx]=1.44;
   if(u>=0&&u<3&&v>=3&&v<7&&(x>10||y>10)){steps[idx]=1;terrain[idx]=.18*(1+floor((v-3)*2))}
   const col=i>>1,row=j>>1;
   // Eight deep treads, a turning landing and four short risers to the pulpit.
   if(row>=13&&row<=14&&col>=4&&col<12){
    terrain[idx]=.18*(col-3);steps[idx]=2
   }
   if(col>=12&&col<=13&&row>=13&&row<=17){
    terrain[idx]=1.44+.18*clamp(j-29,0,4);
    if(row===15||row===16)steps[idx]=1
   }
   // Choir crossing and the two open lancet windows below it.
   if(row===9&&col>=13&&col<=26){
    if(col>=17&&col<=22)spans[idx]={low:0,bottom:1.18,top:1.44,kind:'choir'};
    else{steps[idx]=2;terrain[idx]=.18*(col<17?i-25:54-i)}
   }
   if(row===11&&[11,12,24,25].includes(col)){
    terrain[idx]=.18;
    const jamb=i===22||i===25||i===48||i===51;
    spans[idx]={low:.18,bottom:jamb?1.54:1.91,top:2.26,kind:'window'}
   }
   // The stone beneath the lift is left intact. Both crypt entrances
   // turn south around it, keeping the opposite mouth out of sight.
   if(row>=16&&row<=17&&[14,15,21,22].includes(col)){
    steps[idx]=2;terrain[idx]=-.18*(min(i,73-i)-27)
   }
   if(col===14&&row===15){steps[idx]=1;terrain[idx]=-.18}
   if(col>=16&&col<=20&&row>=16&&row<=20&&(col!==18||row>=19)){
    const rib=j<38?i%4===0||i%4===3:j===38||j===41;
    spans[idx]={low:-.72,bottom:rib?.44:.56,top:.72,kind:'crypt'}
   }
   if(row===21&&col===27)terrain[idx]=1.44;
   if(row>=21&&row<=22&&col>=28&&col<=29){
    terrain[idx]=0;steps[idx]=0;
    if(row===21||col===28)spans[idx]={low:0,bottom:1.18,top:1.44,kind:'balcony'}
   }
  }
 }
 return {terrain,steps,spans}
}
function ground(x,y){return terrain[indexAt(x,y)]||0}
function wallHeight(kind,x,y,id=mapId){
 id=layouts[id].theme;
 if(id===5){
  if(kind==='B')return .96;
  // Eight star-faced pillars mark the outside of the ring.
  if(kind==='T')return 3.78;
  if((x===30||x===31)&&y>=17&&y<=19)return .95;
  if(x===0||x===36||y===0||y===36)return kind==='P'?2.15:kind==='W'?1.85:1.55;
  return kind==='P'?2.54:kind==='W'?2.32:1.86
 }
 if(id===4){
  if(kind==='B')return .96;
  if(kind==='T'){
   // Keep the heart visible above the roots. The outer thickets rise
   // above the boughs and break up the skyline along the lower paths.
   if(x===15||x===21)return 1.52;
   return x<9||y<11||y>25?2.88+.36*((x+y)%3):2.26
  }
  if(x===29&&y>=10&&y<=26)return .76;
  if(x>=30&&y>=10&&y<=26)return 3;
  return kind==='W'?2.32:kind==='P'?2.08:1.75
 }
 if(id===3){
  if(kind==='B')return 1.12;
  if(x>=13&&x<=23&&(y>=8&&y<=10||y>=27&&y<=29))return kind==='P'?3.96:3.24;
  if(x===0||y===0||x===N-1||y===N-1)return 1.8;
  return kind==='T'?1.5:kind==='W'?2.4:kind==='P'?2.08:1.75
 }
 if(id===1&&x>=26&&x<=33&&y>=9&&y<=16)return kind==='T'?4.68:kind==='B'?3.24:2.16;
 if(id===2&&kind==='T'&&x>=14&&x<=24&&y>=16&&y<=19)return 5.76;
 if(id===1)return kind==='T'?2.8:1.55+((x*13+y*7)%7)*.14;
 if(id===2)return kind==='T'?3.85:kind==='W'?2.6:kind==='B'?1.68:1.95;
 const ht=kind==='T'?2.45:kind==='P'?1.85:kind==='B'?2.24:kind==='W'?1.93:1.55;
 const border=x===0||x===N-1||y===0||y===N-1;
 return ht+(border?.65:0)
}
// Without a height, return the top exposed to the sky for roofs and lighting.
function surfaceZ(x,y,level=activeLevel,z=Infinity){
 const i=floor(x),j=floor(y);
 if(i<0||j<0||i>=N||j>=N)return Infinity;
 if(!wall(i,j,level.map)){
  const idx=indexAt(x,y),span=level.spans[idx];
  return span?z>=span.top?span.top:span.low:level.terrain[idx]
 }
 return level.terrain[indexAt(i+.5,j+.5)]+wallHeight(level.map[j][i],i,j,level.id)
}
// A boot still touching the rim supports the player. Keep stairs sampled at center.
const playerRadius=.235;
function standingZ(x,y,level=activeLevel,r=playerRadius,feet=Infinity){
 let z=surfaceZ(x,y,level,feet);
 for(const u of [x-r,x+r])for(const v of [y-r,y+r]){
  const span=level.spans[indexAt(u,v)];
  if(span&&feet>=span.top)z=max(z,span.top);
  else if(wall(u,v,level.map))z=max(z,surfaceZ(u,v,level))
 }
 return z
}
function headroom(x,y,feet,level=activeLevel,r=playerRadius){
 let limit=Infinity;
 if(level.spans.length)for(const u of [x-r,x+r])for(const v of [y-r,y+r]){
  const span=level.spans[indexAt(u,v)];
  if(span&&feet<span.top)limit=min(limit,span.bottom-bodyHeight)
 }
 return limit
}
const levelOf=z=>z>1.08?2:z>.36?1:0;
// Keep existing tile IDs for the map's authored floor. The second bank
// holds the other walkable surface, whether it is above or below that floor.
const layerSize=N*N;
function alternateZ(level,idx){
 const span=level.spans[idx];
 return level.terrain[idx]===span.top?span.low:span.top
}
function navPoint(i){
 const x=i%N+.5,y=floor(i%layerSize/N)+.5;
 return {x,y,z:i<layerSize?ground(x,y):alternateZ(activeLevel,indexAt(x,y))}
}
function navIndex(p){
 const i=floor(p.x)+floor(p.y)*N,idx=indexAt(p.x,p.y),span=activeLevel.spans[idx];
 if(!span||p.z==null)return i;
 return (p.z>=span.top)===(terrain[idx]===span.top)?i:i+layerSize
}
function canWalk(i,j){
 const {x,y,z}=navPoint(i),{x:X,y:Y,z:goal}=navPoint(j);
 let a=z;
 for(let k=1;k<=4;k++){
 const u=x+(X-x)*k/4,v=y+(Y-y)*k/4;
 const b=surfaceZ(u,v,activeLevel,a+.181);
 if(b-a>.181||max(a,b)>headroom(u,v,a+.181))return false;
 a=b
 }
 return a===goal
}
const grappleWindow=.22,exitLimit=18;
function jump(p){
 if(!p||p.dead||p.finish||p.pound)return false;
 const c=p.hook&&p.cable;
 if(c&&c.age>=c.cast&&p.hook.fixed&&!p.hook.tow){
  if(c.jump)return false;
  c.jump=true;
  return true
 }
 // Spring off the platform even if the player just ran past its lip.
 // Keep the approach speed through the short braking window.
 const exit=p.grappleExit;
 if(exit&&exit.until>clock){
  if(hypot(p.vx,p.vy)<hypot(exit.vx,exit.vy)){
   p.vx=exit.vx;p.vy=exit.vy
  }
  p.air=p.airJumped=false;p.glide=clock+.52;
  p.hookReady=min(p.hookReady,clock+.38);
  p.grappleExit=null
 }else if(!p.air&&p.carryUntil>clock)p.glide=clock+.28;
 if(p.airJumped)return human(p)&&(!room||p!==me||canGrapple)&&wallKick(p);
 if(c&&c.age>=c.cast){p.hook=null;p.glide=clock+.28}
 // Reset vertical speed so the second press also works on the way down.
 p.airJumped=p.air;
 p.air=true;p.vz=17.2;p.lift=0;p.boost=false;
 if(p===me){
  if(p.airJumped)learnedMoves.add('jump');
  sound('jump',.65)
 }
 return true
}
// A spent dash stays on the fighter until landing, even after a double jump.
const dashDuration=.16,dashDistance=3.2;
function airDash(p,f,l,angle){
 if(!p?.air||p.dead||p.finish||p.pound||p.dash&&(p.dash.t>0||!hasPower(p,'HASTE')))return false;
 const a=angle+(f||l?atan2(l,f):0);
 p.dash={x:cos(a),y:sin(a),t:dashDuration};
 if(p===me){learnedMoves.add('dash');sound('jump',.48)}
 return true
}
const lifts=[
 null,
 {name:'LIFT',color:'#69ff82',speed:8.7,carry:6.8},
 {name:'HIGH LIFT',color:'#4eacff',speed:10.1,carry:8.4},
 {name:'SKY LIFT',color:'#e067ff',speed:14.98,carry:8.6}
];
// The tallest columns are below six units. Keep the fallback for older
// clients consistent with where a player clears a wall on descent.
const aloft=p=>p.lift===3&&p.z>=6;
// The renderer and weapons use rise per horizontal tile. Stop short of
// vertical (about 80 degrees) so turning never flips the view.
const maxSlope=6;
function aimBy(dx,dy,scale){
 me.angle=wrap(me.angle+dx*scale);
 // Rotate by an angle. Only the shot and network representation use slope.
 if(dy){
  const pitch=Math.atan(look)-dy*scale*.7;
  look=abs(pitch)>=Math.atan(maxSlope)?Math.sign(pitch)*maxSlope:Math.tan(pitch)
 }
}
function landingPoint(p){
 if(free(p.x,p.y))return p;
 const x=floor(p.x),y=floor(p.y);
 if(!wall(x,y))return {x:x+.5,y:y+.5};
 let best=null,nearest=Infinity;
 for(let r=1;r<N&&nearest>(r-.5)**2;r++){
  for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
   if((abs(i-x)!==r&&abs(j-y)!==r)||wall(i,j))continue;
   const d=(i+.5-p.x)**2+(j+.5-p.y)**2;
   if(d<nearest){nearest=d;best={x:i+.5,y:j+.5}}
  }
 }
 return best
}
function gravity(p,dt){
 const z=standingZ(p.x,p.y,activeLevel,playerRadius,p.z+(p.air?.001:.181));
 // A wall kick after a high double jump can otherwise put the whole
 // snapshot outside the altitude range supported by online clients.
 const roof=min(14,headroom(p.x,p.y,p.z));
 if(!p.air&&abs(p.z-z)<.19)p.z=z;
 else{
  // Keep the longer flight arcs of ramps, rockets and lift pads.
  const acceleration=p.lift===3?11.9:p.lift||p.boost||!human(p)?15:46;
  p.air=true;p.vz-=acceleration*dt;
  if(p.pound&&p.vz<=0)p.vz=min(-11,p.vz);
  p.z+=p.vz*dt;
  if(p.z>roof){p.z=roof;p.vz=min(0,p.vz)}
  if(p.z<=z){
   if(p===me&&!p.dead&&p.vz<-3){land=min(.085,-p.vz*.011);sound('land',.42)}
   p.refunded=false;
   if(human(p)){
    p.wallUsed=false;p.carryUntil=hypot(p.vx,p.vy)>6?clock+.14:0;
   }
   p.z=z;p.dash=p.landing=null;p.air=p.airJumped=false;p.boost=false;p.lift=0;p.vz=0
   if(p.grappleExit?.queued)jump(p)
  }
 }
 if(p===me){
  land*=Math.exp(-dt*13);
  cameraZ=p.air?p.z:cameraZ+(p.z-cameraZ)*(1-Math.exp(-dt*24));
  cameraZ=max(p.z-.12,cameraZ)
 }
}

// Keep the bolt, its trail and its impact sparks on the same palette.
const boltPalettes=[
 {halo:'#ff3800',rim:'#bd1c06',edge:'#ff4908',body:'#ff9412',core:'#ffe43b',center:'#fffde1'},
 {halo:'#9d18ff',rim:'#480697',edge:'#ab2cff',body:'#f475ff',core:'#ffc6ff',center:'#ffffff'},
 {halo:'#00d9bb',rim:'#006683',edge:'#00cbbd',body:'#39fff2',core:'#acfff7',center:'#ffffff'},
 {halo:'#ffd227',rim:'#9c5510',edge:'#ffae20',body:'#ffdc30',core:'#fff367',center:'#ffffed'},
 {halo:'#ee1b3d',rim:'#9b052e',edge:'#ff3c22',body:'#ff713d',core:'#ffe36c',center:'#ffffdf'},
 {halo:'#ff9420',rim:'#9c3e16',edge:'#ffae20',body:'#ffdf4a',core:'#fff78a',center:'#fffffa'}
];
const rgb=(r,g,b)=>'rgb('+r+','+g+','+b+')';
function grain(c,k=20){
 let d=c.getImageData(0,0,c.canvas.width,c.canvas.height),p=d.data;
 for(let j=0;j<p.length;j+=4){
 let v=(rng()+rng()-1)*k;if(rng()<.04)v-=k*.8;
 for(let i=0;i<3;i++)p[j+i]+=v;
 }
 c.putImageData(d,0,0);return new Uint32Array(d.data.buffer)
}
function bevel(x,y,w,h,top,body,bot){
 rect(x,y,w,h,bot);rect(x,y,w-1,h-1,top);rect(x+1,y+1,w-2,h-2,body)
}
function stud(x,y){rect(x-1,y-1,3,3,'#140f12');rect(x-1,y-1,2,2,'#766962');rect(x-1,y-1,1,1,'#dfba91')}
let scenery,combatHint,landmarks;
function environment(theme,rotation,sheet){
 const previous=g;
 try{
  const art=theme===0?scenery.createCathedral(sheet,surface):theme===1?rotation.createFrost(sheet,surface):rotation.createFoundry(sheet,surface);
  art.theme=theme;
  art.cycle=scenery.animateChamber(art,theme);
  art.relic=scenery.relicFrames(theme,landmarks,surface);
  art.plumes=scenery.plumeFrames(theme,{rect,circ},sprite);
  return art
 }finally{g=previous}
}
// Only the renderer needs a light field. Bake it once per visited map.

let lightScale,lightSize,bakeLights,combatLights;
const neutralLight=128|(128<<10)|(128<<20),iceLight=120|(146<<10)|(152<<20);
function lighting(level){
 const {map,travel}=level,id=layouts[level.id].theme,torches=[],sources=[];
 const liftColors=[null,[18,112,52],[23,68,135],[110,32,144]];
 const heights=Float32Array.from(level.terrain,(_,i)=>surfaceZ((i%D+.5)/2,(floor(i/D)+.5)/2,level));
 for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
  const k=map[y][x],tile=travel[x+y*N],cx=x+.5,cy=y+.5;
  if(k==='T'&&id!==4){
   const dx=Math.sign(centerTile-x),dy=Math.sign(centerTile-y);
   for(const [a,b] of [[0,dy],[dx,0],[0,-dy],[-dx,0]]){
    if(wall(x+a,y+b,map))continue;
    torches.push({x:cx+a*.63,y:cy+b*.63});break
   }
  }
  if(id===3&&k==='~'){
   if((x+y)%3===0)sources.push({x:cx,y:cy,color:[6,36,49],radius:2,strength:.8})
  }else if(k==='~'||k==='T'||k===(id===1?'B':'W')){
   sources.push({x:cx,y:cy,color:k==='T'||k==='~'?'fire':'window',radius:k==='T'?2.65:2,strength:k==='T'?.9:.65})
  }else if(tile?.exit||tile?.tier){
   const color=tile.exit?[9,103,133]:liftColors[tile.tier];
   sources.push({x:cx,y:cy,color,radius:2.45,strength:1.24})
  }else if(ammoTile(k)||k==='n')sources.push({x:cx,y:cy,color:'fire',radius:1.75,strength:.38})
 }
 if(id===0){
  for(const x of [15.55,21.45]){
   sources.push({x,y:17,color:'fire',radius:2.6,strength:1.5})
  }
  for(const x of [16.25,20.75])torches.push({x,y:19.8,z:-.72});
  for(let x of [7,13])for(let y of [4,16])torches.push({x:inset+x+(x<10?1.13:-.13),y:inset+y+.5});
  for(let x of [4,16])for(let y of [4,16])torches.push({x:inset+x+.5,y:inset+y+(y<10?1.13:-.13)})
 }
 if(id===1){
  for(const [x,y] of [[9,8],[17,13],[24,12],[29,14],[18,17]]){
   sources.push({x,y,color:[14,94,152],radius:3,strength:1.1})
  }
 }else if(id===2){
  for(const [x,y] of [[15,22],[22,22],[25,14],[11,12],[19,10]]){
   sources.push({x,y,color:[162,56,9],radius:2.5,strength:1.2})
  }
 }
 if(id!==1)for(const {x,y} of torches)sources.push({x,y,color:'fire',radius:2,strength:.8});
 return {...bakeLights(id,heights,sources),torches}
}


const violet=[.79,.28,1],amber=[1,.52,.16],cyan=[.17,.82,1],ember=[1,.29,.06],emerald=[.14,1,.36];
const boltLights=[amber,violet,cyan,[1,.87,.15],[1,.17,.12],[1,.74,.24]];
const waveLight=[1,.07,.12];
function lightCombat(m,heights){
 const blast=ember,boltLight=boltLights[layouts[mapId].theme];
 const add=(p,color,power,z=p.z)=>combatLights.add(p.x,p.y,z,color,power,dist(m,p));
 if(arenaWaiting())return combatLights.paint(heights);
 for(const p of rocketBursts)if(p.age<.18)add(p,blast,230*(1-p.age/.18));
 for(const p of players){
  if(p.torch&&!p.dead){
   const {phase,range,slope}=p.torch,d=range*.7;
   add(p,phase==='vent'?ember:cyan,phase==='burn'?190:85,p.z+.45);
   if(d)add({x:p.x+d*cos(p.angle),y:p.y+d*sin(p.angle),z:p.z+.54+d*slope},cyan,155);
   continue
  }
  if(p.laser&&!p.dead){
   const parallax=layouts[mapId].theme===5;
   add(p,parallax?cyan:violet,65+135*clamp(1-(p.laser.at-clock)/(parallax?.75:skirmisherCharge)),p.z+.54)
  }
  if(p.strike&&!p.dead){
   const {kind,age}=p.strike;
   if(kind==='pendulum'&&age>=0)add(p,amber,210*(1-age/attacks.pendulum[1]),p.z+.35);
   if(kind==='wick'||kind==='bellows'||kind==='piston')add(p,ember,age<0?88:148,p.z+.4)
  }
  if(!(p.burst>0)||p.dead||melee(p))continue;
  const gun=visibleGun(p);
  if(gun===fang)continue;
  if(p.laser)continue;
  if(!human(p)&&botRoles[p.id].delivery==='wave'){add(p,waveLight,135,p.z+.54);continue}
  const bolt=gun===1&&!human(p)&&botRoles[p.id].delivery==='projectile';
  const color=bolt?boltLight:gun===3?violet:gun===4?emerald:gun===2?blast:gun===1?cyan:amber;
  const pose=renderPose(p);
  add(pose,color,182*min(1,p.burst/(gun===5?.06:.095)),pose.z+.54)
 }
 for(const o of zones){
  if(o.kind==='piston'){
   if(o.age<.2)add(o,ember,220*(1-o.age/.2),o.z+.2);
   continue
  }
  if(o.age<-.3)continue;
  const color=o.kind==='whiteout'?cyan:o.kind==='high-judge'?amber:ember;
  add(o,color,o.age<0?66:145,o.z+.34)
 }
 for(const o of orbs){
  const color=o.shape==='whiteout'?cyan:o.shape==='foreman'?ember:boltLight;
  add(o,o.wave?waveLight:o.gun===1?color:blast,o.gun===1?86:165)
 }
 for(const r of rails){
  const head=min(r.age*railSpeed,r.range),fade=1-(r.age-head/railSpeed)/railTail;
  if(fade<=0)continue;
  for(let t=head;t>=max(0,head-4);t-=2){
   add({x:r.x+r.dx*t,y:r.y+r.dy*t,z:r.z+r.slope*t},violet,(170+60*r.charge)*fade*(1-(head-t)/7))
  }
 }
 return combatLights.paint(heights,p=>sight(m,{x:p.x,y:p.y,z:p.z-.54}))
}

function sprite(w,h,draw,noise=0){
 g=surface(w,h);draw();if(noise)grain(g,noise);
 let c=g.canvas;g=ctx;return c
}
const black='#0d0911',steel='#817c7a',iron='#3c3740';
const colors=[['#c46e1c','#ffdc78','#782917','#ff3300'],['#e42b1b','#ff9763','#891322','#ffff68'],['#119aab','#6ffdfc','#154169','#48ffee'],['#9742d1','#f491ff','#531c7b','#ffcf22'],['#80be29','#c0ff64','#28723e','#ffff86']];
let currentArt;
let rocketNose,rocketMotor;
const items={};
function boltArt({halo,rim,edge,body,core,center},theme){
 // Keep the white core and the same apparent diameter at range.
 // At close range each arena has its own moving corona.
 const colors=[halo+'38',rim,edge,body,core,center];
 const frames=Array.from({length:6},(_,i)=>sprite(40,40,()=>{
  const phase=i*TAU/6;
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){
   const u=x-19.5,v=y-19.5,r=hypot(u,v);
   if(r>19.5)continue;
   const a=atan2(v,u),grain=((x*31+y*73+x*y*7)%29)/29-.5;
   let crest;
   switch(theme){
    case 0:crest=3*sin(5*a+phase-r*.28)+1.4*cos(11*a+phase);break;
    case 1:crest=6*max(0,cos(6*a+phase))**5-1;break;
    case 2:crest=4*sin(3*a+phase+r*.54)+sin(9*a-phase);break;
    case 3:crest=cos(8*a+phase)>.15?2.8:-1.6;break;
    case 4:crest=3*cos(5*a+phase)+1.1*sin(10*a+2*phase);break;
    default:crest=5*max(0,cos(4*a+phase))**4+cos(12*a+phase)-1
   }
   const d=13+crest+grain*2-r;
   const heat=1.3+d*.34+grain*1.5+sin(r*.94+phase+2*a)*.78;
   let k=r<5.5?5:d<0?0:clamp(floor(heat),1,5);
   if(!k&&d< -2){
    if(abs(r-17)>.85||cos(3*a-phase)<.38)continue;
    k=grain>0?4:2
   }
   rect(x,y,1,1,colors[k])
  }
 }));
 return {frames,light:edge+'55'}
}
// Default bolt for other catalog variants.
const boltsByTheme=boltPalettes.map(boltArt);
// Fixed silhouettes stay legible on the floor and beside the ammo counter.
const ammoColors=['#ff5044','#39edff','#ff8628','#d586ff','#40ff9b','#ffc544'];
const supplyColors={h:'#ff3542',a:'#39edff'};
const tierColors=weaponTiers.slice(1).map(({id})=>ammoColors[id]);
let collectibles;
const flames=Array.from({length:6},()=>sprite(32,56,()=>{
 glow(16,22,16,'#ff4a0099');rect(14,32,4,24,black);rect(15,35,1,20,'#99725d');
 for(let i=0;i<10;i++){let x=rng()*12+10;poly(i<5?'#ff3a07':'#ffb316',x-4,31,x+5,31,x+rng()*12-6,3+rng()*23)}
 poly('#fff998',12,31,16,15,20,31);poly(black,6,30,26,30,20,39,12,39);rect(8,31,16,2,'#b36a32')
}));
let drawWeapon,firingFrame,powerArt;

let cameraZ=0,land=0,look=0,showMap=true,mode='menu',page='home',sel=0,keys={},mouse=false,held=false,players=[],me,clock=0,feed=[],particles=[],orbs=[],zones=[],rails=[],corpses=[],flash=0,ouch=0,hit=0,kick=0,swap=0,notice='',noteTime=0,walk=0,winner=null,deathBy='',yawHit=0;
const opts={skill:1,sens:3,sound:4,music:2,shake:1,voice:1,autoEquip:1,crt:1},limit=20;
let starts,travel;
const defaultStarts=[[10,17],[10,3],[3,10],[17,10],[2,2],[18,2],[18,18],[2,18],[10,5],[10,15],[6,10],[14,10]];
// Tier order is independent of the original sprite and network IDs.
const byDifficulty=enemyTiers.map(t=>t.id);
const [impId,ravagerId,veilId,bastionId,skeletonId]=byDifficulty,impTag=-2;
const slots=weaponTiers.map(t=>t.id),[fang,...ranks]=slots,rank=k=>slots.indexOf(k);
// Progression follows power, independently of the keyboard and snapshot IDs.
const cacheTiers=weaponTiers.filter(t=>t.source==='cache').sort((a,b)=>a.unlock-b.unlock);
const cacheIndex=[],cacheWeights=[];
for(const [i,t] of cacheTiers.entries()){
 cacheIndex[t.id]=i;
 cacheWeights.push((cacheWeights.at(-1)??0)+t.weight)
}
// The first shotgun and coil appear in the court, the launcher and rifle in the wings.
const debutCache=[1,2,4,5];
let lastUnlocked=0;
let showRoster,botRoles,arsenal,weaponNames,weaponSounds,weaponRange,power,cooldown,capacities,packs,refills;
// Show the outgoing gun's flash even though the next slot is already active.
const visibleGun=p=>p.burst>0&&p.lastGun!=null?p.lastGun:p.gun;
const showingSlash=p=>!!p.pound||p.lastGun===fang&&p.burst>-.17;
const heldWeapon=p=>showingSlash(p)?fang:visibleGun(p);
const flashTime=k=>k===5?.06:.095;
function shotSound(p,listener,remaining=p.mag?.[5]??p.ammo?.[5],k=visibleGun(p),received=false){
 const attack=!human(p)&&botRoles[p.id]?.delivery;
 const key=attack&&botRoles[p.id].key;
 if(attack&&!received&&attack!=='torch')monsterCue(p,marksFloor(key)?'wind':'release');
 if(melee(p)&&key!=='piston')return;
 if(key==='piston'||key==='bellows')return sound('explode',.62,p,listener,.78);
 if(key==='manta'||key==='whiteout')return sound('shatter',.43,p,listener,1.26);
 if(key==='thurible'||key==='tally'||key==='mintmaster')return sound('thump',.65,p,listener,.74);
 if(key==='foreman'&&k===1)return sound('thump',.58,p,listener,1.5);
 if(attack==='torch')return; // Spatial audio follows the entire sweep.
 if(attack==='wave'||attack==='laser')return sound(attack,.58,p,listener);
 const pitch=k===5&&remaining%2?1.189:1;
 sound(weaponSounds[k],p===listener?1:.36,p,listener,pitch)
}
const arcDuration=.18;
const armorCap=200,legacySlots=3,spawnShield=2.5,riftTime=.7;
// In crowded rooms, spend more of each life fighting through crossfire
// and less of the round waiting to respawn. The full shield stays at 2.5s.
const populationSize=()=>players.length<=impSeats?players.reduce((n,p)=>n+human(p),0):players.length;
const crowdPressure=fullAt=>room?clamp((populationSize()-arenaMinimum)/(fullAt-arenaMinimum)):0;
const guardDuration=5;
// Second Wind is for the high-crossfire rooms where Guard is at full strength.
const secondWindAt=20;
const secondWindActive=()=>room&&players.length>=secondWindAt;
// Shorten the wait in small fights without accelerating crowded exchanges.
function playerRespawnDelay(){
 const delay=min(1.65,2.1-1.1*crowdPressure(22));
 if(!secondWindActive())return delay;
 const reduction=min(.3,.2+.0125*(players.length-secondWindAt));
 return delay-reduction
}
const recoveryTarget=200;
function spawnGuard(p){
 // Once immunity ends the same snapshot timer counts down through zero.
 if(!p.peer||p.dead||p.immune>0||p.immune<=-guardDuration)return 0;
 return .75*crowdPressure(20)*(1+p.immune/guardDuration)
}
// Keep the active arena and one pending destination. Evict by arena, so
// switching between normal and crowded geometry cannot discard a live scene.
const residentMaps=new Set();
function prepareMap(id,crowded=false){
 if(!residentMaps.has(id)){
  if(residentMaps.size===2){
   const old=[...residentMaps].find(key=>key!==mapId);
   residentMaps.delete(old);
   const previous=layouts[old];
   previous.geometry=previous.crowdedGeometry=previous.art=previous.sprites=null
  }
  residentMaps.add(id)
 }
 const layout=layouts[id];
 const key=crowded?'crowdedGeometry':'geometry';
 if(layout[key])return layout[key];
 const tiles=layout.tiles.slice();
 if(crowded)for(const [x,y] of layout.pillars){
  tiles[y]=tiles[y].slice(0,x)+'T'+tiles[y].slice(x+1)
 }
 const {terrain,steps,spans}=elevations(id,tiles),drops=[],locations=[];
 const court=(layout.starts??defaultStarts).map(([x,y])=>({x:x+inset+.5,y:y+inset+.5}));
 const wings=layout.wings.map(([x,y])=>({x:x+.5,y:y+.5}));
 const starts=[...court.slice(0,4),...wings.slice(0,4),...court.slice(4),...wings.slice(4)];
 const travel=Array(N*N).fill(null);
 for(const [x,y,tier] of layout.fields)travel[x+y*N]={x:x+.5,y:y+.5,tier};
 for(const [x,y,dx,dy] of layout.ramps){
  travel[x+y*N]={x:x+.5,y:y+.5,dx,dy};
  for(const u of [.25,.75])for(const v of [.25,.75]){
   terrain[indexAt(x+u,y+v)]+=(u-.5)*dx+(v-.5)*dy>0?.16:.06
  }
 }
 for(const [i,[x,y,dx,dy]] of layout.portals.entries()){
  const [u,v]=layout.portals[1-i];
  travel[x+y*N]={x:x+.5,y:y+.5,dx,dy,exit:{x:u+.5,y:v+.5}}
 }
 for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
  const pt={x:x+.5,y:y+.5},k=tiles[y][x];
  if('ha'.includes(k))drops.push({...pt,k,t:0});
  if(ammoTile(k))drops.push({...pt,k:'i',gun:slots[+k],t:0});
  if(('.n'.includes(k)||layout.theme>=3&&'=~'.includes(k))&&!steps[indexAt(pt.x,pt.y)]&&starts.every(s=>dist(s,pt)>1.65))locations.push(pt)
 }
 const cacheSites=new Uint8Array(N*N);
 for(const {x,y} of locations)cacheSites[floor(x)+floor(y)*N]=1;
 const validSite=(x,y)=>x>=0&&y>=0&&x<N&&y<N&&x%1===.5&&y%1===.5&&cacheSites[floor(x)+floor(y)*N]===1;
 const legacyDropCount=drops.length+legacySlots;
 // Keep weapons available in the center and in the connected wings.
 const caches=Array.from({length:10},(_,i)=>({k:'w',x:0,y:0,t:0,gun:1,outer:i>=4}));
 drops.push(...caches);
 const roster=combatRoster(layout.roster??=collection(layout.enemies));
 return layout[key]={id,crowded,validSite,roster,starts,map:tiles,levelNames:layout.levels,terrain,steps,spans,drops,locations,legacyDropCount,caches,travel}
}
function activateMap(id,crowded=false){
 mapId=id;
 activeLevel=prepareMap(id,crowded);
 ({starts,map,levelNames,terrain,steps,drops,locations,legacyDropCount,caches,travel}=activeLevel);
 ({botRoles,arsenal}=activeLevel.roster);
 weaponNames=arsenal.map(w=>w.name);
 weaponSounds=arsenal.map(w=>w.sound);
 weaponRange=arsenal.map(w=>w.range);
 power=arsenal.map(w=>w.power);
 cooldown=arsenal.map(w=>w.cooldown);
 // Fang has no ammo entry in inventories or snapshots.
 const guns=arsenal.slice(0,fang);
 capacities=guns.map(w=>w.capacity);
 packs=guns.map(w=>w.pack);
 refills=guns.map(w=>w.refill);
 showRoster?.(id)
}
activateMap(0);
function advanceWeapons(){
 // Only advance. A suicide can't relock a weapon or replay its debut.
 while(lastUnlocked<cacheTiers.length-1){
  const next=cacheTiers[lastUnlocked+1];
  if(roundElapsed()<next.unlock&&(room||me.kills<next.frags))break;
  caches[debutCache[lastUnlocked]].t=0;
  lastUnlocked++
 }
}
function rollGun(n=rand()*cacheWeights[lastUnlocked],last=lastUnlocked){
 for(let i=0;i<last;i++)if(n<cacheWeights[i])return cacheTiers[i].id;
 return cacheTiers[last].id
}
function relocate(d,opening){
 const region=locations.filter(p=>!travel[floor(p.x)+floor(p.y)*N]&&
  (powerDrop?.x==null||dist(p,powerDrop)>1)&&(max(abs(p.x-N/2),abs(p.y-N/2))>=10)===d.outer);
 const soloOpener=opening&&!room&&d===caches[0];
 const valid=region.filter(p=>dist(p,d)>2.5&&caches.every(q=>q===d||!q.x||dist(q,p)>4)&&
  players.every(q=>q.dead||(soloOpener?dist(q,p)>=2:dist(q,p)>2)));
 let pool=valid.length?valid:region;
 if(soloOpener){
  const cost=walkCosts(me);
  const ahead=valid.filter(p=>cost[navIndex(p)]<=8&&
   abs(wrap(atan2(p.y-me.y,p.x-me.x)-me.angle))<.8&&sight(me,p));
  if(ahead.length)pool=ahead
 }
 let spot=choice(pool);
 if(opening){
  // Sample several legal sites. Reward shortening the longest walks and
  // stop competing for a start once it has an upgrade within five steps.
  let best=-1;
  for(let i=0;i<(soloOpener?1:24);i++){
   const candidate=i?choice(pool):spot,index=navIndex(candidate);
   let gain=0;
   for(const {cost,nearest,weight} of opening){
    gain+=weight*max(0,nearest-max(5,cost[index]))
   }
   if(gain>best){best=gain;spot=candidate}
  }
  for(const entry of opening)entry.nearest=min(entry.nearest,entry.cost[navIndex(spot)])
 }
 Object.assign(d,spot,{gun:rollGun(),t:0})
}
const enemyDropLife=10,enemyDropLimit=16;
let enemyDrops=[];
// One contested drop per arena. The simulation owns the deadline at each
// stage, so neither a late join nor a slow renderer restarts a countdown.
const dropWarning=3,orbLife=20,legacyBerserkLife=10;
const powers={
 BERSERK:{life:12,color:'#ff3542'},OVERDRIVE:{life:12,color:'#ff8a19'},
 VAMPIRE:{life:12,color:'#c153ff'},PHANTOM:{life:10,color:'#35f4bc'},
 HASTE:{life:10,color:'#ffe341'},FROSTBITE:{life:12,color:'#55caff'}
};
const powerKinds=Object.keys(powers);
// The closest two warnings are 36s apart, enough for a last-second
// pickup to run its full course (3s warning + 20s orb + 12s power).
const dropPeriod=40;
const dropTime=period=>period*dropPeriod+(room?10:6)+floor(rand()*5);
let nextDrop,powerDrop=null,remainingPowers=[];
const holdsPower=p=>!!p&&powerDrop?.holder===p&&clock<powerDrop.until;
const hasPower=(p,kind)=>holdsPower(p)&&powerDrop.kind===kind;
const empowered=p=>hasPower(p,'BERSERK');
const boosted=p=>hasPower(p,'OVERDRIVE');
const phantom=p=>hasPower(p,'PHANTOM');
const cloaked=p=>phantom(p)&&!(powerDrop.reveal>clock);
const chilled=p=>p?.frostUntil>clock;
const frostSpeed=.2;
const reloadTime=p=>arsenal[p.gun].reload/(boosted(p)?4:1);
function powerLocation(open){
 // In solo, give the player a visible detour. In a small private match,
 // give both sides a chance to reach the orb without a point-blank grab.
 if(!room&&!me.dead){
  const nearby=open.filter(d=>dist(me,d)>=4&&dist(me,d)<=9&&sight(me,d));
  if(nearby.length)return choice(nearby)
 }else if(room?.privateMatch&&players.length<=3){
  const alive=players.filter(p=>!p.dead);
  if(alive.length>=2){
   const contested=open.filter(d=>{
    let nearby=0;
    for(const p of alive){
     const distance=dist(p,d);
     if(distance<4)return false;
     if(distance<=11)nearby++
    }
    return nearby>=2
   });
   if(contested.length)return choice(contested)
  }
 }
 return choice(open)
}
function updatePowerDrop(){
 // An elite orb may overlap the next scheduled warning. Give it a full
 // countdown once the contested slot opens, even if the holder died.
 if(powerDrop?.bonus)nextDrop=max(nextDrop,clock);
 if(!powerDrop&&clock+1e-8>=nextDrop){
  if(!remainingPowers.length)remainingPowers=powerKinds.slice();
  const [kind]=remainingPowers.splice(floor(rand()*remainingPowers.length),1);
  powerDrop={kind,until:nextDrop+dropWarning};
  nextDrop=dropTime(floor(nextDrop/dropPeriod)+1);
  if(clock>=powerDrop.until+orbLife)powerDrop=null
 }
 if(!powerDrop||clock+1e-8<powerDrop.until)return;
 const {holder,kind}=powerDrop;
 if(holder||powerDrop.x!=null){
  powerDrop=null;
  if(holder&&kind==='OVERDRIVE'){
   for(const k of ranks){
    if(!holder.ammo[k])holder.mag[k]=undefined;
    else if(holder.mag[k]>holder.ammo[k])holder.mag[k]=holder.ammo[k]
   }
   if(!available(holder,holder.gun))equip(holder,nextWeapon(holder))
  }
  return
 }
 const floorSpots=locations.filter(d=>!travel[floor(d.x)+floor(d.y)*N]&&
  drops.every(q=>dist(d,q)>1));
 const open=floorSpots.filter(d=>players.every(p=>p.dead||dist(d,p)>2));
 powerDrop={kind,...powerLocation(open.length?open:floorSpots),until:powerDrop.until+orbLife}
}
function pickupCue(kind,gun,elapsed=0){
 return {kind,gun,elapsed,color:powers[kind].color}
}
function claimPower(p){
 if(powerDrop?.x==null||!human(p)||p.dead||!inReach(p,powerDrop))return;
 const {kind,bonus}=powerDrop,{life}=powers[kind];
 powerDrop={holder:p,kind,until:clock+life,life,bonus};
 if(boosted(p)){
  for(const k of ranks)if(p.owned&(1<<k)){
   if(p.mag[k]===0){
    p.ready[k]=clock+max(0,p.ready[k]-clock)/4;
    if(k===p.gun)p.cool=p.ready[k]-clock
   }else if(!p.ammo[k])fillMagazine(p,k)
  }
  if(p.gun===fang&&!p.ammo.some(Boolean))equip(p,nextWeapon(p))
 }
 if(p===me&&!room)powerDrop.pickup=pickupCue(kind,p.gun);
 p.immune=0;
 sound('power',1,p)
}
function resetLoot(){
 // A public arena can wake up partway through the round.
 powerDrop=null;remainingPowers=[];nextDrop=dropTime(floor(clock/dropPeriod));
 enemyDrops=[];
 for(const d of drops)d.t=0;
 lastUnlocked=0;
 for(const d of caches){d.x=0;d.y=0}
 if(layouts[mapId].theme===5){
  // Reserve the first appearance of each weapon. Later rolls still relocate.
  Object.assign(caches[0],{x:17.5,y:24.5,gun:slots[2]});
  if(room)for(const [i,x,y] of [[3,27,20],[6,6,4],[7,3,29],[8,30,6],[9,31,28]]){
   Object.assign(caches[i],{x:x+.5,y:y+.5,gun:slots[2]})
  }
  for(const [i,x,y] of [[1,6,18],[2,18,12],[4,32,17],[5,7,19]]){
   Object.assign(caches[i],{x:x+.5,y:y+.5})
  }
 }
 if(layouts[mapId].theme===4){
  // The ten-second shotgun blocks the solo opening lane if used as a
  // spacing constraint. Reserve the visible starter upgrade first.
  if(!room)Object.assign(caches[0],{x:17.5,y:23.5,gun:slots[2],t:0});
  for(const [i,x,y] of [[1,17,20],[2,18,18],[4,3,27],[5,33,9]]){
   if(activeLevel.validSite(x+.5,y+.5))Object.assign(caches[i],{x:x+.5,y:y+.5})
  }
 }
 // Place the tier-four cache first so the others respect its spacing.
 if(layouts[mapId].theme===2)Object.assign(caches[2],{x:23.5,y:20.5});
 if(layouts[mapId].theme===3){
  for(const [i,x,y] of [[1,13,18],[2,23,19],[4,29,16],[5,5,33]]){
   if(activeLevel.validSite(x+.5,y+.5))Object.assign(caches[i],{x:x+.5,y:y+.5})
  }
 }
 const occupied=new Set(players.filter(human).map(navIndex));
 const opening=starts.map(p=>{
  const cost=walkCosts(p);
  const nearest=caches[2].x?cost[navIndex(caches[2])]:16;
  return {cost,nearest:min(16,nearest),weight:occupied.has(navIndex(p))?4:1}
 });
 for(const d of caches)if(!d.x)relocate(d,opening);
 // Reserve four sites so new tiers appear even if nobody takes an earlier gun.
 for(const [i,index] of debutCache.entries()){
  const {id,unlock}=cacheTiers[i+1];
  Object.assign(caches[index],{gun:id,t:unlock})
 }
 advanceWeapons()
}
const outOfAmmo=p=>p.gun===fang&&!boosted(p)&&!p.ammo.some(n=>n>0);
const needsAmmo=(p,k)=>(p.owned&(1<<k))&&p.ammo[k]<capacities[k];
// Ammo includes loaded rounds. A pickup goes into reserve unless the gun was dry.
const supply=(p,k)=>boosted(p)&&(p.owned&(1<<k))?capacities[k]:p.ammo[k];
const loaded=(p,k)=>min(supply(p,k),p.mag?.[k]??arsenal[k].magazine);
const reloading=p=>p.mag?.[p.gun]===0;
function fillMagazine(p,k){
 p.mag[k]=min(supply(p,k),arsenal[k].magazine)
}
function replenish(p,k,amount=refills[k]){
 if(!needsAmmo(p,k))return;
 const empty=outOfAmmo(p),gain=min(amount,capacities[k]-p.ammo[k]);
 p.ammo[k]+=gain;
 if(p.mag&&p.ammo[k]===gain&&!boosted(p))fillMagazine(p,k);
 if(empty)equip(p,k);
 return weaponNames[k]+' +'+gain
}
// Roll once per enemy. A nearly empty favorite can earn ammo, but the
// larger rescue bonus only kicks in below five seconds of total fire.
function enemyReward(p,roll=rand(),guaranteed=false){
 const health=.55*clamp((100-p.hp)/80)**2;
 let reserve=0,shortage=0,total=0;
 const weights=ranks.map(k=>{
  if(!(p.owned&(1<<k)))return 0;
  reserve+=p.ammo[k]*cooldown[k];
  const missing=(1-p.ammo[k]/capacities[k])**2;
  shortage=max(shortage,missing);
  const weight=missing*(k===p.gun?2:1);
  total+=weight;
  return weight
 });
 const ammo=total ? .18*shortage+.34*clamp(1-reserve/5)**2 : 0;
 if(!health&&!ammo)return;
 const chance=guaranteed?1:min(.65,health+ammo);
 if(roll>=chance)return;
 const pick=roll*(health+ammo)/chance;
 if(pick<health||!ammo)return {k:'h'};
 // With no loaded gun, a Pulse cell always provides a working backup.
 if(!reserve)return {k:'i',gun:1};
 let target=(pick-health)*total/ammo;
 for(const [i,weight] of weights.entries())if((target-=weight)<0)return {k:'i',gun:ranks[i]}
}
function enemyGun(p,id,roll=rand()){
 // Elites start at the coil when available. Only hunters can roll Kingslayer.
 const elite=botRoles[id].unique;
 const ceiling=elite?(id===bastionId?6:5):id===ravagerId?3:2;
 const last=min(lastUnlocked,cacheIndex[slots[ceiling]]);
 const coil=cacheIndex[slots[4]];
 const low=elite&&last>=coil?cacheWeights[coil-1]:0;
 const gun=rollGun(low+roll*(cacheWeights[last]-low),last);
 // A full magazine and reserve can only downgrade a roll, never force a rare gun.
 for(let i=cacheIndex[gun];i>=0;i--){
  const k=cacheTiers[i].id;
  if(p.ammo[k]<capacities[k])return k
 }
 return gun
}
function dropFromEnemy(p,q,{gear=false,supplies=true,glory}={}){
 if(!human(p)||human(q)||p.dead)return;
 // Winning a long fight should pay for some of the resources it cost.
 const role=botRoles[q.id];
 const reward=glory||supplies&&enemyReward(p,rand(),role?.unique);
 if(!reward&&!gear)return;
 // A flying Bastion may die over a wall. Use a nearby walkable floor,
 // never the inside of a column or a tile that launches the collector.
 const point=landingPoint(q);
 let x=gridQuant(point.x),y=gridQuant(point.y);
 if(travel[floor(x)+floor(y)*N]){
  const choices=locations.filter(d=>!travel[floor(d.x)+floor(d.y)*N]);
  ({x,y}=choices.reduce((a,b)=>dist(a,q)<dist(b,q)?a:b))
 }
 const z=surfaceZ(x,y,activeLevel,q.z);
 function leave(item){
  if(enemyDrops.length>=enemyDropLimit)enemyDrops.shift();
  enemyDrops.push({...item,x,y,z,t:0,until:clock+enemyDropLife})
 }
 // Let the pack bounce into view before the lunging pilot can collect it.
 if(reward)leave(glory?{...reward,collectAt:clock+.45}:reward);
 if(!gear)return;
 // Only one power can be in play. Keep the existing warning, orb or
 // holder intact and award a heavy weapon when that slot is occupied.
 if(role.unique&&!powerDrop){
  const site={x,y,z};
  const spot=locations.filter(d=>!travel[navIndex(d)]&&dist(d,site)<2.5&&
   abs(ground(d.x,d.y)-z)<.55&&sight(site,d)).sort((a,b)=>dist(a,q)-dist(b,q))[0];
  if(spot){
   const kind=q.id===bastionId?'HASTE':'OVERDRIVE';
   powerDrop={kind,x:spot.x,y:spot.y,until:clock+orbLife,bonus:true};
   if(solo(p))notify(kind+' DROP');
   return
  }
 }
 leave({k:'w',gun:enemyGun(p,q.id)})
}
function takeWeapon(p,k){
 if(p.ammo[k]>=capacities[k])return;
 const first=!(p.owned&(1<<k)),empty=outOfAmmo(p),dry=!p.ammo[k];
 p.owned|=1<<k;
 p.ammo[k]=min(capacities[k],p.ammo[k]+packs[k]);
 if(p.mag&&dry&&(first||!boosted(p)))fillMagazine(p,k);
 const auto=p===me?opts.autoEquip:!p.manualPickup;
 if((first&&auto)||empty){
  equip(p,k);
  if(p===me)smirk=.65
 }
 return (first?'GOT ':'AMMO ')+weaponNames[k]
}
let smirk=0,pain=0;

let invitation=null,unavailableReason='ARENA UNAVAILABLE';
const rocketRadius=2.65,rocketBurstTime=.44;
let rocketBursts=[],meridianFlare;
let room=null,suit=0,jumpSeq=0,roundId=0,secondsLeft=roundSeconds,nextIn=0,champion=null;
let activity=[];
const signals='ASH ONYX ION ECHO LYNX BOLT NEON DUSK RUNE WOLF MOTH FLUX KITE APEX VEX ROOK ZINC FANG DASH EMBER TIDE DART JET JOLT MOSS JINX HALO GLINT FINCH HAZE VIPER SPARK TALON LUNA FUSE GHOST BLAZE AXIS DRIFT TUSK SLATE VALE OXIDE CIRCA VOLT ORBIT SPIRE FROST'.split(' ');
const hue=i=>(i*137.508+178)%360;
const humanColors=Array.from({length:32},(_,i)=>{
 const h=hue(i);
 function tone(v,s=.82){
  const rgb=[5,3,1].map(n=>{const k=(n+h/60)%6;return round(255*(v-v*s*max(0,min(k,4-k,1))))});
  return '#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('')
 }
 return [tone(.94),tone(1,.54),tone(.43),tone(1,.25)]
});
const palette=p=>p.peer?humanColors[p.color??p.slot]:colors[p.id];
const validColor=i=>Number.isInteger(i)&&i>=0&&i<humanColors.length;
// Keep seat allocation independent of cosmetics. Only new arrivals move
// to a nearby hue when another player is already wearing their choice.
function availableColor(preferred){
 const taken=new Set(players.filter(p=>p.peer).map(p=>p.color??p.slot));
 if(!taken.has(preferred))return preferred;
 let best,distance=Infinity;
 for(let i=0;i<humanColors.length;i++){
  if(taken.has(i))continue;
  const delta=abs(hue(i)-hue(preferred)),gap=min(delta,360-delta);
  if(gap<distance){best=i;distance=gap}
 }
 return best
}
// Keep the small legacy tag table stable. Display names have their own deck.
const prefixes='SIR DR MR MS CAP BIG LIL TINY MINI MEGA BUFF BOLD MAD GRIM EVIL DOOM BOOM RAGE ZAP FIRE ICE YETI WILD FAST SLOW LAZY SHY LOUD RUDE WISE CLUMSY DAFT GOOFY ODD EPIC PRO NOOB AFK LAG BUG NERD GLUM SALTY SLY SOUR SPICY FUZZY BALD RICH DIZZY LOST LAST FAKE REAL ROBO DISCO NAP CRYO EMO SAD RAD ZEN BOSS OOF YEET BONK SUS BRUH'.split(' ');
const mascots='HAM JAM PIE PEA EGG YAM FIG NUT BUN TEA DIP SUB FRY COD EEL COW CAT DOG PUG BAT FOX ANT BEE RAT OWL RAM YAK EMU BUG GUM MOP DAD MOM BRO PAL GUY LAD WIZ ORC ELF IMP NPC AFK AXE AIM LAG BONK BEAN TOFU TACO SOUP CORN CAKE KIWI SPUD MILK MAYO MISO PEAR BEEF RICE DUCK GOAT FROG MOTH CRAB SEAL WORM BIRD FISH BOAR SLUG TOAD GNAT BEAR YETI DODO OTTER GOOSE SQUID MOOSE SNAIL TROUT PIZZA BAGEL DONUT SOCK CLOG FORK SPOON WIG HAT SHOE BLOB BARD TANK BOSS NINJA'.split(' ');
const nicknames=[...new Set(prefixes.flatMap(a=>mascots.filter(b=>a!==b&&a.length+b.length<=8).map(b=>a+b)))].filter(allowedName);
const recentNames=new Set();
let deck=[];
function rollName(skip){
 let name;
 do{
  if(!deck.length)deck=nicknames.slice();
  const i=floor(rand()*deck.length);
  name=deck[i];deck[i]=deck[deck.length-1];deck.pop()
 }while(name===skip||recentNames.has(name)||players.some(p=>p.name===name));
 return name
}
function giveName(p,requested,random=false){
 const others=players.filter(q=>q!==p&&q.peer);
 // Retain a unique numeric alias for older clients still in a match.
 const free=signals.filter((_,i)=>!others.some(q=>q.tag===i));
 const fallback=choice(free);
 p.tag=signals.indexOf(fallback);
 const reroll=random&&(recentNames.has(requested)||others.some(q=>q.name===requested));
 const base=allowedName(requested)&&!reroll?requested:rollName();
 p.name=base;
 for(let i=2;others.some(q=>q.name===p.name);i++){
  const suffix=String(i);
  p.name=base.slice(0,8-suffix.length)+suffix;
  if(!allowedName(p.name))p.name=rollName()
 }
 recentNames.delete(p.name);recentNames.add(p.name);
 if(recentNames.size>128)recentNames.delete(recentNames.values().next().value)
}
const rankedPlayers=()=>players.slice().sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths||a.slot-b.slot);
function combatName(p){
 return human(p)?p.name:botRoles[p.id].name
}
function fragNotice(victim){
 if(!victim)return 'FRAG';
 if(human(victim))return 'FRAGGED '+victim.name;
 const type=combatName(victim);
 return 'FRAGGED '+(/^[AEIOU]/.test(type)?'AN ':'A ')+type
}
// The feed outlives a respawn. Keep the enemy type from the moment of the frag.
function fragEvent(p,q,t,previous){
 return {p,q,t,killer:previous?.killer??combatName(p),victim:previous?.victim??combatName(q)}
}
// Human-style fighters share one ruleset and wire format. Only real
// connections have UUIDs. The server reserves a separate ID space for AI.
const human=p=>p===me||!!p.peer;
const pilotId=id=>id?.startsWith('pilot:')===true;
const aiPilot=p=>pilotId(p.peer);
// Each map has one species per tier. A player's suit can share a bot ID.
const feuds=[[impId,ravagerId],[veilId,bastionId],[ravagerId,skeletonId]];
function hostile(p,q,sourceId=p.id){
 return human(p)||human(q)||feuds.some(([a,b])=>sourceId===a&&q.id===b||sourceId===b&&q.id===a)
}
// Only pilots shown in the online standings can win the round.
const playerScores=()=>rankedPlayers().filter(human);
const seatName=p=>human(p)?p.name:'BOT '+(p.slot+(room?1:0));
const standings=()=>room?playerScores():rankedPlayers();
const showFrag=(p,q)=>human(p)||human(q);

// Personal medals are derived from accepted scores. No scoring bonuses, extra
// packets or timers. Humans keep their connection identity across snapshots.
const identity=p=>p.peer||p.slot;
const milestones={3:'KILLING SPREE',5:'RAMPAGE',8:'UNSTOPPABLE'};
let roundEvent,recap,bloodArt;
function roundOutcome(){
 return winner===me?'VICTORY':winner?seatName(winner)+' WINS':champion?champion+' WINS':'DRAW'
}
const difficulty=()=>opts.skill;
let streak=0,chain=0,lastFrag=-Infinity,revengeTarget=null,medal=null;
function lostLife(killer){
 railUp=null;
 streak=chain=0;lastFrag=-Infinity;medal=null;
 revengeTarget=killer?identity(killer):null
}
const aerialTitle='DEATH FROM ABOVE';
function earnedFrag(victim,time,aerial=false,pierced=0){
 const revenge=revengeTarget!==null&&victim&&identity(victim)===revengeTarget;
 if(revenge)revengeTarget=null;
 streak++;
 chain=time-lastFrag<=3?chain+1:1;
 recap?.frag(streak,chain,aerial,revenge);
 lastFrag=time;
 const combo=chain>=4?'SLAUGHTER':chain===3?'TRIPLE KILL':chain===2?'DOUBLE KILL':'';
 const milestone=milestones[streak];
 // Count the bolt separately so its third kill still gets the call mid-streak.
 const title=aerial?(pierced===3?'TRIPLE KILL':combo||(revenge?'REVENGE':milestone)||aerialTitle)
  :revenge?'REVENGE':(streak>=5&&milestone)||combo||milestone;
 if(title){
  // A single blast can frag several players. Keep the revenge credit even
  // when the final frag upgrades the spoken award.
  if(medal?.pierced>=3&&time-medal.time<3&&pierced<3)return;
  medal={title,time,aerial,pierced,revenge:!!revenge||!!(medal?.revenge&&medal.time===time)}
 }
}
function disconnect(){
 learnedMoves.clear();
 if(room?.code){
  inviteDialog.close();
  hideInviteBanner();
  if(location.hash.startsWith('#room/'))setRoomAddress(null)
 }
 room?.leave();room=null;activity=[];lostLife()
}
// Compare accepted snapshots by connection ID. Slots and names can be reused.
function updateActivity(self,next,peers){
 if(!me.synced||me.peer!==self){activity=[];return}
 function changes(before,after,action){
  for(const p of before){
   if(p.peer&&p.peer!==self&&!after.has(p.peer)){
    activity.push({name:p.name,action,t:3});
    if(activity.length>3)activity.shift()
   }
  }
 }
 changes(players,peers,'LEFT');
 changes(next,new Set(players.map(p=>p.peer)),'JOINED')
}
function online(nickname,random,avatar,color,motion,settings){
 // Only the server knows which map and fighters we are joining.
 // Keep the pointer free for the host's Copy link button until they click the arena.
 disconnect();preparePlayer(0,avatar);play(invitation!=='create');
 unavailableReason='ARENA UNAVAILABLE';
 room=connectRoom(arena,{nickname,random,color,invite:invitation,...settings,onInvite(code){
  invitation=code;
  setRoomAddress(code);
  prepareInviteBanner(code)
 },onUnavailable(reason){
  unavailableReason=reason||'ARENA UNAVAILABLE';
  disconnect();menu('unavailable')
 }});
 room.motion=motion
}
// Preserve network start IDs. Reserve close, mutually exposed starts for
// overflow seats, after the more separated positions have been assigned.
function openingStart(slot){
 if(!activeLevel.openings){
  const spaced=[],overflow=[];
  for(const p of starts){
   if(spaced.some(q=>dist(p,q)<4&&sight(p,q)))overflow.push(p);
   else spaced.push(p)
  }
  activeLevel.openings=spaced.concat(overflow)
 }
 return activeLevel.openings[slot%starts.length]
}
function allocate(slot,peer,skin,nickname,random,population){
 const p={slot,peer,id:peer?skin%4:skin,suit:skin,name:'BOT',kills:0,deaths:0};
 // A late join gets the same cover and distance check as a respawn.
 spawn(p,peer&&clock>0?undefined:openingStart(slot),population);
 if(peer)giveName(p,nickname,random);
 else if(clock>0){
  // A vacant seat filled during play needs the same warning as a respawn.
  p.dead=riftTime;p.hp=0;
  openRift(p,skin)
 }
 return p
}
// Zero means alive. A negative timer keeps a finished countdown dead on the wire.
const awaitingResume=-1;
function resetArena(id=roundId?nextMap():0,elapsed=0){
 // Lock cover for the round. Roster changes must never move a wall under a player.
 activateMap(id,!!layouts[id].pillars&&players.length>=perimeterAt);
 roundId++;clock=elapsed;winner=null;champion=null;secondsLeft=roundLength()-floor(elapsed);nextIn=0;
 feed=[];orbs=[];rocketBursts=[];zones=[];rails=[];corpses=[];particles=[];bloodArt?.clear();
 rollRoster();
 for(const p of players){
  const waiting=p.paused&&p.dead;
  p.kills=p.deaths=p.humanFrags=p.botFrags=0;
  if(!human(p))continue;
  spawn(p,openingStart(p.slot));
  if(waiting){p.dead=awaitingResume;p.hp=0}
 }
 spawnSwarm();
 resetLoot()
}
function finishArena(){
 const [first,second]=playerScores();
 const tied=second&&first.kills===second.kills&&first.deaths===second.deaths;
 winner=tied?null:first??null;
 champion=winner?.name??null;
 secondsLeft=0;nextIn=breakSeconds
}
// Collision stops the player short of the wall. Test the intended step against
// the opening so a glancing pass along the wall or an exit never teleports.
function entersPortal(p,gate,x,y,dx,dy){
 const toward=dx*gate.dx+dy*gate.dy;
 const offset=(p.x-gate.x)*gate.dy-(p.y-gate.y)*gate.dx;
 const distance=.5-(x-gate.x)*gate.dx-(y-gate.y)*gate.dy;
 return toward>0&&abs(offset)<.46&&distance<=playerRadius+toward*(chilled(p)?frostSpeed:1)
}
function traverse(p,tile,dx=p.vx,dy=p.vy){
 if(tile.tier){
  const lift=lifts[tile.tier];
  // Use actual movement after collision, including strafing and backpedaling.
  const scale=lift.carry/(hypot(dx,dy)||1);
  p.vx=dx*scale;p.vy=dy*scale;
  p.z=ground(p.x,p.y);p.air=true;p.lift=tile.tier;p.vz=lift.speed;
  if(p===me){sound('jump');notify(lift.name)}
 }else if(tile.exit){
  p.x=tile.exit.x;p.y=tile.exit.y;p.z=ground(p.x,p.y);
  if(p===me){room?.motion?.resetCamera();cameraZ=p.z;flash=.2;sound('respawn');notify('RIFT CROSSING')}
 }else{
  // Mint ramps cross the court. Orchard ramps land on the raised deck.
  const theme=layouts[mapId].theme,launch=theme===5?13.5:theme===4?16.9:theme===3?17:7.4;
  p.z=ground(p.x,p.y);p.air=p.boost=true;p.vz=theme>=4?8.7:7.5;p.vx=tile.dx*launch;p.vy=tile.dy*launch;
  if(p===me){sound('jump');notify('JUMP RAMP')}
 }
}
function walkSpeed(p){
 return p.air||p.dead?0:hypot(p.vx,p.vy)
}
function steer(p,dt,f,l,sprint){
 const lift=lifts[p.lift];
 const speed=(hasPower(p,'HASTE')?2:1)*(p.speedUntil>clock?1.38:heatBonus(p)>=50?1.14:1)*(lift?(sprint&&p.lift===3?14:lift.carry):sprint?6.6:4.65)/max(1,hypot(f,l));
 // Turning the camera alone does not turn the jump. Coast when released.
 const wantX=(cos(p.angle)*f-sin(p.angle)*l)*speed,wantY=(sin(p.angle)*f+cos(p.angle)*l)*speed;
 if(p.grappleExit&&p.grappleExit.until<=clock){
  if(!f&&!l&&!p.air)p.vx=p.vy=0;
  p.grappleExit=null
 }
 const brake=wantX*p.vx+wantY*p.vy<0;
 if(p.grappleExit&&brake){p.grappleExit=null;p.carryUntil=0}
 const carry=p.glide>clock||!p.air&&(p.carryUntil>clock||p.grappleExit);
 const drag=carry?(brake?12:p.grappleExit&&!f&&!l?9:1.7):lift?(f||l?4:1):p.boost?1.2:14;
 const k=1-Math.exp(-drag*dt);
 p.vx+=(wantX-p.vx)*k;
 p.vy+=(wantY-p.vy)*k;
}
function drive(p,dt,f,l,sprint){
 if(p.pound)return;
 steer(p,dt,f,l,sprint);
 if(p.hook&&pull(p,dt))return;
 const x=p.x,y=p.y,before=floor(x)+floor(y)*N;
 // Add a short horizontal impulse without changing the existing jump arc.
 let dx=p.vx*dt,dy=p.vy*dt;
 if(p.dash?.t>0){
  const step=min(dt,p.dash.t),d=dashDistance*step/dashDuration;
  dx+=p.dash.x*d;dy+=p.dash.y*d;p.dash.t-=step
 }
 move(p,dx,dy,!!p.grappleExit&&!p.grappleExit.queued&&!f&&!l&&!p.air);
 // Count distance actually covered, before a portal can move the pilot.
 if(hypot(dx,dy)>3*dt&&hypot(p.x-x,p.y-y)>3*dt)p.movingUntil=clock+.18;
 if(!p.anchor||dist(p,p.anchor)>1)p.anchor={x:p.x,y:p.y,time:clock};
 const after=floor(p.x)+floor(p.y)*N,tile=travel[after];
 if(!p.air&&!p.hook&&tile&&abs(p.z-ground(p.x,p.y))<=.19&&
    (tile.exit?entersPortal(p,tile,x,y,dx,dy):before!==after))traverse(p,tile,p.x-x,p.y-y);
 const v=walkSpeed(p);
 p.anim+=v*dt*2;
 if(p===me)walk+=v*dt*2.5
}
// Only the simulation measures hold time. A tap can begin and end between ticks.
const railChargeTime=1.2;
const railStrength=p=>clamp((p.charge-.1)/(railChargeTime-.1));
let cancelFire=false,railUp;
// Keep the release and its aim even if the player presses again between
// network samples. A tap still needs a press before its release.
function releaseRail(){
 if(room?.ready&&mode==='play'&&me.gun===3&&!me.dead&&!nextIn&&!mouse&&!keys.KeyJ&&!railUp){
  railUp={angle:me.angle,pitch:look,press:held};
  held=false
 }
}
function resetTrigger(p){
 if(p===me)railUp=null;
 p.railRelease=null;
 p.charge=0;p.queuedRail=null;p.pressed=false
}
function trigger(p,dt,down,tapped){
 if(p.pound)return;
 if(reloading(p)){resetTrigger(p);return}
 if(p.gun!==3){
  resetTrigger(p);
  if(down||tapped)shoot(p,p.angle);
  return
 }
 if(down&&supply(p,3)){
  p.charge=min(railChargeTime,p.charge+dt);
  return
 }
 if(p.charge||tapped||down){
  p.queuedRail=railStrength(p);
  p.charge=0
 }
 // Buffer a single tap during spawn or recovery. Never repeat while held.
 if(p.queuedRail!=null&&p.cool<=0){
  const charge=p.queuedRail;p.queuedRail=null;
  shoot(p,p.angle,charge)
 }
}
// One shared budget for computer opponents aiming at the same person.
// Existing projectiles still travel normally, even after their owner dies.
const warningKinds=['close','shot','heavy'];
const playerTarget=t=>t&&human(t)&&!aiPilot(t);
function commitAttack(p,t,kind,delay,duration=0){
 if(!playerTarget(t))return true;
 if(t.dead||t.immune>0||cloaked(t))return false;
 let others=0;
 for(const other of players){
  const intent=other.intent;
  if(other===p||other.dead||intent?.target!==t||intent.life!==t.deaths||intent.until<=clock)continue;
  if(clock-intent.start<.16||abs(intent.at-clock-delay)<.12||++others>=2)return false
 }
 const at=clock+delay;
 p.intent={target:t,life:t.deaths,kind,start:clock,at,age:0,until:at+max(.32,duration)};
 return true
}
function activeWarning(p){
 const i=p.intent;
 return i&&i.at>clock&&!p.dead&&!i.target.dead&&i.life===i.target.deaths&&
  !cloaked(i.target)&&i.target.immune<=0&&
  // Parallax tracks for the first 400 ms. Signal the dodge only at lock.
  (!p.laser||botRoles[p.id].key!=='parallax'||i.at-clock<=.351)
}
// AI pilots use the same weapon and ammunition paths as human pilots.
// Sample the angles once, before the trigger breaks, including rail releases.
function pilotWindup(p,fire){
 const t=p.brain?.target,quick=p.quick&&p.ready[fang]<=clock;
 const release=p.gun===3?fire===0&&(p.charge||p.queuedRail!=null):fire>0||p.pressed;
 if(!playerTarget(t)||!quick&&(!release||p.cool>0||reloading(p)))return false;
 const k=quick?fang:p.gun,heavy=k===2||k===3||k===4||k===0||p.blast&&k===fang;
 const kind=heavy?'heavy':k===fang?'close':'shot';
 if(sight(p,t)&&commitAttack(p,t,kind,heavy?.52:.42)){
  p.aimLock={angle:p.angle,slope:p.pitch,gun:p.gun,quick:!!quick,
   charge:p.queuedRail??railStrength(p)}
 }
 p.quick=p.pressed=false;
 return true
}
function holdPilotAim(p,dt){
 const lock=p.aimLock,t=p.intent.target;
 p.angle=lock.angle;p.pitch=lock.slope;
 p.quick=p.pressed=false;
 drive(p,dt,0,0,false);
 if(t.dead||t.deaths!==p.intent.life||!players.includes(t)||cloaked(t)||p.gun!==lock.gun||!sight(p,t)){
  p.intent=p.aimLock=null;resetTrigger(p);return
 }
 if(clock<p.intent.at)return;
 resetTrigger(p);
 if(lock.quick)quickStrike(p);
 else shoot(p,lock.angle,lock.charge);
 p.aimLock=null
}
function remote(p,dt){
 const b=p.cmd;
 if(!b||Date.now()-p.at>850){p.aimLock=p.intent=null;p.hook=p.dashRequest=null;p.hookRequest=p.hookDown=p.quick=false;resetTrigger(p);drive(p,dt,0,0,false);return}
 if(p.aimLock)return holdPilotAim(p,dt);
 const [f,l,sprint,angle,pitch,gun,fire,jumps]=b;
 p.angle=angle;p.pitch=pitch;
 if(p.hookRequest){
  const shot=p.hookRequest;p.hookRequest=false;
  p.angle=shot[3];grapple(p,shot[4]);p.angle=angle
 }
 if(p.lastJump!==jumps){if(p.lastJump!==undefined)jump(p);p.lastJump=jumps}
 if(!p.pound&&gun!==p.gun&&available(p,gun)&&p.previousRequest!==gun)equip(p,gun);
 if(p.dashRequest){
  const [forward,right,,yaw]=p.dashRequest;
  airDash(p,forward,right,yaw);p.dashRequest=null
 }
 p.previousRequest=gun;drive(p,dt,f,l,sprint&1);
 if(aiPilot(p)&&!p.pound&&pilotWindup(p,fire))return;
 if(p.quick){
  p.angle=p.quick[3];p.quick=false;quickStrike(p);p.angle=angle;p.pressed=false;return
 }
 if(fire<0)resetTrigger(p);
 else if(p.railRelease&&p.gun===3){
  // Two commands can arrive in one arena tick. Use the first release
  // for the shot, then resume steering with the latest command.
  p.angle=p.railRelease[3];p.pitch=p.railRelease[4];
  trigger(p,dt,false,p.pressed);
  if(p.queuedRail==null)p.railRelease=null;
  p.angle=angle;p.pitch=pitch
 }
 else trigger(p,dt,fire,p.pressed);
 p.pressed=false
}
const packed=['x','y','z','angle','hp','armor','gun','kills','deaths','dead','immune','cool','hurt','burst','anim','vx','vy','vz','owned'];
const quant=v=>round(v*1000)/1000;
// A rounded coordinate must stay on the same side of a stair riser.
const gridQuant=v=>min(quant(v),floor(v*2)*.5+.499);
// Ammo uses its internal gun ID. Match the health code in enemyDrops.
const medkitId=-1,vestId=-2,collectionWindow=.66;
function finiteList(a,n){
 if(!Array.isArray(a)||a.length!==n)return false;
 for(let i=0;i<n;i++)if(!Number.isFinite(a[i])||abs(a[i])>=1e6)return false;
 return true
}
// Bit 3 is outside the seven weapon IDs. Use it only with a supporting arena.
const manualPickupBit=8;
let dashPressed=false,canKeepGun=false,canAimSteep=false,canSendArcView=false;
let fangPressed=false,canSlash=false;
const quickBit=16,hookBit=32;
let canGrapple=false,canAnchor=false,canTow=false,hookHeld=false,clickUntil=0,hookAim;
// Keep learned controls through deaths and map changes until disconnect.
const learnedMoves=new Set();
const arena={
 paused:()=>mode==='menu',
 suspended:()=>!!(me.dead||nextIn),
 hidden:()=>!!document.hidden,suit:()=>suit,
 ...(arenaHost?{
 roster(self,peers){
  if(!me)return;
  if(self){
   if(!me.peer){giveName(me);notify('YOU ARE '+me.name)}
   me.peer=self;me.slot??=0;me.id=suit%4;me.suit=suit
  }
  const known=new Map(peers);
  // Give simultaneous arrivals the same start regardless of insertion order.
  const population=known.size+Number(!!self&&!known.has(self));
  // Retire one extra swarm seat per additional player. Older clients
  // reject snapshots with bots beyond the eight regular seats.
  const extraSwarm=peers.length&&peers.every(([,data])=>data.impSeats===true);
  const connections=population-peers.filter(([id])=>pilotId(id)).length;
  const seats=room?.privateMatch?0:extraSwarm?max(arenaMinimum,impSeats-(connections-1)):arenaMinimum;
  players=players.filter(p=>p===me||(p.peer?known.has(p.peer):p.slot<seats));
  // Players can keep high slots after others leave. Count the remaining
  // bots so a batch of arrivals never pushes the room over its target.
  const botLimit=max(0,seats-population);
  let bots=players.filter(p=>!human(p)).length;
  while(bots>botLimit){
   players.splice(players.findIndex(p=>!human(p)),1);
   bots--
  }
  for(const [id,data] of peers){
   if(players.some(p=>p.peer===id))continue;
   let i=0;while(players.some(p=>p.slot===i))i++;
   if(i>=32)break;
   const player=allocate(i,id,data.suit,data.nickname,data.random,population);
   player.color=availableColor(validColor(data.color)?data.color:i);
   players.push(player)
  }
  for(let i=0;players.length<seats&&i<seats;i++){
   if(!players.some(p=>p.slot===i))players.push(allocate(i,null,i>=arenaMinimum?impId:rollBot()))
  }
  for(const p of players)if(p.arc)p.arc.targets=p.arc.targets.filter(q=>players.includes(q));
  orbs=orbs.filter(o=>players.includes(o.owner));
  zones=zones.filter(o=>players.includes(o.owner));
  rails=rails.filter(r=>players.includes(r.owner));
  if(powerDrop?.holder&&!players.includes(powerDrop.holder))powerDrop=null;
  feed=feed.filter(h=>players.includes(h.p)&&players.includes(h.q));
  for(const p of players){
   if(p.target&&!players.includes(p.target))p.target=null;
   if(p.finish&&!players.includes(p.finish.target))p.finish=null;
   if(p.hook&&!p.hook.fixed&&!players.includes(p.hook))p.hook=null;
   if(p.killedBy&&!players.includes(p.killedBy))p.killedBy=null
  }
 },
 }:{}),
 sent(sequence,input){room?.motion?.sent(sequence,input)},
 railEdge(previous){
  if(me.gun!==3||me.dead||nextIn||mode!=='play')return false;
  const down=!!previous&&(previous[5]&7)===3&&previous[6]===1;
  return !!railUp||!!(mouse||held||keys.KeyJ)!==down
 },
 controls(){
  // Older arenas reject the entire movement and fire command above this range.
  const pitch=canAimSteep?look:clamp(look,-.52,.4);
  const data=[+!!(keys.KeyW||keys.ArrowUp)-!!(keys.KeyS||keys.ArrowDown),+!!keys.KeyD-!!keys.KeyA,
    +!!(keys.ShiftLeft||keys.ShiftRight)+(dashPressed?2:0),me.angle,pitch,me.gun|(fangPressed&&canSlash?quickBit:0)|(!opts.autoEquip&&canKeepGun?manualPickupBit:0),mouse||held||keys.KeyJ?1:cancelFire?-1:0,jumpSeq];
  if(clickUntil&&clock>=clickUntil)hook(false);
  if(canGrapple&&hookHeld&&!me.dead&&!nextIn&&!document.hidden){
   data[5]|=hookBit;
   if(hookAim){[data[3],data[4]]=hookAim;hookAim=null}
  }
  // Only the coil needs the shooter's viewport. Older arenas require eight fields.
  if(canSendArcView&&me.gun===4)data.push(W,H-50);
  if(railUp&&me.gun===3&&!me.dead&&!nextIn&&!cancelFire){
   data[3]=railUp.angle;data[4]=canAimSteep?railUp.pitch:clamp(railUp.pitch,-.52,.4);
   data[6]=+railUp.press;
   if(railUp.press)railUp.press=false;
   else railUp=null
  }else{held=false;railUp=null}
  cancelFire=dashPressed=fangPressed=false;return data
 },
 ...(arenaHost?{
 input(peer,data){
  if(!finiteList(data,8)&&!(finiteList(data,10)&&data[8]>0&&data[9]>0))return;
  if(![0,1].every(i=>[-1,0,1].includes(data[i]))||abs(data[3])>3.15||
   ![0,1,2,3,4].includes(data[2])||![-1,0,1].includes(data[6])||abs(data[4])>maxSlope||(!Number.isInteger(data[5])||data[5]<0||data[5]>=64||(data[5]&7)>fang)||!Number.isInteger(data[7]))return;
  const p=players.find(q=>q.peer===peer);
  if(p&&p!==me){
   // The menu stops controls, but a living player remains vulnerable.
   p.manualPickup=!!(data[5]&manualPickupBit);
   // The client supplies only the button. The arena selects a visible target
   // from this aim sample and enforces the cooldown on each new press.
   const down=!!(data[5]&hookBit)&&data[2]!==4&&!p.dead&&!nextIn;
   if(!down){p.hook=null;p.hookRequest=false}
   else if(!p.hookDown)p.hookRequest=data;
   p.hookDown=down;
   if(data[5]&quickBit&&!p.dead&&!p.finish&&!nextIn)p.quick=data;
   const previous=p.cmd,attack=down||!!(data[5]&quickBit)||data[6]>0;
   if(data[5]>=manualPickupBit){data=data.slice();data[5]&=7}
   p.paused=data[2]===4;
   if(p.paused){p.cmd=p.dashRequest=null;p.quick=false;resetTrigger(p);return}
   p.cmd=data;p.at=Date.now();
   if(data[5]===3&&data[6]===0&&previous?.[5]===3&&previous[6]===1&&!p.dead&&!nextIn&&!aiPilot(p))
    p.railRelease??=data;
   if(data[2]&2)p.dashRequest=data;
   if(data[6]<0)resetTrigger(p);else p.pressed=p.pressed||!!data[6];
   // Report play to the private room only after validation. A spawn resets
   // cmd, so the new map's starting aim cannot renew an idle room.
   return !p.dead&&!nextIn&&!!(data[0]||data[1]||(data[2]&2)||attack||
    previous&&(data[3]!==previous[3]||data[4]!==previous[4]||data[5]!==previous[5]||data[7]!==previous[7]))
  }
 },
 snapshot(){
  const elevated=[],magazines=[];
  return {r:roundId,t:quant(clock),m:mapId,fixedMap:room?.fixedMap,upNext:room?.upNext,
    // Older pages reject snapshots with more than two minutes on the clock.
    duration:room?.duration,left:min(secondsLeft,roundSeconds),remaining:secondsLeft>roundSeconds?secondsLeft:undefined,
    nextIn,champion,elevated,
    manualPickup:true,steepAim:true,arcView:true,crowded:activeLevel.crowded,
    magazines,
    // Keep these optional so an older browser can keep playing mid-round.
    // Older clients reject cast durations under 220 ms. Send the original
    // duration in both row types and let updated clients apply the speedup.
    fastCast:true,
    cables:players.filter(p=>p.peer&&!p.dead&&p.hook&&!p.hook.dead&&!p.hook.tow&&p.cable)
     .map(({slot,cable:c,air})=>[slot,quant(c.age),quant(c.cast*castSpeed),quant(c.reel),0,0,+air]),
    anchors:players.filter(p=>p.peer&&!p.dead&&p.hook?.fixed&&!p.hook.tow)
     .map(({slot,hook:q})=>[slot,q.x,q.y,quant(q.z)]),
    // Keep face-only pulls out of legacy arrays that require a walkable top.
    lines:players.filter(p=>p.peer&&!p.dead&&p.hook?.fixed).map(({slot,hook:q,cable:c,air})=>{
     const a=q.pin||q,row=[slot,quant(a.x),quant(a.y),quant(a.z)];
     if(q.tow)row.push(quant(c.age),quant(c.cast*castSpeed),quant(c.reel),+air);
     return row
    }),
    combat:players.flatMap(p=>{
     if(!p.peer||p.dead)return [];
     const flags=+p.wallUsed+2*p.blast+4*Number(underPressure(p));
     if(!flags&&!p.heat&&!p.hook&&max(p.frenzyUntil,p.hookReady,p.carryUntil,p.glide,p.cut,p.speedUntil)<=clock)return [];
     return [[p.slot,quant(p.heat),quant(p.frenzyUntil),flags,
      p.hook&&!p.hook.dead&&!p.hook.fixed?p.hook.slot:-1,quant(min(p.hookEnd,clock+.68)),quant(p.hookReady),
      quant(p.carryUntil),quant(min(p.glide,clock+.28)),quant(p.cut),quant(p.speedUntil)]]
    }),
    // Older clients still get the velocity and the next 280 ms of glide.
    grappleExits:players.filter(p=>p.peer&&!p.dead&&p.grappleExit?.until>clock)
     .map(({slot,grappleExit:e})=>[slot,quant(e.until),quant(e.vx),quant(e.vy)]),
    openings:players.filter(p=>!p.peer&&!p.dead&&max(p.stagger,p.exposed)>clock)
     .map(p=>[p.slot,quant(p.stagger),quant(p.exposed)]),
    frost:players.filter(chilled).map(p=>[p.slot,quant(p.frostUntil-clock)]),
    recovery:secondWindActive()?players.map(p=>p.recovery):undefined,
    // Keep the four legacy body IDs in the packed rows, including for older clients.
    avatars:players.some(p=>p.peer&&p.suit>=4)?players.map(p=>p.peer?p.suit:0):undefined,
    colors:players.some(p=>p.peer&&p.color!=null&&p.color!==p.slot)
     ?players.map(p=>p.color??p.slot):undefined,
    // Preserve the launch state even if the feed overflows or the shooter lands.
    airFrags:players.filter(p=>p.airFrag&&clock-p.airFrag.time<3)
     .map(p=>[p.slot,p.airFrag.score,p.airFrag.pierced]),
    // The existing death timer drives the reveal, including for late joins.
    rifts:players.filter(p=>p.rift).map(p=>[p.slot,starts.indexOf(p.rift.point),p.rift.id]),
    // Repeat short cues across dropped frames. Each kind has its own stamp
    // so a lunge and a bite in one simulation tick both survive.
    monsterCues:players.flatMap(p=>p.peer||!p.voiceEvents?[]:p.voiceEvents.flatMap((e,i)=>
     clock-e.at<.24?[[p.slot,i,e.at,e.source]]:[])),
    strikes:players.filter(p=>p.strike&&!p.dead).map(p=>[p.slot,strikeKinds.indexOf(p.strike.kind),quant(p.strike.age)]),
    zones:zones.map(o=>[o.owner.slot,zoneKinds.indexOf(o.kind),...['age','x','y','z','fromX','fromY','fromZ'].map(k=>quant(o[k]))]),
    shapes:orbs.flatMap((o,i)=>shotKinds.includes(o.shape)?[[i,shotKinds.indexOf(o.shape),o.wing??0]]:[]),
    rushing:players.filter(p=>p.windup>0).map(p=>p.slot),
    // Keep attack cues out of the fixed-width player rows used by older clients.
    warnings:players.filter(p=>activeWarning(p)&&players.includes(p.intent.target))
     .map(p=>[p.slot,p.intent.target.slot,warningKinds.indexOf(p.intent.kind),quant(p.intent.at)]),
    threats:players.filter(p=>!human(p)&&!p.dead&&p.threat>0).map(p=>[p.slot,Math.ceil(p.threat*255)]),
    lasers:players.filter(p=>p.laser&&!p.dead&&clock<p.laser.at+laserFade).map(p=>{
     const {dx,dy,slope,range,at}=p.laser;
     return [p.slot,quant(dx),quant(dy),quant(slope),quant(range),quant(at-clock)]
    }),
    // The packed facing is the current sweep direction, including for late joins.
    torches:players.filter(p=>p.torch&&!p.dead).map(({slot,torch:t})=>
     [slot,quant(clock-t.at),quant(t.slope),quant(t.range)]),
    split:nextIn?players.filter(p=>human(p)&&!aiPilot(p)).map(p=>[p.slot,p.humanFrags||0,p.botFrags||0]):undefined,
    // Older clients reject the whole frame if a holder has over ten seconds left.
    berserk:powerDrop?.kind!=='BERSERK'?undefined:powerDrop.holder?
     {holder:powerDrop.holder.slot,until:quant(min(powerDrop.until,clock+legacyBerserkLife)),endsAt:quant(powerDrop.until)}:
     {until:quant(powerDrop.until),x:powerDrop.x,y:powerDrop.y},
    power:powerDrop&&powerDrop.kind!=='BERSERK'?{kind:powerDrop.kind,x:powerDrop.x,y:powerDrop.y,until:quant(powerDrop.until),
     holder:powerDrop.holder?.slot,reveal:powerDrop.reveal>clock?quant(powerDrop.reveal):undefined}:undefined,
    w:players.includes(winner)?winner.slot:-1,
    // Older pages require a walkable position below z=5 and read air as a
    // boolean. Send the actual position separately when over a roof or high up.
    p:players.map(p=>{
     const v=packed.map(k=>quant(p[k]));
     const ammo=boosted(p)?p.ammo.map((_,k)=>supply(p,k)):p.ammo;
     if(p.peer&&p.gun!==fang&&loaded(p,p.gun)<min(ammo[p.gun],arsenal[p.gun].magazine))
      magazines.push([p.slot,loaded(p,p.gun)]);
     if(p.dead&&!v[9])v[9]=.001; // Don't round the last fraction of a tick into a live player.
     if(p.gun===fang)v[6]=1; // Older pages can display Pulse in its place.
     let air=p.lift?p.lift+2:p.boost?2:+(p.air||!!p.hook);
     if(p.z<0||p.z>5||!free(p.x,p.y)){
      const spot=landingPoint(p);
      if(p.lift===3&&p.z>5&&p.x>=1&&p.y>=1&&p.x<=N-1&&p.y<=N-1&&(p.z>=6||free(p.x,p.y))){
       air=v.slice(0,3)
      }else elevated.push([p.slot,gridQuant(p.x),gridQuant(p.y),v[2]]);
      v[0]=quant(spot.x);v[1]=quant(spot.y);v[2]=clamp(v[2],0,5)
     }
     // Older clients only accept four skins and ignore bot tags. They
     // display a skeleton. Newer clients recognize the reserved Imp tag.
     const imp=p.id===impId;
     const row=[p.slot,p.peer||'',imp?skeletonId:p.id,v,ammo,air,p.peer?(p.tag??-1):imp?impTag:-1,p.peer?p.name:''];
     // Keep the killer available during respawn if a busy fight pushes
     // this death out of the three-entry feed. Old clients ignore the tail.
     if(p.dead&&p.killedBy&&!feed.some(h=>h.q===p))row.push(p.killedBy.slot);
     return row
    }),
    // Preserve the original wire format for players with the old page open.
    d:drops.slice(0,legacyDropCount).map(d=>quant(max(0,d.t))),
    loot:caches.slice(0,legacySlots).map(d=>[d.x,d.y,d.gun]),
    moreLoot:caches.slice(legacySlots).map(d=>[d.x,d.y,d.gun,quant(max(0,d.t))]),
    enemyDrops:enemyDrops.map(d=>[d.x,d.y,d.gun??-1,quant(d.until-clock)]),
    weaponDrops:enemyDrops.flatMap((d,i)=>d.k==='w'?[i]:[]),
    alternateDrops:enemyDrops.flatMap((d,i)=>navIndex(d)>=layerSize?[i]:[]),
    o:orbs.map(o=>[o.owner.slot,...['x','y','z','vx','vy','vz','t'].map(k=>quant(o[k]))]),
    // A close hit can happen entirely between snapshots. Repeat its position
    // and time for the lifetime of the effect, independently of the shooter.
    rocketBursts:rocketBursts.map(b=>[b.at,gridQuant(b.x),gridQuant(b.y),quant(b.z),
     quant(b.vx),quant(b.vy),quant(b.vz)]),
    // Retain the old rocket rows. Send bolt indices and actual lightning
    // victims separately so clients never have to guess who was struck.
    bolts:orbs.flatMap((o,i)=>o.gun===1?[i]:[]),
    waves:orbs.flatMap((o,i)=>o.wave?[i]:[]),
    arcs:players.filter(p=>p.arc?.targets.length).map(p=>[p.slot,quant(p.arc.t),...p.arc.targets.map(q=>q.slot)]),
    // Optional so a page from the previous release can stay connected.
    cuts:players.filter(p=>p.peer&&p.lastGun===fang&&p.burst>-.17).map(p=>p.slot),
    // A pistol flash can finish between two updates. Repeat the latest shot
    // with its original weapon and hand, even after an automatic switch.
    discharges:players.filter(p=>p.peer&&p.discharge&&clock-p.discharge.at<.24)
     .map(({slot,discharge:d})=>[slot,d.at,d.gun,d.left]),
    // Preserve the four-field rows for older clients. A pilot can turn
    // before the first snapshot of a shot, or a monster can retarget.
    shotAngles:players.filter(p=>p.shotAngle!=null&&(p.peer?
     p.discharge&&p.discharge.gun!==fang&&clock-p.discharge.at<.24:p.burst>-.07))
     .map(p=>[p.slot,quant(wrap(p.shotAngle))]),
    meleeLocks:players.filter(p=>p.peer&&!p.dead&&(p.finish||p.pound||p.ready?.[fang]>clock||p.meleeLocked)).map(p=>p.slot),
    campers:players.filter(p=>p.peer&&!p.dead&&camping(p)).map(p=>p.slot),
    finishes:players.filter(p=>p.peer&&p.finish&&(p.finish.landed||!p.finish.target.dead))
     .map(({slot,finish:f})=>[slot,f.target.slot,quant(f.start),+f.landed]),
    executions:players.filter(q=>q.dead&&q.executed).map(q=>q.slot),
    pounds:players.filter(p=>p.peer&&p.pound).map(p=>p.slot),
    slams:players.filter(p=>p.peer&&p.slam&&clock-p.discharge.at<.24).map(p=>p.slot),
    dashRefunds:players.filter(p=>p.peer&&p.refunded&&p.air).map(p=>p.slot),
    impacts:players.filter(p=>p.peer&&p.markerUntil>clock).map(p=>[p.slot,p.markerKind,quant(p.markerUntil-clock)]),
    // Repeat the latest hit across snapshots so a dropped update can't hide it.
    incoming:players.filter(p=>p.peer&&p.incoming&&clock-p.incoming.at<.26)
     .map(({slot,incoming:h})=>[slot,h.at,quant(h.yaw),h.amount]),
    collections:players.filter(p=>p.peer&&!p.dead&&p.collection&&clock-p.collection.at<collectionWindow)
     .map(({slot,collection:c})=>[slot,c.at,c.item]),
    blades:players.filter(p=>p.gun===fang).map(p=>p.slot),
    airDashes:players.filter(p=>p.dash).map(({slot,dash})=>[slot,quant(dash.x),quant(dash.y),quant(dash.t)]),
    airJumps:players.filter(p=>p.airJumped).map(p=>p.slot),
    charging:players.filter(p=>p.charge>0).map(p=>[p.slot,quant(p.charge)]),
    railPower:rails.map(r=>quant(r.charge)),
    rails:rails.map(r=>[r.owner.slot,r.x,r.y,r.z,r.dx,r.dy,r.slope,r.range,r.age].map(quant)),
    f:feed.map(h=>[h.p.slot,h.q.slot,quant(h.t)])}
 },
 }:{}),
 receive(self,s,reconnected=false){
  const id=s?.m??0,duration=s?.duration??roundSeconds,wait=s?.nextIn??0;
  const left=s?.remaining??s?.left??duration;
  if(!Number.isInteger(id)||id<0||id>=layouts.length||
    (s?.fixedMap!==undefined&&s.fixedMap!==id)||
    (s?.upNext!==undefined&&(!Number.isInteger(s.upNext)||s.upNext<0||s.upNext>=layouts.length||
      s.upNext===id||s.fixedMap!==undefined))||
    !roundDurations.includes(duration)||!Number.isInteger(left)||left<0||left>duration||
    (s?.remaining!==undefined&&(s.left!==roundSeconds||left<=roundSeconds))||
    !Number.isInteger(wait)||wait<0||wait>breakSeconds||((left===0)!==(wait>0))||
    (s?.champion!=null&&s.champion!=='BOT'&&!validName(s.champion)))return false;
  // Validate against the incoming map before touching the current world.
  if(!s||(s.crowded!==undefined&&typeof s.crowded!=='boolean'))return false;
  if(requestLayout&&!layouts[id].tiles){requestLayout(id);return false}
  if(s.crowded&&!layouts[id].pillars)return false;
  const level=prepareMap(id,s.crowded);
  const validCrate=v=>rank(v[2])>1&&level.validSite(v[0],v[1]);
  const extra=s?.moreLoot??[],shots=s?.rails??[],rewards=s?.enemyDrops??[];
  const alternate=s.alternateDrops??[],weapons=s.weaponDrops??[];
  if(!Array.isArray(rewards)||rewards.length>enemyDropLimit||!rewards.every(v=>finiteList(v,4)&&
     free(v[0],v[1],.2,level.map)&&!level.travel[floor(v[0])+floor(v[1])*N]&&
     (v[2]===-1||ranks.includes(v[2]))&&v[3]>=0&&v[3]<=enemyDropLife))return false;
  if(!Array.isArray(alternate)||alternate.length>rewards.length||!alternate.every(i=>
    Number.isInteger(i)&&rewards[i]&&level.spans[indexAt(rewards[i][0],rewards[i][1])]))return false;
  if(!Array.isArray(weapons)||weapons.length>rewards.length||new Set(weapons).size!==weapons.length||
     !weapons.every(i=>Number.isInteger(i)&&rank(rewards[i]?.[2])>1))return false;
  if(!Array.isArray(shots)||shots.length>96||!shots.every(v=>finiteList(v,9)&&
     Number.isInteger(v[0])&&v[0]>=0&&v[0]<32&&v[1]>=0&&v[1]<N&&v[2]>=0&&v[2]<N&&
     abs(hypot(v[4],v[5])-1)<.002&&v[7]>=0&&v[7]<=2*N&&v[8]>=0&&v[8]<=2))return false;
  const strengths=s.railPower??[],charging=s.charging??[];
  if(!Array.isArray(strengths)||strengths.length>shots.length||
     !strengths.every(v=>Number.isFinite(v)&&v>=0&&v<=1)||
     !Array.isArray(charging)||charging.length>32)return false;
  if(!s||!Number.isSafeInteger(s.r)||!Number.isFinite(s.t)||s.t<0||s.t>1e6||
    !Array.isArray(s.loot)||s.loot.length!==legacySlots||!s.loot.every(v=>finiteList(v,3)&&validCrate(v))||
    !Array.isArray(extra)||(extra.length&&extra.length!==caches.length-legacySlots)||!extra.every(v=>finiteList(v,4)&&validCrate(v)&&v[3]>=0)||
    !Array.isArray(s.p)||s.p.length>32||!finiteList(s.d,level.legacyDropCount)||!Array.isArray(s.o)||s.o.length>96||
    !Array.isArray(s.f)||s.f.length>3||!s.o.every(o=>finiteList(o,8))||!s.f.every(f=>finiteList(f,3)))return false;
  if(s.recovery!==undefined&&(!finiteList(s.recovery,s.p.length)||
     !s.recovery.every(n=>Number.isInteger(n)&&n>=0&&n<=recoveryTarget)))return false;
  if(s.avatars!==undefined&&(!Array.isArray(s.avatars)||s.avatars.length!==s.p.length||
     !s.avatars.every(i=>Number.isInteger(i)&&i>=0&&i<avatarCount)))return false;
  if(s.colors!==undefined&&(!Array.isArray(s.colors)||s.colors.length!==s.p.length||!s.colors.every(validColor)))return false;
  // Check each identity once. The rest of the snapshot refers to these
  // same seats, including projectiles, hit markers and movement events.
  const next=[],seats=new Array(32),names=new Set(),peers=new Set(),tags=new Set();
  const bySlot=i=>Number.isInteger(i)&&i>=0&&i<32?seats[i]:undefined;
  let paints=0;
  for(const row of s.p){
   if(!Array.isArray(row))return false;
   const [slot,peer,id,v,ammo,air,tag,nickname=signals[tag],killer]=row;
   if(!Number.isInteger(slot)||slot<0||slot>=32||seats[slot]||typeof peer!=='string'||peer.length>160||
     (killer!==undefined&&(!Number.isInteger(killer)||killer<0||killer>=32))||
     (!peer&&slot>=arenaMinimum&&(slot>=impSeats||id!==skeletonId||tag!==impTag))||(peer&&(!Number.isInteger(tag)||!signals[tag]||!validName(nickname)||names.has(nickname)||peers.has(peer)||tags.has(tag)))||![0,1,2,3].includes(id)||!finiteList(v,packed.length)||!finiteList(ammo,6)||
     v[0]<0||v[0]>=N||v[1]<0||v[1]>=N||!free(v[0],v[1],.2,level.map)||v[2]<0||v[2]>5||
     v[14]<0||!Number.isInteger(v[18])||v[18]<2||v[18]>63||!(v[18]&2)||![0,1,2,3,4,5].includes(v[6]))return false;
   const sky=Array.isArray(air);
   if(sky){
    if(!finiteList(air,3)||air[2]<5||air[2]>14||air[0]<1||air[1]<1||air[0]>N-1||air[1]>N-1||
       (air[2]<6&&!free(air[0],air[1],.2,level.map)))return false
   }else if(!Number.isInteger(air)||air<0||air>5)return false;
   const lift=sky?3:air>=3?air-2:0;
   // Build the full player in one allocation on every snapshot. Keep the
   // field indices in sync with packed, including the legacy gun slot.
   const p={slot,peer,id,tag,killer,charge:0,name:peer?nickname:'BOT',ammo:ammo.slice(),
    air:!!air,boost:air===2,lift,path:[],roam:0,think:0,react:.3,strafe:1,
    x:v[0],y:v[1],z:v[2],angle:v[3],hp:v[4],armor:v[5],gun:v[6],kills:v[7],deaths:v[8],
    dead:v[9],immune:v[10],cool:v[11],hurt:v[12],burst:v[13],anim:v[14],
    vx:v[15],vy:v[16],vz:v[17],owned:v[18]};
   if(peer){
    p.suit=s.avatars?.[next.length]??id;
    if(p.suit%4!==id)return false;
    p.color=s.colors?.[next.length]??slot;
    if(paints&(1<<p.color))return false;
    names.add(nickname);peers.add(peer);
    paints|=1<<p.color;tags.add(tag)
   }
   if(!peer&&id===skeletonId&&tag===impTag)p.id=impId;
   if(!peer)p.spawnHealth=p.id===impId?2*level.roster.arsenal[1].power:100;
   p.recovery=s.recovery?.[next.length];
   if(sky)[p.x,p.y,p.z]=air;
   seats[slot]=p;next.push(p)
  }
  // Keep the walkable fallback above for older clients. Validate the actual
  // roof or jump position against the incoming map before switching levels.
  const elevated=s.elevated??[];
  if(!Array.isArray(elevated)||elevated.length>next.length)return false;
  const raised=new Set();
  for(const entry of elevated){
   if(!finiteList(entry,4))return false;
   const [slot,x,y,z]=entry,p=bySlot(slot);
   if(!p||raised.has(slot)||x<.23||y<.23||x>N-.23||y>N-.23||z<-1.44||z>14||
      z+.002<standingZ(x,y,level,.233,z+.002)||z>headroom(x,y,z,level,.233)+.002)return false;
   raised.add(slot);Object.assign(p,{x,y,z})
  }
  const blades=s.blades??[];
  if(!Array.isArray(blades)||blades.length>next.length)return false;
  for(const slot of blades){
   const p=bySlot(slot);
   if(!p?.peer||p.gun!==1)return false;
   p.gun=fang
  }
  // Only the equipped gun needs to be drawn. The server keeps holstered timers.
  if(s.magazines!==undefined){
   if(!Array.isArray(s.magazines)||s.magazines.length>next.length)return false;
   for(const p of next)if(p.peer&&p.gun!==fang){
    p.mag=[];p.mag[p.gun]=min(p.ammo[p.gun],level.roster.arsenal[p.gun].magazine)
   }
   const seenMagazines=new Set();
   for(const row of s.magazines){
    if(!finiteList(row,2))return false;
    const [slot,n]=row,p=bySlot(slot);
    if(!p?.mag||seenMagazines.has(slot)||!Number.isInteger(n)||n<0||n>=p.mag[p.gun])return false;
    seenMagazines.add(slot);p.mag[p.gun]=n
   }
  }
  const combat=s.combat??[],openings=s.openings??[];
  if(!Array.isArray(combat)||combat.length>next.length||!Array.isArray(openings)||openings.length>next.length)return false;
  for(const row of combat){
   if(!finiteList(row,11))return false;
   const [slot,heat,frenzyUntil,flags,target,hookEnd,hookReady,carryUntil,glide,cut,speedUntil]=row;
   const p=bySlot(slot),hook=target===-1?null:bySlot(target);
   if(!p?.peer||p.dead||p.heat!=null||heat<0||heat>100||!Number.isInteger(flags)||flags<0||flags>7||
      target!==-1&&(!hook||hook===p||hook.dead||!p.air)||
      min(frenzyUntil,hookEnd,hookReady,carryUntil,glide,cut,speedUntil)<0||
      max(frenzyUntil-6,hookEnd-.68,hookReady-hookDelay,carryUntil-.14,glide-.28,cut-.27,speedUntil-1)>s.t+.001)return false;
   Object.assign(p,{heat,frenzyUntil,hook,hookEnd,hookReady,carryUntil,glide,cut,speedUntil,
    wallUsed:!!(flags&1),blast:!!(flags&2),danger:!!(flags&4)})
  }
  if(s.combat)for(const p of next)if(p.peer&&p.heat==null)resetCombat(p);
  const exits=s.grappleExits??[];
  if(!Array.isArray(exits)||exits.length>combat.length)return false;
  for(const row of exits){
   if(!finiteList(row,4))return false;
   const [slot,until,vx,vy]=row,p=bySlot(slot);
   if(!p?.peer||p.dead||p.grappleExit||!(p.hookReady>s.t)||until<s.t||
      until>s.t+grappleWindow+.001||hypot(vx,vy)>exitLimit+.001)return false;
   p.grappleExit={until,vx,vy}
  }
  const anchors=s.anchors??[];
  if(!Array.isArray(anchors)||anchors.length>combat.length)return false;
  for(const row of anchors){
   if(!finiteList(row,4))return false;
   const [slot,x,y,z]=row,p=bySlot(slot);
   if(!p?.peer||!p.air||p.hook||!(p.hookEnd>=s.t)||!(p.hookReady>s.t)||
      x<.24||x>N-.24||y<.24||y>N-.24||x%0.5!==.25||y%0.5!==.25||
      abs(surfaceZ(x,y,level)-z)>.001)return false;
   p.hook={fixed:true,x,y,z}
  }
  // Legacy peers see a short airborne hook. New peers restore the actual
  // cast and pull times, including grounded movement while the cable flies.
  const cables=s.cables??[],lines=s.lines??[];
  if(!Array.isArray(cables)||cables.length>combat.length)return false;
  if(!Array.isArray(lines)||lines.length>combat.length)return false;
  const pulls=[];
  for(const row of lines){
   if(!finiteList(row,4)&&!finiteList(row,8))return false;
   const [slot,x,y,z,age,cast,reel,air]=row,p=bySlot(slot);
   if(!p?.peer||p.dead||x<0||y<0||x>N||y>N||z< -1.45||z>14)return false;
   if(row.length===4){
    if(!p.hook?.fixed||p.hook.pin||p.hook.tow)return false;
    p.hook.pin={x,y,z}
   }else{
    if(p.hook||!p.air||!(p.hookEnd>=s.t&&p.hookReady>s.t))return false;
    p.hook={fixed:true,tow:true,x,y,z};
    pulls.push([slot,age,cast,reel,0,0,air])
   }
  }
  for(const row of cables.concat(pulls)){
   if(!finiteList(row,7))return false;
   const [slot,age,duration,reel,dx,dy,air]=row,p=bySlot(slot);
   const cast=s.fastCast===true?duration/castSpeed:duration;
   if(!p?.hook||p.cable||age<0||duration<.22||duration>.35||reel<.43||reel>.91||
      age>cast+reel+.182||![0,1].includes(air)||![0,1].includes(abs(dx)+abs(dy))||
      !Number.isInteger(dx)||(!p.hook.fixed&&(dx||dy)))return false;
   p.cable={age,cast,reel};p.air=!!air
  }
  for(const row of openings){
   if(!finiteList(row,3))return false;
   const [slot,stagger,exposed]=row,p=bySlot(slot);
   if(!p||p.peer||p.dead||p.stagger!=null||min(stagger,exposed)<0||max(stagger,exposed)<s.t||
      stagger>s.t+1.601||exposed>s.t+1.251)return false;
   Object.assign(p,{stagger,exposed})
  }
  const cues=s.monsterCues??[];
  if(!Array.isArray(cues)||cues.length>next.length*monsterEvents.length)return false;
  for(const row of cues){
   if(!finiteList(row,4))return false;
   const [slot,i,at,source]=row,p=bySlot(slot);
   if(!p||p.peer||!Number.isInteger(i)||!monsterEvents[i]||p.voiceEvents?.[i]||
      at<0||at>s.t||s.t-at>.241||!Number.isInteger(source)||source<0||source>=32)return false;
   (p.voiceEvents??=[])[i]={at,source}
  }
  const discharges=s.discharges??[];
  if(!Array.isArray(discharges)||discharges.length>next.length)return false;
  for(const row of discharges){
   if(!finiteList(row,4))return false;
   const [slot,at,gun,left]=row,p=bySlot(slot);
   if(!p?.peer||p.discharge||at<0||at>s.t||s.t-at>.241||!slots.includes(gun)||
      !(left===0||left===1&&gun===5))return false;
   p.discharge={at,gun,left}
  }
  const shotAngles=s.shotAngles??[];
  if(!Array.isArray(shotAngles)||shotAngles.length>next.length)return false;
  for(const row of shotAngles){
   if(!finiteList(row,2))return false;
   const [slot,angle]=row,p=bySlot(slot);
   if(!p||p.shotAngle!=null||abs(angle)>3.142||
      (p.peer?(!p.discharge||p.discharge.gun===fang):p.burst<-.07))return false;
   p.shotAngle=angle
  }
  // Each optional cue names distinct, eligible slots in this snapshot.
  function cue(slots,key,valid){
   if(slots===undefined)return true;
   if(!Array.isArray(slots)||slots.length>next.length)return false;
   for(const slot of slots){
    const p=bySlot(slot);
    if(!p||p[key]||!valid(p))return false;
    p[key]=true
   }
   return true
  }
  const livePilot=p=>p.peer&&!p.dead;
  if(!cue(s.meleeLocks,'meleeLocked',livePilot)||!cue(s.campers,'camped',livePilot)||
     !cue(s.executions,'executed',q=>q.dead&&!q.peer)||
     !cue(s.slams,'slam',p=>p.discharge?.gun===fang)||
     !cue(s.pounds,'pound',p=>livePilot(p)&&p.air&&p.blast&&!p.slam&&!p.hook))return false;
  const finishes=s.finishes??[],claimed=new Set();
  if(!Array.isArray(finishes)||finishes.length>next.length)return false;
  for(const row of finishes){
   if(!finiteList(row,4))return false;
   const [slot,victim,start,landed]=row,p=bySlot(slot),q=bySlot(victim),age=s.t-start;
   if(!p?.peer||p.dead||p.finish||p.pound||!q||q.peer||claimed.has(q)||start<0||age<0||
      age>gloryDuration+.001||![0,1].includes(landed)||
      (landed?!q.executed||age<gloryImpact-.001:q.dead||!(q.stagger>=s.t)||age>gloryImpact+.001))return false;
   p.finish={target:q,start,landed:!!landed,age};
   claimed.add(q)
  }
  const airDashes=s.airDashes??[];
  if(!Array.isArray(airDashes)||airDashes.length>next.length)return false;
  for(const entry of airDashes){
   if(!finiteList(entry,4))return false;
   const [slot,x,y,t]=entry,p=bySlot(slot);
   if(!p?.peer||!p.air||p.dash||abs(hypot(x,y)-1)>.002||t<0||t>dashDuration)return false;
   p.dash={x,y,t}
  }
  for(const [list,field] of [[s.cuts??[],'cutting'],[s.dashRefunds??[],'refunded']]){
   if(!Array.isArray(list)||list.length>next.length)return false;
   for(const slot of list){
    const p=bySlot(slot);
    if(!p?.peer||p[field])return false;
    p[field]=true
   }
  }
  const impacts=s.impacts??[];
  if(!Array.isArray(impacts)||impacts.length>next.length)return false;
  for(const row of impacts){
   if(!finiteList(row,3))return false;
   const [slot,kind,remaining]=row,p=bySlot(slot);
   if(!p?.peer||p.marker||![0,1,2].includes(kind)||remaining<0||remaining>.3)return false;
   p.marker=['#ff4120','#52edff','#ffe660'][kind];p.markerLeft=remaining
  }
  const incoming=s.incoming??[];
  if(!Array.isArray(incoming)||incoming.length>next.length)return false;
  for(const row of incoming){
   if(!finiteList(row,4))return false;
   const [slot,at,yaw,amount]=row,p=bySlot(slot);
   if(!p?.peer||p.incoming||at<0||at>s.t||s.t-at>.261||abs(yaw)>3.142||
      !Number.isInteger(amount)||amount<=0)return false;
   p.incoming={at,yaw,amount}
  }
  const collections=s.collections??[];
  if(!Array.isArray(collections)||collections.length>next.length)return false;
  for(const row of collections){
   if(!finiteList(row,3))return false;
   const [slot,at,item]=row,p=bySlot(slot);
   if(!p?.peer||p.dead||p.collection||at<0||at>s.t||s.t-at>collectionWindow+.001||
      !(item===medkitId||item===vestId||ranks.includes(item)))return false;
   p.collection={at,item}
  }
  const airJumps=s.airJumps??[];
  if(!Array.isArray(airJumps)||airJumps.length>next.length)return false;
  for(const slot of airJumps){
   const p=bySlot(slot);
   if(!p?.peer||!p.air||p.airJumped)return false;
   p.airJumped=true
  }
  for(const entry of charging){
   if(!finiteList(entry,2))return false;
   const [slot,time]=entry,p=bySlot(slot);
   if(!p?.peer||p.gun!==3||p.charge||time<=0||time>railChargeTime)return false;
   p.charge=time
  }
  const local=next.find(p=>p.peer===self);
  if(!local||next.filter(p=>p.peer===self).length!==1)return false;
  const rifts=s.rifts??[];
  if(!Array.isArray(rifts)||rifts.length>impSeats)return false;
  const reserved=new Set();
  for(const row of rifts){
   if(!finiteList(row,3)||!row.every(Number.isInteger))return false;
   const [slot,index,id]=row,p=bySlot(slot),point=level.starts[index];
   if(!p||p.peer||p.rift||p.dead<=0||p.dead>riftTime||!point||reserved.has(index)||
      !byDifficulty.includes(id)||slot>=arenaMinimum&&id!==impId)return false;
   reserved.add(index);
   p.rift={point,id,remaining:p.dead}
  }
  const bolts=s.bolts??[],arcs=s.arcs??[],waves=s.waves??[],lasers=s.lasers??[];
  const skirmisher=level.roster.botRoles[veilId],torches=s.torches??[];
  if(!Array.isArray(torches)||torches.length>arenaMinimum)return false;
  for(const row of torches){
   if(!finiteList(row,4))return false;
   const [slot,age,slope,range]=row,p=bySlot(slot);
   if(!p||p.peer||p.dead||p.id!==veilId||p.torch||skirmisher.delivery!=='torch'||
      age< -torchPrime||age>torchBurn+torchVent||abs(slope)>40||
      range<0||range*hypot(1,slope)>skirmisher.range+.025)return false;
   p.torch={at:s.t-age,slope,range,phase:torchPhase(age)}
  }
  if(!Array.isArray(bolts)||bolts.length>s.o.length||
     !bolts.every(i=>Number.isInteger(i)&&i>=0&&i<s.o.length)||
     !Array.isArray(waves)||waves.length>bolts.length||new Set(waves).size!==waves.length||
     !waves.every(i=>bolts.includes(i)&&skirmisher.delivery==='wave'&&
      abs(hypot(...s.o[i].slice(4,7))-skirmisher.boltSpeed)<.002&&
      s.o[i][7]>=0&&s.o[i][7]<=skirmisher.range/skirmisher.boltSpeed+.001)||
     !Array.isArray(lasers)||lasers.length>arenaMinimum||
     !Array.isArray(arcs)||arcs.length>next.length)return false;
  if(s.rocketBursts!==undefined&&(!Array.isArray(s.rocketBursts)||s.rocketBursts.length>96||
     !s.rocketBursts.every(row=>finiteList(row,7)&&row[0]>=0&&row[0]<=s.t&&s.t-row[0]<=rocketBurstTime+.001&&
      min(row[1],row[2])>=0&&max(row[1],row[2])<N&&row[3]>=-4&&row[3]<=40&&
      hypot(row[4],row[5],row[6])<=10.002)))return false;
  const strikes=s.strikes??[],areas=s.zones??[],shapes=s.shapes??[],pending=[],styles=[];
  if(!Array.isArray(strikes)||strikes.length>next.length||!Array.isArray(areas)||areas.length>64||
     !Array.isArray(shapes)||shapes.length>bolts.length)return false;
  const roles=level.roster.botRoles;
  for(const row of strikes){
   if(!finiteList(row,3))return false;
   const [slot,i,age]=row,p=bySlot(slot),kind=strikeKinds[i];
   if(!p||p.peer||p.dead||p.strike||!kind||roles[p.id]?.key!==(kind==='rotary'?'foreman':kind)||
      age< -attacks[kind][0]||age>attacks[kind][1])return false;
   p.strike={kind,age}
  }
  for(const row of areas){
   if(!finiteList(row,9))return false;
   const [slot,i,age,x,y,z,fromX,fromY,fromZ]=row,kind=zoneKinds[i],owner=bySlot(slot);
   if(!owner||owner.peer||!kind||!Object.values(roles).some(r=>r.key===kind)||age< -(kind==='the-widow'?hazards[kind].delay:1.31)||age>hazards[kind].duration||
      min(x,y,fromX,fromY)<0||max(x,y,fromX,fromY)>N||min(z,fromZ)<-4||max(z,fromZ)>16)return false;
   pending.push({owner,kind,age,x,y,z,fromX,fromY,fromZ})
  }
  for(const row of shapes){
   if(!finiteList(row,3))return false;
   const [j,i,wing]=row,kind=shotKinds[i];
   if((kind==='manta'||kind==='the-widow')?abs(wing)!==1:wing!==0)return false;
   if(!kind||!bolts.includes(j)||waves.includes(j)||styles[j]||!Object.values(roles).some(r=>r.key===kind))return false;
   styles[j]={shape:kind,wing}
  }
  for(const row of lasers){
   if(!finiteList(row,6))return false;
   const [slot,dx,dy,slope,range,left]=row,p=bySlot(slot);
   if(!p||p.peer||p.dead||p.id!==veilId||p.laser||skirmisher.delivery!=='laser'||
      abs(hypot(dx,dy)-1)>.002||abs(slope)>40||range<0||range*hypot(1,slope)>skirmisher.range+.025||
      left>(skirmisher.key==='parallax'?.75:skirmisherCharge)||left< -laserFade)return false;
   p.laser={dx,dy,slope,range,at:s.t+left}
  }
  for(const row of arcs){
   if(!Array.isArray(row)||row.length<3||row.length>next.length+1||!finiteList(row,row.length))return false;
   const [slot,t,...ids]=row,p=bySlot(slot),targets=ids.map(bySlot);
   if(!p?.peer||p.arc||t<0||t>arcDuration||targets.some(q=>!q||q===p)||new Set(ids).size!==ids.length)return false;
   p.arc={t,targets}
  }
  const airFrags=s.airFrags??[];
  if(!Array.isArray(airFrags)||airFrags.length>next.length)return false;
  for(const row of airFrags){
   if(!finiteList(row,3)||!row.every(Number.isSafeInteger))return false;
   const [slot,score,pierced]=row,p=bySlot(slot);
   if(!p?.peer||p.airFrag||score>p.kills||pierced<0||pierced>31)return false;
   p.airFrag={score,pierced,time:s.t}
  }
  const rushing=s.rushing??[],split=s.split??[];
  if(!Array.isArray(rushing)||rushing.length>arenaMinimum||!Array.isArray(split)||split.length>next.length)return false;
  for(const slot of rushing){
   const p=bySlot(slot);
   if(!p||p.peer||p.id!==ravagerId||p.windup)return false;
   p.windup=.3
  }
  const warnings=s.warnings??[];
  if(!Array.isArray(warnings)||warnings.length>next.length)return false;
  for(const entry of warnings){
   if(!finiteList(entry,4))return false;
   const [slot,target,kind,at]=entry,p=bySlot(slot),q=bySlot(target);
   if(!p||p.dead||p.intent||p.peer&&!aiPilot(p)||!q?.peer||aiPilot(q)||q.dead||
      !Number.isInteger(kind)||!warningKinds[kind]||at<s.t||at>s.t+1.5)return false;
   p.intent={target:q,life:q.deaths,kind:warningKinds[kind],at,age:0}
  }
  const threats=s.threats??[];
  if(!Array.isArray(threats)||threats.length>impSeats)return false;
  for(const entry of threats){
   if(!finiteList(entry,2)||!entry.every(Number.isInteger))return false;
   const [slot,level]=entry,p=bySlot(slot);
   if(!p||p.peer||p.dead||p.threat||level<1||level>255)return false;
   p.threat=level/255
  }
  for(const row of split){
   if(!finiteList(row,3)||!row.every(n=>Number.isSafeInteger(n)&&n>=0))return false;
   const p=bySlot(row[0]);
   if(!p?.peer||p.botFrags!=null)return false;
   p.humanFrags=row[1];p.botFrags=row[2]
  }
  const frost=s.frost??[];
  if(!Array.isArray(frost)||frost.length>next.length)return false;
  for(const row of frost){
   if(!finiteList(row,2))return false;
   const [slot,left]=row,p=bySlot(slot);
   if(!p||p.frostUntil!=null||left<0||left>2)return false;
   p.frostUntil=s.t+left
  }
  let event=null;
  if(s.berserk!=null&&s.power!=null)return false;
  if(s.berserk!=null||s.power!=null){
   const {until,x,y,holder,endsAt,reveal}=s.berserk??s.power;
   const kind=s.berserk!=null?'BERSERK':s.power.kind;
   if(typeof kind!=='string'||!Object.hasOwn(powers,kind)||
      s.power!=null&&(kind==='BERSERK'||endsAt!=null))return false;
   if(reveal!=null&&(kind!=='PHANTOM'||holder==null||!Number.isFinite(reveal)||reveal<s.t||reveal>s.t+.801))return false;
   const remaining=until-s.t;
   if(!Number.isFinite(until)||remaining<0)return false;
   if(holder!=null){
    const owner=bySlot(holder);
    const life=kind==='BERSERK'&&endsAt==null?legacyBerserkLife:powers[kind].life;
    if(!owner?.peer||owner.dead||x!=null||y!=null||remaining>(kind==='BERSERK'?legacyBerserkLife:life)+.001)return false;
    if(endsAt!=null&&(!Number.isFinite(endsAt)||endsAt<until||endsAt-s.t>life+.001))return false;
    event={kind,holder:owner,until:endsAt??until,life,reveal}
   }else if(x!=null||y!=null){
    if(remaining>orbLife+.001||!level.validSite(x,y)||
      level.travel[floor(x)+floor(y)*N])return false;
    event={kind,x,y,until}
   }else{
    if(remaining>dropWarning+.001)return false;
    event={kind,until}
   }
  }
  const first=reconnected||me.peer!==self||me.slot!==local.slot||roundId!==s.r||activeLevel!==level||!me.synced;
  if(room){room.fixedMap=s.fixedMap;room.upNext=s.upNext;room.duration=duration}
  if(first){
   lostLife();
   recap?.start(room?.code?'private':'public',id);
   warmRecap(id)
  }else if(revengeTarget!==null&&!next.some(q=>identity(q)===revengeTarget))revengeTarget=null;
  updateActivity(self,next,peers);
  if(activeLevel!==level)activateMap(id,level.crowded);
  const ended=!!nextIn;
  secondsLeft=left;nextIn=wait;champion=s.champion??null;
  // Resolve the listener before playing any events, regardless of roster order.
  if(!first&&!local.dead&&!me.dead){
   local.angle=me.angle;
   if(local.frenzyUntil>s.t&&local.frenzyUntil!==me.frenzyUntil)sound('power');
   // A pre-click frame is not an airborne kill refund. Keep sending the
   // button until the arena has seen this cast, even on a slow connection.
   if(!local.pound&&local.hookReady<=s.t&&me.hookReady>s.t&&me.pendingHook>s.t){
    local.pendingHook=me.pendingHook;local.hookReady=me.hookReady;
    local.hook=me.hook;local.cable=me.cable
   }else if(!local.hookReady&&me.hookReady>s.t){
    if(clickUntil)hook(false);
   }
   if(local.speedUntil>s.t&&local.speedUntil!==me.speedUntil)notify('PERFECT DODGE');
   // Release the latched button only after the arena confirms arrival.
   if(clickUntil&&!local.hook&&(local.grappleExit||local.glide>s.t&&!local.pendingHook))hook(false);
   if(!hookHeld)local.hook=null;
   if(local.hook&&local.cable&&me.hook&&me.cable?.jump)local.cable.jump=true;
   const vaulted=me.hook?.fixed&&!local.hook&&local.glide>s.t;
   if(!vaulted&&local.air&&me.airJumped)local.airJumped=true;
   if(!vaulted&&!local.pound&&local.air&&me.dash&&!local.dash){
    if(local.refunded&&!me.refunded)notify('DASH RESTORED');
    else local.dash=me.dash
   }
   if(local.markerLeft)hit=local.markerLeft;
   if(Array.isArray(s.ack)&&!wait&&!ended&&local.deaths===me.deaths&&!raised.has(local.slot)&&
      ordinaryWalk(local,s.t)&&ordinaryWalk(me,clock)&&event?.holder!==local&&!holdsPower(me)){
    room?.motion?.replay(s.ack[next.indexOf(local)],s.t,local,replayWalk)
   }
   if(!local.finish&&!local.pound&&!raised.has(local.slot)&&free(me.x,me.y)&&local.lift!==3&&me.lift!==3&&dist(me,local)<1.1){
    const x=local.x+.55*(me.x-local.x),y=local.y+.55*(me.y-local.y);
    if(local.z<=headroom(x,y,local.z,level)&&standingZ(x,y,level,playerRadius,local.z)<=local.z+.181){
     local.x=x;local.y=y
    }
   }
   if(local.lift&&!me.lift){sound('jump');notify(lifts[local.lift].name)}
  }
  // A new snapshot replaces the finish object, even during the impact hold.
  if(local.finish){
   prepareFinish(local,first?null:me.finish);
   // A reconnect can first observe the landed pose without an impact cue.
   if(local.finish.landed)lastFinishMove=local.finish.move
  }
  const previous=new Array(32);
  for(const q of players)previous[q.slot]=q;
  for(const p of next){
   const before=previous[p.slot],old=before?.peer===p.peer?before:undefined;
   // Freeze the impact in suit space. Turning between snapshots must not
   // reverse a flinch, and older arenas only send the hurt countdown.
   if(p.peer&&p!==local){
    const sameLife=!first&&old&&!old.dead&&old.deaths===p.deaths;
    if(p.incoming)p.hitAngle=sameLife&&old.incoming?.at===p.incoming.at
     ?old.hitAngle:wrap(p.incoming.yaw-p.angle);
    else if(p.hurt>0)p.hitAngle=0;
    else if(sameLife&&p.hurt>-.14)p.hitAngle=old.hitAngle
   }
   // The map owns the start points, so repeated snapshots share the same
   // point even though they rebuild the bot. A replacement seat has no old bot.
   if(!first&&!nextIn&&p.rift&&p.rift.point!==old?.rift?.point)riftSound(p.rift.point,local);
   if(first||!old)continue;
   if(p.peer&&p!==local&&!p.dead&&!old.dead&&old.deaths===p.deaths&&!nextIn&&
      !local.dead&&mode==='play'&&!document.hidden){
    if(p.air&&!old.air&&p.vz>0)sound('jump',.38,p,local);
    if(!p.air&&old.air&&old.vz<-3)sound('land',.55,p,local)
   }
   if(old.armor>0&&!p.armor&&p.hp<old.hp){
    bloodArt?.debris(p,activeLevel,'armor');
    spray(p.x,p.y,p.z+.6,'#72deff',16,4);sound('fracture',.7,p,local)
   }
   if(!p.peer&&p.id===old.id){
    p.voiceEvents?.forEach(({at,source},i)=>{
     const event=monsterEvents[i];
     if(at===old.voiceEvents?.[i]?.at||p.dead&&event!=='rupture'&&event!=='impact'&&event!=='armor')return;
     if(p.stagger>s.t&&['pain','wind','chase','alert','wounded'].includes(event))return;
     monsterSound(p,local,event,bySlot(source)??p)
    });
    if(p.stagger>s.t&&!(old.stagger>clock))monsterSound(p,local,'stun')
   }
   if(!old.dead&&p.dead&&(!p.rift||p.deaths>old.deaths)){
    leaveRemains(p);
    killSpray(p,local);
    if(p.peer)sound('fall',.42,p,local);
    else monsterSound(p,local,'death')
   }
   if(p.strike?.age<0&&!old.strike){
    if(!s.monsterCues)monsterSound(p,local,'wind');
    if(p.strike.kind==='rotary')sound('spin',.55,p,local,.84)
   }
   if(!s.monsterCues&&old.strike?.kind==='tusk'&&p.stagger>s.t)monsterSound(p,local,'crash');
   const d=p.discharge;
   let fired;
   if(d){
    const fresh=d.at!==old.discharge?.at;
    if(fresh)fired=d.gun;
    // Start the remote pose at the flash on receipt. Subsequent snapshots
    // advance it from the same point instead of restarting the animation.
    if(p!==local){
     d.seen=fresh?s.t:old.discharge.seen??d.at;
     if(fresh)p.burst=flashTime(d.gun);
     else if(p.burst>-1)p.burst=min(old.burst,flashTime(d.gun)-(s.t-d.seen))
    }
    p.lastGun=p.gun===d.gun?null:d.gun
   }else{
    // Older arenas and bots only send the cooldown and flash countdown.
    if(p.burst>0&&old.gun!==p.gun&&old.ammo[old.gun]>p.ammo[old.gun])p.lastGun=old.gun;
    else if(p.gun===old.gun&&p.cool<=old.cool)p.lastGun=old.lastGun;
    if(p.cutting){
     p.lastGun=fang;
     if(!old.cutting)fired=fang
    }else if(p.burst>0&&p.cool>old.cool+.016)fired=visibleGun(p)
   }
   if(fired!=null){
    if(fired!==2&&fired!==fang&&p.peer&&dist(p,local)<12)
     bloodArt?.shot(p,activeLevel,activeLevel.art,p.shotAngle??p.angle,p===local?look:p.pitch||0,fired,weaponRange[fired]);
    if(!p.peer&&!s.monsterCues)monsterSound(p,local,marksFloor(botRoles[p.id].key)?'wind':'release');
    shotSound(p,local,d?.left,fired,true);
    if(p.slam)slamEffect(p,local);
    if(p===local&&fired!==fang){
     kick=arsenal[fired].recoil;if([0,2,3].includes(fired))sound('thump')
    }
   }
   if(p===local){
    if(p.slam)learnedMoves.add('blast');
    if(p.pound&&!old.pound&&p.vz>0)sound('jump',1,null,local,.74);
    if(p.finish&&!p.finish.landed&&p.finish.start!==old.finish?.start)sound('jump',.8,null,me,1.35);
    if(p.cut>s.t&&p.cut!==old.cut){
     learnedMoves.add('execute');notify('GLORY KILL');
     if(p.finish)finishImpact(p.finish);else sound('thump')
    }
    const struck=p.incoming&&p.incoming.at!==old.incoming?.at;
    if(p.deaths===old.deaths&&!!p.dead===!!old.dead)p.flinch=old.flinch;
    if(p.dead)p.angle=old.angle;
    const newHit=p.dead?!old.dead:struck||p.hp<old.hp;
    if(newHit)reactToHit(p,struck?p.incoming:null,old);
    if(p.deaths>old.deaths){
     const killer=p.killer??s.f.find(([,victim])=>victim===p.slot)?.[0];
     lostLife(killer!==p.slot?bySlot(killer):null)
    }
    if(p.kills>old.kills){
     const delta=p.kills-old.kills;
     const recent=s.f.filter(([killer,victim,t])=>killer===p.slot&&victim!==killer&&t>=3.1-max(.12,s.t-clock)-.002)
      .map(([,slot])=>bySlot(slot));
     if(recent.length<delta)for(const q of next){
      if(q.killer===p.slot&&players.some(before=>identity(before)===identity(q)&&before.deaths<q.deaths))recent.push(q)
     }
     if(!p.dead&&p.deaths===old.deaths){
      for(let i=min(delta,32)-1;i>=0;i--){
       const aerial=p.airFrag?.score===p.kills-i;
       earnedFrag(recent[i],s.t,aerial,aerial?p.airFrag.pierced:0)
      }
     }
     smirk=1.35;hit=.3;notify(fragNotice(recent[0]));sound('frag')
    }
    if(!p.dead&&!old.dead){
      if(p.hp>old.hp){
       const recovered=p.recovery===recoveryTarget&&old.recovery<recoveryTarget;
       flash=.16;notify((recovered?'SECOND WIND +':'HEALTH +')+(p.hp-old.hp));sound('pick')
      }
      const refill=ranks.find(k=>p.ammo[k]>old.ammo[k]);
      if(refill!==undefined&&p.owned===old.owned&&!(event?.kind==='OVERDRIVE'&&event.holder===p)){
       flash=.16;notify(weaponNames[refill]+' +'+(p.ammo[refill]-old.ammo[refill]));sound('ammo')
      }
      if(p.armor>old.armor){flash=.16;notify('ARMOR +'+(p.armor-old.armor));sound('pick')}
      if((p.owned&~old.owned)!==0){swap=.22;flash=.16;smirk=.65;notify('GOT '+weaponNames[ranks.find(k=>(p.owned&~old.owned)&(1<<k))]);sound('power')}
      else if(old.gun!==p.gun&&swap>0&&available(p,old.gun)&&old.owned===p.owned&&
       !(outOfAmmo(old)&&p.ammo.some(n=>n>0)))p.gun=old.gun
    }
    if(old.dead&&!p.dead){smirk=pain=ouch=0;cameraZ=p.z;look=0;sound('respawn')}
   }else if(p.hp<old.hp)hitSpray(p,5)
  }
  if(first){
   cameraZ=local.z;look=land=smirk=pain=ouch=kick=hit=walk=swap=flash=0;
   particles=[];corpses=[];bloodArt?.clear();held=dashPressed=false;railUp=null;
   if(!me.synced&&!nextIn)sound('begin');
   notify(me.synced?'MOST FRAGS WINS':'YOU ARE '+local.name)
  }
  canKeepGun=s.manualPickup===true;
  canGrapple=Array.isArray(s.combat);
  canAnchor=Array.isArray(s.anchors);
  canTow=Array.isArray(s.lines);
  if(first||local.dead||wait){hookHeld=false;clickUntil=0;hookAim=null}
  canAimSteep=s.steepAim===true;canSlash=Array.isArray(s.cuts);
  canSendArcView=s.arcView===true;
  // Keep the same draw across snapshots. A late join or map change starts
  // with the opening draw, even when the previous round ended in death.
  if(!wait&&!local.dead){
   local.arrival=first||me.dead||me.deaths<local.deaths?
    {respawn:!first,gun:local.gun}:me.arrival
   // Only the collector sees the gesture. A repeated row, including a
   // pickup already present on join, never starts a second animation.
   if(local.collection&&!first&&!me.dead&&me.deaths===local.deaths){
    const {at,item}=local.collection;
    local.supplyPickup=me.collection?.at===at?me.supplyPickup:
     supplyCue(item,local.gun,s.t-at)
   }
  }
  // A pickup belongs to the local view. Preserve its identity through
  // snapshot replacements and skip powers already active when joining.
  if(!first&&!wait&&event?.holder===local){
   const elapsed=Math.max(0,event.life+s.t-event.until);
   if(powerDrop?.holder===me&&powerDrop.kind===event.kind)event.pickup=powerDrop.pickup;
   else if(elapsed<.8)event.pickup=pickupCue(event.kind,local.gun,elapsed)
  }
  const previousTime=clock,elapsed=s.t-clock;
  room?.motion?.receive(next,local,s.t,first||ended||!!wait);
  local.synced=true;me=local;players=next;roundId=s.r;clock=s.t;powerDrop=event;
  enemyDrops=rewards.map(([x,y,gun,t])=>({x,y,k:gun===-1?'h':'i',gun,t:0,until:clock+t}));
  for(const i of weapons)enemyDrops[i].k='w';
  for(const i of alternate){
   const d=enemyDrops[i];
   d.z=alternateZ(level,indexAt(d.x,d.y))
  }
  s.d.forEach((t,i)=>drops[i].t=t);
  s.loot.forEach(([x,y,gun],i)=>Object.assign(caches[i],{x,y,gun}));
  for(let i=legacySlots;i<caches.length;i++){
    const d=caches[i],row=extra[i-legacySlots];
    if(row)[d.x,d.y,d.gun,d.t]=row;
    else d.t=1; // Hide additional pickups until the server sends them.
  }
  if(!first&&!wait&&!ended&&elapsed>0&&elapsed<=.25){
   for(const o of pending){
    if(o.age>=0&&o.age<elapsed||o.kind==='the-astronomer'&&o.age>=.55&&o.age<.55+elapsed)zoneSound(o,local)
   }
  }
  zones=pending;
  const previousShots=orbs;
  orbs=s.o.map(([i,x,y,z,vx,vy,vz,t],j)=>({gun:bolts.includes(j)?1:2,...styles[j],wave:waves.includes(j),owner:bySlot(i),x,y,z,vx,vy,vz,t})).filter(o=>o.owner);
  if(first||wait||ended){rocketBursts=[];meridianFlare=null}
  else if(elapsed>0&&s.rocketBursts){
   for(const [at,x,y,z,vx,vy,vz] of s.rocketBursts){
    if(at>previousTime)rocketImpact({x,y,z,vx,vy,vz},at)
   }
  }
  // Snapshots omit particles. Match each bolt by shooter and expiry time
  // (rounded to milliseconds), so a later shot cannot hide an earlier hit.
  if(!first&&!wait&&!ended&&elapsed>0&&elapsed<=.25){
   for(const old of previousShots){
    if(old.gun===2&&s.rocketBursts)continue;
    const owner=bySlot(old.owner.slot);
    if(!owner||owner.peer!==old.owner.peer)continue;
    const next=orbs.find(o=>o.gun===old.gun&&o.owner===owner&&abs(old.t-elapsed-o.t)<.003&&
     (o.wing===old.wing||o.wing==null||old.wing==null));
    if(next){
     // Paired blades share an expiry. Their wire velocity omits the curve,
     // so use each wing's observed travel for its visual trail only.
     if(next.wing&&next.wing===old.wing)next.travel={vx:(next.x-old.x)/elapsed,vy:(next.y-old.y)/elapsed,vz:next.vz};
     continue
    }
    if(old.gun===1)boltImpact(old);
    else rocketImpact(old) // Older arenas only send the flying rocket.
   }
  }
  rails=shots.map(([i,x,y,z,dx,dy,slope,range,age],j)=>({owner:bySlot(i),x,y,z,dx,dy,slope,range,age,charge:strengths[j]??0})).filter(r=>r.owner);
  feed=s.f.map(([p,q,t])=>({p:bySlot(p),q:bySlot(q),t}))
   .filter(h=>h.p&&h.q&&showFrag(h.p,h.q))
   .map(({p,q,t})=>fragEvent(p,q,t,first?null:feed.find(h=>
    identity(h.q)===identity(q)&&h.q.deaths===q.deaths&&identity(h.p)===identity(p))));
  if(me.dead){
   const killer=bySlot(me.killer)??feed.find(h=>h.q===me)?.p;
   deathBy=killer===me?weaponNames[2]+' BLAST':killer?combatName(killer):'ARENA'
  }
  winner=bySlot(s.w)||null;
  if(first&&!wait)roundEvent?.('start');
  if(!first&&!ended&&wait){
   recap?.finish(me,standings(),roundOutcome());
   roundEvent?.('end')
  }
  return true
 }
};
// Keep targeting, hits and power ownership on the accepted player objects.
function renderPose(p){
 const pose=room?.motion?.pose(p)??p;
 // A straight interpolation between two legal snapshots can cross a corner.
 return pose!==p&&!wallPath(p,pose.x,pose.y,min(p.z,pose.z)+.001)?p:pose
}
function pilotFacing(p,pose,gun,shot){
 // Only pin the visible flash. Resume interpolating during recovery.
 if(gun!==fang&&shot>=0&&shot<3)return p.shotAngle??p.angle;
 return pose.angle
}
function arenaWaiting(){
 return !!room&&(!room.ready||nextIn>0)
}
function requestJump(){
 if(!arenaWaiting()&&jump(me))jumpSeq++
}
function requestDash(){
 if(arenaWaiting()||winner||!me?.air)return;
 const f=+!!(keys.KeyW||keys.ArrowUp)-!!(keys.KeyS||keys.ArrowDown),l=+!!keys.KeyD-!!keys.KeyA;
 if(airDash(me,f,l,me.angle)&&room)dashPressed=true
}
function ordinaryWalk(p,time){
 return !p.dead&&!p.air&&!p.lift&&!p.boost&&!p.dash&&!p.hook&&!p.finish&&!p.pound&&!p.grappleExit&&
  !(p.glide>time||p.carryUntil>time||p.frostUntil>time||p.speedUntil>time)&&hypot(p.vx,p.vy)<8
}
// Replay only the horizontal part of drive.
// Leave stairs, portals, jumps, impacts and pickups to normal prediction.
function replayWalk(p,dt,command){
 p.angle=command.yaw;
 steer(p,dt,command.forward,command.strafe,command.sprint);
 move(p,p.vx*dt,p.vy*dt);
 return !travel[floor(p.x)+N*floor(p.y)]&&abs(standingZ(p.x,p.y,activeLevel,playerRadius,p.z+.181)-p.z)<.002
}
function predict(dt){
 advanceRocketBursts(dt);
 if(reloading(me))me.cool=max(0,me.cool-dt);
 else if(!me.pound&&me.gun===3&&!me.dead&&supply(me,3)&&(mouse||keys.KeyJ))me.charge=min(railChargeTime,me.charge+dt);
 for(const r of rails)r.age+=dt;
 for(const event of activity)event.t-=dt;
 while(activity.length&&activity[0].t<=0)activity.shift();
 me.angle=wrap(me.angle+dt*2.7*(+!!keys.ArrowRight-!!keys.ArrowLeft));
 if(me.finish)me.finish.age=min(gloryDuration,(me.finish.age??0)+dt);
 else if(!me.dead&&!winner&&!nextIn){
  drive(me,dt,+!!(keys.KeyW||keys.ArrowUp)-!!(keys.KeyS||keys.ArrowDown),+!!keys.KeyD-!!keys.KeyA,keys.ShiftLeft||keys.ShiftRight);
  gravity(me,dt)
 }
 for(const p of players){
  p.burst-=dt;p.hurt-=dt;fadeArc(p,dt);
  if(p.intent&&(p.intent.age+=dt)>=p.intent.at-clock)p.intent=null;
  if(p.rift)p.rift.remaining=max(0,p.rift.remaining-dt)
 }
 for(const h of particles){h.t-=dt;h.x+=h.vx*dt;h.y+=h.vy*dt;h.z+=h.vz*dt}
 particles=particles.filter(h=>h.t>0);
 advanceRemains(dt);
 advanceFlinch(dt);
 ouch=max(0,ouch-dt);kick=max(0,kick-3.8*dt);hit-=dt;noteTime-=dt;swap=max(0,swap-dt);flash=max(0,flash-dt)
}

// Use the server's round timer even when physics skips a slow frame.
const roundElapsed=()=>room?roundLength()-secondsLeft:clock;
// Supply and respawn pacing use the current leader. Introductions are once
// per round, so suicides and seat changes can't retrigger a milestone.
function pressure(){
 const elapsed=roundElapsed()/roundLength();
 return clamp(room?elapsed:max(elapsed,...players.map(p=>p.kills/limit)))
}
function supplyDelay(d){
 const heat=pressure();
 // Scale for competition over shared supplies, with a floor for busy rooms.
 const rivals=max(0,players.filter(human).length-1);
 const crowd=max(.65,1-.035*rivals);
 if(d.k==='w')return (6+rand()*4)*crowd;
 if(d.k==='h')return (8-3*heat)*crowd;
 if(d.k==='a')return (11-2*heat)*crowd;
 return (arsenal[d.gun].ammoDelay-2*heat)*crowd
}
// Bots keep their score and seat across lives. A human suit never reserves a boss.
const incomingType=p=>p.dead?p.rift?.id:p.id;
function rollBot(except=null,roll=rand()){
 const elapsed=roundElapsed();
 const pool=byDifficulty.filter(id=>botRoles[id].unlock<=elapsed&&
  (!botRoles[id].unique||!players.some(q=>q!==except&&!human(q)&&incomingType(q)===id)));
 // Shift the mix over the second minute, leaving time for the last wave.
 const ramp=clamp((elapsed-60)/50);
 const chance=({weight,late})=>weight+(late-weight)*ramp;
 let pick=roll*pool.reduce((total,id)=>total+chance(botRoles[id]),0);
 for(const id of pool)if((pick-=chance(botRoles[id]))<0)return id;
 return impId
}
const introduced=new Set();
let lastShot=null,investigator=null,nextSearch=0,nextPatrol=0,nextAirCheck=0,nextGunship=0;
let alertText='',alertUntil=0,matchPoint=false;
function alertFight(text){
 alertText=text;alertUntil=clock+1.8
}
function reinforcement(p){
 if(p.slot>=(room?arenaMinimum:5))return impId;
 if(canCallGunship()&&perchedPilot())return bastionId;
 if(room)return rollBot(p);
 const skill=difficulty(),lead=max(...players.map(q=>q.kills));
 const introducedOrIncoming=id=>introduced.has(id)||players.some(q=>q.rift?.id===id);
 if(skill&&lead>=3&&!introducedOrIncoming(ravagerId))return ravagerId;
 if(lead>=4&&!introducedOrIncoming(veilId))return veilId;
 const elite=skill===2?skeletonId:bastionId;
 const occupied=players.some(q=>q!==p&&!human(q)&&botRoles[incomingType(q)]?.unique);
 if(skill&&lead>=7&&!introducedOrIncoming(elite)&&!occupied&&!me.dead&&me.immune<=0)return elite;
 // After the opening streak, keep a core of tougher opponents on the
 // field. Leave three swarm seats for quick kills and executions.
 if(lead>=5&&p.slot<=skill+1)return p.slot===1||lead<8?ravagerId:veilId;
 const id=rollBot(p);
 // Avoid simultaneous elite fights on Hard, or introducing the late
 // opponent while the player is still waiting for a fresh life.
 if(botRoles[id].unique&&(skill===2&&occupied||!introducedOrIncoming(id)&&(me.dead||me.immune>0)))return veilId;
 return id
}
const packsByEnemy=new Map();
function rollRoster(){
 packsByEnemy.clear();
 introduced.clear();lastShot=investigator=null;nextAirCheck=nextGunship=nextSearch=nextPatrol=alertUntil=0;alertText='';matchPoint=false;
 const bots=players.filter(p=>!human(p));
 // A new round starts with no elite slots reserved by the old lineup.
 for(const p of bots){p.id=null;p.dead=0;p.rift=null}
 for(const p of bots)p.id=room&&p.slot>=arenaMinimum?impId:rollBot()
}
const melee=p=>!human(p)&&botRoles[p.id]?.delivery==='melee';
const crowned=p=>!human(p)&&p.id===skeletonId;
function fighterLabel(p){
 return human(p)?p.name:botRoles[p.id].label??p.name
}
// Count fights within pistol range, including portals already committed to
// this area. A wall between two nearby fights should keep them independent.
function contacts(pilot,except){
 let count=0;
 for(const q of players){
  if(q===pilot||q===except)continue;
  const point=q.dead?q.rift?.point:q;
  if(point&&dist(pilot,point)<=12&&(q.dead||!cloaked(q)&&sight(pilot,q)))count++;
 }
 return count
}
// Keep a short run of reinforcements on the same side of the nearest player.
// Always measure from the first portal so a pack can't wrap around the player.
function packPoint(pack){
 const {point,pilot}=pack;
 if(pilot.dead||!players.includes(pilot)||dist(pilot,point)<3||contacts(pilot)>=2)return;
 const angle=atan2(point.y-pilot.y,point.x-pilot.x);
 let best=Infinity,pos;
 for(const candidate of starts){
  const distance=dist(candidate,point);
  if(distance>9)continue;
  const offset=abs(wrap(atan2(candidate.y-pilot.y,candidate.x-pilot.x)-angle));
  if(offset>Math.PI/5||players.some(q=>q.rift?.point===candidate||
   !q.dead&&dist(q,candidate)<(human(q)?5:1.5)))continue;
  const score=distance+offset*6+(sight(point,candidate)?0:4);
  if(score<best){best=score;pos=candidate}
 }
 return pos
}
function spawnPoint(p,id,population,quietPilot){
 let pos;
 // Score each start once. Equal scores keep map order.
 const rivals=players.filter(q=>q!==p&&!q.dead);
 const reserved=new Set(players.filter(q=>q!==p&&q.rift).map(q=>q.rift.point));
 const load=new Map();
 if(!human(p))for(const q of rivals)if(human(q))load.set(q,contacts(q,p));
 const usePerimeter=activeLevel.crowded&&population>=perimeterAt;
 const perch=id===bastionId&&!human(p)&&perchedPilot();
 let best=-Infinity;
 for(const candidate of starts){
  if(reserved.has(candidate))continue;
  let nearest=Infinity,playerDistance=Infinity,pilot,risk=10;
  for(const q of rivals){
   const d=dist(q,candidate);
   if(human(q)&&d<playerDistance){playerDistance=d;pilot=q}
   nearest=min(nearest,d);
   if(d-6<risk)risk=min(risk,d-(sight(q,candidate)?6:0))
  }
  if(!human(p)&&nearest<.7)continue;
  if(quietPilot&&(pilot!==quietPilot||nearest<3||playerDistance<5||playerDistance>10))continue;
  // Favor the outer four lanes by one full risk score, but never boost
  // a start within three tiles of a rival. Keep all starts as fallbacks.
  const perimeter=usePerimeter&&nearest>=3&&max(abs(candidate.x-N/2),abs(candidate.y-N/2))>=14;
  // Favor the nearest pilot's view until two opponents are in the area.
  const count=load.get(pilot),busy=count>=2;
  // Independent chargers and skirmishers keep their distance from a pending portal.
  const nearby=pilot&&!human(p)&&!busy&&!botRoles[id].unique&&(id===impId||!count||!reserved.size)&&
   nearest>=3&&playerDistance>=5&&playerDistance<=10;
  const entry=nearby?14+8*cos(atan2(candidate.y-pilot.y,candidate.x-pilot.x)-pilot.angle)
   +(sight(pilot,candidate)?16:0)-max(0,walkCosts(pilot,true)[navIndex(candidate)]-12):0;
  // Give stationary pilots a visible portal on a flank. The normal rift
  // warning and minimum separation still leave time to change position.
  const flank=!human(p)&&!busy&&id!==impId&&nearest>=2&&playerDistance>=4&&playerDistance<=9&&
   pinned(pilot)&&pilot.immune<=0&&sight(pilot,candidate)
   ?24-abs(playerDistance-5)*2-6*abs(cos(atan2(candidate.y-pilot.y,candidate.x-pilot.x)-pilot.angle)):0;
  // Independent arrivals should also spread away from pending portals.
  if(!human(p))for(const point of reserved)risk=min(risk,dist(point,candidate)-6);
  // Keep small private fights within reach, with cover from every opponent.
  const duel=room?.privateMatch&&population<=3&&nearest>=6&&nearest<=11&&risk>=6;
  // Favor ordinary upgrades after death. Avoid handing out a heavy gun
  // within a few steps when another safe start is available.
  let supply=0;
  if(human(p)&&risk>=6){
   const cost=walkCosts(candidate);
   for(const d of caches)if(!d.t&&d.x){
    const steps=cost[navIndex(d)];
    if(rank(d.gun)<=3)supply=max(supply,(10-steps)*.25);
    else if(steps<=4){supply=-2;break}
   }
  }
  const isolation=rivals.length?max(0,nearest-10)*.3:0;
  // Launch the gunship from an open lane near its quarry, not inside
  // a tunnel, on a lift, or on top of a different player.
  const approach=perch&&nearest>=2&&dist(perch,candidate)>=4&&
   headroom(candidate.x,candidate.y,ground(candidate.x,candidate.y))>=6.6
   ?50-2*abs(dist(perch,candidate)-6):0;
  // Stage the next arrival one corner away instead of sending it across the map.
  const reserve=busy&&nearest>=3&&playerDistance>=9&&!sight(pilot,candidate)
   ?10-abs(walkCosts(pilot,true)[navIndex(candidate)]-16):0;
  const score=risk-isolation+reserve+(perimeter?10:0)+entry+flank+approach+(duel?12:0)+supply;
  if(!pos||score>best){best=score;pos=candidate}
 }
 return pos
}
function openRift(p,id){
 const {packSize,joinChance}=botRoles[id],pack=packsByEnemy.get(id);
 // Moving a blocked portal doesn't count as another reinforcement.
 if(!p.rift&&pack&&clock<pack.until&&pack.size<packSize&&(joinChance===1||rand()<joinChance)){
  const point=packPoint(pack);
  if(point){pack.size++;p.rift={point,id};return}
 }
 const point=spawnPoint(p,id,populationSize());
 if(!p.rift&&packSize){
  const pilot=players.filter(q=>human(q)&&!q.dead).sort((a,b)=>dist(a,point)-dist(b,point))[0];
  if(pilot)packsByEnemy.set(id,{point,pilot,size:1,until:clock+4})
 }
 p.rift={point,id}
}
function spawnAngle(pos){
 // Corner spawns look along the staircase, clear of the corner buttresses.
 if(layouts[mapId].theme===0&&abs(pos.x-N/2)===8&&abs(pos.y-N/2)===8)return pos.y<N/2?Math.PI/2:-Math.PI/2;
 const angle=atan2(N/2-pos.y,N/2-pos.x);
 if(layouts[mapId].theme>=3){
  // Turn out from behind the wing buttresses, toward the closest lane.
  for(const offset of [0,.4,-.4,.79,-.79,1.57,-1.57,Math.PI]){
   const a=angle+offset;
   if(free(pos.x+cos(a)*1.25,pos.y+sin(a)*1.25,.1))return a
  }
 }
 return angle
}
function resetCombat(p){
 Object.assign(p,{heat:0,frenzyUntil:0,blast:false,
   hookDown:false,hookRequest:false,hookEnd:0,pendingHook:0,grappleExit:null,
   cable:null,hook:null,hookReady:0,fixedHook:false,wallUsed:false,glide:0,carryUntil:0,speedUntil:0,cut:0,freeze:0})
}
function spawn(p,start,population=populationSize()){
 p.slam=p.executed=p.hunting=false;p.shove=p.finish=p.pound=p.post=p.lane=null;
 p.frostUntil=0;p.airFrag=p.arc=p.discharge=p.shotAngle=p.marker=p.laser=p.torch=p.strike=null;p.specialAt=0;
 Object.assign(p,{stagger:0,fired:false,rushLine:null,grounded:0,exposed:0,broken:false,charging:0,previousHit:null,regen:0});
 if(human(p))resetCombat(p);
 resetTrigger(p);
 p.incoming=p.flinch=p.intent=p.aimLock=null;
 p.collection=p.supplyPickup=null;
 p.dash=p.dashRequest=null;p.refunded=p.quick=false;p.markerUntil=0;
 if(human(p)){p.ready=Array(7).fill(0);p.mag=[];p.mag[1]=arsenal[1].magazine}
 p.airJumped=p.boost=false;p.lift=0;p.killedBy=null;
 const pos=start??p.rift?.point??spawnPoint(p,p.id,population);
 p.anchor={x:pos.x,y:pos.y,time:clock};p.movingUntil=p.repath=0;p.landing=null;
 p.lastContact=clock;
 p.rift=null;
 const imp=p.id===impId,player=human(p);
 const ammo=[0,capacities[1],0,0,0,0];
 // Keep the starting health cap for the entire life, even if the roster changes.
 const bonus=player&&room?round(25*clamp((population-arenaMinimum)/(32-arenaMinimum))):0;
 const hp=imp?2*power[1]:100+2*bonus,armor=player?25+bonus:botRoles[p.id??skeletonId].armor;
 p.spawnHealth=hp;p.recovery=0;
 const immune=player?spawnShield:imp?0:start?.7:1.35;
 Object.assign(p,pos,{z:ground(pos.x,pos.y),vz:0,air:false,hp,armor,salvo:0,rush:0,dodge:0,vx:0,vy:0,dead:0,angle:spawnAngle(pos),cool:.28,immune,gun:1,owned:1<<1,ammo,pressed:false,cmd:null,lastJump:undefined,previousRequest:undefined,hurt:0,anim:0,target:null,path:[],roam:0,burst:-1,lastGun:null,think:0,strafe:1,react:.6});
 if(!player){
  p.quietSince=clock;p.windup=p.threat=0;
  p.voiceEvents=null;p.heardTarget=null;
  p.nextCall=p.nextPain=p.nextImpact=p.nextAlert=p.recoverAt=0;
  p.voiceSeed=(p.slot+1)*7919+p.deaths*293+round(clock*1000);
  if(investigator===p)investigator=null;
  if(!room&&botRoles[p.id]?.unique&&!introduced.has(p.id)&&!matchPoint)alertFight(combatName(p)+' INBOUND');
  introduced.add(p.id)
 }
 if(p===me){
  p.arrival={respawn:!start,gun:p.gun};
  smirk=pain=0;cameraZ=p.z;look=land=0;ouch=kick=hit=walk=swap=noteTime=flash=0;
  if(!start)sound('respawn')
 }
}
function preparePlayer(id,avatar){
 lostLife();powerDrop=null;meridianFlare=null;
 activateMap(id);enemyDrops=[];nextIn=0;champion=null;secondsLeft=roundSeconds;
 suit=avatar??floor(rand()*4);
 clock=0;feed=[];orbs=[];rocketBursts=[];zones=[];rails=[];particles=[];corpses=[];bloodArt?.clear();winner=null;
 me={name:'YOU',id:suit%4,suit,slot:0,kills:0,deaths:0};
 players=[me];spawn(me,starts[0])
}
// Local combat has no input or score path to the multiplayer arena.
const solo=p=>!room&&p===me&&!!p;
const frenzy=(p=me)=>p?.frenzyUntil>clock;
// Storing a blast doesn't extend the bonuses, and spending it doesn't cut them short.
const heatBonus=p=>frenzy(p)?100:p.blast?0:p.heat;
const executable=q=>!human(q)&&!q.dead&&q.immune<=0&&q.stagger>clock;
function gainHeat(n,p=me){
 if(!human(p)||p.dead||p.blast)return;
 p.heat=min(100,p.heat+n);
 if(p.heat===100){
  p.frenzyUntil=clock+6;p.blast=true;
  if(solo(p))sound('power')
 }
}
function clickHook(){
 if(!me||me.dead)return;
 if(clickUntil>clock&&me.hook){hook(false);return}
 if(me.hookReady>clock)return;
 hook(true);
 if(me.hook||me.hookReady>clock)clickUntil=clock+1.6;
 else hook(false)
}
function hook(down){
 clickUntil=0;hookAim=null;
 hookHeld=down&&!!me&&!me.dead&&!me.pound&&!arenaWaiting();
 if(!hookHeld){if(me)me.hook=null;return}
 if(!room||canGrapple){
  if(room&&me.hookReady<=clock&&!me.hook){
   hookAim=[me.angle,canAimSteep?look:clamp(look,-.52,.4)];
   me.pendingHook=clock+.55
  }
  if(grapple(me,look))learnedMoves.add('grapple')
 }
}
// Check body clearance along the pull as well as sight to the aim point.
// In particular, a visible edge beyond a low ceiling may be unreachable.
function clearPull(p,x,y,top){
 const distance=hypot(x-p.x,y-p.y),height=max(top,p.z)+.14;
 const steps=Math.ceil(distance/.2);
 for(let i=1;i<=steps;i++){
  const u=p.x+(x-p.x)*i/steps,v=p.y+(y-p.y)*i/steps;
  if(standingZ(u,v,activeLevel,playerRadius,height)>height||headroom(u,v,height)<height)return false
 }
 return true
}
// The cable hits the first visible face. The landing point, if there is
// one, is a separate position just inside the rim.
function hookSurface(p,pitch){
 const tow=!room||p!==me||canTow,range=tow?20:14;
 const dx=cos(p.angle),dy=sin(p.angle),eye=p.z+.55,limit=range/hypot(1,pitch);
 let i=floor(p.x*2),j=floor(p.y*2),d=0;
 const sx=dx<0?-1:1,sy=dy<0?-1:1;
 const tx=.5/abs(dx),ty=.5/abs(dy);
 let rx=dx?((i+(dx>0))*.5-p.x)/dx:Infinity;
 let ry=dy?((j+(dy>0))*.5-p.y)/dy:Infinity;
 while(d<limit&&i>=0&&i<D&&j>=0&&j<D){
  const end=min(rx,ry,limit),k=i+j*D,z=eye+d*pitch;
  const hit=end>d&&blockedInterval(k,z,eye+end*pitch);
  if(hit||pitch>0&&end>d){
   const x=(i+.5)/2,y=(j+.5)/2,top=surfaceZ(x,y);
   const span=activeLevel.spans[k];
   const below=span&&z<span.bottom;
   const rim=z>top&&top>eye&&z-top<=min(.4,d*.055);
   if(hit||rim){
    const height=below?(pitch>0?span.bottom:span.low):top;
    const at=rim||!pitch||(!below&&z<=top)?d:clamp((height-eye)/pitch,d,end);
    const pin={x:p.x+dx*at,y:p.y+dy*at,z:rim?top:eye+at*pitch};
    if(at<.35&&pitch<0&&height<=p.z+.01)return;
    if(!below&&(top>eye||hypot(x-p.x,y-p.y)>=.45)&&hypot(x-p.x,y-p.y,top-eye)<=range&&
       top<=headroom(p.x,p.y,p.z)&&clearPull(p,x,y,top)){
     // A raised face or an exposed rim seen from above, never flat ground.
     const ledge=top>p.z+.18||pin.z<top-.01||
      min(surfaceZ(x-.5,y),surfaceZ(x+.5,y),surfaceZ(x,y-.5),surfaceZ(x,y+.5))<top-.18;
     return {fixed:true,x,y,z:top,pin,ledge}
    }
    if(hit){
     if(!tow)return;
     return {fixed:true,tow:true,...pin}
    }
   }
  }
  d=end;
  if(rx<=end){i+=sx;rx+=tx}
  if(ry<=end){j+=sy;ry+=ty}
 }
}
function hookTarget(p,pitch){
 if(p.dead||p.finish||p.pound||p.hook||p.hookReady>clock)return;
 let best,range=14;
 for(const q of players){
  const d=dist(q,p);
  if(q!==p&&!q.dead&&!cloaked(q)&&d>1&&d<range&&
     abs(wrap(atan2(q.y-p.y,q.x-p.x)-p.angle))<.2&&abs(q.z-p.z-pitch*d)<1.4&&sight(p,q)){
   best=q;range=d
  }
 }
 return best||((!room||p!==me||canAnchor)&&hookSurface(p,pitch))
}
const hookDelay=2.5,castSpeed=1.5;
function grapple(p,pitch){
 const q=hookTarget(p,pitch);
 if(!q)return;
 p.fixedHook=!!q.fixed;
 p.grappleExit=null;
 p.hookReady=clock+hookDelay;
 const range=hypot(dist(p,q),q.z-p.z);
 const cast=(.22+min(1,range/20)*.08)/castSpeed,reel=.43+min(1,range/20)*.48;
 p.cable={age:0,cast,reel};
 p.hook=q;p.hookEnd=clock+cast+reel+.18;
 if(p===me)sound('jump',.65);
 return q
}
function pull(p,dt){
 const q=p.hook,c=p.cable;
 if(!c){p.hook=null;return}
 if(!q.fixed&&(q.dead||cloaked(q)||!sight(p,q))){
  // A target can die during the throw. Keep any momentum already earned.
  p.hook=p.cable=null;
  return
 }
 c.age+=dt;
 if(c.age<c.cast)return;
 if(c.age>c.cast+c.reel+.18){p.hook=null;return}
 p.air=p.boost=true;p.lift=0;
 const d=dist(q,p),rise=q.z-p.z-(q.tow ? .42 : 0);
 if(!q.fixed&&d<1.1){p.hook=null;return}
 if(q.tow&&(d<.32&&abs(rise)<.45||c.age>c.cast+c.reel)){
  p.hook=null;return
 }
 // Finish inside the target cell. Normal collision and gravity handle
 // the approach, including solid walls and the underside of bridges.
 if(q.fixed&&!q.tow&&d<.1&&rise<=.001&&rise>-.2){
  p.x=q.x;p.y=q.y;p.z=q.z;
  const scale=exitLimit/max(exitLimit,hypot(p.vx,p.vy));
  p.vx*=scale;p.vy*=scale;p.vz=0;p.hook=null;
  p.grappleExit={vx:p.vx,vy:p.vy,until:clock+grappleWindow,queued:c.jump};
  // Gravity resolves contact and any buffered jump before the next step.
  return true
 }
 const left=max(.055,c.cast+c.reel-c.age);
 // Clear the rim with both feet before moving across the final half tile.
 const climb=q.fixed&&!q.tow&&rise>-.04;
 const approach=q.fixed&&!q.tow?max(dt,c.cast+c.reel-c.age):left;
 let speed=min(27,d/approach,climb?16*max(0,d-.72)/(rise+.12):Infinity);
 // Rise outside overhangs instead of sliding under a suspended floor.
 if(climb&&speed&&headroom(p.x+(q.x-p.x)*speed*dt/d,p.y+(q.y-p.y)*speed*dt/d,p.z)<q.z)speed=0;
 p.vx=(q.x-p.x)*speed/max(.001,d);p.vy=(q.y-p.y)*speed/max(.001,d);
 const lift=q.tow?0:q.fixed ? .14 : .35;
 const ascent=rise>0?max(.055,left*(q.fixed ? .48 : .72)):left;
 p.vz=clamp((rise+lift)/ascent,-15,16)+15*dt
}
function kickWall(p){
 if(p.wallUsed)return;
 for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
  if(standingZ(p.x+x*.26,p.y+y*.26,activeLevel,playerRadius,p.z)>p.z+.28)return [x,y]
 }
}
function wallKick(p){
 const wall=kickWall(p);
 if(!wall)return false;
 p.wallUsed=true;p.vx=-wall[0]*9;p.vy=-wall[1]*9;p.vz=14;
 p.boost=true;p.lift=0;p.hook=null;
 if(p===me){learnedMoves.add('wall');sound('jump')}
 return true
}
function perfectDodge(q,p){
 q.exposed=clock+1.25;p.speedUntil=clock+1;
 if(solo(p)){alertFight('PERFECT DODGE');sound('pick')}
}
function quickFang(){
 if(!me||me.dead||me.finish||me.pound||winner||arenaWaiting())return;
 if(room){
  if(canSlash)fangPressed=true;
  else notify([[{key:'0'}],'EQUIP '+weaponNames[fang]]);
  return
 }
 quickStrike(me)
}
const gloryRange=7,glorySpeed=28,gloryReach=.86,gloryImpact=.38,gloryDuration=.62;
const grabbed=q=>players.some(other=>other.finish?.target===q);
// Prefer the stunned monster closest to the crosshair. Only E can start a
// lunge, and only the simulation decides which target it can reach.
function finishTarget(p){
 let best,score=Infinity;
 for(const q of players){
  if(!executable(q)||abs(q.z-p.z)>.65)continue;
  const d=dist(p,q),angle=abs(wrap(atan2(q.y-p.y,q.x-p.x)-p.angle));
  if(d>gloryRange||angle>Math.PI/4||angle+d*.08>=score||!sight(p,q))continue;
  if(d>weaponRange[fang]&&!clearPull(p,q.x,q.y,q.z))continue;
  if(grabbed(q))continue;
  best=q;score=angle+d*.08
 }
 return best
}
// Append only. The arena sends these indices, never audio or arbitrary names.
// Stagger and death already have persistent, unambiguous snapshot transitions.
const monsterEvents=['alert','chase','wounded','recover','wind','release','impact','armor','crash','pain','rupture'];
function monsterSound(p,listener,event,source=p){
 const close=listener.finish?.target===p;
 const level=event==='death'?1:event==='chase'||event==='wounded'?.52:
  event==='alert'?1.02:event==='wind'?.97:event==='release'&&!melee(p)?.54:.79;
 sound('enemy/'+botRoles[p.id].key+'/'+event,level,close?null:source,listener)
}
function monsterCue(p,event,source=p){
 if(!room)return monsterSound(p,me,event,source);
 (p.voiceEvents??=[])[monsterEvents.indexOf(event)]={at:quant(clock),source:source.slot}
}
// Audio never consumes the random sequence that drives movement, aim or loot.
function voiceRoll(p){
 p.voiceSeed=(Math.imul(p.voiceSeed,1664525)+1013904223)>>>0;
 return p.voiceSeed/4294967296
}
function monsterBreath(p){
 if(p.dead||p.stagger>clock||p.grounded>clock)return;
 const t=p.target,tracking=t&&!t.dead&&human(t)&&!cloaked(t)&&t.immune<=0;
 if(p.recoverAt&&clock>=p.recoverAt){
  p.recoverAt=0;p.nextCall=clock+2;
  monsterCue(p,'recover')
 }
 if(!tracking)p.heardTarget=null;
 else if(p.heardTarget!==t&&dist(p,t)<=11&&sight(p,t)){
  p.heardTarget=t;
  if(clock>=p.nextAlert){
   p.nextAlert=clock+2.6;p.nextCall=clock+2+voiceRoll(p)*2;
   if(!p.strike&&!p.aimLock&&!p.charging)monsterCue(p,'alert')
  }
 }
 if(clock<p.nextCall||p.strike||p.aimLock||p.charging||p.torch||p.burst>-.32||p.hurt>-.4)return;
 const wounded=p.hp<=p.spawnHealth*.4;
 if(!wounded&&!p.heardTarget)return;
 p.nextCall=clock+3.1+voiceRoll(p)*3.4;
 monsterCue(p,wounded?'wounded':'chase')
}
// Alternate the cuts only after a confirmed kill, even across monster types.
let lastFinishMove;
function prepareFinish(p,previous){
 const f=p.finish,{target,start}=f;
 if(previous?.start===start&&previous.target.slot===target.slot){
  f.move=previous.move;f.angle=previous.angle;
  return
 }
 f.move=lastFinishMove==='slice'?'cleave':'slice';
 // Bias the swing toward the approach. Vary even head-on strikes without
 // using the match RNG, and hold the cut plane through network corrections.
 const offset=wrap(atan2(target.y-p.y,target.x-p.x)-p.angle);
 const tilt=.32*sin(start*7.31+target.slot*2.4)+.55*offset;
 f.angle=f.move==='slice'?clamp(tilt,-.6,.6):clamp(-1+.48*tilt,-1.34,-.68)
}
function finishImpact({target:q,move}){
 sound('crush',1,null,me,move==='cleave'?1.18:q.id===bastionId?.72:.92);
 if(move==='slice'){
  sound('slash',1.35,null,me,1.42);
  sound('fracture',.78,null,me,1.08)
 }else{
  sound('slash',1.1,null,me,1.18);
  sound('thump',1.25,null,me,.94);
  sound('fracture',.58,null,me,.78)
 }
}
function advanceFinish(p,dt){
 const f=p.finish,q=f.target,age=clock-f.start;
 if(f.landed){
  if(age>=gloryDuration)p.finish=null;
  return
 }
 const d=dist(p,q);
 if(!players.includes(q)||!executable(q)||!sight(p,q)||abs(q.z-p.z)>.65||d>gloryRange){
  p.finish=null;return
 }
 // Sweep the normal player collider in short steps, including on slow frames.
 const step=min(glorySpeed*dt,max(0,d-gloryReach)),n=Math.ceil(step/.12);
 if(n){
  const dx=(q.x-p.x)*step/(n*d),dy=(q.y-p.y)*step/(n*d);
  for(let i=0;i<n;i++)move(p,dx,dy)
 }
 if(age>=.21&&(dist(p,q)>weaponRange[fang]||!sight(p,q)||abs(q.z-p.z)>.65)){
  p.finish=null;return
 }
 if(age<gloryImpact)return;
 // Only a confirmed grab can execute. A normal blade or blast never takes
 // this path, even if it happens to kill a staggered secondary target.
 damage(q,p,q.hp+q.armor,false,{gun:fang,quickGun:f.gun,execution:true,air:p.air});
 if(!q.dead||!q.executed){p.finish=null;return}
 f.landed=true;
 p.ready[fang]=f.start+gloryDuration;
 if(solo(p)){lastFinishMove=f.move;finishImpact(f)}
}
function quickStrike(p){
 if(p.dead||p.finish||p.pound||p.ready[fang]>clock)return;
 const target=finishTarget(p);
 if(target){
  resetTrigger(p);
  p.finish={target,start:clock,gun:p.gun,landed:false};
  // Keep the accepted last frame of a stun through the impact tick.
  target.stagger=max(target.stagger,clock+gloryImpact+.1);
  p.hook=p.cable=p.grappleExit=p.shove=null;
  p.vx=p.vy=0;p.slam=false;p.immune=0;
  if(p.dash)p.dash.t=0;
  if(solo(p)){
   prepareFinish(p);
   sound('jump',.8,null,me,1.35)
  }
  return
 }
 const gun=p.gun,cool=p.cool;
 resetTrigger(p);p.gun=fang;p.cool=0;if(p===me)swap=0;
 shoot(p,p.angle,0,{quickGun:gun});
 if(gun!==fang){
  p.gun=gun;p.lastGun=fang;p.cool=max(cool,.18)
 }
}
function counterHit(q,gun,shot){
 if(q.id===veilId&&gun===1&&q.charging>clock){
  q.intent=q.aimLock=q.laser=q.torch=null;
  q.charging=q.threat=0;q.cool=1.3;q.exposed=clock+.8;alertFight('SHOT CANCELLED');sound('pick')
 }
 if(gun===2||gun===4||gun===fang)return;
 // Resolve a component against the original beam, even after switching.
 const d=dist(shot,q);
 const z=shot===me?me.z+look*d-q.z:shot.z-.54+shot.slope*d-q.z;
 if(crowned(q)&&!q.broken&&z>.22&&z<=.55){
  q.broken=true;q.intent=q.aimLock=q.strike=null;q.ammo[2]=0;q.salvo=0;q.armor=0;
  alertFight('CROWN SHATTERED');sound('shatter',.46,q);spray(q.x,q.y,q.z+.93,gold,15,3)
 }
 if(q.id===bastionId&&z<-.17&&z>=-.56&&!(q.grounded>clock)){
  q.grounded=clock+2.4;q.intent=q.aimLock=q.strike=null;q.vz=q.threat=0;q.exposed=q.grounded;
  alertFight('ENGINES DOWN');sound('explode',.45,q);spray(q.x,q.y,q.z+.2,'#5eefff',15,3)
 }
}
function rewardKill(p,q,gun,aerial,execution){
 let color,upgrade;
 if(mobile(p)&&gun>=0&&gun!==fang){
  const hp=p.hp;
  p.hp=min(p.spawnHealth,hp+(aerial?9:5));
  const hookBack=aerial&&!p.fixedHook&&p.hookReady>clock;
  if(hookBack)p.hookReady=0;
  // Feed pistol kills straight back into the magazine, even on the last round.
  if((gun===1||gun===5)&&!boosted(p)){
   const rounds=loaded(p,gun);
   replenish(p,gun,1);
   p.mag[gun]=min(rounds+1,arsenal[gun].magazine,supply(p,gun));
   if(!rounds){
    p.cool=cooldown[gun]*(frenzy(p)?.68:1);
    p.ready[gun]=clock+p.cool
   }
  }
  if(solo(p)&&p.hp>hp)notify('+'+(p.hp-hp)+' HP')
 }
 // A starter-pistol finisher earns a first upgrade. Finding a gun on the
 // map still gets it sooner, and the same kill cannot stockpile refills.
 if(!human(q)&&gun===1&&p.owned===(1<<1)&&(q.id===ravagerId||q.id===veilId)){
  upgrade=takeWeapon(p,q.id===ravagerId&&lastUnlocked>=cacheIndex[slots[3]]?slots[3]:slots[2]);
  if(upgrade&&solo(p)){notify(upgrade);sound('power')}
 }
 if(gun===fang){
  const k=[1,0,5,4,3,2].filter(k=>needsAmmo(p,k))
   .sort((a,b)=>p.ammo[a]/capacities[a]-p.ammo[b]/capacities[b])[0];
  const ammo=k==null?'':replenish(p,k,Math.ceil(refills[k]/2));
  if(execution){
   if(solo(p))learnedMoves.add('execute');
   gainHeat(25,p);
   p.hp=min(p.spawnHealth,p.hp+25);
   p.cut=clock+(gloryDuration-gloryImpact);color='#ff5832'
  }else color='#ffd46d';
  if(solo(p))notify([execution?'GLORY KILL':weaponNames[fang],ammo].filter(Boolean).join(' / '))
 }else if(gun===0&&dist(p,q)<2.6){
  p.armor=min(armorCap,p.armor+15);color='#55eaff';if(solo(p))notify(weaponNames[0]+' / ARMOR')
 }
 if(color&&solo(p))for(let i=0;i<10;i++){
  particles.push({x:q.x+rand()-.5,y:q.y+rand()-.5,z:q.z+.25+rand(),c:color,t:.35,size:.055,reward:true})
 }
 if(solo(p)&&opts.shake&&(gun===2||gun===3||gun===0))p.freeze=.04;
 return upgrade
}
// Put a pair ahead of each player and spread reserves across side routes.
// Only the opening can use plain floor tiles. Later portals need networked start indices.
function spawnSwarm(){
 const bots=players.filter(p=>!human(p));
 if(!bots.length)return;
 const pilots=players.filter(human),placed=[];
 // Leave the numbered starts clear for humans joining before the first tick.
 const spots=locations.filter(q=>!travel[floor(q.x)+floor(q.y)*N]);
 for(const [i,p] of bots.entries()){
  if(!pilots.length){spawn(p,openingStart(p.slot));continue}
  const pilot=pilots[i%pilots.length];
  const c=cos(pilot.angle),s=sin(pilot.angle);
  // Keep the easy solo target just right of the crosshair.
  if(!room&&!i){
   const x=pilot.x+3*c-.95*s,y=pilot.y+3*s+.95*c;
   if(free(x,y)&&sight(pilot,{x,y})){spawn(p,{x,y});placed.push(p);continue}
  }
  const wave=floor(i/pilots.length),reserve=wave>=2;
  const depth=5+wave*1.25;
  const angle=pilot.angle+(reserve?(wave%2?1:-1)*(1+wave*.22):0);
  const goal={x:pilot.x+cos(angle)*depth,y:pilot.y+sin(angle)*depth};
  const approach=walkCosts(pilot,true);
  let best=Infinity,pos;
  for(const q of spots){
   // A monster right below a bridge can be half a map away on foot.
   const detour=max(0,approach[navIndex(q)]-depth-3);
   const offAxis=(q.x-pilot.x)*c+(q.y-pilot.y)*s<dist(q,pilot)*cos(Math.PI/7);
   const exposed=reserve&&pilots.some(t=>dist(q,t)<=12&&sight(t,q));
   const d=dist(q,goal)+detour*1.5+(reserve?(exposed?18:0):(offAxis?18:0)+(sight(pilot,q)?0:9));
   if(d>=best||pilots.some(t=>dist(q,t)<5)||placed.some(t=>dist(q,t)<1.5))continue;
   best=d;pos=q
  }
  spawn(p,pos);placed.push(p)
 }
}
function startMatch(id=0){
 preparePlayer(id);
 recap?.start('solo'+opts.skill,id);
 for(let slot=1;slot<=7;slot++)players.push({name:'BOT',slot,kills:0,deaths:0});
 rollRoster();
 spawnSwarm();
 resetLoot();play();sound('begin');
 warmRecap(id)
}
// Ask for artwork only after accepting the arena. Never wait for it to play.
function warmRecap(id){
 if(!recapArt)return;
 for(const stage of [layouts[id],layouts[nextMap(id)]])recapArt(stage.sheet).catch(()=>{})
}
let recapArt,recapTime=0;
function advanceRecap(elapsed,level){
 if(mode!=='menu'||page!=='end'||document.hidden)return;
 recapTime=max(0,recapTime-elapsed);
 if(!recapTime&&level.cells)startMatch(level.id)
}
function cancelTrigger(){
 if(me){resetTrigger(me);if(room)cancelFire=true}
 held=false
}
function release(){hook(false);keys={};mouse=dashPressed=fangPressed=false;cancelTrigger()}
function capture(){try{screenEl.requestPointerLock()?.catch(()=>{})}catch{}}
function play(lock=true){
 release();mode='play';
 if(!arenaHost&&records)records.hidden=true;
 screenEl.style.cursor=lock?'none':'default';
 if(lock&&!document.pointerLockElement)capture();
 screenEl.setAttribute('aria-label','In match. Escape pauses. Hold Tab for scores.')
}
function menu(p='home'){
 mode='menu';page=p;sel=0;release();
 if(!arenaHost&&records)layoutRecords();
 // Keep mouse capture across automatic transitions. A timer cannot request it again.
 if(p==='end'){
  recapTime=breakSeconds;
  screenEl.setAttribute('aria-label',recap?.result?.description??'Round over');
  return
 }
 screenEl.style.cursor='default';if(document.pointerLockElement)document.exitPointerLock();
 const label=p==='unavailable'?unavailableReason:p;
 screenEl.setAttribute('aria-label','Riftburn '+label+'. Arrow keys select. Enter confirms.')
}
function pause(){if(mode==='play')menu('pause')}
// Use the rendered wall tops for shots across the arena during a high jump.
function blocksShot(x,y,z){
 const span=activeLevel.spans[indexAt(x,y)];
 return span?z<=span.low||z>=span.bottom&&z<=span.top:z<=surfaceZ(x,y)
}
function blockedInterval(i,a,b){
 const span=activeLevel.spans[i];
 if(span)return min(a,b)<=span.low||min(a,b)<=span.top&&max(a,b)>=span.bottom;
 const x=i%D/2,y=floor(i/D)/2;
 return min(a,b)<=(wall(x,y)?surfaceZ(x,y):terrain[i])
}
function sight(a,b,offset=.54){
 // Traverse in a canonical direction. A ray through a grid vertex enters
 // the diagonal cell directly, touching neither side for a positive distance.
 if(a.x>b.x||a.x===b.x&&a.y>b.y){const swap=a;a=b;b=swap}
 let x=floor(a.x*2),y=floor(a.y*2),X=floor(b.x*2),Y=floor(b.y*2),dx=b.x-a.x,dy=b.y-a.y,sx=dx<0?-1:1,sy=dy<0?-1:1;
 let tx=abs(.5/(dx||1e-10)),ty=abs(.5/(dy||1e-10)),rx=(dx<0?a.x*2-x:x+1-a.x*2)*tx,ry=(dy<0?a.y*2-y:y+1-a.y*2)*ty;
 let za=(a.z??ground(a.x,a.y))+offset,zb=(b.z??ground(b.x,b.y))+offset;
 // Even a vertical shot can cross a slab without leaving its starting cell.
 if(blockedInterval(x+y*D,za,za+(zb-za)*min(1,rx,ry)))return false;
 while(x!==X||y!==Y){
  let entry=min(rx,ry);
  if(x!==X&&y!==Y&&abs(rx-ry)<1e-10){x+=sx;y+=sy;rx+=tx;ry+=ty}
  else if(y===Y||x!==X&&rx<ry){x+=sx;rx+=tx}else{y+=sy;ry+=ty}
  if(blockedInterval(x+y*D,za+(zb-za)*entry,za+(zb-za)*min(1,rx,ry)))return false
 }
 return true
}
function free(x,y,r=playerRadius,tiles=map){return !(wall(x-r,y-r,tiles)||wall(x+r,y-r,tiles)||wall(x-r,y+r,tiles)||wall(x+r,y+r,tiles))}
// Sweep the same square footprint used by free(). The bounding box tests
// both grid axes. The perpendicular separates near misses at tile corners.
function wallPath(p,x,y,feet=-Infinity){
 const dx=x-p.x,dy=y-p.y,r=playerRadius;
 const extent=(.5+r)*(abs(dx)+abs(dy));
 for(let j=floor(min(p.y,y)-r);j<=floor(max(p.y,y)+r);j++){
  for(let i=floor(min(p.x,x)-r);i<=floor(max(p.x,x)+r);i++){
   if(!wall(i,j)||abs((i+.5-p.x)*dy-(j+.5-p.y)*dx)>extent)continue;
   if(feet===-Infinity||surfaceZ(i+.5,j+.5)>feet)return false
  }
 }
 return true
}
function ramClear(p,x,y){
 return wallPath(p,x,y)&&standingZ(x,y,activeLevel,playerRadius,p.z+.181)<=p.z+.181&&headroom(x,y,p.z)>=p.z
}
function move(p,dx,dy,guardEdge=false){
 if(!p.finish&&chilled(p)){dx*=frostSpeed;dy*=frostSpeed}
 const ceiling=p.z+(p.air?.001:.181);
 function fits(x,y){
  const floorZ=standingZ(x,y,activeLevel,playerRadius,ceiling);
  if(guardEdge&&floorZ<p.z-.18)return false;
  const roof=headroom(x,y,ceiling);
  // During the throw, don't sprint underneath the bridge we need to clear.
  if(p.hook?.fixed&&!p.hook.tow&&roof<p.hook.z&&headroom(p.x,p.y,p.z)>=p.hook.z)return false;
  return floorZ<=ceiling&&max(p.z,floorZ)<=roof+.0001
 }
 const pilot=human(p);
 if(pilot&&!aiPilot(p)){
  const x=clamp(p.x+dx,.24,N-.24),y=clamp(p.y+dy,.24,N-.24);
  if(fits(x,p.y))p.x=x;
  if(fits(p.x,y))p.y=y;
  return
 }
 // Only monsters and AI pilots yield to nearby fighters.
 for(const q of players)if(p.slot!==q.slot&&!q.dead&&abs(p.z-q.z)<.87){
  const d=dist(q,p);
  if(d>0&&d<.62){
   const f=(.62-d)*.13/d;
   dx+=(p.x-q.x)*f;dy+=(p.y-q.y)*f
  }
 }
 // Keep the walkable half-tile surfaces in the path even on a long tick.
 // Slide on one axis when taking both would cut across masonry.
 const steps=Math.ceil(max(abs(dx),abs(dy))/.24),feet=pilot?ceiling:-Infinity;
 for(let i=0;i<steps;i++){
  const x=clamp(p.x+dx/steps,.24,N-.24),y=clamp(p.y+dy/steps,.24,N-.24);
  const nextX=dx&&(pilot||free(x,p.y))&&fits(x,p.y)?x:p.x;
  if(dy&&(pilot||free(nextX,y))&&fits(nextX,y)&&(nextX===p.x||wallPath(p,nextX,y,feet)))p.y=y;
  p.x=nextX
 }
}
// A drop is a one-way edge. Bake directed neighbors once per map and reuse
// the two search buffers for each bot instead of sampling every tread again.
function navigation(){
 const extra=i=>activeLevel.spans[indexAt(i%N,floor(i/N))];
 return Array.from({length:layerSize*(activeLevel.spans.length?2:1)},(_,i)=>{
  const at=i%layerSize,links=[];
  if(wall(at%N,floor(at/N))||i!==at&&!extra(at))return links;
  for(const j of [at+1,at-1,at+N,at-N]){
   if(wall(j%N,floor(j/N)))continue;
   if(canWalk(i,j))links.push(j);
   if(extra(j)&&canWalk(i,j+layerSize))links.push(j+layerSize)
  }
  return links
 })
}
const queue=new Int16Array(2*layerSize),prevTile=new Int16Array(2*layerSize);
// Only local walking distances matter for placement. Search backwards for
// approaching enemies because a drop is not a climb in the other direction.
function walkCosts(point,incoming=false){
 const start=navIndex(point),links=activeLevel.links??=navigation();
 const cache=activeLevel.costs??=new Map(),key=incoming?~start:start;
 if(cache.has(key))return cache.get(key);
 if(incoming&&!activeLevel.reverse){
  const reverse=links.map(()=>[]);
  for(let i=0;i<links.length;i++)for(const j of links[i])reverse[j].push(i);
  activeLevel.reverse=reverse
 }
 const graph=incoming?activeLevel.reverse:links;
 const limit=incoming?36:16;
 const cost=new Uint8Array(graph.length).fill(limit);
 cost[start]=0;queue[0]=start;
 for(let k=0,end=1;k<end;k++){
  const i=queue[k],next=cost[i]+1;
  if(next>=limit)break;
  for(const j of graph[i])if(cost[j]===limit){cost[j]=next;queue[end++]=j}
 }
 cache.set(key,cost);
 return cost
}
// A legal drop can double as a jump in reverse if the takeoff has clearance.
// Keep walking costs, supplies and pilot routes independent of monster agility.
function climbingLinks(walk,tier){
 const links=walk.slice();
 for(let i=0;i<walk.length;i++)for(const j of walk[i]){
  if(walk[j].includes(i))continue;
  const top=navPoint(i),base=navPoint(j),rise=top.z-base.z;
  if(rise>.181&&rise<=tier*.72+.001&&headroom(base.x,base.y,base.z)>top.z+.25)
   links[j]=links[j].concat(i)
 }
 return links
}
function route(a,b,tier=0){
 const s=navIndex(a),t=navIndex(b);
 const walk=activeLevel.links??=navigation();
 const links=tier?((activeLevel.climbs??=[])[tier]??=climbingLinks(walk,tier)):walk;
 prevTile.fill(-1);prevTile[s]=s;queue[0]=s;
 for(let k=0,end=1;k<end&&prevTile[t]===-1;k++){
  const i=queue[k];
  for(const j of links[i])if(prevTile[j]===-1){prevTile[j]=i;queue[end++]=j}
 }
 const path=[];
 if(prevTile[t]!==-1)for(let i=t;i!==s;i=prevTile[i]){
  const point=navPoint(i);
  if(tier&&!walk[prevTile[i]].includes(i))point.leap=true;
  path.push(point)
 }
 return path.reverse()
}
const pinned=p=>human(p)&&clock-p.anchor?.time>1.6;
const mobile=p=>p.movingUntil>clock&&!pinned(p);
// Only a landing sets the perch height. A jump in place neither raises
// the threat nor clears it. Strafing near the same spot buys some time.
function trackPost(p,dt){
 const b=p.post;
 if(!b||dist(p,b)>2.5||!p.air&&abs(p.z-b.z)>1){
  p.post=p.air?null:{x:p.x,y:p.y,z:p.z,time:0};return
 }
 b.time+=dt*(mobile(p)?.5:1)
}
// Ground, first deck and high roofs get 3.6, 2.8 and 2 seconds respectively.
const campDelay=z=>3.6-1.6*clamp(z/2.88);
const camping=p=>!!p.post&&p.post.time>=campDelay(p.post.z)&&!p.dead&&p.immune<=0&&!cloaked(p);
function perchedPilot(){
 // Give the pilot another second to respond to the warning. Prefer
 // whichever perch is furthest past its own threshold.
 let target,overdue=0;
 for(const p of players){
  if(!human(p)||aiPilot(p)||p.paused||!camping(p)||p.post.z<=1.08)continue;
  const held=p.post.time-campDelay(p.post.z);
  if(held>=1&&held>overdue){target=p;overdue=held}
 }
 return target
}
function canCallGunship(){
 return !room?.privateMatch&&clock>=nextGunship&&
  !players.some(q=>!human(q)&&incomingType(q)===bastionId)
}
function callGunship(){
 nextAirCheck=clock+.4;
 if(!canCallGunship())return;
 const pilot=perchedPilot();
 if(!pilot)return;
 // Prefer a natural respawn. If nobody is dying, an untouched swarm
 // creature outside everyone's view can yield its seat without a frag.
 let seat;
 for(const q of players){
  if(human(q)||q.slot>=(room?arenaMinimum:5))continue;
  if(q.dead&&!q.rift)return;
  if(q.dead||q.id!==impId||q.hp!==q.spawnHealth||q.immune>0||q.stagger>clock)continue;
  if(players.some(p=>human(p)&&!p.dead&&(p.hook===q||dist(p,q)<3||
    cos(p.angle)*(q.x-p.x)+sin(p.angle)*(q.y-p.y)>0&&sight(p,q))))continue;
  if(!seat||dist(q,pilot)>dist(seat,pilot))seat=q
 }
 if(!seat)return;
 recallMonster(seat,bastionId)
}
function recallMonster(seat,id,point){
 seat.dead=riftTime;seat.hp=0;seat.target=null;seat.threat=0;
 warnOfSpawn(seat,id,point)
}
const underPressure=p=>camping(p)||pinned(p)&&p.immune<=0&&players.some(q=>!q.dead&&q.target===p);
function follow(p,dt,speed){
 while(p.path.length&&dist(p.path[0],p)<.17)p.path.shift();
 const q=p.path[0];
 if(!q)return false;
 p.angle=atan2(q.y-p.y,q.x-p.x);
 const rise=q.z-p.z;
 if(q.leap&&!p.air&&rise>.181&&rise<=botRoles[p.id].tier*.72+.001&&
    dist(p,q)<1.25&&headroom(p.x,p.y,p.z)>q.z+.25){
  p.air=true;p.landing=q;p.vz=Math.sqrt(30*(rise+.24))+.24;
  p.windup=p.charging=0
 }else{
  const x=p.x,y=p.y;
  move(p,dt*speed*cos(p.angle),dt*speed*sin(p.angle));
  if(hypot(p.x-x,p.y-y)<dt*.1)p.roam=0
 }
 p.anim+=dt*6;
 return true
}
function pursueUp(p,t,dt,speed){
 if(t.z-p.z<.56||surfaceZ(t.x,t.y,activeLevel,t.z)-p.z<.56||!free(t.x,t.y))return false;
 if(clock>=p.repath){
  p.repath=clock+.7;
  p.path=route(p,t,botRoles[p.id].tier)
 }
 return follow(p,dt,speed)
}
const challenge=[
 {reaction:.4,spread:.64,pause:.14,damage:.62,cap:52},
 {reaction:.24,spread:.4,pause:.07,damage:.74,cap:72},
 {reaction:.07,spread:.2,pause:.015,damage:.96,cap:98}
];
// Approach and cooldown cues lead into the committed attack pose.
function warnAttack(p,seconds){
 const reaction=p.id===impId?0:p.react;
 p.threat=clamp(1-max(seconds,p.cool,reaction,1.3-clock)/.3)
}
// The floor warning and the hit test share the same width. Tusk's reach
// depends on its movement speed and the first obstacle in its path.
const chargeTrack={half:.6,ramSpeed:8,reach:{penitent:1.1,striker:1.38,tine:3}};
// Ages are relative to impact. Facing locks as soon as the windup begins.
const attacks={
 penitent:[.39,.2],tusk:[.48,.88],piston:[.54,.26],
 wick:[.22,.19],skitter:[.32,.56],clamp:[.28,.14],
 bellows:[.62,.45],rotary:[.57,.79],
 'high-judge':[.32,.82],whiteout:[.38,.26],foreman:[.38,1.04],
 clink:[.26,.14],striker:[.5,.8],mintmaster:[.45,.24],
 pip:[.26,.16],tine:[.65,.9],'the-widow':[.36,.55],
 tick:[.24,.2],pendulum:[.65,.32],orrery:[0,.46],'the-astronomer':[.18,.52]
};
const hazards={
 piston:{radius:4.6,duration:.92,height:.32,damage:30},
 thurible:{radius:1.28,duration:2.45,height:1,damage:25,delay:.86},
 'high-judge':{radius:.94,duration:.48,height:3.2,damage:30,delay:.65},
 whiteout:{radius:.65,duration:.45,height:1.32,damage:26,delay:.36},
 foreman:{radius:1.46,duration:.33,height:1.65,damage:38,delay:.9},
 tally:{radius:1.04,duration:.23,height:1.24,damage:23,delay:.82},
 mintmaster:{radius:1.18,duration:.32,height:1.56,damage:34,delay:.78},
 vesper:{inner:1,radius:2.2,duration:.16,height:1.04,damage:26,delay:.9},
 'the-widow':{radius:1.2,duration:.25,height:1.45,damage:32,delay:1.35},
 'the-astronomer':{radius:3.5,duration:.65,height:1.45,damage:34,delay:.9}
};
const marksFloor=key=>key==='thurible'||key==='tally'||key==='vesper';
const strikeKinds=Object.keys(attacks),zoneKinds=Object.keys(hazards);
const shotKinds=['manta','high-judge','whiteout','foreman','mintmaster','the-widow','orrery','the-astronomer'];
function beginStrike(p,kind,a){
 if(!Object.hasOwn(attacks,kind))return swipe(p,p.target);
 const [delay,duration]=attacks[kind];
 if(!commitAttack(p,p.target,p.id===impId||p.id===ravagerId?'close':'heavy',delay,duration))return;
 p.angle=a;
 p.strike={kind,age:-delay,distance:dist(p,p.target),base:p.z,slope:(p.target.z-p.z)/max(.1,dist(p,p.target))};
 p.threat=.12;p.windup=0;
 monsterCue(p,'wind');
 if(kind==='rotary')sound('spin',.55,p,me,.84);
 return true
}
function markFloor(p,kind,x,y,z,delay=0){
 zones.push({kind,x,y,z,age:-delay,owner:p,life:p.deaths,sourceId:p.id,gun:1,hit:new Set(),
  fromX:p.x,fromY:p.y,fromZ:p.z+.67})
}
function markTarget(p,t,kind,delay=hazards[kind].delay){
 const z=surfaceZ(t.x,t.y,activeLevel,t.z);
 if(sight(p,{x:t.x,y:t.y,z}))markFloor(p,kind,t.x,t.y,z,delay)
}
// Tally staggers its presses across the lane. The Mintmaster drops both
// together along the direction of fire. Never follow the victim.
function mintMarks(p,t,kind,a){
 const pans=kind==='tally',rule=hazards[kind];
 const dx=pans?-sin(a):cos(a),dy=pans?cos(a):sin(a);
 for(const side of [-1,1]){
  // Pull the mark inward on narrow roofs. Never place it behind cover.
  for(const offset of [.78,.38,0]){
   const x=t.x+dx*side*offset,y=t.y+dy*side*offset;
   const z=surfaceZ(x,y,activeLevel,t.z);
   if(!Number.isFinite(z)||abs(z-surfaceZ(t.x,t.y,activeLevel,t.z))>.56||!sight(p,{x,y,z}))continue;
   markFloor(p,kind,x,y,z,rule.delay+(pans&&side>0?.4:0));
   break
  }
 }
}
function rupture(p,dx,dy){
 let z=surfaceZ(p.x,p.y,activeLevel,p.z);
 const hit=new Set();
 for(let i=1;i<=13;i++){
  const x=p.x+dx*i*.9,y=p.y+dy*i*.9;
  if(x<=0||x>=N||y<=0||y>=N)break;
  const h=surfaceZ(x,y,activeLevel,z+.2);
  if(abs(h-z)>.36||!sight(p,{x,y,z:h},.18))break;
  markFloor(p,'whiteout',x,y,h,.28+i*.078);
  zones.at(-1).hit=hit;z=h
 }
}
function zoneSound(o,listener){
 // The launch marks a fixed point. The release belongs to that point even
 // if the gunship has since moved away or respawned as another creature.
 if(marksFloor(o.kind))sound('enemy/'+o.kind+'/release',.72,o,listener);
 if(o.kind!=='piston')sound(o.kind==='whiteout'?'shatter':o.kind==='high-judge'?'wave':'explode',
  o.kind==='whiteout'?.17:.56,o,listener)
}
// The two outside lanes and the delayed center share one hit set. The
// snapshot already contains the caster's original position and aim point.
function meridianAngle(o){return atan2(o.y-o.fromY,o.x-o.fromX)}
function meridianHit(o,q,before){
 const a=meridianAngle(o),x=q.x-o.x,y=q.y-o.y;
 if(abs(x*cos(a)+y*sin(a))>3||abs(surfaceZ(q.x,q.y,activeLevel,o.z)-o.z)>.18||!sight(o,{x:q.x,y:q.y,z:o.z},.1))return false;
 const side=abs(x*sin(a)-y*cos(a));
 return before<0&&abs(side-1.2)<=.25||before<.55&&o.age>=.55&&side<=.25
}
function advanceZones(dt){
 zones=zones.filter(o=>{
  const rule=hazards[o.kind],before=o.age;
  o.age+=dt;
  if(o.age<0)return true;
  const wave=o.kind==='piston',pool=o.kind==='thurible',radius=rule.radius;
  if(before<0)zoneSound(o,me);
  if(o.kind==='the-astronomer'&&before<.55&&o.age>=.55)zoneSound(o,me);
  if(pool&&floor(o.age/.4)>floor(before/.4))o.hit.clear();
  for(const q of players){
   if(q.dead||q.immune>0||q===o.owner||o.hit.has(q)||!hostile(o.owner,q,o.sourceId))continue;
   const d=dist(q,o),h=q.z-o.z;
   if(d>radius||d<(rule.inner??0)||wave&&(d<before*5-.22||d>o.age*5+.22))continue;
   if(h<-.35||h>rule.height||!sight(o,q,wave?.18:.54))continue;
   if(o.kind==='the-astronomer'&&!meridianHit(o,q,before))continue;
   o.hit.add(q);
   damage(q,o.owner,pool&&o.age>.15?6:rule.damage,false,o)
  }
  return o.age<rule.duration
 })
}
function advanceStrike(p,dt){
 const s=p.strike,{kind}=s,[wind,duration]=attacks[kind],before=s.age;
 s.age+=dt;
 const dx=cos(p.angle),dy=sin(p.angle);
 if(s.age<0){
  if(kind==='bellows'){
   const floorZ=standingZ(p.x,p.y,activeLevel,playerRadius,p.z);
   // Pull up before the dive, then drive the exhaust down toward the floor.
   const goal=max(floorZ+.22,s.base+sin(-Math.PI*s.age/wind)*.86-.12);
   p.z=min(14,headroom(p.x,p.y,p.z),goal)
  }
  p.threat=.12+.88*(1+s.age/wind);return
 }
 if(kind==='orrery'){
  const role=botRoles[p.id];
  while(s.next<3&&s.age>=s.next*.22){
   const angle=p.angle+[0,-1,1][s.next++]*s.spread;
   launchOrb(p,1,angle,s.slope,role.boltSpeed,role.range).shape=kind;
   p.burst=.09;shotSound(p,me)
  }
  if(s.age>=duration)p.strike=null;
  return
 }
 const first=before<0,step=min(dt,s.age,duration-max(0,before)),t=p.target;
 if(first){
  p.immune=0;p.cool=botRoles[p.id].recovery??duration+.65;
  if(kind!=='rotary'){p.burst=.095;shotSound(p,me)}
 }
 if(kind==='bellows'){
  if(first)p.ammo[p.gun]--;
  s.hit??=new Set();
  for(const q of players){
   if(q.dead||q===p||q.immune>0||s.hit.has(q)||!hostile(p,q))continue;
   const d=dist(q,p),h=p.z-q.z;
   if(d>5.8||h<-.18||h>2.3||(q.x-p.x)*dx+(q.y-p.y)*dy<d*.86||!sight(p,q))continue;
   s.hit.add(q);damage(q,p,32);
  }
 }else if(kind==='the-astronomer'){
  if(first&&t&&!t.dead&&!cloaked(t)&&dist(p,t)<=12)markTarget(p,t,kind)
 }else if(kind==='the-widow'){
  // Both seeds open on the same beat, even when a tick crosses the second tell.
  if((first||before<.5&&s.age>=.5)&&t&&!t.dead&&!cloaked(t)&&sight(p,t)&&dist(p,t)<=12)
   markTarget(p,t,kind,hazards[kind].delay-s.age)
 }else if(kind==='mintmaster'){
  if(first&&t&&!t.dead&&!cloaked(t)&&sight(p,t)&&dist(p,t)<=12)mintMarks(p,t,kind,p.angle)
 }else if(kind==='whiteout'){
  if(first)rupture(p,dx,dy)
 }else if(kind==='foreman'||kind==='high-judge'){
  // Each warning is fixed once placed. Moving spoils the next aim only
  // if the caster loses sight of its target.
  const interval=kind==='foreman'?.33:.39;
  if((first||floor(before/interval)!==floor(s.age/interval))&&s.age<duration&&
     t&&!t.dead&&!cloaked(t)&&sight(p,t)&&dist(p,t)<=12)markTarget(p,t,kind)
 }else if(kind==='rotary'){
  if(!t||t.dead||cloaked(t)||!sight(p,t)){p.strike=null;p.cool=.48;return}
  // The rotary burst follows the lane set at spin-up.
  if(first||s.age<duration&&floor(s.age/.09)>floor(before/.09)){
   p.cool=0;shoot(p,p.angle+(rand()-.5)*.064);p.cool=.72
  }
 }else if(p.id===impId){
  if((kind==='skitter'||kind==='pip')&&first){p.air=true;p.vz=kind==='pip'?1.65:4.05}
  if(kind!=='clamp'&&kind!=='clink'&&!s.bit){
   const speed=kind==='tick'?5.5:kind==='wick'||kind==='pip'?5:max(0,s.distance-.48)/duration;
   move(p,dx*step*speed,dy*step*speed)
  }
  if(!s.bit&&(kind!=='clamp'&&kind!=='clink'||first)){
   const q=players.find(q=>q!==p&&!q.dead&&q.immune<=0&&hostile(p,q)&&
    dist(p,q)<=botRoles[p.id].range&&abs(q.z-p.z)<.56&&
    (q.x-p.x)*dx+(q.y-p.y)*dy>=0&&sight(p,q));
   if(q){damage(q,p,botRoles[p.id].damage);s.bit=true}
  }
 }else if(kind==='piston'){
  if(first)markFloor(p,kind,p.x,p.y,surfaceZ(p.x,p.y,activeLevel,p.z))
 }else if(chargeTrack.reach[kind]){
  if(first)for(const q of players){
   const x=q.x-p.x,y=q.y-p.y,along=x*dx+y*dy;
   if(q===p||q.dead||!hostile(p,q)||abs(q.z-p.z)>=.65)continue;
   const side=abs(x*dy-y*dx);
   if(along>=0&&along<=chargeTrack.reach[kind]&&side<=chargeTrack.half&&sight(p,q))damage(q,p,botRoles[p.id].damage)
  }
 }else if(kind==='pendulum'){
  if(first)for(const q of players){
   if(q===p||q.dead||!hostile(p,q)||q.z>p.z+.35||q.z+bodyHeight<p.z+.35)continue;
   const d=dist(p,q);
   if(d<=2.4&&(q.x-p.x)*dx+(q.y-p.y)*dy>=d*.5&&sight(p,q,.35))damage(q,p,30)
  }
 }else if(kind==='tusk'){
  const stride=step*chargeTrack.ramSpeed*(chilled(p)?frostSpeed:1),x=p.x+stride*dx,y=p.y+stride*dy;
  // A committed ram must never slide along the wall or turn to reacquire.
  if(!ramClear(p,x,y)){
   p.stagger=clock+1.05;p.strike=null;p.rush=0;finishRush(p);
   p.recoverAt=p.stagger;monsterCue(p,'crash');
   if(!room)monsterSound(p,me,'stun');
   return
  }
  p.x=x;p.y=y;p.anim+=step*19;
  for(const q of players){
   if(q===p||q.dead||!hostile(p,q)||abs(q.z-p.z)>.66||dist(p,q)>chargeTrack.half||!sight(p,q))continue;
   damage(q,p,botRoles[p.id].damage);
   p.rushLine=p.strike=null;p.cool=.95;return
  }
 }
 if(s.age>=duration){
  if(kind==='tick'&&!s.bit)p.cool=.45;
  if(kind==='tusk')finishRush(p);
  p.strike=null
 }
}
function swipe(p,t){
 const role=botRoles[p.id];
 if(p.cool>0||clock<=1.3||t.immune>0||dist(p,t)>role.range||abs(t.z-p.z)>=.56||!sight(p,t))return;
 p.cool=role.recovery;p.burst=.095;p.immune=p.threat=0;
 shotSound(p,me);damage(t,p,role.damage)
}
// Compare distance and tactics among players or among rivals, never across groups.
function chooseTarget(p,priority,visible){
 let best,cost=Infinity,foundPlayer=false;
 for(const q of players){
  if(q===p||q.dead||cloaked(q)||!hostile(p,q)||visible&&q.immune>0)continue;
  const player=human(q);
  if(foundPlayer&&!player)continue;
  // Focus nearby campers before pursuing a moving rival. Visibility,
  // spawn protection and Phantom still restrict target selection.
  const score=priority(q)-(camping(q)&&dist(p,q)<=12?20:0);
  if(foundPlayer===player&&score>=cost)continue;
  if(visible&&!sight(p,q))continue;
  best=q;cost=score;foundPlayer=player
 }
 return best
}
// Send one idle swarm patrol to the edge of a quiet lane. Stop the route at
// the first sightline, leaving targeting, cover and shields to the normal AI.
function patrolQuietLane(){
 nextPatrol=clock+.5;
 if(room?.privateMatch||!players.some(p=>!human(p)&&p.id===impId&&!p.dead))return;
 let pilot;
 for(const p of players){
  if(!human(p)||aiPilot(p)||p.dead)continue;
  if(p.paused||cloaked(p)||p.immune>0||contacts(p))p.lastContact=clock;
  else if(!pilot||p.lastContact<pilot.lastContact)pilot=p
 }
 if(!pilot)return;
 const cost=walkCosts(pilot,true);
 let scout,best=Infinity,reserve;
 for(const p of players){
  if(human(p)||p.id!==impId||p.dead||p.target||p.air||p.strike||p.stagger>clock)continue;
  const steps=cost[navIndex(p)];
  if(steps<best){scout=p;best=steps}
  // A pilot can outrun every patrol. Only recall a distant, untouched
  // wanderer nobody can see, with the same warning as a normal arrival.
  if(clock-pilot.lastContact>=2.5&&p.hp===p.spawnHealth&&
     !players.some(q=>!q.dead&&(q.hook===p||q.target===p||human(q)&&(dist(p,q)<12||sight(p,q)))))reserve=p
 }
 if(reserve){
  const point=spawnPoint(reserve,impId,populationSize(),pilot);
  if(point){recallMonster(reserve,impId,point);pilot.lastContact=clock;return}
 }
 if(!scout)return;
 const path=route(scout,landingPoint(pilot),1);
 const corner=path.findIndex(q=>dist(q,pilot)<=10&&sight(q,pilot));
 if(corner<0)return;
 scout.path=path.slice(0,corner+1);
 nextSearch=nextPatrol=clock+1
}
// One idle Imp can investigate a recent shot. Bound path searches across
// the whole match and never update the destination from a hidden player.
function investigate(p){
 if(clock-lastShot.time>10){
  if(investigator)investigator.path=[];
  investigator=lastShot=null;return
 }
 if(investigator?.dead)investigator=null;
 if(investigator&&investigator!==p)return;
 if(clock>=nextSearch&&clock-p.quietSince>3&&dist(p,lastShot)<22){
  nextSearch=clock+2;
  p.path=route(p,lastShot,1).slice(0,6);
  if(p.path.length)investigator=p
 }
 if(!p.path.length)investigator=null
}
function impBrain(p,dt){
 // A lost line of sight ends the chase. Gunfire only reveals a fixed point.
 if(p.target&&(p.target.dead||p.target.immune>0||!sight(p,p.target))){p.target=null;p.roam=p.repath=0;p.path=[]}
 if(p.think<=0){
  p.think=.14;
  const target=chooseTarget(p,q=>dist(p,q),true);
  if(p.target!==target){p.repath=0;p.path=[]}
  p.target=target
 }
 const t=p.target,x=p.x,y=p.y;
 if(t){
  if(investigator===p){investigator=null;p.path=[]}
  p.quietSince=clock;
  const d=dist(p,t);
  p.angle=atan2(t.y-y,t.x-x);
  const speed=(3.25+.3*difficulty())*(pinned(t)?1.3:1),step=min(max(0,d-.61),dt*speed);
  if(pursueUp(p,t,dt,speed))return;
  // The leap locks its bearing when Skitter crouches.
  const approach=p.angle+(botRoles[p.id].key==='skitter'&&d>1.2?.38*sin(p.anim*1.6):0);
  move(p,step*cos(approach),step*sin(approach));
  const kind=botRoles[p.id].key,reach=kind==='skitter'?2.9:kind==='tick'?1.8:kind==='wick'||kind==='pip'?1.52:botRoles[p.id].range;
  if(abs(p.z-t.z)<.56){
   if(!p.air&&p.cool<=0&&clock>1.3&&dist(p,t)<=reach)return beginStrike(p,kind,p.angle);
   warnAttack(p,(dist(p,t)-reach)/speed)
  }
 }else{
  if(lastShot)investigate(p);
  // Idle swarm members patrol overlooks without sensing hidden players.
  if(p.slot%2&&clock-p.quietSince>1&&clock>=p.repath&&!p.path.length){
   p.repath=clock+6;
   const goal=choice(starts.filter(s=>ground(s.x,s.y)>1));
   if(goal)p.path=route(p,goal,1)
  }
  if(follow(p,dt,2.7))return;
  if(p.roam<=0){
   // Roam faster through empty corridors. Turn inward at the outskirts,
   // without tracking anyone behind cover.
   const a=rand()*TAU;
   p.angle=atan2(sin(a)+.9*(.5-y/N),cos(a)+.9*(.5-x/N));
   p.roam=.8+rand()*2.2
  }
  move(p,1.65*dt*cos(p.angle),1.65*dt*sin(p.angle));
  if(dist({x,y},p)<dt*.2)p.roam=0
 }
 p.anim+=dt*4+hypot(p.x-x,p.y-y)*2
}

// Stay above the six-unit clearance plane until the entire approach is
// clear. The same airborne representation carries Sky Lift players online.
function clearApproach(p,t,d){
 return d<=10&&wallPath(p,t.x,t.y)
}
// Aim for a firing lane instead of hovering directly over a roof camper.
// Check the approach side first, then alternate left and right around cover.
function firingLane(p,t){
 const bearing=atan2(p.y-t.y,p.x-t.x);
 for(const radius of [3.8,6.8])for(let i=0;i<16;i++){
  const a=bearing+(i%2?i+1:-i)*Math.PI/16;
  const x=t.x+radius*cos(a),y=t.y+radius*sin(a);
  if(x<1.25||y<1.25||x>N-1.25||y>N-1.25)continue;
  const floorZ=standingZ(x,y),z=max(floorZ+.36,t.z+.34);
  if(z>t.z+radius*.3||z>headroom(x,y,z))continue;
  const spot={x,y,z};
  if(sight(spot,t))return spot
 }
}
function flyBastion(p,dt){
 const {minRange}=botRoles[p.id];
 // Follow a player over cover unless another player comes into view.
 if(p.target?.dead||p.think<=0){
  p.think=.2;
  const cost=q=>dist(p,q);
  const perch=perchedPilot();
  const locked=!p.hunting&&p.target&&!p.target.dead&&human(p.target)?p.target:null;
  p.hunting=!!perch;
  if(!perch)p.lane=null;
  else if(p.target!==perch||!p.lane||dist(perch,p.lane)<3||dist(perch,p.lane)>7||
    !sight(p.lane,perch)||p.lane.z-perch.z>dist(perch,p.lane)*.3)p.lane=firingLane(p,perch);
  let target=perch;
  if(!target){
   const seen=chooseTarget(p,cost,true);
   if(seen&&camping(seen))target=seen;
   else if(locked&&locked.immune<=0&&sight(p,locked))target=locked;
   else target=seen&&human(seen)?seen:locked||chooseTarget(p,cost,false)
  }
  if(p.target!==target){
   p.target=target;p.salvo=0;p.react=.18+challenge[difficulty()].reaction
  }
 }
 p.air=true;p.lift=3;p.anim+=dt*10;
 const t=p.target;
 if(!t)return;
 const d=dist(p,t),a=atan2(t.y-p.y,t.x-p.x);
 p.angle=a;
 const speed=chilled(p)?frostSpeed:1;
 const approach=(5.8+difficulty()*.65)*speed,stride=dt*approach;
 const lane=p.lane;
 if(lane){
  const gap=dist(p,lane),step=min(1,stride/max(gap,.001));
  const x=p.x+(lane.x-p.x)*step,y=p.y+(lane.y-p.y)*step,climb=7*dt*speed;
  const groundZ=standingZ(x,y,activeLevel,playerRadius,p.z);
  const height=gap<.25?lane.z:max(6.6,lane.z);
  const z=min(p.z+clamp(height-p.z,-climb,climb),headroom(p.x,p.y,p.z));
  if(z>=groundZ&&headroom(x,y,p.z)>=height&&wallPath(p,x,y,max(z,p.z))){p.x=x;p.y=y}
  p.z=max(z,standingZ(p.x,p.y,activeLevel,playerRadius,p.z));
  if(gap<.5)gunshipFire(p,t,0);
  return
 }
 // Close even while firing. Don't stop on a ledge above the target.
 // A player can stand on a roof. Descend there once the surface is visible.
 const roof=p.hunting||!free(t.x,t.y)||t.z>=6;
 const clear=roof?d<4&&sight(p,t):clearApproach(p,t,d);
 const aligned=clear&&abs(p.z-t.z)<1.2&&sight(p,t);
 const step=aligned?clamp(d-(minRange+.45),-stride,stride):min(d,stride);
 let x=clamp(p.x+step*cos(a),1.25,N-1.25),y=clamp(p.y+step*sin(a),1.25,N-1.25);
 // Back out into the lane if the player runs underneath. Try both sides
 // when a wall blocks the direct retreat, including exact overlap.
 if(aligned&&d<minRange){
  let best=d;
  for(const turn of [0,1,-1,2,-2,3,-3,4]){
   const dir=(d<.01?t.angle:a+Math.PI)+turn*Math.PI/4;
   const u=p.x+stride*cos(dir),v=p.y+stride*sin(dir);
   const gap=hypot(u-t.x,v-t.y);
   if(gap<=best||u<1.25||v<1.25||u>N-1.25||v>N-1.25||(!roof&&!free(u,v))||
      standingZ(u,v,activeLevel,playerRadius,p.z)>t.z+.7||!sight({x:u,y:v,z:p.z},t))continue;
   x=u;y=v;best=gap;
   if(gap>d+stride*.99)break
  }
 }
 const open=roof||free(x,y),floorZ=standingZ(x,y,activeLevel,playerRadius,p.z);
 const retreat=step<0;
 const allowed=!retreat||open&&floorZ<=t.z+.7&&sight({x,y,z:p.z,lift:3},t);
 const hover=(allowed?floorZ:standingZ(p.x,p.y,activeLevel,playerRadius,p.z))+.38+.06*sin(p.anim*.6);
 // Climb before crossing a wall and descend only after clearing its rim.
 const blocked=clear&&(headroom(x,y,p.z)<t.z+.28||!wallPath(p,x,y,max(p.z,hover)));
 const goal=clear&&!blocked&&(open||!allowed)?max(hover,t.z+.28):max(6.6,t.z);
 const climb=7*dt*speed;
 const z=clamp(p.z+clamp(goal-p.z,-climb,climb),-1.44,min(13.8,headroom(p.x,p.y,p.z)));
 if(allowed&&(z>=6||open)&&floorZ<=z&&z<=headroom(x,y,p.z)&&wallPath(p,x,y,max(z,p.z))){p.x=x;p.y=y}
 p.z=max(z,standingZ(p.x,p.y,activeLevel,playerRadius,p.z));
 gunshipFire(p,t,step>0?approach:0)
}
function gunshipFire(p,t,approach){
 const {minRange,range}=botRoles[p.id],gap=dist(p,t);
 if(gap<minRange||p.z-t.z>gap*.32){
  p.react=max(p.react,.35);p.salvo=0;return
 }
 if(gap>range+.3*approach||t.z-p.z>gap*.75||t.immune>0||!sight(p,t))return;
 fireAtTarget(p,t,gap,atan2(t.y-p.y,t.x-p.x),approach)
}

const skirmisherCharge=.7,laserFade=.18;
const torchPrime=.5,torchBurn=1.2,torchVent=.85,torchArc=TAU/6;
const torchPhase=age=>age<0?'prime':age<torchBurn?'burn':'vent';
const torchRadius=d=>.065+.055*d;
function sweepTorch(p){
 const t=p.torch,age=clock-t.at;
 if(age>=torchBurn+torchVent||p.stagger>clock||p.shove||age<0&&cloaked(p.target)){
  p.intent=p.torch=null;p.charging=0;p.cool=.3;p.think=0;p.strafe*=-1;
  return
 }
 t.phase=torchPhase(age);
 if(age<0){warnAttack(p,-age);return}
 if(age>=torchBurn){t.range=0;return}
 if(p.charging){
  p.charging=0;p.immune=0;p.ammo[p.gun]--;monsterCue(p,'release');
  p.burst=flashTime(p.gun);p.cool=torchBurn+torchVent
 }
 // Keep the original elevation and bearing. The jet never follows a jump.
 p.angle=wrap(t.aim+torchArc*(age/torchBurn-.5));
 const dx=cos(p.angle),dy=sin(p.angle);
 t.range=railRange(p,dx,dy,t.slope,botRoles[p.id].range);
 // Apply heat at a fixed cadence, independent of render and simulation rates.
 if(age<t.next)return;
 t.next+=.1;
 for(const q of players){
  if(q===p||q.dead||!hostile(p,q))continue;
  const x=q.x-p.x,y=q.y-p.y,d=x*dx+y*dy;
  if(d<0||d>t.range||hypot(dist(p,q),q.z-p.z)>botRoles[p.id].range)continue;
  const r=torchRadius(d),height=p.z+.54+t.slope*d;
  if(abs(x*dy-y*dx)<=r+playerRadius&&q.z<=height+r&&q.z+1.08>=height-r&&sight(p,q)){
   damage(q,p,6)
  }
 }
}
function fireAtTarget(p,t,d,a,approach=0){
 const skill=challenge[difficulty()],role=botRoles[p.id];
 const laser=role.delivery==='laser';
 const needsCharge=laser||role.delivery==='torch'||!room&&p.id===veilId&&p.fired;
 const gap=hypot(d,t.z-p.z)-role.range;
 if(gap>0&&approach>0&&!needsCharge)warnAttack(p,gap/approach);
 if(role.movement==='flying'&&d>role.range)return;
 const king=p.id===skeletonId&&!p.broken;
 // Keep each attack readable even after a bot passes over player loot.
 const primary=slots[role.loadout[0]],secondary=slots[role.loadout[1]];
 p.gun=king&&p.ammo[secondary]&&d>1.8?secondary:primary;
 if(gap>0){p.charging=0;return}
 if(!p.ammo[primary]&&p.cool<=0)p.ammo[primary]=capacities[primary];
 if(p.cool>0||p.react>0||clock<=1.3){
  if(!needsCharge)warnAttack(p,0);
  return
 }
 if(marksFloor(role.key)){
  if(!commitAttack(p,t,'heavy',hazards[role.key].delay,role.key==='tally'?.4:0))return;
  if(role.key==='tally')mintMarks(p,t,role.key,a);
  else markTarget(p,t,role.key);
  p.angle=a;p.burst=.095;p.cool=1.86+skill.pause;p.immune=0;
  p.ammo[primary]--;shotSound(p,me);return
 }
 if(role.key==='bellows'){
  if(d<=5.4&&p.z>=t.z-.12)beginStrike(p,role.key,a)
  return
 }
 if(king&&p.gun===primary){
  if(p.specialAt&&clock>=p.specialAt&&!p.salvo&&Object.hasOwn(attacks,role.key)){
   if(beginStrike(p,role.key,a))p.specialAt=clock+5.4;
   return
  }
  if(!p.specialAt)p.specialAt=clock+2.4;
  if(role.key==='foreman')return beginStrike(p,'rotary',a)
 }
 if(role.delivery==='torch'){
  if(!commitAttack(p,t,'heavy',torchPrime,torchBurn))return;
  monsterCue(p,'wind');p.charging=clock+torchPrime;
  p.torch={at:p.charging,phase:'prime',aim:a,slope:(t.z-p.z)/max(.1,d),range:0,next:0};
  p.angle=wrap(a-torchArc*.5);
  return
 }
 if(laser){
  // Commit to one ray. Stepping out of it never redirects the shot.
  const dx=cos(a),dy=sin(a),slope=(t.z-p.z)/max(.1,d);
  const delay=role.key==='parallax'?.75:role.key==='grafter'?.6:role.key==='scrivener'?.65:skirmisherCharge;
  if(!commitAttack(p,t,'heavy',delay))return;
  monsterCue(p,'wind');
  p.laser={dx,dy,slope,range:railRange(p,dx,dy,slope,role.range),at:clock+delay};
  p.charging=p.laser.at;
  return
 }
 const delay=needsCharge?skirmisherCharge:p.gun===2?.42:.32;
 const volley=king||role.key==='orrery';
 if(!commitAttack(p,t,volley?'heavy':'shot',delay,volley?.65:0))return;
 const spread=human(t)?skill.spread*(pinned(t)?.5:1):[.48,.29,.16][difficulty()];
 const err=role.delivery==='wave'||role.key==='manta'||role.key==='orrery'?0:(rand()-.5)*spread/role.accuracy;
 // Lead with Nova only. Regular bolts keep the bearing at launch.
 if(king&&p.gun===secondary){
  const lead=min(.65,d/10);
  a=atan2(t.y-p.y+t.vy*lead,t.x-p.x+t.vx*lead)
 }
 if(playerTarget(t)){
  monsterCue(p,'wind');
  p.angle=wrap(a+err);
  p.aimLock={angle:p.angle,slope:(t.z-p.z)/max(.1,d),distance:d};
  if(needsCharge)p.charging=p.intent.at;
  return
 }
 if(role.key==='orrery')return startOrrery(p,a,(t.z-p.z)/max(.1,d),d);
 return fireEnemyShot(p,t,a+err)
}
function startOrrery(p,angle,slope,d){
 p.angle=angle;p.strike={kind:'orrery',age:0,slope,spread:atan2(1,d),next:0,distance:d,base:p.z};
 p.ammo[p.gun]--;p.immune=0;p.cool=1.28+challenge[difficulty()].pause;
 advanceStrike(p,0)
}
function holdEnemyAim(p){
 const lock=p.aimLock,t=p.intent.target;
 if(t.dead||t.deaths!==p.intent.life||cloaked(t)||!players.includes(t)||p.shove||
    p.stagger>clock||p.grounded>clock||!sight(p,t)){
  p.aimLock=p.intent=null;p.charging=0;p.think=0;p.salvo=0;return
 }
 p.angle=lock.angle;
 if(clock<p.intent.at){warnAttack(p,p.intent.at-clock);return}
 if(botRoles[p.id].key==='orrery')startOrrery(p,lock.angle,lock.slope,lock.distance);
 else fireEnemyShot(p,t,lock.angle);
 // A hunter's rapid follow-up bolts share the first shot's bearing.
 if(p.salvo&&p.gun===1&&p.ammo[1]){
  p.intent.at=clock+p.cool;
  p.intent.until=p.intent.at+.32
 }else p.aimLock=null
}
function fireEnemyShot(p,t,a){
 const skill=challenge[difficulty()],king=p.id===skeletonId&&!p.broken;
 const primary=slots[botRoles[p.id].loadout[0]];
 p.charging=0;p.charged=!room&&p.id===veilId&&p.fired;
 shoot(p,a);p.fired=true;p.charged=false;
 if(king&&p.gun===primary){
  if(['whiteout','mintmaster','the-widow','the-astronomer'].includes(botRoles[p.id].key)){p.cool=1.03+skill.pause;return}
  p.salvo=(p.salvo+1)%4;
  p.cool=p.ammo[p.gun]?(p.salvo ? .115 : .44)+skill.pause*.6:.8;
  return
 }
 if(p.id===bastionId){
  p.cool=1.28+skill.pause;
  return
 }
 p.cool+=[.23,.1,.02][difficulty()]*([1,5].includes(p.gun)?.35:1);
 if(t&&human(t))p.cool+=skill.pause;
 if(p.id===veilId){p.cool+=.19;p.strafe*=-1}
}

function finishRush(p){
 if(!p.rushLine)return;
 const {x,y,angle,near,pilot=me}=p.rushLine;
 const side=abs((pilot.x-x)*sin(angle)-(pilot.y-y)*cos(angle));
 if(!pilot.dead&&players.includes(pilot)&&near&&(side>.82||pilot.z>p.z+.75))perfectDodge(p,pilot);
 p.rushLine=null
}
function bot(p,dt){
 p.threat=0;
 if(p.aimLock)return holdEnemyAim(p);
 if(p.torch)return sweepTorch(p);
 if(p.laser){
  const l=p.laser;
  if(p.charging&&(!p.target||p.stagger>clock||p.shove||cloaked(p.target))){
   p.intent=p.laser=null;p.charging=0
  }else if(p.charging){
   if(clock<l.at){
    if(botRoles[p.id].key==='parallax'&&!l.locked){
     if(l.at-clock<=.35){l.locked=true;sound('thump',.49,p,me,1.8)}
     else if(sight(p,p.target)){
      p.angle=atan2(p.target.y-p.y,p.target.x-p.x);
      l.dx=cos(p.angle);l.dy=sin(p.angle);l.slope=(p.target.z-p.z)/max(.1,dist(p,p.target));
      l.range=railRange(p,l.dx,l.dy,l.slope,botRoles[p.id].range)
     }
    }
    warnAttack(p,l.at-clock);return
   }
   return fireEnemyShot(p,p.target,p.angle)
  }else if(clock<l.at+laserFade)return;
  else p.laser=null
 }
 if(cloaked(p.target)&&!(p.strike?.age>=0)){
  p.intent=p.strike=null;
  p.target=p.rushLine=null;p.path=[];
  p.think=p.charging=p.windup=p.salvo=p.rush=0
 }
 if(p.stagger>clock||p.grounded>clock){
  p.strike=null;
  if(p.id===bastionId){
   p.vz-=24*dt;p.z=max(standingZ(p.x,p.y,activeLevel,playerRadius,p.z),p.z+p.vz*dt)
  }
  return
 }
 if(p.strike)return advanceStrike(p,dt);
 if(!room&&crowned(p)&&!p.broken&&p.regen<=clock&&p.armor<botRoles[p.id].armor){
  p.armor++;p.regen=clock+.14
 }
 if(p.rushLine&&p.rush<=1.65)finishRush(p);
 const skill=challenge[difficulty()],role=botRoles[p.id];
 p.rush=max(0,p.rush-dt);
 p.think-=dt;p.roam-=dt;p.react-=dt;
 if(p.landing){
  // Rise clear of the lip before crossing it. Normal collision and gravity
  // still own the flight, including interrupted jumps and landings.
  const q=p.landing;
  if(p.z>=q.z){
   const step=min(1,dt*5/max(.01,dist(p,q)));
   move(p,(q.x-p.x)*step,(q.y-p.y)*step)
  }
  return
 }
 // Interrupt a duel before the next swing if a player steps into view.
 if(p.think>0&&p.target&&!human(p.target)&&players.some(q=>human(q)&&!q.dead&&!cloaked(q)&&q.immune<=0&&sight(p,q)))p.think=0;
 if(p.id===impId)return impBrain(p,dt);
 if(role.movement==='flying')return flyBastion(p,dt);
 if(p.think<=0){
 p.think=p.id===skeletonId ? .09 : .12+rand()*.1;
 // The Skeleton singles out wounded fighters. Other bots spread out.
 const priority=t=>p.id===skeletonId
  ? dist(p,t)+(t.hp+t.armor*.4)*.045-(p.target===t?1:0)
  : dist(p,t)+(human(t)&&players.some(q=>q!==p&&!q.dead&&q.target===t)?2.5:0);
 const target=chooseTarget(p,priority,true);
 if(p.target!==target){
 p.windup=p.charging=p.repath=0;p.target=target;p.react=.14+rand()*.3+.16*(2-difficulty());p.roam=0;
 if(p.target&&human(p.target))p.react+=skill.reaction;
 if(p.id===veilId)p.react+=.18;
 if(p.id===skeletonId)p.react*=.55;
 p.salvo=0
 }
 if(!p.target&&(p.roam<0||!p.path.length)){
 // A supply behind a thin wall can be a whole corridor away. Only take
 // short detours, and ignore items this bot cannot use.
 const useful=d=>d.t<=0&&dist(p,d)<6&&botSupply(p,d)&&(
  (p.hp<70&&d.k==='h')||(p.armor<20&&d.k==='a')||
  (d.k==='w'&&p.ammo[d.gun]<capacities[d.gun])||(d.k==='i'&&needsAmmo(p,d.gun)&&p.ammo[d.gun]<refills[d.gun]));
 // Ravagers keep pursuing around corners instead of detouring to supplies.
 const loot=melee(p)?[]:drops.filter(useful).sort((a,b)=>dist(p,a)-dist(p,b));
 p.path=[];
 for(const d of loot.slice(0,3)){
  const path=route(p,d);
  if(path.length>7)continue;
  if(!path.length&&!inReach(p,d))path.push({x:d.x,y:d.y});
  if(path.length){p.path=path;break}
 }
 if(!p.path.length){
  const goal=chooseTarget(p,priority,false)||choice(starts);
  p.path=route(p,landingPoint(goal),role.tier)
 }
 // Recenter inside the cell before turning through a narrow doorway.
 const ax=floor(p.x)+.5,ay=floor(p.y)+.5;
 if(p.path.length&&hypot(ax-p.x,ay-p.y)>.26)p.path.unshift({x:ax,y:ay});
 p.roam=2.2+rand()
 }
 if(p.id!==skeletonId&&rand()<.18)p.strafe*=-1
 }
 let dx=0,dy=0,speed=(2.1+difficulty()*.37)*role.speed,t=p.target;
 if(t&&!t.dead&&sight(p,t)){
 if(pinned(t))speed*=1.25;
 let d=dist(p,t),a=atan2(t.y-p.y,t.x-p.x),f=clamp((d-3)*.52,-.65,.78),u=p.strafe*.63;
 // Finish a committed rush or take a clear shot before changing floors.
 const pursue=melee(p)?!p.rush&&!p.windup&&(d<=2.6||p.react>0):hypot(d,t.z-p.z)>role.range;
 if(pursue&&pursueUp(p,t,dt,speed))return;
 if(p.id===skeletonId&&!p.broken){
  // Pressure wounded rivals. Keep a firing lane when outgunned and
  // sidestep a shot or incoming rocket without dodging through walls.
  const finish=t.hp<=40&&p.hp>40;
  const range=finish?2.1:p.hp<=40?6.2:4.4;
  f=clamp((d-range)*.66,-.83,1);
  p.dodge=max(0,p.dodge-dt);
  if(!p.dodge&&(p.hurt>0||t.burst>0||orbs.some(o=>o.owner!==p&&dist(o,p)<4&&
     (p.x-o.x)*o.vx+(p.y-o.y)*o.vy>0))){
   p.strafe*=-1;p.dodge=.52
  }
  if(!free(p.x-sin(a)*p.strafe*.45,p.y+cos(a)*p.strafe*.45))p.strafe*=-1;
  u=p.strafe*(p.dodge>.28?1.5:finish ? .38 : .77)
 }else if(p.id===ravagerId){
  const kind=role.key,reach=kind==='tusk'?6.8:kind==='piston'?3.65:kind==='pendulum'?2.4:kind==='tine'?chargeTrack.reach.tine:role.range;
  if(!p.air&&p.cool<=0&&p.react<=0&&clock>1.3&&t.immune<=0&&d<=reach&&abs(p.z-t.z)<.56){
   if(beginStrike(p,kind,a)){
    p.rushLine=kind==='tusk'&&human(t)?{x:p.x,y:p.y,angle:a,near:true,pilot:t}:null;
    p.rush=0
   }
   return
  }
  // Penitent closes the gap before pulling back his fist.
  if(kind==='penitent'&&!p.rush&&p.react<=0&&d>2.6){
   if(!p.windup)p.windup=.3;
   p.windup=max(0,p.windup-dt);
   if(!p.windup){
    p.rush=2.1;
    if(human(t))p.rushLine={x:p.x,y:p.y,angle:a,near:d<3.6,pilot:t}
   }
  }else p.windup=0;
  const rushing=p.rush>1.65&&d>1.1;
  if(p.rushLine&&rushing){
   a=p.rushLine.angle;
   if(d<2.1&&t===p.rushLine.pilot)p.rushLine.near=true
  }
  const recovering=p.cool>.48;
  f=p.windup?0:rushing?1.8:recovering?-.32:clamp((d-.7)*2,-.55,.84);
  u=p.windup?0:p.strafe*(rushing ? .08 : recovering ? .85 : .22)
  if(p.windup)p.threat=1-p.windup/.3;
  else if(abs(p.z-t.z)<.56&&t.immune<=0)warnAttack(p,(d-role.range)/max(.01,f*speed))
 }else if(p.id===veilId){
  // Stay just inside attack range and sidestep after firing.
  f=clamp((d-(role.range-.75))*.75,-.96,.88);
  u=p.strafe*(d<5 ? .35 : .74)
 }
 p.angle=a;dx=f*cos(a)-u*sin(a);dy=f*sin(a)+u*cos(a);
 if(p.id!==ravagerId){
  fireAtTarget(p,t,d,a,f*speed);
  if(p.laser||p.torch||p.strike||p.aimLock)return
 }
 }else if(follow(p,dt,speed))return;
 let x=p.x,y=p.y;move(p,dx*dt*speed,dy*dt*speed);
 const moved=dist({x,y},p);
 if(moved<dt*.1){p.strafe*=-1;p.roam=0}
 if(p.id===skeletonId||p.id===veilId)p.anim+=dt*8;
 else p.anim+=moved*4
}
function spray(x,y,z,c,n,power,blood=false){
 for(let i=0;i<n;i++)particles.push({x,y,z,c,blood,vx:(rand()-.5)*power,vy:(rand()-.5)*power,vz:rand()*power*.8,t:.15+rand()*.35,size:.015+rand()*.04})
}
function bloodFor(actor){
 return actor&&human(actor)?bloodArt?.pilot():bloodArt?.palette(layouts[mapId].theme)
}
function hitSpray(q,count){
 const ink=bloodFor(q);
 spray(q.x,q.y,q.z+.52,ink?.body,count,1.9,ink)
}
function killSpray(q,pilot){
 const ink=bloodFor(q),finish=pilot?.finish;
 // Only the executing client knows which move landed.
 if(q.executed&&finish?.target===q&&finish.move){
  const age=max(0,(finish.age??gloryImpact)-gloryImpact);
  bloodArt?.finish(q,activeLevel,ink,pilot,botRoles[q.id].tier,age)
 }else bloodArt?.stain(q,activeLevel,ink);
 const n=q.executed?30:11;
 // Broad dark drops behind the fine, bright spray. Keep this client-side.
 spray(q.x,q.y,q.z+.42,ink?.dark,n,3.8,ink);
 for(const bit of particles.slice(-n))bit.size*=2;
 spray(q.x,q.y,q.z+.57,ink?.bright,n*2,q.executed?7:4.5,ink)
}
function advanceRocketBursts(dt){
 if(rocketBursts.length)rocketBursts=rocketBursts.filter(b=>(b.age+=dt)<rocketBurstTime)
}
function rocketImpact({x,y,z,vx,vy,vz},at=quant(clock)){
 rocketBursts.push({x,y,z,vx,vy,vz,at,age:max(0,clock-at)});
 bloodArt?.debris({x,y,z},activeLevel,'blast');
 if(vx||vy)bloodArt?.shot({x,y,z:z-.54},activeLevel,activeLevel.art,atan2(vy,vx),vz/hypot(vx,vy),2,1.1)
}
function boltImpact({x,y,z,wave,shape}){
 const first=particles.length,theme=layouts[mapId].theme;
 if(wave)spray(x,y,z,'#ff3344',8,2);
 else{
  const {edge,body}=boltPalettes[theme];
  spray(x,y,z,edge,4,1.6);
  spray(x,y,z,body,2,1.6)
 }
 const impact=wave?6:shape==='foreman'?0:shape==='orrery'?7:theme;
 for(let i=first;i<particles.length;i++){
  const bit=particles[i];
  bit.impact=impact;bit.life=bit.t;bit.chip=i-first;
  if(i===first)bit.origin={x,y,z}
 }
}
// Notices are either status text or a control prompt with an action.
function notify(s){notice=s;noteTime=1.5}
// Leave the fall fully visible, then fade the body and shadow together.
const remainsLife=2;
function remainsOpacity(age){return clamp(remainsLife-age)}
function advanceRemains(dt){
 corpses=corpses.filter(h=>(h.t-=dt)>0);
 bloodArt?.advance(dt,activeLevel,remainsLife)
}
function leaveRemains(p){
 if(p.executed)return;
 corpses.push({x:p.x,y:p.y,z:surfaceZ(p.x,p.y,activeLevel,p.z),startZ:p.z,lifetime:remainsLife,angle:p.angle,id:p.id,suit:p.suit,peer:p.peer,slot:p.slot,color:p.color,gun:p.gun,hitAngle:p.hitAngle,broken:p.broken,t:remainsLife})
}
function earnRecovery(p,q,shot,amount){
 // Only credit actual damage from this life. A delayed rocket can outlive
 // its shooter, and a piercing bolt can cross the threshold only once.
 if(!p.peer||!q.peer||p===q||p.dead||p.recovery>=recoveryTarget||
    empowered(p)||(shot.owner&&shot.life!==p.deaths))return;
 if(!secondWindActive())return;
 p.recovery=min(recoveryTarget,p.recovery+amount);
 if(p.recovery===recoveryTarget)p.hp=min(p.spawnHealth,p.hp+round(150*crowdPressure(32)))
}
function hitBearing(q,p,shot){
 // A projectile's owner can move or respawn before it arrives.
 if(shot.owner){
  if(shot.gun===3)return atan2(-shot.dy,-shot.dx);
  if(shot.gun===2&&dist(shot,q)>.01)return atan2(shot.y-q.y,shot.x-q.x);
  if(shot.vx||shot.vy)return atan2(-shot.vy,-shot.vx)
 }
 return dist(p,q)?atan2(p.y-q.y,p.x-q.x):wrap(q.angle)
}
function reactToHit(p,event,previous=p){
 pain=.32;ouch=.31;
 if(p.hp>0&&!p.dead)sound('hurt',1,null,p);
 yawHit=event?.yaw??p.angle;
 // Resolve once so turning during recovery never reverses the hands.
 p.flinch=event?{angle:wrap(event.yaw-p.angle),age:0,power:clamp(.4+.03*event.amount,.55,1.3)}:null;
 if(p.hp<=0){
  // Keep the last visible weapon even if a quick strike or burst expires.
  // Without a bearing, let gravity take over without a directional cue.
  p.flinch??={age:0,angle:0,power:0};
  p.flinch.gun=showingSlash(previous)?fang:visibleGun(previous)
 }
}
function advanceFlinch(dt){
 if(me?.flinch&&(me.flinch.age+=dt)>=(me.dead?.75:.46))me.flinch=null
}
function damage(q,p,value,berserkShot=empowered(p),shot=p){
 if(!hostile(p,q,shot.sourceId))return;
 if(winner||q.dead||q.finish||q.immune>0)return;
 const eligible=human(p)&&p!==q&&!p.dead&&(!shot.owner||shot.life===p.deaths);
 const local=eligible&&solo(p);
 const gun=shot.gun??p.gun,execution=eligible&&shot.execution===true&&p.finish?.target===q&&executable(q);
 // Once a pilot commits to the grab, crossfire cannot steal the victim.
 if(!execution&&q.stagger>clock&&grabbed(q))return;
 if(eligible){
  if(local)counterHit(q,gun,shot);
  if(gun!==fang&&shot.air&&mobile(p))value*=1.25;
  if(q.exposed>clock)value*=1.6;
  // The weapon combo is a solo callout only.
  if(local){
   const previous=q.previousHit;
   if(previous&&previous.life===p.deaths&&previous.gun!==gun&&clock-previous.time<1.1)alertFight('WEAPON COMBO');
   q.previousHit={life:p.deaths,gun,time:clock}
  }
  q.regen=clock+2;
 }
 // Only an actual Kingslayer bolt gets its guaranteed monster kill.
 const railKill=gun===3&&shot.owner===p&&human(p)&&!human(q);
 if(railKill||berserkShot&&!human(q))value=q.hp+q.armor;
 else if(berserkShot&&p!==q)value*=1.5;
 // Limit sudden damage from a bot
 // against a player, including blasts that land after the bot has respawned.
 if(!human(p)&&human(q)){
  const skill=challenge[difficulty()];
  value=min(skill.cap,value*skill.damage*(shot.charged?1.9:1))*(mobile(q)?.8:1)
 }
 if(empowered(q))value*=.65;
 if(p!==q)value*=1-spawnGuard(q);
 const absorb=crowned(q) ? .6 : .42;
 const raw=round(value),save=min(q.armor,round(raw*absorb));
 // A full-health pilot gets a chance to respond even to a point-blank
 // rocket. Spend the armor normally and count only actual loss for rewards.
 const protectedPilot=human(p)&&human(q)&&p!==q&&q.hp===q.spawnHealth;
 const v=protectedPilot?min(raw,q.hp+save-10):raw,dealt=min(v,q.hp+save);
 if(!berserkShot)earnRecovery(p,q,shot,dealt);
 if(dealt>0&&p!==q&&!p.dead&&(!shot.owner||shot.life===p.deaths)){
  if(hasPower(p,'VAMPIRE'))p.hp=min(p.spawnHealth,p.hp+round(dealt*.4));
  if(hasPower(p,'FROSTBITE'))q.frostUntil=clock+2
 }
 q.armor-=save;q.hp-=v-save;q.hurt=.12;
 if(v>0&&human(q)){
  const event={at:quant(clock),yaw:hitBearing(q,p,shot),amount:v};
  if(q.peer)q.incoming=event;
  if(q===me)reactToHit(q,event)
 }
 if(p===me&&p!==q){hit=.17;if(q.hp>0)sound('hit')}
 // A swing can miss. Emit contact only after protection and damage checks.
 // Limit continuous jets and simultaneous pellets to one accent per beat.
 if(!human(p)&&p!==q&&v>0&&clock>=p.nextImpact&&(!shot.owner||shot.life===p.deaths)){
  p.nextImpact=clock+.17;monsterCue(p,save?'armor':'impact',q)
 }
 if(p.peer&&p!==q&&!p.dead){
  p.markerKind=q.hp<=0?2:save?1:0;p.markerUntil=clock+(q.hp<=0 ? .3 : .17)
 }
 if(local){
  p.marker=q.hp<=0?'#ffe660':save?'#52edff':'#ff4120';
  if(save&&!q.armor){bloodArt?.debris(q,activeLevel,'armor');spray(q.x,q.y,q.z+.6,'#72deff',18,4);sound('fracture',1,q);sound('shatter',.4,q)}
 }
 // Only survivors can be stunned. An expired deadline still counts as
 // this monster's one damage-triggered opening for the current life.
 if(!human(q)&&!q.stagger&&v>save&&q.hp>0&&q.hp<=q.spawnHealth*(q.id===impId?.5:.25)){
  q.stagger=clock+1.6;q.intent=q.aimLock=q.strike=q.torch=q.laser=q.rushLine=null;q.windup=q.charging=q.rush=q.threat=0;
  q.recoverAt=q.stagger;
  if(!room)monsterSound(q,me,'stun')
 }else if(!human(q)&&q.hp>0&&v>save&&!(q.stagger>clock)&&clock>=q.nextPain){
  const chance=[0,.8,.58,.67,.4,.29][botRoles[q.id].tier];
  if(voiceRoll(q)<chance){
   q.nextPain=clock+.36;monsterCue(q,'pain')
  }
 }
 const count=local?min(16,4+floor(v/10)):5;
 if(save)spray(q.x,q.y,q.z+.52,'#71cfff',count,1.9);
 else hitSpray(q,count);
 if(local)for(const bit of particles.slice(-count)){
  const force=min(5,v*.045)/max(.2,dist(p,q));
  bit.vx+=(q.x-p.x)*force;bit.vy+=(q.y-p.y)*force
 }
 if(q.hp<=0){
 if(powerDrop?.holder===q)powerDrop=null;
 q.frostUntil=0;
 resetTrigger(q);q.hook=q.cable=q.pound=null;q.hp=0;q.deaths++;
 q.strike=q.aimLock=q.intent=null;
 q.dead=human(q)?playerRespawnDelay():q.id===impId?1.25-.5*pressure():2.65-pressure();
 p.kills+=q===p?-1:1;
 const aerial=shot.air&&eligible;
 const pierced=aerial&&shot.hits?++shot.frags:0;
 if(aerial&&p.air&&p.dash&&!p.refunded){
  p.refunded=true;p.dash=null;
  if(solo(p))alertFight('DASH RESTORED')
 }
 if(aerial)p.airFrag={score:p.kills,pierced,time:clock};
 else if(p===q)p.airFrag=null;
 if(p!==q&&human(p)){
  room?.onFrag?.(p,q);
  if(human(q)&&!aiPilot(q))p.humanFrags=(p.humanFrags||0)+1;
  else p.botFrags=(p.botFrags||0)+1
 }
 if(!room&&!matchPoint&&p.kills===limit-1){
  matchPoint=true;alertFight('MATCH POINT / '+seatName(p))
 }
 if(!human(q)&&q.id===bastionId)nextGunship=clock+12;
 q.killedBy=p===q?null:p;
 if(q===me){deathBy=p===q?weaponNames[2]+' BLAST':combatName(p);lostLife(p===q?null:p)}
 if(p===me&&q!==me){
  if(!p.dead)earnedFrag(q,clock,aerial,pierced);
  smirk=1.35;notify(fragNotice(q));sound('frag');hit=.3;
 }
 // Use the weapon held when the grab started, before the melee refill.
 const equipped=shot.quickGun??p.gun;
 const glory=execution&&(equipped!==fang&&needsAmmo(p,equipped)?{k:'i',gun:equipped}:{k:'h'});
 const upgrade=eligible&&rewardKill(p,q,shot.pulse?-1:gun,aerial,execution);
 if(showFrag(p,q)){feed.unshift(fragEvent(p,q,3.1));if(feed.length>3)feed.pop()}
 q.executed=execution;
 if(!room)killSpray(q,p);
 const gear=eligible&&!upgrade&&!human(q)&&q.id!==impId;
 dropFromEnemy(p,q,{gear,supplies:gun!==fang,glory});
 leaveRemains(q);
 if(human(q))sound(gun===2?'gib':'fall',1,q);
 else{
  if(execution||gun===2||railKill||berserkShot||raw-dealt>=30)monsterCue(q,'rupture');
  if(!room)monsterSound(q,me,'death')
 }
 if(!room&&p.kills>=limit){
  winner=p;recap?.finish(me,standings(),roundOutcome());menu('end');sound('begin')
 }
 }
}
function selectGun(k){
 if(!me||me.dead||me.finish||me.pound||me.gun===k)return;
 if(k!==fang&&!(me.owned&(1<<k))){notify('FIND '+weaponNames[k]);return}
 if(!available(me,k)){notify('NO AMMO');return}
 equip(me,k)
}
function available(p,k){
 return k===fang?human(p):!!(p.owned&(1<<k))&&supply(p,k)>0
}
function nextWeapon(p,dir=1,manual=false){
 const start=rank(p.gun);
 for(let i=1;i<=slots.length;i++){
  const k=slots[(start+dir*i+slots.length)%slots.length];
  if((manual||k!==fang)&&available(p,k))return k
 }
 return fang
}
function cycleWeapon(dir){
 if(me)selectGun(nextWeapon(me,dir,true))
}
function equip(p,k){
 const delay=heatBonus(p)>=75 ? .055 : .105;
 resetTrigger(p);p.gun=k;p.cool=p.ready?max(delay,p.ready[k]-clock):delay;
 // A weapon picked up at the victim's feet must not erase the slash.
 if(p.slam&&p.burst>-.17){p.lastGun=fang;return}
 p.burst=-1;p.lastGun=null;
 if(p===me){swap=delay;sound('change')}
}
function fadeArc(p,dt){
 if(p.arc&&(p.arc.t-=dt)<=0)p.arc=null
}
// Precompute only the static wall impact. Fighters can still walk into or
// out of the rail's path after the trigger is pulled.
const railSpeed=48,railTail=.28;
function railRange(p,dx,dy,slope,rangeLimit=weaponRange[3]){
 const z=p.z+.54;
 const reach=rangeLimit/hypot(1,slope);
 let range=0;
 while(range<min(reach,2*N)){
  const d=min(range+.04,reach);
  const x=p.x+dx*d,y=p.y+dy*d,h=z+slope*d;
  if(blocksShot(x,y,h)||activeLevel.spans.length&&
     !sight({x:p.x+range*dx,y:p.y+range*dy,z:z+range*slope},{x,y,z:h},0))break;
  range=d
 }
 return range
}
function launchRail(p,a,slope,charge){
 const dx=cos(a),dy=sin(a),z=p.z+.54,range=railRange(p,dx,dy,slope);
 rails.push({owner:p,sourceId:p.id,gun:3,life:p.deaths,air:p.air,frags:0,berserkShot:empowered(p),x:p.x,y:p.y,z,dx,dy,slope,range,age:0,charge,hits:new Set()})
}
// Skirmisher lasers keep their narrow beam. Kingslayer's plasma grows
// from 1.6 to 4 meters across as the pilot charges it.
const plasmaRadius=charge=>.8+1.2*charge;
function railDistance(origin,dx,dy,slope,q){
 const x=q.x-origin.x,y=q.y-origin.y,d=x*dx+y*dy;
 return d>=0&&abs(y*dx-x*dy)<=.34&&abs(q.z+.54-origin.z-slope*d)<=.5?d:Infinity
}
// Check the short path from the bolt to the fighter too. A wide edge
// must not reach through the wall beside a clear centerline.
function plasmaDistance(origin,dx,dy,slope,q,charge){
 const x=q.x-origin.x,y=q.y-origin.y,d=x*dx+y*dy;
 const side=y*dx-x*dy,rise=q.z+.54-origin.z-slope*d;
 if(d<0||side*side+rise*rise>plasmaRadius(charge)**2)return Infinity;
 const center={x:origin.x+dx*d,y:origin.y+dy*d,z:origin.z+slope*d-.54};
 return sight(center,q)?d:Infinity
}
// Preview the unassisted ray, with the same cover and shield checks as the shot.
// Moving targets can still dodge before impact.
function railLineup(p,slope){
 const muzzle={x:p.x,y:p.y,z:p.z+.54},dx=cos(p.angle),dy=sin(p.angle);
 let count=0,range;
 for(const q of players){
  if(q===p||q.dead||phantom(q)||q.immune>0)continue;
  const d=plasmaDistance(muzzle,dx,dy,slope,q,railStrength(p));
  if(d===Infinity)continue;
  range??=railRange(p,dx,dy,slope);
  if(d<=range&&++count===3)break
 }
 return count
}
function advanceRails(dt){
 for(const r of rails){
  const from=r.age*railSpeed;
  r.age+=dt;
  if(from>=r.range)continue;
  const to=min(r.range,r.age*railSpeed);
  // Sweep the entire segment, even on frames that cross several fighters.
  const hits=[];
  for(const q of players){
   if(q===r.owner||q.dead||q.immune>0||r.hits.has(q))continue;
   const d=plasmaDistance(r,r.dx,r.dy,r.slope,q,r.charge);
   if(d<from||d>to)continue;
   hits.push({q,d})
  }
  for(const {q} of hits.sort((a,b)=>a.d-b.d)){
   r.hits.add(q);damage(q,r.owner,human(r.owner)?power[3]*(1+r.charge):83,r.berserkShot,r)
  }
  if(to===r.range)spray(r.x+r.dx*to,r.y+r.dy*to,r.z+r.slope*to,'#ebadff',10,1.8)
 }
 rails=rails.filter(r=>r.age<r.range/railSpeed+railTail)
}
function meleeTarget(p,a){
 let target=null,reach=weaponRange[fang];
 for(const q of players){
  if(q===p||q.dead||q.immune>0||abs(q.z-p.z)>.65)continue;
  const d=dist(p,q);
  if(d>reach||abs(wrap(atan2(q.y-p.y,q.x-p.x)-a))>Math.PI/4||!sight(p,q))continue;
  target=q;reach=d
 }
 return target
}
const blastRadius=3.6;
function inBlast(p,q){
 return q!==p&&!q.dead&&!q.finish&&q.immune<=0&&
  dist(p,q)<blastRadius&&abs(q.z-p.z)<2&&sight(p,q)&&
  !(q.stagger>clock&&grabbed(q))
}
function slamEffect(p,listener){
 sound('explode',1,p,listener,.73);
 if(p===listener){flash=.22;land=.13;sound('thump',1.3,null,listener,.66)}
 // Keep the flame front at blast radius. Scatter embers behind it.
 for(let i=0;i<96;i++){
  const a=TAU*i/96,jet=i%3===1;
  const t=jet?.28:.29+.06*sin(i*7);
  const speed=blastRadius*(jet?1:.76+.2*cos(i*4))/t;
  particles.push({x:p.x,y:p.y,z:p.z+.15,vx:cos(a)*speed,vy:sin(a)*speed,
   vz:jet?1:2.1+1.25*sin(i*5),t,size:.024+.011*cos(i*9),c:i%3?'#baffff':'#328aff',
   jetIndex:jet?(i-1)/3:null})
 }
}
function landPound(p){
 const {angle,quickGun}=p.pound;
 p.pound=null;
 // Resolve cover and reach at touchdown. A dodged pound keeps its charge.
 const victims=players.filter(q=>inBlast(p,q));
 if(!victims.length)return;
 const target=meleeTarget(p,angle);
 p.blast=false;p.heat=0;p.slam=true;
 p.burst=flashTime(fang);p.lastGun=fang;
 p.cool=max(p.cool,.25);p.ready[fang]=max(p.ready[fang],clock+.25);
 if(p.peer)p.discharge={at:quant(clock),gun:fang,left:0};
 if(solo(p)){learnedMoves.add('blast');shotSound(p,p,0,fang);slamEffect(p,p)}
 for(const q of victims){
  damage(q,p,q===target?180:95,empowered(p),{gun:fang,quickGun,pulse:q!==target});
  if(!q.dead&&!q.finish){
   const a=atan2(q.y-p.y,q.x-p.x);
   q.shove={x:cos(a),y:sin(a),t:.22}
  }
 }
}
function shoot(p,a,charge=0,quick){
 const k=p.gun;
 if(p.dead||p.finish||p.pound||p.cool>0||winner||melee(p)||reloading(p))return;
 if(k!==fang&&supply(p,k)<=0){
  if(human(p))equip(p,nextWeapon(p));
  return
 }
 if(k!==fang&&phantom(p))powerDrop.reveal=clock+.8;
 p.lastGun=null;p.cool=cooldown[k]*(frenzy(p) ? .68 : 1);
 if(k!==fang&&boosted(p))p.cool/=1.5;
 if(p.ready)p.ready[k]=clock+p.cool;
 if(k===fang&&p.blast&&players.some(q=>inBlast(p,q))){
  p.pound={angle:a,quickGun:quick?.quickGun};
  p.hook=p.cable=p.grappleExit=p.dash=p.discharge=null;
  p.vx=p.vy=p.lift=p.glide=p.immune=0;
  p.vz=p.air?-11:10;p.air=true;p.boost=p.slam=false;p.burst=-1;
  if(solo(p))sound('jump',1,null,p,.74);
  return
 }
 p.burst=flashTime(k);
 p.shotAngle=k===fang?null:a;
 const left=k===5?(loaded(p,k)-1)%2:0;
 p.slam=false;
 if(p.peer)p.discharge={at:quant(clock),gun:k,left};
 if(p.immune>0)p.immune=0; // Repeated shots must never restart the guard.
 shotSound(p,me,left);
 if(p===me){kick=arsenal[k].recoil;if([0,2,3].includes(k))sound('thump')}
 if(k===fang){
  const {quickGun}=quick??{};
  const target=meleeTarget(p,a);
  if(target)damage(target,p,power[k],empowered(p),{gun:fang,quickGun,air:p.air});
  return
 }
 if(!room&&p===me){
  const {x,y}=landingPoint(p);lastShot={x,y,z:p.z,time:clock}
 }
 if(p.mag)p.mag[k]=supply(p,k)===1?undefined:loaded(p,k)-1;
 if(!boosted(p))p.ammo[k]--;
 if(reloading(p)){
  p.cool=reloadTime(p);
  p.ready[k]=clock+p.cool
 }
 if(p===me&&k!==2)bloodArt?.shot(p,activeLevel,activeLevel.art,a,look,k,weaponRange[k]);
 fireGun(p,a,k,charge);
 if(!supply(p,k)&&human(p)&&p.gun===k){
  resetTrigger(p);p.lastGun=k;p.gun=nextWeapon(p);
  if(p.ready)p.cool=max(.105,p.ready[p.gun]-clock)
 }
}
function launchOrb(p,gun,a,slope,speed,range){
 const horizontal=speed/hypot(1,slope);
 const o={gun,x:p.x,y:p.y,z:p.z+.54,vx:cos(a)*horizontal,vy:sin(a)*horizontal,vz:horizontal*slope,
  owner:p,sourceId:p.id,life:p.deaths,air:p.air,berserkShot:empowered(p),t:range/speed};
 orbs.push(o);
 return o
}
// The leading rim bounds a single expanding pressure front. Its echoes
// trail behind it and cannot deal additional damage.
function waveRadius(o){
 const {range,boltSpeed}=botRoles[veilId];
 return .13+.46*clamp(1-o.t*boltSpeed/range)
}
function waveTouches(o,q){
 const x=q.x-o.x,y=q.y-o.y,z=q.z+.54-o.z;
 const along=(x*o.vx+y*o.vy+z*o.vz)/botRoles[veilId].boltSpeed;
 if(abs(along)>.26||x*x+y*y+z*z-along*along>(waveRadius(o)+.23)**2)return false;
 return sight(o,{x:q.x,y:q.y,z:q.z+.54},0)
}
// Ten pellets, one damage budget. Project the pattern onto the horizontal
// aim plane used by the raycaster. Keep a single random sample per pellet.
function pelletOffset(i,jitter){
 return (i%5-2)*.034+(i<5?-.023:.023)+jitter*.016
}
// Aim the camera so the close-up's lower edge meets the monster's feet.
function grabPitch(frame,distance,rise,{mid,f}){
 const pitch=atan2(rise,max(distance,.35))+atan2(frame.Y+frame.s/2-mid,f);
 return Math.tan(clamp(pitch,-Math.atan(maxSlope),Math.atan(maxSlope)))
}
// The same rotation maps the view rays into the world and points back
// onto the screen. The lens never changes with the player's pitch.
function lens(w,h,slope,shake=0,zoom=1){
 const f=max(w*.51,h*.77)*zoom,mid=h*.51+shake,c=1/hypot(1,slope),s=slope*c;
 return {f,mid,c,s,
  project(forward,right,rise){
   const d=forward*c+rise*s;
   if(d<.09)return;
   return {d,X:w/2+f*right/d,Y:mid+f*(forward*s-rise*c)/d}
  },
  arcPoint(p,q,cs,sn,eye){
   const x=q.x-p.x,y=q.y-p.y;
   const point=this.project(x*cs+y*sn,y*cs-x*sn,q.z+.54-eye);
   if(point&&point.X>=0&&point.X<w&&point.Y>=0&&point.Y<h)return point
  }
 }
}
function fireGun(p,a,k,charge){
 const role=human(p)?null:botRoles[p.id];
 if(role?.delivery==='torch')return;
 const range=role?.range??weaponRange[k];
 const pitch=p===me?look:p.pitch||0;
 if(role?.delivery==='laser'&&k===1){
  const l=p.laser;
  if(!l)return;
  const muzzle={x:p.x,y:p.y,z:p.z+.54};
  let target;
  for(const q of players){
   if(q===p||q.dead||q.immune>0||cloaked(q)||!hostile(p,q))continue;
   const d=railDistance(muzzle,l.dx,l.dy,l.slope,q);
   if(d<=l.range&&hypot(dist(p,q),q.z-p.z)<=range&&sight(p,q)){
    target=q;l.range=d
   }
  }
  if(target)damage(target,p,role.key==='parallax'?14:power[k]*.78);
  return
 }
 if((role?.delivery==='projectile'||role?.delivery==='wave')&&k===1){
  const slope=p.aimLock?.slope??p.strike?.slope??(p.target?(p.target.z-p.z)/max(.1,dist(p,p.target)):0);
  if((role.key==='manta'||role.key==='the-widow'&&!p.broken)&&p.target){
   const d=max(.2,p.aimLock?.distance??dist(p,p.target));
   for(const wing of [-1,1]){
    const o=launchOrb(p,k,a,slope,role.boltSpeed,range);
    o.shape=role.key;o.wing=wing;o.curve={wing,angle:a,time:d*hypot(1,slope)/role.boltSpeed,age:0};
    o.x-=sin(a)*wing*.43;o.y+=cos(a)*wing*.43
   }
   return
  }
  if(role.key==='the-astronomer'&&!p.broken){
   for(const side of [-1,1])launchOrb(p,k,a+side*.046,slope,role.boltSpeed,range).shape=role.key;
   return
  }
  if(role.key==='mintmaster'&&!p.broken){
   for(const angle of [a-.19,a,a+.19])launchOrb(p,k,angle,slope,role.boltSpeed,range).shape=role.key;
   return
  }
  if(role.key==='whiteout'&&!p.broken){
   const hit=new Set();
   for(let i=-2;i<=2;i++){
    const o=launchOrb(p,k,a+i*.165,slope,role.boltSpeed,range);
    o.shape='whiteout';o.pierce=hit
   }
   return
  }
  const shot=launchOrb(p,k,a,slope,role.key==='foreman'?15:role.boltSpeed,range);
  if(p.id===skeletonId&&shotKinds.includes(role.key))shot.shape=role.key;
  if(role.delivery==='wave'){shot.wave=true;shot.charged=p.charged}
  return
 }
 // Use the unshaken view at fire time. Legacy peers use the standard 640x360 canvas.
 let view,cs,sn;
 if(k===4){
  view=p===me?lens(W,H-50,pitch):lens(p.cmd?.[8]??640,p.cmd?.[9]??310,pitch);
  cs=cos(a);sn=sin(a)
 }
 // Keep level auto-aim for keyboard play. When aiming steeply, don't let
 // a closer fighter on a different floor pull the shot off the crosshair.
 const checkPitch=k!==4&&human(p)&&(!!p.aimLock||abs(pitch)>=.38);
 const targets=players.filter(q=>{
  if(q===p||q.dead||(!human(p)&&cloaked(q))||!hostile(p,q)||q.immune>0)return false;
  const d=dist(p,q);
  if(hypot(d,q.z-p.z)>range)return false;
  if(view&&!view.arcPoint(p,q,cs,sn,p.z+.54))return false;
  if(checkPitch){
   if(abs(q.z-p.z-pitch*d)>.55+.08*d*hypot(1,pitch))return false
  }
  return sight(p,q)
 }).sort((b,c)=>dist(b,p)-dist(c,p));
 const onLine=(q,ang)=>abs(wrap(atan2(q.y-p.y,q.x-p.x)-ang))<Math.atan(.34/max(.1,dist(p,q)))+(human(p)?.022:0);
 if(k===4){
  p.arc={t:arcDuration,targets};
  for(const q of targets)damage(q,p,power[k]);
  return
 }
 const aim=targets.find(q=>onLine(q,a));
 if(k===2){
  // Looking sharply down deliberately bypasses auto-aim for rocket jumps.
  const slope=p.aimLock||pitch<=-.38?pitch:aim?(aim.z-p.z)/max(.3,dist(p,aim)):pitch;
  launchOrb(p,k,a,slope,10,range);return
 }
 const impact=()=>{
  const dx=cos(a)*.045,dy=sin(a)*.045,dz=pitch*.045;
  let x=p.x,y=p.y,z=p.z+.54;
  const step=hypot(dx,dy,dz);
  for(let d=step;d<=range;d+=step){
   if(blocksShot(x+dx,y+dy,z+dz)){spray(x,y,z,gold,k?3:7,1.2);break}
   x+=dx;y+=dy;z+=dz
  }
 };
 if(k===3){
  // Snapping to the center of a close target can bend a piercing shot
  // away from every fighter behind it. Assist only an otherwise empty ray.
  const muzzle={x:p.x,y:p.y,z:p.z+.54},dx=cos(a),dy=sin(a);
  const assist=!p.aimLock&&aim&&(!human(p)||!targets.some(q=>plasmaDistance(muzzle,dx,dy,pitch,q,charge)<Infinity));
  if(assist){
   p.shotAngle=atan2(aim.y-p.y,aim.x-p.x);
   launchRail(p,p.shotAngle,(aim.z-p.z)/max(.3,dist(p,aim)),charge)
  }
  else launchRail(p,a,pitch,charge);
  return
 }
 const dealt=new Map();
 for(let i=0;i<(k?1:10);i++){
  let angle=a+(k?(rand()-.5)*(k===5?.095:.021):pelletOffset(i,rand()-.5));
  let q=targets.find(q=>onLine(q,angle));
  if(q)dealt.set(q,(dealt.get(q)||0)+power[k]*(k===0?.1:1)*(human(p)?1:.78));
  else if(i===0)impact()
 }
 for(const [q,n] of dealt){
  // Full shotgun bonus inside 2.6 m, back to base pellet damage at 4 m.
  const close=k===0?clamp((4-hypot(dist(q,p),q.z-p.z))/1.4):0;
  damage(q,p,n*(1+.25*close))
 }
}
function inReach(p,d){
 if(d.collectAt>clock)return false;
 const armor=d.k==='a';
 const distance=dist(d,p);
 if(d.until)return human(p)&&distance<1.15&&abs(p.z-(d.z??ground(d.x,d.y)))<.55&&sight(p,d);
 if(distance>=(armor ? .8 : d.k==='i' ? .74 : .59))return false;
 const z=ground(d.x,d.y);
 // Collect armor throughout a jump, but never through a raised floor.
 if(armor&&p.air&&abs(ground(p.x,p.y)-z)<.55)return abs(p.z-z)<1.05;
 return abs(p.z-z)<.55
}
function botSupply(p,d){
 if(d.k!=='i'&&d.k!=='w')return true;
 const loadout=botRoles[p.id].loadout;
 return loadout.some((tier,i)=>slots[tier]===d.gun&&(!i||!p.broken))
}
function supplyCue(item,gun,elapsed){
 return {kind:item===medkitId?'health':item===vestId?'armor':'ammo',item,gun,elapsed}
}
function takeSupply(p,d){
 if(!human(p)&&!botSupply(p,d))return;
 let msg;
 if(d.k==='h'&&p.hp<100){
  const gain=min(d.until?20:40,100-p.hp);
  p.hp+=gain;msg='HEALTH +'+gain
 }
 if(d.k==='a'&&p.armor<armorCap){
  const gain=min(50,armorCap-p.armor);
  p.armor+=gain;msg='ARMOR +'+gain
 }
 if(d.k==='i')msg=replenish(p,d.gun,d.until?Math.ceil(refills[d.gun]/2):refills[d.gun]);
 if(d.k==='w')msg=takeWeapon(p,d.gun);
 if(msg&&human(p)&&d.k!=='w'){
  const item=d.k==='h'?medkitId:d.k==='a'?vestId:d.gun;
  if(p.peer)p.collection={at:quant(clock),item};
  if(p===me&&!room)p.supplyPickup=supplyCue(item,p.gun,0)
 }
 if(msg&&p===me){flash=.16;notify(msg);sound(d.k==='w'?'power':d.k==='i'?'ammo':'pick')}
 return msg
}
function riftSound(point,listener){
 if(listener.dead||mode!=='play'||document.hidden)return;
 sound('rift',.9,{...point,z:ground(point.x,point.y)},listener)
}
function warnOfSpawn(p,id,point){
 if(point)p.rift={point,id};
 else openRift(p,id);
 if(!room)riftSound(p.rift.point,me)
}
function tick(dt){
 advanceRocketBursts(dt);
 clock+=dt;flash=max(0,flash-dt);ouch=max(0,ouch-dt);kick=max(0,kick-3.8*dt);swap=max(0,swap-dt);hit-=dt;noteTime-=dt;
 advanceFlinch(dt);
 updatePowerDrop();
 while(enemyDrops.length&&enemyDrops[0].until<=clock)enemyDrops.shift();
 advanceWeapons();
 for(const d of drops){
  if(d.t<=0)continue;
  if(d.k==='w'&&cacheIndex[d.gun]>lastUnlocked){
   d.t=arsenal[d.gun].unlock-roundElapsed();
   continue
  }
  if((d.t-=dt)<=0&&d.k==='w')relocate(d)
 }
 for(let p of players){
 if(winner)return;
 fadeArc(p,dt);
 if(p.dead){
  if(!p.executed||!grabbed(p))gravity(p,dt);
  p.dead-=dt;
  if(!human(p)&&!p.rift&&p.dead<=riftTime)warnOfSpawn(p,reinforcement(p));
  if(p.dead<=0){
   if(p.paused){p.dead=awaitingResume;continue}
   if(p.rift){
    // If someone stepped onto the opening, warn again at a clear start.
    if(players.some(q=>q!==p&&!q.dead&&dist(q,p.rift.point)<.7)){
     p.dead=riftTime;warnOfSpawn(p,p.rift.id);continue
    }
    p.id=p.rift.id
   }
   spawn(p)
  }
  continue
 }
 p.cool-=dt;p.burst-=dt;p.hurt-=dt;p.immune-=dt;
 if(!p.peer&&p.burst<=-.07)p.shotAngle=null;
 if(p.mag)for(const k of ranks){
  if(p.mag[k]===0&&p.ready[k]<=clock)fillMagazine(p,k)
 }
 if(human(p)&&!room?.privateMatch)trackPost(p,dt);
 // Stun stops the AI, but a grabbed monster must also resist shoves and gravity.
 if(p.stagger>clock&&grabbed(p))continue;
 if(p.shove){
  // Integrate a fading impulse through normal wall and ledge collision.
  const s=p.shove,step=min(dt,s.t),push=75*step*(s.t-step/2);
  move(p,s.x*push,s.y*push);
  if((s.t-=step)<=0)p.shove=null
 }
 if(p.finish)advanceFinish(p,dt);
 else if(p===me){
 let f=+!!(keys.KeyW||keys.ArrowUp)-!!(keys.KeyS||keys.ArrowDown),l=+!!keys.KeyD-!!keys.KeyA;
 p.angle=wrap(p.angle+dt*2.7*(+!!keys.ArrowRight-!!keys.ArrowLeft));
 drive(p,dt,f,l,keys.ShiftLeft||keys.ShiftRight);
 trigger(p,dt,mouse||keys.KeyJ,held);held=false
 }else if(p.peer)remote(p,dt);else{bot(p,dt);monsterBreath(p)}
 if(human(p)||botRoles[p.id].movement!=='flying')gravity(p,dt);
 if(p.pound&&!p.air)landPound(p);
 if(p.finish||p.pound)continue;
 if(powerDrop?.x!=null)claimPower(p);
 if(p!==me&&p.id===impId)continue;
 for(const d of drops)if(d.t<=0&&inReach(p,d)&&takeSupply(p,d))d.t=supplyDelay(d);
 if(human(p))for(let i=enemyDrops.length-1;i>=0;i--){
  const d=enemyDrops[i];
  if(inReach(p,d)&&takeSupply(p,d))enemyDrops.splice(i,1)
 }
 }
 if(!winner&&clock>=nextAirCheck)callGunship();
 if(!winner&&clock>=nextPatrol)patrolQuietLane();
 if(rails.length)advanceRails(dt);
 if(zones.length)advanceZones(dt);
 for(let o of orbs){
 const step=min(dt,o.t),old={x:o.x,y:o.y,z:o.z};
 o.x+=step*o.vx;o.y+=step*o.vy;o.z+=step*o.vz;o.t-=step;
 if(o.curve){
  const c=o.curve;
  // Ease inward from the wings, cross the original aim point, then separate.
  const offset=u=>.43*(1-u)+.63*sin(Math.PI*u);
  const delta=c.wing*(offset(min(1.5,(c.age+step)/c.time))-offset(min(1.5,c.age/c.time)));
  c.age+=step;o.x-=sin(c.angle)*delta;o.y+=cos(c.angle)*delta
 }
 // Test the swept segment too. A fast vertical shot can cross an entire slab in one tick.
 const blocked=blocksShot(o.x,o.y,o.z)||(o.curve||activeLevel.spans.length)&&!sight(old,o,0);
 if(!blocked&&o.pierce)for(const q of players){
  if(!q.dead&&q!==o.owner&&!o.pierce.has(q)&&hostile(o.owner,q,o.sourceId)&&dist(o,q)<.36&&abs(o.z-q.z-.54)<.58){
   o.pierce.add(q);damage(q,o.owner,18,false,o)
  }
 }
 const target=!blocked&&!o.pierce&&players.find(q=>!q.dead&&q!==o.owner&&hostile(o.owner,q,o.sourceId)&&
  (o.wave?waveTouches(o,q):dist(o,q)<.42&&abs(o.z-q.z-.54)<.58));
 if(blocked||target||o.t<=0){
 if(blocked)Object.assign(o,old)
 if(o.gun===1){
  if(target)damage(target,o.owner,o.curve||o.shape==='the-astronomer'?14:o.shape==='orrery'?12:o.shape==='foreman'?7:power[1]*.78,false,o);
  boltImpact(o);o.t=0;continue
 }
 rocketImpact(o);
 const origin={x:o.x,y:o.y,z:o.z-.53};
 for(let q of players){
 let distance=hypot(dist(q,o),o.z-q.z-.54);
 if(!q.dead&&distance<rocketRadius&&sight(origin,q)){
  damage(q,o.owner,(1-distance/rocketRadius)*(q===o.owner?74:power[2]),o.berserkShot,o);
  if(q===o.owner&&human(q)&&!q.dead&&q.z<4.6&&distance<1.85&&o.vz<=-3.8&&o.z<=q.z+.25){
   const scale=5/max(.25,dist(q,o));
   q.vx+=(q.x-o.x)*scale;q.vy+=(q.y-o.y)*scale;
   q.lift=0;q.air=q.boost=true;q.vz=min(8.4,sqrt(max(0,30*(4.6-q.z))));
   if(q===me)notify('ROCKET JUMP')
  }
 }
 }
 spray(o.x,o.y,o.z,'#ff6212',36,4);spray(o.x,o.y,o.z,'#fff478',20,3);sound('explode',1,origin);o.t=0
 }
 }
 orbs=orbs.filter(o=>o.t>0);
 for(let h of particles){h.t-=dt;
 if(h.reward){
  const k=clamp(dt/(h.t+dt));
  h.x+=(me.x-h.x)*k;h.y+=(me.y-h.y)*k;h.z+=(me.z+.45-h.z)*k;continue
 }
 h.x+=h.vx*dt;h.y+=h.vy*dt;h.z+=h.vz*dt;h.vz-=dt*6}
 particles=particles.filter(h=>h.t>0&&!blocksShot(h.x,h.y,h.z));
 advanceRemains(dt);feed=feed.filter(h=>(h.t-=dt)>0);
}

let frame,depth,pixels,rises,slopes,fw,fh,viewId=0;
let gpu,gpuLoad,prepareGPU;
function disableGPU(error){
 gpu?.close();
 gpu=prepareGPU=null;
 console.warn('Using Canvas for scenery',error)
}
// The per-frame stamp invalidates old bearings even when a scale change
// assigns a different ray to a slot. Keep the scratch buffers across resizes.
const viewProfiles=[];
let resolution;
let reduced,depthAt,displayWidth,displayHeight;
let bearingKeys,skyRows,cachedPitch,cachedMid,cachedF;
// Adaptive scale changes often reverse a few frames later. Keep one set
// of backing stores at the largest size used by this viewport. Every
// resize still gets a fresh frame identity and tightly packed rows.
function sizeScene(rw,rh,w,h,downscaled){
 const changed=displayWidth!==w||displayHeight!==h;
 const count=rw*rh;
 if(changed||pixels.buffer.byteLength<count*4){
  frame=ctx.createImageData(rw,rh);
  depth=new Float32Array(count);
  bearingKeys=new Uint16Array(count);
  skyRows=new Float32Array(count);
  rises=new Float64Array(rh);slopes=new Float64Array(rh)
 }else{
  frame=new ImageData(new Uint8ClampedArray(pixels.buffer,0,count*4),rw,rh);
  depth=new Float32Array(depth.buffer,0,count)
 }
 pixels=new Uint32Array(frame.data.buffer,0,count);
 if(!downscaled)reduced=null;
 else if(changed||!reduced||rw>reduced.canvas.width||rh>reduced.canvas.height)reduced=surface(rw,rh);
 depthAt=scenery.depthLookup(depth,rw,rh,w,H);
 cachedPitch=null;
 fw=rw;fh=rh;displayWidth=w;displayHeight=h
}
const backdrop={},maskView={};
// Match the GPU's linear sampler: wrap at the meridian and clamp the
// poles. Blend packed red/blue together and green separately.
function skyMix(a,b,t){
 const u=256-t;
 return (((a&0xff00ff)*u+(b&0xff00ff)*t)>>>8&0xff00ff)|
  (((a&0xff00)*u+(b&0xff00)*t)>>>8&0xff00)
}
function sampleSky({pixels,width,height,repeats},turn,v){
 const u=turn*repeats;
 const x=(u-floor(u))*width-.5,y=clamp(v*height-.5,0,height-1);
 const left=floor(x),top=floor(y),a=left<0?width-1:left,b=left+1===width?0:left+1;
 const row=top*width,next=top===height-1?row:row+width,t=floor((x-left)*256);
 return 0xff000000|skyMix(skyMix(pixels[row+a],pixels[row+b],t),
  skyMix(pixels[next+a],pixels[next+b],t),floor((y-top)*256))
}
// Art follows activation, never speculative preparation of the next map.
let drawFighter,model,modelAspect,createPilotMotion,mapSprites;
// Feet stay on the projected floor. Body collision and weapon traces are unchanged.
const actorHeights=[1.1,.78*1.14,1.02*1.08,1.04*1.1,.91*1.17,1.1*1.08];
let pickupSprites,plates,fieldArt,portals,equipArt,pickupFrames;
function showArt(art){
 if(currentArt===art)return;
 const sameGear=currentArt?.hands===art.hands;
 currentArt=art;
 equipArt(art,slots,surface);
 if(sameGear)return;
 pickupSprites=capacities.map((_,k)=>k===ranks[0]?null:pickupFrames(k,tierColors[rank(k)-1],surface));
}

const testColor=(r,g,b)=>(255<<24)|(min(255,b|0)<<16)|(min(255,g|0)<<8)|min(255,r|0);
function shade(c,v,light){
 return testColor((c&255)*v*(light&1023)+6,((c>>8)&255)*v*((light>>10)&1023)+4,((c>>16)&255)*v*(light>>20)+9)
}
// Only the guard bar and anchor move independently of the badge.
// Keep one painted badge per network slot, including the resolved avatar.
const badgePanels=[];
function drawBadges(labels,width,height){
 const boxes=scenery.badgeBoxes(labels,width,height);
 for(const {x,y,w,h,anchor,q} of boxes){
  const tip=clamp(anchor.x,x+5,x+w-5);
  if(anchor.y>y+h+7)line(tip,y+h,anchor.x,anchor.y-2,palette(q)[1]);
 }
 for(const {x,y,w,h,anchor,q,marked} of boxes){
  const paint=palette(q),rim=marked?'#ff7438':paint[1],tip=clamp(anchor.x,x+5,x+w-5);
  const avatar=visibleSuit(q),tier=rank(heldWeapon(q));
  let panel=badgePanels[q.slot];
  if(!panel||panel.name!==q.name||panel.paint!==paint||panel.marked!==marked||
     panel.tier!==tier||panel.avatar!==avatar||panel.theme!==currentArt.id){
   const previous=g;
   g=panel?.image.width===w+2?panel.image.getContext('2d'):surface(w+2,h+2);
   g.imageSmoothingEnabled=false;
   rect(0,0,w+2,h+2,'#090710');
   rect(1,1,w,h,marked?'#611011f5':'#10101bef');
   rect(1,1,w,1,rim);
   rect(1,2,3,h-1,paint[0]);
   scenery.badgeLoadout(g,1,1,w,q,paint,suitArt,currentArt,tier,avatar);
   if(marked)skull(27,11,.48,'#ffe799','#c22910');
   txt(q.name,marked?34:24,7,1,'#fff7e2','left',1);
   panel=badgePanels[q.slot]={image:g.canvas,name:q.name,paint,marked,tier,avatar,theme:currentArt.id};
   g=previous
  }
  g.drawImage(panel.image,x-1,y-1);
  const guard=spawnGuard(q);
  if(guard)rect(x,y+h-2,round(w*guard),2,'#58efb9');
  poly('#090710',tip-5,y+h,tip+5,y+h,tip,y+h+5);
  poly(rim,tip-3,y+h,tip+3,y+h,tip,y+h+3)
 }
}
// Use the same muzzle diameter while charging and on the frame of release.
function plasmaBall(x,y,r,time){
 glow(x,y,r*1.85,'#9317ffda');
 g.drawImage(powerArt.plasmaFrame(time),x-r,y-r,2*r,2*r);
 glow(x,y,r*.54,'#ffffff')
}
const muzzleRadius=(power,scale)=>14*scale*plasmaRadius(power);
// A straight-on shot projects to a single pixel at the crosshair. Draw its
// near end in weapon space, then converge on the projected world-space tip.
function railDischarge(r,ox,muzzle,tipX,tipY,scale){
 const t=r.age,impact=t-r.range/railSpeed,fade=clamp(1-max(0,impact)/railTail);
 const progress=1-(1-clamp(t/min(.16,max(.04,r.range/railSpeed))))**2;
 const x=ox+(tipX-ox)*progress,y=muzzle+(tipY-muzzle)*progress;
 const size=muzzleRadius(r.charge,scale),radius=size*(1-.42*progress);
 const tail=clamp((t-.14)/.19);
 const sx=ox+(x-ox)*tail,sy=muzzle+(y-muzzle)*tail;
 g.save();g.globalAlpha=fade;
 const length=hypot(x-sx,y-sy);
 if(length>scale&&fade>0){
  const u=(y-sy)*radius/length,v=(sx-x)*radius/length;
  const beam=g.createLinearGradient(x-u,y-v,x+u,y+v);
  for(const [stop,color] of [[0,'#6a00ff00'],[.08,'#9b00ffc0'],[.23,'#5411f9'],[.36,'#868aff'],[.46,'#ebffff']]){
   beam.addColorStop(stop,color);beam.addColorStop(1-stop,color)
  }
  glow(sx,sy,radius*2.7,'#a32cffda');
  line(sx,sy,x,y,beam,radius*2);
  g.drawImage(powerArt.plasmaFrame(t+.2),sx-radius*.68,sy-radius*.68,radius*1.36,radius*1.36);
  glow(sx,sy,radius,'#affaff');
  powerArt.filaments(g,sx,sy,x-sx,y-sy,radius,t)
 }
 plasmaBall(x,y,radius,t);
 powerArt.plasmaBurst(g,ox,muzzle,size,t);
 if(impact>=0){
  powerArt.plasmaBurst(g,x,y,radius*1.6,impact);
  const wave=radius*(1+3*(1-fade*fade));
  g.beginPath();g.arc(x,y,wave,0,TAU);
  g.lineWidth=scale*5*fade;g.strokeStyle='#841affaa';g.stroke();
  g.lineWidth=scale;g.strokeStyle='#b8ffff';g.stroke()
 }
 g.restore()
}
// Keep the bolt rooted in the first-person orb. Project other endpoints
// from the fighters, including the last position of a lethal hit.
function drawLightning(camera,m,cs,sn,eye,ox,muzzle,size,view=m){
 function endpoint(p){
  if(p===m)return {X:ox,Y:muzzle};
  const point=camera.arcPoint(view,renderPose(p),cs,sn,eye);
  if(point&&depthAt(floor(point.X),floor(point.Y))+.08>=point.d)return point
 }
 for(const p of players){
  if(!p.arc)continue;
  const from=endpoint(p);
  if(!from)continue;
  g.save();g.lineJoin='round';g.globalAlpha=clamp(p.arc.t*15);
  for(const q of p.arc.targets){
   const to=endpoint(q);
   if(!to)continue;
   const dx=to.X-from.X,dy=to.Y-from.Y,length=max(1,hypot(dx,dy));
   const steps=clamp(round(length/(12*size)),6,32);
   // Flicker without consuming the simulation's random sequence.
   const phase=floor(p.arc.t*32)+q.slot*13;
   const tint=currentArt.flashes[4];
   g.beginPath();g.moveTo(from.X,from.Y);
   for(let i=1;i<steps;i++){
    const u=i/steps;
    const jitter=(sin(i*4.2+phase)+.6*sin(i*13.9-phase))*min(8*size,length*.12);
    g.lineTo(from.X+dx*u-dy/length*jitter,from.Y+dy*u+dx/length*jitter)
   }
   g.lineTo(to.X,to.Y);
   for(const [width,color] of [[10,tint+'55'],[4,tint],[1.6,'#efffff']]){
    g.lineWidth=width*size;g.strokeStyle=color;g.stroke()
   }
   glow(to.X,to.Y,19*size,tint+'ee')
  }
  g.restore()
 }
}
function chargeDisplay(p,ox,bottom,size,y){
 const power=railStrength(p);
 if(!power||p.gun!==3)return;
 const r=muzzleRadius(power,size);
 plasmaBall(ox,y,r,viewTime);
 for(let i=0;i<8;i++){
  const a=i*TAU/8+clock*5,d=r*(1.12+.4*((i/8-clock*1.7%1+1)%1));
  line(ox+d*cos(a),y+d*sin(a),ox+d*.86*cos(a),y+d*.86*sin(a),'#ffd9ff',size)
 }
 const bar=round(58*size),top=bottom-70*size;
 rect(ox-bar/2-2,top-2,bar+4,8,'#10051f');
 rect(ox-bar/2,top,bar,4,'#472467');
 rect(ox-bar/2,top,bar*power,4,power===1?'#ffffff':currentArt.flashes[5]);
 if(power===1)glow(ox,bottom-30*size,36*size,currentArt.flashes[5]+'bb')
}
let lavaSea,lavaBake;
// Each frame is a view into the same six-column sheet. Read it once per match load.
const portalWidth=128,portalHeight=184,portalColumns=6,portalStride=portalWidth*portalColumns;
function portalPixels(sheet){
 if(sheet.width!==portalStride||sheet.height!==portalHeight*4)throw Error('Invalid travel portal sheet');
 const art=surface(sheet.width,sheet.height);
 art.drawImage(sheet,0,0);
 // Bake sparks into the vortex once. Each flare breaks into a trail
 // and falls into the aperture independently of the swirling light.
 for(let frame=0;frame<24;frame++){
  const cx=frame%portalColumns*portalWidth+64,cy=floor(frame/portalColumns)*portalHeight+92;
  for(let i=0;i<12;i++){
   const age=(frame+2*i)%12,angle=i*2.4;
   if(age>9)continue;
   const r=1-age*age/100,x=cx+round(34*r*cos(angle)),y=cy+round(51*r*sin(angle));
   const reach=[1,3,5,3,1,1,1,1,0,0][age];
   art.fillStyle=age<4?'#b0fcff':'#65dfff';
   art.fillRect(x-reach,y,reach*2+1,2);art.fillRect(x,y-reach,2,reach*2+1);
   art.fillStyle='#ffffff';art.fillRect(x,y,2,2);
   if(age>=4){
    art.fillStyle='#94edff';
    for(let j=1;j<4;j++)art.fillRect(x+round(3*j*cos(angle)),y+round(4*j*sin(angle)),2,2)
   }
  }
 }
 return new Uint32Array(art.getImageData(0,0,sheet.width,sheet.height).data.buffer)
}
function portalOffset(time){
 const frame=floor(time*16)%24;
 return frame%portalColumns*portalWidth+floor(frame/portalColumns)*portalHeight*portalStride
}
// A pitched screen column crosses several bearings. Cache a vertical
// profile per bearing and sample it by elevation, including past vertical.
// The base terrain contributes a riser and floor. Suspended slabs can
// also split an existing run, leaving a separate opening below the face.
function rayProfile(){
 const length=D*4+2;
 return {dx:0,dy:0,cursor:0,low:0,high:0,faceDepth:0,index:0,
  masonryBase:Infinity,sky:0,scale:0,stamp:0,u:0,portal:-1,riser:0,
  lt:0,base:0,shadow:0,v:0,col:null,damage:null,blood:null,fade:0,overlays:[],
  surface:null,plainArt:null,
  slope:new Float64Array(length),cell:new Int16Array(length),
  front:new Float32Array(length)}
}
function renderCells(level){
 const {terrain,map,steps,travel,id}=level,theme=layouts[id].theme,ice=theme===1,mill=theme===2;
 const dressCell=level.art?.dressCell;
 const gates=new Map();
 for(const [x,y,dx,dy] of layouts[id].portals)gates.set(x+dx+(y+dy)*N,travel[x+y*N]);
 let highest=-Infinity;
 const cells=Array.from(terrain,(height,idx)=>{
  const bx=(idx%D)>>1,by=floor(idx/D)>>1,kind=map[by][bx],solid='#PBWT'.includes(kind);
  const base=solid?terrain[indexAt(bx+.5,by+.5)]:height;
  const span=level.spans[idx],top=span?.top??(solid?base+wallHeight(kind,bx,by,id):base);
  highest=max(highest,top);
  const tile=travel[bx+by*N];
  const plateArt=tile?.tier?fieldArt[tile.tier].pixels:tile&&!tile.exit?plates[tile.dx===1?0:tile.dy===1?1:tile.dx===-1?2:3]:null;
  const grate=theme===5?!!span:theme===4?!solid&&top>=2.16:theme===3?!solid&&top>1.08:ice?top>.36:mill?top>.36&&(bx===inset+17||by===inset+3||top<1):!solid&&((abs(bx-centerTile)<2&&abs(by-centerTile)<2)||(abs(by-centerTile)<2&&abs(bx-centerTile)===4));
  // Classify static trim once per map. Live effects still get first pass on every tile.
  const plain=!(theme===5&&bx===18)&&!(theme===3&&base===0)&&!plateArt&&kind!=='~'&&!span&&!steps[idx]&&kind!=='=';
  // Give every tile the same fields before the renderer starts sampling it.
  const cell={bx,by,kind,solid,base,top,plain,texScale:solid?128/(top-base):0,tileIndex:bx+by*N,span,
   emissive:ice?kind==='T'||kind==='B':kind==='T'||kind==='W',gate:gates.get(bx+by*N),plateArt,ramp:!!plateArt&&!tile.tier,grate,tread:steps[idx]&&!solid,
   wallArt:null,riserArt:null,floorArt:null,under:false,ceiling:false,longTread:false,reverse:false,lower:null,soffit:null}
  if(cell.tread){
   const stride=steps[idx]===1?D:1;
   const half=steps[idx]===1?floor(idx/D)%2:idx%2;
   cell.longTread=height===terrain[idx+(half?-stride:stride)];
   cell.reverse=terrain[idx+stride]<terrain[idx-stride]
  }
  if(span){
   cell.lower={...cell,top:span.low,base:span.low,under:true,plateArt:null,grate:false};
   cell.soffit={...cell.lower,top:span.bottom,ceiling:true};
   if(span.kind!=='crypt')cell.grate=ice||mill||span.kind==='choir'||theme===4
  }
  if(dressCell){
   dressCell(cell);
   if(span){dressCell(cell.lower);dressCell(cell.soffit)}
  }
  return cell
 });
 level.highest=highest;
 return cells
}
// Replace only (lo,hi] in the ordered profile. Preserve sky gaps as well
// as partial walls. The same depth runs feed level and pitched views.
function coverRun(ray,n,lo,hi,idx,face){
 if(!(hi>lo))return n;
 const {slope,cell,front}=ray;
 let a=0;
 while(slope[a]<=lo)a++;
 let b=a;
 while(slope[b]<=hi&&b<n)b++;
 const split=lo>-Infinity&&(!a||slope[a-1]<lo);
 const dest=a+1+Number(split);
 // Move the three short, overlapping runs together, including the sky
 // sentinel. A split can grow the run, while a wider slab can shrink it.
 const shift=dest-b;
 if(shift>0){
  for(let i=n;i>=b;i--){
   slope[i+shift]=slope[i];cell[i+shift]=cell[i];front[i+shift]=front[i]
  }
 }else if(shift<0){
  for(let i=b;i<=n;i++){
   slope[i+shift]=slope[i];cell[i+shift]=cell[i];front[i+shift]=front[i]
  }
 }
 if(split){slope[a]=lo;a++}
 slope[a]=hi;cell[a]=idx;front[a]=face;
 return n+dest-b
}
function traceProfile(ray,m,eye,dx,dy,cells,highest){
 const ceiling=highest-eye;
 let X=floor(m.x*2),Y=floor(m.y*2);
 const sx=dx<0?-1:1,sy=dy<0?-1:1,tx=abs(.5/(dx||1e-10)),ty=abs(.5/(dy||1e-10));
 let rx=(dx<0?m.x*2-X:X+1-m.x*2)*tx,ry=(dy<0?m.y*2-Y:Y+1-m.y*2)*ty;
 let d=0,side=false,high=-Infinity,n=0,count=0;
 const {slope,cell,front,overlays}=ray;
 ray.dx=dx;ray.dy=dy;ray.cursor=0;ray.low=Infinity;ray.high=-Infinity;
 ray.sky=atan2(dy,dx)/TAU;
 ray.scale=1/sqrt(dx*dx+dy*dy);
 while(X>=0&&X<D&&Y>=0&&Y<D){
  const pos=X+Y*D,span=cells[pos].span,idx=span?pos+D*D:pos,z=span?span.low:cells[pos].top;
  const end=min(rx,ry),height=z-eye;
  if(span&&end>d){
   const cap=span.top-eye,base=span.bottom-eye;
   const lo=base>0?base/end:d?base/d:-Infinity;
   const hi=cap<0?cap/end:d?cap/d:Infinity;
   if(hi>high){
    const part=overlays[count++]??={};
    part.pos=pos;part.lo=max(high,lo);part.hi=hi;
    part.bottom=d?base/d:base>0?Infinity:-Infinity;
    part.top=d?cap/d:part.bottom;
    part.face=side?-d:d
   }
  }
  if(d>0&&height>high*d+1e-8){
   // Signed distance also encodes which wall was crossed.
   slope[n]=high=height/d;cell[n]=idx;front[n++]=side?-d:d
  }
  // A diagonal can graze two equal treads at the same distance. Use
  // the riser tolerance so rounding cannot append a duplicate slope.
  if(height<0&&height>high*end+1e-8){
   slope[n]=high=height/end;cell[n]=idx;front[n++]=0
  }
  // Once a rising sightline clears the tallest cell, nothing farther
  // away can add a visible surface. Downward rays still need the floor.
  if(high>=0&&high*end>=ceiling)break;
  side=rx>=ry;
  if(side){Y+=sy;d=ry;ry+=ty}else{X+=sx;d=rx;rx+=tx}
 }
 slope[n]=Infinity;cell[n]=-1;front[n]=0;
 while(count){
  const {pos,lo,hi,bottom,top,face}=overlays[--count];
  if(n+5>=ray.slope.length){
   for(const key of ['slope','cell','front']){
    const data=ray[key];ray[key]=new data.constructor(data.length*2);ray[key].set(data)
   }
  }
  if(bottom>0)n=coverRun(ray,n,lo,min(hi,bottom),pos+2*D*D,0);
  if(face)n=coverRun(ray,n,max(lo,bottom),min(hi,top),pos,face);
  if(top<0)n=coverRun(ray,n,max(lo,top),hi,pos,0)
 }
}
function profileCell(cells,idx){
 if(idx<D*D)return cells[idx];
 return idx<2*D*D?cells[idx-D*D].lower:cells[idx-2*D*D].soffit
}
// Draw in the plane normal to travel, so a side view shows the spacing
// between pulses and a head-on view shows the full width of the attack.
// All edges use the world depth buffer, including the far side of a ring.
function floorArc(o,r,start,arc,color,width,segment,n,z=.025){
 let last;
 for(let i=0;i<=n;i++){
  const a=start+arc*i/n;
  last=segment(last,o.x+cos(a)*r,o.y+sin(a)*r,o.z+z,color,width,width<.02?.72:1)
 }
}
function projectRocketBurst(o,segment,project,compact){
 const {x,y,z,age}=o,t=clamp(age/rocketBurstTime),fade=1-t*t;
 // The leading edge reaches the damage boundary in 120 ms, then fades in place.
 const radius=rocketRadius*(1-(1-clamp(age/.12))**3);
 // Show the footprint at a fighter's feet. At chest height the circle
 // would collapse to a line for anyone standing on the same floor.
 const floorZ=surfaceZ(x,y,activeLevel,z);
 const ringZ=z-floorZ<.8?floorZ+.08:z;
 // Match the small clearance used by the damage ray, even when a snapshot
 // rounds a ground impact down to the height of the floor.
 const origin={x,y,z:z+.01};
 const n=compact?32:64;
 let last;
 for(let i=0;i<=n;i++){
  const a=TAU*i/n,edge={x:x+radius*cos(a),y:y+radius*sin(a),z:origin.z};
  // Break the ring at cover instead of connecting points across a wall.
  last=sight(origin,edge,0)?segment(last,edge.x,edge.y,ringZ,'#ff650b',.035*fade,fade):null
 }
 // Throw burning fragments into the same sphere, including above floor hits.
 const count=compact?12:24,frame=min(10,floor(t*11));
 for(let i=0;i<count;i++){
  const a=i*2.4,h=1-(2*i+1)/count,r=sqrt(1-h*h);
  const reach=radius*(.72+.28*sin(i*7)**2);
  const p={x:x+reach*r*cos(a),y:y+reach*r*sin(a),z:z+reach*h};
  if(!sight(origin,p,0))continue;
  const tail=segment(null,x+(p.x-x)*.74,y+(p.y-y)*.74,z+(p.z-z)*.74);
  segment(tail,p.x,p.y,p.z,'#ff8b14',.024,fade);
  if(frame<7||i%4>frame-7)project(p,p.z,.27,items.nozzle[(frame+i)&7],{jet:true})
 }
 const core=2.1;
 project(o,z,core,items.fireball[frame],{jet:true,light:frame<6?'#ff6800bb':null});
 for(let i=0;i<(compact?5:10);i++){
  const a=i*2.4,r=radius*(.17+.28*t),h=radius*(.19*sin(i*4.6)+.32*t);
  const p={x:x+r*cos(a),y:y+r*sin(a),z:z+h};
  if(sight(origin,p,0))project(p,p.z,core*(.34+.055*(i%4)),items.fireball[min(10,frame+i%3)],{jet:true})
 }
}
// Let the center fire burn out after the last snapshot of the strike.
// The arena still retires the damage zone 100 ms after the center hits.
const laneFlash=.4;
function projectZones(segment,project,compact){
 let active;
 for(const o of zones){
  if(o.kind==='the-astronomer'&&o.age>=0)active=o;
  projectZone(o,segment,project,compact)
 }
 if(active){
  if(meridianFlare?.zone!==active)meridianFlare={zone:active,start:clock-active.age};
  return
 }
 if(!meridianFlare)return;
 const age=clock-meridianFlare.start;
 if(age<hazards['the-astronomer'].duration-.001||age>=.55+laneFlash)meridianFlare=null;
 else projectZone({...meridianFlare.zone,age},segment,project,compact)
}
function projectZone(o,segment,project,compact){
 const {kind,age,x,y,z}=o,rule=hazards[kind],n=compact?16:32;
 if(kind==='piston')return powerArt.projectStomp(o,rule,segment,project,compact,sight);
 const r=rule.radius;
 // Thorns and ice spires both hold the full spike during contact.
 const spike=age<.075?max(0,floor(age*40)):max(3,7-floor(max(0,rule.duration-age)*40));
 if(kind==='the-astronomer'){
  const a=meridianAngle(o),dx=cos(a),dy=sin(a);
  for(const offset of [-1.2,0,1.2]){
   const phase=offset?age:age-.55;
   if(phase<-.9||phase>=laneFlash||!offset&&age<0)continue;
   const color=phase>-.19?'#ff6020':'#ffb52e';
   const fade=clamp(1-phase/laneFlash);
   for(const edge of phase<0?[-.25,.25]:[0]){
    let last;
    for(let i=0;i<=24;i++){
     const along=i*.25-3,b=offset+edge;
     const pt={x:x+along*dx-b*dy,y:y+along*dy+b*dx,z};
     if(pt.x<0||pt.y<0||pt.x>=N||pt.y>=N||!sight(o,pt,.1)||abs(surfaceZ(pt.x,pt.y,activeLevel,z)-z)>.18){last=null;continue}
     if(phase<0){
      last=segment(last,pt.x,pt.y,z+.025,color,.04,1);
      continue
     }
     // Lift the beam above the roots of the fire so the core is visible
     // from the player's eye. Gaps in cover break both beam and corona.
     const beamZ=z+.84+.12*fade;
     last=segment(last,pt.x,pt.y,beamZ,'#23cbff',.067,min(1,fade*2),'#ffffee',true);
     if(i===0||i===24)project(pt,beamZ,.53,items.sun[floor(phase*24)&7],{jet:true,bodyAlpha:fade});
     if(!compact||i%2===0){
      const h=(1.16+.42*sin(i*1.93+phase*24)+.26*cos(i*4.4))*min(1,fade*2);
      const frame=(floor(phase*24)+i*3)&7;
      project(pt,z+.095+h*.41,h,items.corona[frame],{jet:true,aspect:compact?1:.7,bodyAlpha:min(.9,fade*1.8)})
     }
    }
   }
  }
  return
 }
 if(kind==='vesper'||kind==='the-widow'){
  const inner=rule.inner||0,tint=inner?'#ceff38':'#ff2a42';
  const frames=kind==='vesper'?items.thorns:items.briars;
  if(inner)floorArc(o,inner,0,TAU,tint,.05,segment,n);
  floorArc(o,r,0,TAU,tint,.05,segment,n);
  if(age<0)floorArc(o,inner+(r-inner)*clamp(-age/rule.delay),0,TAU,'#fff797',.014,segment,n);
  if(age>=0)for(let i=0;i<n;i++){
   const a=TAU*i/n,d=inner+(r-inner)*((i*7)%n)/n;
   const h=inner?.85:1.28-.52*d/r+.15*sin(i*3.6);
   project({x:x+d*cos(a),y:y+d*sin(a)},z+h*.47,h,frames[i%3][spike])
  }
  return
 }
 if(kind==='tally'||kind==='mintmaster'){
  const u=clamp(1+age/rule.delay);
  floorArc(o,r,0,TAU,'#ffc01b',.05,segment,n);
  if(age<0&&u>0)floorArc(o,r*(1-u),0,TAU,'#fff797',.014,segment,n);
  const {press,strike}=activeLevel.art.attacks[kind];
  // The impact frame adds room for sparks around the same 96-pixel press.
  if(age<0)project(o,z+.36+2.7*(1-u*u),.72,press);
  else project(o,z+.24,.96,strike[min(4,floor(age*30))]);
  return
 }
 if(kind==='whiteout'){
  if(age<0){
   const u=clamp(1+age/rule.delay);
   // Frost splinters rise along the seam just ahead of the rupture.
   if(u>0){
    const h=.09+.32*u;
    project(o,z+h*.48,h,items.spires[1][3],{jet:true})
   }
  }else{
   for(let i=-1;i<=1;i++){
    const h=i?.84:1.55;
    project({x:x+i*.24,y:y-i*.18},z+h*.46,h,items.spires[i+1][spike])
   }
  }
  return
 }
 powerArt.projectFire(o,rule,segment,project,compact,viewTime);
 if(age<0&&kind!=='high-judge'){
  const bomb=kind==='thurible',u=clamp(1+age/rule.delay);
  const arc=bomb?1.14:3.4,dx=x-o.fromX,dy=y-o.fromY,dz=z-o.fromZ;
  const q={x:o.fromX+dx*u,y:o.fromY+dy*u};
  const threat={vx:dx/rule.delay,vy:dy/rule.delay,vz:(dz+4*arc*(1-2*u))/rule.delay};
  project(q,o.fromZ+dz*u+4*u*(1-u)*arc,.42,bomb?powerArt.cinder(viewTime):currentArt.rocket,{jet:true,threat,rocket:!bomb})
 }
}
function projectStrike(p,segment,project,compact){
 const {kind,age}=p.strike;
 if(kind==='pendulum'){
  const sweep=TAU/3,start=p.angle-sweep/2;
  if(age<0){floorArc(p,2.4,start,sweep,'#ffb632',.042,segment,24);return}
  // The painted chain already swings across the chest. Send a low
  // flash across the entire fan on contact and follow it with a hot arc.
  const t=clamp(age/attacks.pendulum[1]),fade=1-t*t;
  const at=(a,r)=>({x:p.x+r*cos(a),y:p.y+r*sin(a),z:p.z});
  const steps=compact?16:24,angle=start+sweep*t;
  for(const r of [.85,1.6,2.4]){
   let last;
   for(let i=0;i<=steps;i++){
    const a=start+sweep*i/steps,q=at(a,r);
    if(!sight(p,q,.35)){last=null;continue}
    const arc=max(1-t*2,1-abs(a-angle)*1.6);
    if(arc<=0){last=null;continue}
    last=segment(last,q.x,q.y,p.z+.35,'#ff781b',.08,fade*arc,'#fff9a4');
    if(i%(r===2.4?2:4)===0){
     const frame=min(10,2+floor(8*t)+(i>>1)%2);
     project(q,p.z+.31+.16*t,r===2.4?.68:.34,items.fireball[frame],{jet:true,bodyAlpha:fade*arc})
    }
   }
  }
  const end=at(angle,2.4);
  if(sight(p,end,.35))project(end,p.z+.35,.65,items.sun[floor(viewTime*16)&7],{jet:true,bodyAlpha:fade});
  return
 }
 const melee=kind==='tine'||kind==='tick'||kind==='striker';
 if(!melee&&kind!=='piston'&&kind!=='tusk'&&kind!=='bellows')return;
 const a=p.angle,dx=cos(a),dy=sin(a),z=p.z;
 const at=(d,b=0)=>({x:p.x+d*dx-b*dy,y:p.y+d*dy+b*dx});
 if(melee){
  if(age>=0)items.projectMelee(p.strike,chargeTrack,(d,b)=>{
   const q=at(d,b);
   q.z=surfaceZ(q.x,q.y,activeLevel,z+.65);
   if(abs(q.z-z)<.65&&sight(p,q))return q
  },segment,project,compact);
  return
 }
 // The attack poses already include the claws, jaws, gauntlets and horns.
 // The floor renderer paints the windup. Exhaust follows the moving tusks.
 if(kind==='tusk'){
  if(age>=0)for(const side of [-1,1])project(at(-.4,.31*side),z+.21,.58,items.steam[floor(age*16)&7],{jet:true})
 }else if(kind==='piston'&&age<0){
  const u=clamp(1+age/attacks.piston[0]),r=.87-.42*u*u;
  floorArc(p,r,0,TAU,'#ff650b',.012+.015*u,segment,24);
  // Eight teeth pull in towards the point of impact.
  for(let i=0;i<8;i++){
   const a=i*TAU/8,outer=r+.22-.12*u;
   const tip=segment(null,p.x+r*cos(a),p.y+r*sin(a),z+.05);
   for(const b of [a-.11,a+.11])
    segment(tip,p.x+outer*cos(b),p.y+outer*sin(b),z+.05,'#ff4a0b',.024,.9,'#ffda5c')
  }
 }else if(kind==='bellows'&&age>=0){
  // Spread the exhaust in radial rows out to both lips of the cone.
  // Keep the fire attached to the floor as the gunship dives over steps.
  const half=Math.acos(.86),rows=compact?6:8,t=age/attacks.bellows[1];
  for(let i=0;i<=rows;i++){
   // Tighter spacing under the nozzle keeps the reduced rows connected.
   const u=i/rows,d=.34+5.32*u*(compact?.82+.18*u:1),count=1+Math.ceil(i*(compact?.8:1.2));
   for(let j=0;j<count;j++){
    const angle=half*((2*j+1)/count-1);
    const reach=d+.13*sin(i*9+j*14-age*32),point=at(reach*cos(angle),reach*sin(angle));
    point.z=surfaceZ(point.x,point.y,activeLevel,z+.18);
    if(z-point.z>2.3||point.z-z>.18||!sight(p,point))continue;
    const k=i*7+j*3,roll=.5+.5*cos(i*2.7+j*3.5-age*31);
    const wave=.5+.5*sin(d*3-age*32+angle*5);
    const h=(.54+.082*d+.54*roll)*(.7+.5*wave)*(1-.24*t)*(compact?1.14:1);
    const base=point.z+max(0,1-d*.65)*(z+.25-point.z);
    const img=(i<2||roll>.91?items.nozzle:items.exhaust)[(floor(viewTime*24)+k)&7];
    if(wave>.55&&i>0){
     const back=at((reach-.63)*cos(angle),(reach-.63)*sin(angle));
     const tail=segment(null,back.x,back.y,base+.09);
     segment(tail,point.x,point.y,base+h*.39,'#ff6308',.018,1-t,'#fffdae',true)
    }
    project(point,base+h*.33,h,img,{jet:true,aspect:compact?1.94:1.54,bodyAlpha:clamp((1-t)*6)})
   }
  }
 }
}
// Painted nozzle in prime, burn and vent order. The backpack hides
// the last two tips from directly behind.
const torchTips=[
 [[113,95],[79.5,87],[99,92]],[[120,85],[126,76],[121,80]],
 [[123,79],[130,75],[125,75]],[[125,66],[133,73],[125,77]],[[114,94]]
];
function projectTorch(p,segment,project,compact,pose,img,height,camera){
 const {at,phase,slope,range}=p.torch,age=clock-at;
 const dx=cos(p.angle),dy=sin(p.angle),z=p.z+.54;
 // Start on the painted nozzle, then converge on the damaging axis.
 const frame=floor(viewTime*20)&7;
 const tip=torchTips[img.column][img.frame-10];
 const muzzle=tip?powerArt.laserOrigin(pose,img,height,camera,tip):
  {x:p.x+.35*dx+.15*dy,y:p.y+.35*dy-.15*dx,z:z-.14};
 if(phase==='prime'){
  const heat=clamp(1+age/torchPrime);
  project(muzzle,muzzle.z,.24+.4*heat,items.torch[frame]);
  for(let i=0;i<9;i++){
   const t=(viewTime*4+i*.38)%1,a=i*2.4,r=t*(.18+.26*heat);
   const x=muzzle.x+r*cos(a),y=muzzle.y+r*sin(a),h=muzzle.z+r*(i%3)-t*t*.29;
   const tail=segment(null,x-.07*cos(a),y-.07*sin(a),h-.08*(1-t),null,0,0);
   segment(tail,x,y,h,'#ff9b1d',.015,1-t*t)
  }
  return
 }
 if(phase==='vent'){
  const t=(age-torchBurn)/torchVent;
  project(muzzle,muzzle.z,.44*(1-t),items.nozzle[frame]);
  for(let i=0;i<7;i++){
   const rise=t*1.6-i*.12;
   if(rise<0||rise>1)continue;
   const drift=rise*.14*sin(i*7+rise*4);
   project({x:muzzle.x+drift,y:muzzle.y+rise*.08},muzzle.z+rise*.72,
    (.16+rise*.34)*(1-t*t),items.steam[(frame+i)&7])
  }
  return
 }
 if(!range)return;
 // Two braided tongues wrap around a tapered core. Keep the first
 // and last puffs on the painted muzzle and the true end of the ray.
 const steps=Math.ceil(range*hypot(1,slope)/(compact?.14:.09));
 let last,left,right;
 for(let i=0;i<=steps;i++){
  const d=range*(i/steps),r=torchRadius(d),base=clamp(1-d/min(.85,range));
  const pulse=6*d-viewTime*25+sin(8*d-viewTime*12);
  const side=r*.55*sin(pulse),rise=r*(.45*cos(pulse)+.21*sin(pulse*3));
  const x=p.x+dx*d+base*(muzzle.x-p.x),y=p.y+dy*d+base*(muzzle.y-p.y);
  const h=z+slope*d+(muzzle.z-z)*base;
  if(i===steps||i%2===0)project({x,y},h,r*2.6,items.torch[(frame+i)&7],{jet:true,bodyAlpha:.78});
  left=segment(left,x+dy*side,y-dx*side,h+rise,'#146aff',r*.072,.81,'#83ebff');
  right=segment(right,x-dy*side,y+dx*side,h-rise,'#08aeff',r*.064,.68,'#bcffff');
  last=segment(last,x,y,h,'#23bcff',r*.35*(1-.83*(d/range)**4),1,'#ffffff');
  if(!compact&&i%4===1){
   const spark=segment(null,x+dy*side,y-dx*side,h+rise);
   const lead=min(range-d,.24);
   segment(spark,x+dx*lead+dy*side*1.6,y+dy*lead-dx*side*1.6,h+rise*1.7+slope*lead,'#ff9927',.009,.94,'#fff29a')
  }
 }
}
function projectOrb(o,project,viewer,compact=false){
 const threat=o.owner===viewer?null:o.travel??o,frame=floor(viewTime*16)&7;
 if(o.shape==='mintmaster'){
  project(o,o.z,.38,layouts[mapId].art.attacks.blades[frame],{light:'#ff521477',threat});
  return
 }
 if(o.shape==='foreman'){
  project(o,o.z,.24,items.round[frame],{light:'#ff891577',threat});
  return
 }
 if(o.shape){
  const blades=o.shape==='manta'?items.mantaBlades:o.shape==='the-widow'?items.crescent:null;
  const shard=o.shape==='whiteout';
  const frames=blades?blades[+(o.wing<0)]:shard?items.iceShard:
   o.shape==='high-judge'?items.judge:o.shape==='orrery'?items.orrery:items.sun;
  project(o,o.z,blades?.59:shard?.38:.46,frames[frame],{threat});
  return
 }
 if(o.gun===1){
  const {frames,light}=boltsByTheme[layouts[mapId].theme];
  project(o,o.z,.38,frames[floor(viewTime*16)%frames.length],{light,threat});
  return
 }
 const tint=currentArt.flashes[6];
 const shot=project(o,o.z,.34,currentArt.rocket,{light:tint+'77',rocket:true,threat});
 // Only the viewer's own rocket needs separate exhaust sprites.
 if(threat||shot?.rocket.exposure===0)return;
 for(let i=1;i<=4;i+=compact?2:1){
  const t=.019*(i+1);
  project({x:o.x-o.vx*t,y:o.y-o.vy*t},o.z-o.vz*t,.22-i*.034,items.nozzle[(frame+i)&7])
 }
}
function rocketView(o,cs,sn,camera,forward,right,rise,aspect){
 const vf=o.vx*cs+o.vy*sn,vr=o.vy*cs-o.vx*sn;
 // Project the flight axis relative to this sightline, including perspective
 // at the screen edges. A rocket aimed at the eye has no screen direction.
 const along=clamp((vf*forward+vr*right+o.vz*rise)/
  (hypot(vf,vr,o.vz)*hypot(forward,right,rise)||1),-1,1);
 const side=sqrt(1-along*along);
 const dx=camera.c*(vr*forward-vf*right)+camera.s*(vr*rise-o.vz*right);
 const dy=vf*rise-o.vz*forward;
 const exposure=round(side*4);
 const angle=exposure?atan2(dy,dx):0;
 const length=1+(aspect-1)*exposure/4,x=abs(cos(angle)),y=abs(sin(angle));
 return {angle,length,width:length*x+y,height:length*y+x,
  end:along<0?rocketNose:rocketMotor,exposure}
}
const shotRim='#ff6745';
function drawSprite(img,X,Y,wide,s){
 const x=round(X-wide*.5),y=round(Y-s*.5),w=max(1,round(wide)),h=max(1,round(s));
 g.drawImage(img.sheet?drawFighter.prepare(img,currentArt.id):img,x,y,w,h)
}
// Each start is centered on a flat tile. Sample the opening in that tile's
// world coordinates so it shares the floor's perspective and occlusion.
const floorRifts=Array(N*N).fill(null);
function chargeClear(x,y,z){
 return free(x,y)&&standingZ(x,y,activeLevel,playerRadius,z+.181)<=z+.181&&headroom(x,y,z)>=z
}
function riftSurface(p){
 const {point,remaining=p.dead}=p.rift;
 const frame=round(clamp(1-remaining/riftTime)*12),t=frame/12;
 const open=min(1,.15+t*4,(1-t)*6);
 // Climb through one stride and land on the spawn pose.
 return {point,t,open,radius:.48*open,anim:.5*clamp(frame-3,0,8)}
}
function riftPixel(rift,x,y){
 const {point,t,radius}=rift,dx=x-point.x,dy=y-point.y;
 const d=dx*dx+dy*dy;
 if(d>=radius*radius)return 0;
 return powerArt.portalPixel(dx/radius,dy/radius,t)
}
// Cut the rising sprite at the projected floor, then release the mask as
// the rim closes so the last pose matches the living sprite at any pitch.
function drawRift(img,x,y,size,baseY,rift){
 const {t,open}=rift,rise=floor(10*clamp((t-.18)/.77))/10,lift=rise*rise*(3-2*rise);
 if(open>0){
  // Let the airborne glow fade to zero at the floor instead of slicing it
  // in half with the depth mask. The ring supplies its own light below.
  const radius=size*.45*open;
  glow(x,baseY-radius,radius,'#ff45007f')
 }
 if(lift>0){
  const cut=baseY+max(0,y+size*.5-baseY)*(1-open);
  g.beginPath();g.rect(x-size,y-size,size*2,max(0,cut-y+size));g.clip();
  g.globalAlpha=.5+.5*lift;
  drawSprite(img,x,y+(baseY+size*.5-y)*(1-lift),img.width/img.height*size,size)
 }
}
function berserkPulse(time){
 // Two soft beats, then a rest. Use the smooth view clock between network frames.
 const phase=time%.75;
 const beat=(peak,width)=>.5+.5*cos(Math.PI*min(1,abs(phase-peak)/width));
 return beat(.09,.09)+.6*beat(.31,.12)
}
// Arrows follow the camera. Red impact markers sit closer to the reticle.
const warningVoices=new Map();
function attackWarnings(m){
 const cues=[];
 if(m.dead||m.finish||m.immune>0||winner||arenaWaiting())return cues;
 function add(source,kind,remaining,owner=source){
  if(remaining<=0||remaining>1.5)return;
  const angle=wrap(atan2(source.y-m.y,source.x-m.x)-m.angle);
  const old=cues.findIndex(c=>c.owner===owner);
  if(old>=0&&cues[old].remaining<=remaining)return;
  cues[old<0?cues.length:old]={source,owner,kind,remaining,angle}
 }
 for(const p of players){
  if(p.intent?.target===m&&activeWarning(p)&&sight(m,p))
   add(p,p.intent.kind,p.intent.at-clock-p.intent.age);
  if(p!==m&&p.pound&&dist(m,p)<blastRadius&&sight(m,p))add(p,'heavy',.25)
 }
 // Shots can cross someone else's firing lane. Only flag approaching
 // trajectories close to this pilot, with an unobstructed path.
 for(const o of orbs){
  if(o.owner===m)continue;
  const x=m.x-o.x,y=m.y-o.y,z=m.z+.54-o.z;
  const t=(x*o.vx+y*o.vy+z*o.vz)/(o.vx**2+o.vy**2+o.vz**2);
  if(!(t>0&&t<.65))continue;
  const when=min(t,o.t),radius=o.gun===2?rocketRadius:o.wave?.9:.72;
  if(hypot(x-o.vx*when,y-o.vy*when,z-o.vz*when)>radius||!sight(m,{x:o.x,y:o.y,z:o.z-.54}))continue;
  add(o,o.gun===2?'heavy':'shot',when,o.owner)
 }
 for(const r of rails){
  if(r.owner===m||r.age*railSpeed>=r.range)continue;
  const d=plasmaDistance(r,r.dx,r.dy,r.slope,m,r.charge);
  if(d<=r.range)add(r,'heavy',d/railSpeed-r.age,r.owner)
 }
 return cues.sort((a,b)=>a.remaining-b.remaining).slice(0,3)
}
function drawAttackWarnings(m,w,h){
 const cues=attackWarnings(m);
 for(const {angle,kind,remaining,owner,source} of cues){
  scenery.drawAttackChevron(g,poly,w,h,angle,kind,remaining);
  if(kind==='shot')continue;
  // One warning per attack, including repeated frames and the projectile
  // that follows a windup. A rear threat gets a lower tone in mono.
  const key=owner.slot,previous=warningVoices.get(key);
  if(!previous||previous.life!==m.deaths||previous.round!==roundId||viewTime-previous.last>.15&&viewTime-previous.start>.42){
   warningVoices.set(key,{life:m.deaths,round:roundId,last:viewTime,start:viewTime});
   if(spatialAudio&&mode==='play'&&!document.hidden&&ac.state==='running')
    sound('warn-'+kind,.8,source,m,cos(angle)<0?.76:1)
  }else previous.last=viewTime
 }
}
function damageCue(w,h,{age,angle,power}){
 const dy=-cos(angle),x=w/2,y=h*.51;
 const fade=clamp((age-.046)/.264),rear=clamp((dy-.65)/.35);
 g.save();g.globalAlpha=(1-fade*fade*(3-2*fade))*min(1,power);
 bloodArt.hit(g,w,H,angle);
 g.translate(x,y);g.rotate(angle);g.scale(h/310,h/310);
 g.translate(0,22*rear*rear*(3-2*rear));
 poly('#360505',-10,-33,0,-46,10,-33);
 poly('#ff4326',-7,-35,0,-43,7,-35);
 poly('#ffc690',-2,-41,0,-43,2,-41);
 g.restore()
}
function deathFade(age,start,end){
 const t=clamp((age-start)/(end-start));
 return t*t*(3-2*t)
}
function statusHeight(){
 return min(W*201/2111,H*.19)
}
function clipArms(){
 // End the arms behind the lowered health and armor bars.
 g.save();g.beginPath();g.rect(0,0,W,H-statusHeight()*.22);g.clip();
 g.imageSmoothingEnabled=true;
 g.imageSmoothingQuality='medium'
}
function deathView(m,w,h,age){
 const size=h/310;
 if(age<.75){
  clipArms();
  drawWeapon(g,m,palette(m),h*.51,0,w/2,h+round(size*3),size,glow,m.flinch.gun,
   {now:viewTime,round:roundId,w,h});
  g.restore();
  const cross=1-deathFade(age,0,.105);
  if(cross){
   g.globalAlpha=cross;
   reticle(w,h,false)
  }
 }
 if(m.flinch?.power&&m.flinch.age<.31)damageCue(w,h,m.flinch);
 g.globalAlpha=deathFade(age,.14,.66);
 rect(0,0,w,H,'#42000a7f')
}
function deathCaption(m,w,h,age){
 g.globalAlpha=deathFade(age,.485,.675);
 heavy('FRAGGED BY '+deathBy,w/2,h/2-18,2,bone,'center');
 txt(m.dead===awaitingResume?'WAITING TO RESPAWN':'RESPAWN IN '+Math.ceil(m.dead),w/2,h/2+10,1,gold,'center',0,2);
 g.globalAlpha=1
}
function reticle(w,h,marked){
 g.save();g.translate(round(w/2),round(h*.51));
 rect(0,0,1,1,'#ffefbb');
 // Rotate around the center of the aiming pixel, keeping the dot fixed.
 g.translate(.5,.5);
 if(marked)g.rotate(Math.PI/4);
 for(let i=0;i<4;i++){
  g.fillStyle='#100714cc';g.fillRect(-1.5,-10.5,3,7);
  g.fillStyle=marked||'#fff4d8';g.fillRect(-.5,-9.5,1,5);
  g.rotate(Math.PI/2)
 }
 g.restore()
}
function sceneryScale(){
 return (25+5*(opts.scenery??15))/100
}
function world(waiting,timing){
 g=ctx;
 if(overlay!==ctx)overlay.clearRect(0,0,W,H);
 if(room?.ready&&nextIn){
  drawResults(nextIn);
  if(keys.Tab)tabScores(H,standings());
  return false
 }
 // Only an accepted snapshot can identify the destination. A reconnect
 // may still have the previous arena's fully prepared cells and artwork.
 if(waiting){
  const destination=room.ready?layouts[mapId]:null;
  if(destination)prepareScene(activeLevel);
  const label=drawConnection(ctx,W,H,room,destination,suit,tNow);
  if(mode==='play'&&screenEl.getAttribute('aria-label')!==label)screenEl.setAttribute('aria-label',label);
  return false
 }
 if(!activeLevel.cells){
  prepareScene(activeLevel);
  art();
  heavy('LOADING '+layouts[mapId].name,W/2,H/2,2,gold,'center');
  return false
 }
 room?.motion?.frame();
 const scale=sceneryScale();
 const quality=gpu?scale:min(scale,resolution.forView(look!==0||!!me.finish));
 return renderView(me,look,quality,undefined,undefined,timing)
}
function renderView(m,look,quality,preparedCells,preview,timing){
 const w=W,h=H-50,cells=preparedCells??activeLevel.cells;
 const probe=preparedCells&&!preview;
 const warmCells=preparedCells&&preview!=='actors';
 // Keep calibration on Canvas for fallback. Once the adapter is ready,
 // build the GPU atlas and sprite mask during the offscreen preview at
 // the selected play resolution, without waiting for shader compilation.
 const useGPU=gpu&&!probe;
 // Match the live cap on Canvas too. Otherwise the first frame discards
 // both prepared buffers when the adaptive scale exceeds the setting.
 if(preview)quality=useGPU?sceneryScale():min(quality,sceneryScale());
 // Exercise the same tile lookups in the probes as on the first live
 // turn. The solo preview still excludes marks from the previous round.
 const stains=probe||(!warmCells&&!arenaWaiting())?bloodArt:null;
 const blood=stains?.surfaceRevision??0;
 const layout=layouts[mapId],{floor:floorLight,walls,horizon:shadowLine,heights:surfaceHeights,torches}=activeLevel.lighting;
 const flashes=warmCells?combatLights.paint(surfaceHeights):lightCombat(m,surfaceHeights);
 let dynamic=!!probe||combatLights.active;
 floorRifts.fill(null);
 if(!warmCells&&!arenaWaiting())for(const p of players)if(p.rift){
  dynamic=true;
  const rift=riftSurface(p),{x,y}=rift.point;
  floorRifts[floor(x)+floor(y)*N]=rift
 }
 const ice=layout.theme===1,mill=layout.theme===2,mint=layout.theme===3,orchard=layout.theme===4,meridian=layout.theme===5;
 const detailed=!ice;
 let lanes;
 if(ice&&!warmCells&&!arenaWaiting())for(const p of players){
  if(p.dead||p.strike?.kind!=='tusk'||p.strike.age>=0)continue;
  const [wind,duration]=attacks.tusk;
  const slow=clamp((p.frostUntil??0)-clock+p.strike.age,0,duration);
  const range=chargeTrack.ramSpeed*(duration-slow*(1-frostSpeed));
  (lanes??=[]).push(powerArt.tuskLane(p,wind,range,(x,y)=>ramClear(p,x,y)));
  dynamic=true
 }
 const danger=warmCells||arenaWaiting()?null:powerArt.groundWarnings(zones,players,m,hazards,attacks,cells,D,sight);
 if(danger)dynamic=true;
 const {cycle,horizon,relic}=layout.art;
 const tick=floor(clock*8),beat=quality<.4?tick-(tick%2):tick;
 const wallMarks=stains?.walls.size?stains.walls:null;
 const wallBlood=stains?.wallBlood.size?stains.wallBlood:null;
 const bloodTints=wallBlood&&stains.palette(layout.theme).wall;
 const tex=cycle?cycle.frames[beat&7]:layout.art.tex;
 if(cycle&&!probe){
  cycle.update(beat);
  if(!ice)cycle.flicker(activeLevel.lighting,beat,lightScale)
 }
 const pool=tex['~'],flow=mint?64*(tick&63):ice?0:64*floor(clock*(mill?6:11));
 const finish=!warmCells&&m.finish;
 const age=finish?(finish.age??clock-finish.start):0;
 const victim=finish?.target;
 const victimTier=finish&&botRoles[victim.id].tier;
 // Between arena snapshots the cut clock advances ahead of the pilot.
 // Finish framing even the longest dash before the close-up takes over.
 const distance=finish&&dist(m,victim);
 const approach=finish&&max(gloryReach,min(distance,gloryRange-age*glorySpeed));
 const closeup=finish&&drawWeapon.executionFrame(currentArt,victimTier,w,h,gloryReach/approach);
 // Ease the view toward the grabbed monster without changing the player's aim.
 const lock=finish?clamp(age/.14)*clamp((gloryDuration-age)/.115):0;
 const facing=lock?m.angle+wrap(atan2(victim.y-m.y,victim.x-m.x)-m.angle)*lock:m.angle;
 const zoom=opts.shake&&finish?1-.19*clamp(age/.07)*clamp((.205-age)/.135):1;
 const shake=opts.shake?kick*9:0;
 if(lock){
  const rise=victim.z+(victimTier===4?.09:0)-cameraZ-.55;
  look+=(grabPitch(closeup,distance,rise,lens(w,h,0,shake,zoom))-look)*lock
 }
 const camera=lens(w,h,look,shake,zoom);
 const {f,mid,c,s}=camera;
 // Keep the original camera projection and reticle. Trace the additional
 // floor rows behind the transparent gaps around the bronze HUD.
 // Cap actor occlusion at 40% of the logical view. The smaller
 // CPU grid avoids a GPU readback while retaining the original ray profiles.
 const mask=useGPU?min(.4,quality):quality;
 const rw=round(w*mask),rh=round(H*mask);
 const dx=w/rw,dy=H/rh;
 const bins=Math.ceil(f/dx),stride=2*bins+1;
 if(fw!==rw||fh!==rh||displayWidth!==w||displayHeight!==h)sizeScene(rw,rh,w,h,mask!==1);
 // Keep simulation queries on m. Only the scene projection uses the
 // corrected camera, including wall rays, sprites and weapon trails.
 const view=preparedCells?m:room?.motion?.camera(m,chargeClear)??m;
 const viewX=view.x,viewY=view.y;
 const watcher=layout.art.watcher;
 if(watcher)watcher.update(tick,viewX,viewY);
 const fall=opts.shake&&m.dead&&m.flinch?m.flinch.age:.75;
 const buf=pixels,a=facing,cs=cos(a),sn=sin(a),
 velocity=walkSpeed(m),bob=sin(walk*2)*velocity*.0026,
 eye=warmCells?m.z+.55:cameraZ+(view.z-m.z)+.55-(m.dead?.33*deathFade(fall,.14,.66):0)+bob-(opts.shake?land:0);
 const stamp=++viewId,floorArt=tex.f,grateArt=tex.d;

 function belowMap(rise,ax,ay){
  const t=-(eye+3)/rise,u=viewX+t*ax,v=viewY+t*ay;
  if(ice||mint||orchard){
   const color=pool[((floor(v*9)&63)<<6)+(floor(u*9)&63)];
   return shade(color,.65/(1+t*f*.055)/128,iceLight)
  }
  dynamic=true;
  return lavaSea(u,v,t*f,clock)
 }
 function skyPixel(ray,elevation,at){
  // At fixed pitch, yaw changes the panorama column but preserves its row.
  const row=skyRows[at]||=Math.fround((216-138*Math.atan(elevation*ray.scale))/256);
  return sampleSky(horizon,ray.sky,row)
 }
 const portalStart=portalOffset(clock),launchFrame=floor(clock*16)%24;
 function faceLight(ray,face,d,cell){
  const {kind,gate,ramp,plateArt,bx,by}=cell;
  const side=face<0,ax=viewX+d*ray.dx,ay=viewY+d*ray.dy;
  // The portal has twice the horizontal resolution of the surrounding masonry.
  const column=floor((side?ax:ay)*portalWidth)&(portalWidth-1);
  const u=(side?ray.dy>0:ray.dx<0)?portalWidth-1-column:column;
  ray.u=u>>1;
  // Sample just outside the face, so it never casts a shadow on itself.
  const facing=side?ray.dy:ray.dx;
  // Only the designated face receives the animated texture. The ray's
  // wall coordinates and depth handle oblique views and occlusion.
  ray.portal=gate&&(side?gate.dy:gate.dx)*facing>0?portalStart+u:-1;
  // A ramp consists of two steps. Carry the chevron over the middle
  // riser so the usual stair trim doesn't cut the arrow in half.
  if(ray.portal>=0)backdrop.portal=portalStart;
  if(ramp){
   backdrop.plate=launchFrame>>1;
   const across=side?ay-by:ax-bx;
   ray.riser=abs(across-.5)<.001?plateArt[launchFrame>>1][side?column+64*128:column*128+64]:0
  }
  const x=clamp(floor(ax*lightScale-(side?0:Math.sign(facing)*.5)),0,lightSize-1);
  const y=clamp(floor(ay*lightScale-(side?Math.sign(facing)*.5:0)),0,lightSize-1);
  const k=x+y*lightSize;
  ray.lt=walls[k]+flashes[k];
  ray.base=surfaceHeights[(y>>2)*D+(x>>2)];
  // Leeward faces already get the reduced directional term.
  ray.shadow=facing<0?ray.base:shadowLine[k];
  ray.v=detailed?(facing<0?.95:side?1.04:1.15)/(1+d*.079)/128:
   (facing<0?.59:side?.82:1.04)/(1+d*.092)/128;
  // At low resolution the light bands alone supply distance contrast.
  // Reserve the extra color blend for larger scenery buffers.
  ray.fade=!detailed&&d>7&&quality>.4?(d>13?2:1):0;
  if(!detailed&&d>7){
   // Fade long walls toward the local skylight in two distinct bands.
   ray.lt=((ray.lt&0x3feffbfe)>>>1)+(d>13?0x0380bc2a:0x0430fc3c)
  }
  ray.col=cell.wallArt??tex[kind];
  if(meridian&&cell.solid){
   if(bx>=30&&bx<=31&&by>=17&&by<=19)ray.col=tex.gear||ray.col;
   if(kind==='W'||kind==='T')ray.v*=1.22
  }
  if(orchard&&cell.solid){
   if(kind==='T'){
    if((bx+by)%2&&tex.trunk)ray.col=tex.trunk;
    ray.v*=.86
   }else if(bx>=35&&by>=10&&by<=26){
    ray.col=(by%4?tex.harvest:tex.banner)||ray.col;
    ray.v*=1.6
   }
  }
  if(mint&&cell.solid&&layout.art.outlets&&
     ((bx===6||bx===12)&&(by===14||by===22)||(bx===13||bx===23)&&by===10)){
   ray.col=layout.art.outlets[beat&7];
   backdrop.flow=flow
  }
  const faceKey=cell.tileIndex*4+2*side+Number(facing<0);
  ray.damage=wallMarks&&cell.solid?wallMarks.get(faceKey):null;
  ray.blood=wallBlood&&cell.solid?wallBlood.get(faceKey):null;
  // Self-lit windows can share the masonry pass. Only faces with
  // overlays or distance fading need the full sampler above the plinth.
  ray.masonryBase=cell.solid&&ray.portal<0&&!ray.damage&&!ray.blood&&!ray.fade?cell.base:Infinity;
  if(cycle&&!ice&&(kind==='T'||kind==='W'))ray.v*=cycle.pulse[(beat+bx+by)&7];
 }
 function wallLight(ray,z){
  const gap=z-ray.base;
  return ray.v*(z<ray.shadow?.55:1)*(gap<.1?.58:gap<.24?.8:1)
 }
 function windowColor(c){
  // Only the bright window texels emit light. Zero means normal shading.
  if(ice?((c>>8)&255)>210:(c&255)>178&&((c>>16)&255)<94)
   return detailed?c:shade(c,.74/128,neutralLight);
  return 0
 }
 function masonry(ray,z,cell){
  const row=clamp(floor((cell.top-z)*cell.texScale),0,127);
  const pixel=ray.col[(row<<6)+ray.u];
  return (cell.emissive&&windowColor(pixel))||shade(pixel,wallLight(ray,z),ray.lt)
 }
 // Keep the first animated portal lookup out of the common wall sampler.
 function sampleGate(ray,cell,z){
  if(z>=cell.base+1.44)return 0;
  const row=portalHeight-1-floor((z-cell.base)*portalHeight/1.44);
  return portals[ray.portal+row*portalStride]
 }
 function wallPixel(ray,cell,z){
  const v=wallLight(ray,z);
  if(!cell.solid||z<cell.base)return riserPixel(ray,cell,z,v);
  if(ray.portal>=0){
   const pixel=sampleGate(ray,cell,z);
   if(pixel)return pixel
  }
  const row=clamp(floor((cell.top-z)*cell.texScale),0,127);
  const at=(row<<6)+ray.u;
  const mark=ray.damage?.[at],blood=ray.blood?.[at];
  let base=wallColor(ray,cell,ray.col[at],v);
  if(mark)base=stains.blendDebris(base,wallColor(ray,cell,mark|0xff000000,v),mark);
  return blood?stains.blend(base,wallColor(ray,cell,bloodTints[blood&255],v),blood>>8):base
 }
 function wallColor(ray,cell,c,v){
  if(cell.emissive){
   const lit=windowColor(c);
   if(lit)return lit
  }
  if(ray.fade){
   const gray=(((c&255)+2*((c>>8)&255)+((c>>16)&255))>>2)*0x010101;
   const mix=((c&0xfefefe)+(gray&0xfefefe))>>>1;
   c=ray.fade===2?mix:((c&0xfefefe)+(mix&0xfefefe))>>>1
  }
  return shade(c,v,ray.lt)
 }
 function riserPixel(ray,{solid,base,top,ramp,span,under,riserArt},z,v){
  const {u,lt}=ray,lip=solid?base:top,drop=lip-z,j=clamp(floor(drop*66),0,127);
  if(ramp&&drop<.16){
   if(ray.riser)return 0xff000000|(((ray.riser&0xfefefe)>>1)+((ray.riser&0xfcfcfc)>>2));
   return j===0?0xff468bd6:j===2&&u%16<10?0xff12489b:0xff171119
  }
  if(meridian){
   if(j<3)return 0xff5eb5ff;
   return shade(tex['#'][(j<<6)+u],v,lt)
  }
  if(orchard){
   if(lip>1.1)return shade(tex.d[((j&63)<<6)+u],v,lt);
   return shade(tex.P[(j<<6)+u],v,lt)
  }
  if(mint&&j>=6){
   if(lip>2&&j<18&&tex.lintel)return shade(tex.lintel[((j-6)<<6)+u],v,lt);
   return shade(tex.P[(((lip>2?0:64)+j%64)<<6)+u],v,lt)
  }
  if(j<2)return shade(mint?0x009ee5ff:0x00c5d0e0,v,lt);
  if(j<4){
   const trim=ice?0x00fdef95:mint||mill?0x001d9df0:lip>1.08?0x00ffd351:0x002f9bff;
   return shade(trim,1.08/128,neutralLight)
  }
  if(ice&&span&&!under&&tex.edge){
   const edgeRow=clamp(floor(128*drop/(span.top-span.bottom)),0,127);
   return shade(tex.edge[(edgeRow<<6)+u],v,lt)
  }
  if(j<6)return 0xff151015;
  if(riserArt){
   // Fit one panel to the crypt foundation or the full ravine drop.
   const row=clamp(floor(drop*128/(ice?2.88:1.44)),0,127);
   return shade(riserArt[(row<<6)+u],v*.76,lt)
  }
  if(!ice&&j>7&&(u<4||u>=60))return shade(tex.P[(j<<6)+u],v,lt);
  if(!ice&&j>6&&j%16<2)return shade(0x00292b34,v,lt);
  return shade(tex['#'][(j<<6)+u],v*.76,lt)
 }
 function floorSample(art,t,x,y){
  const u=floor(x*64),r=floor(y*64);
  const j=(u&63)+((r&63)<<6),k=(u>>3)+(r>>3)*lightSize;
  return shade(art[j],1/(1+t*f*.113)/128,floorLight[k]+flashes[k])
 }
 function floorPixel(cell,idx,t,ax,ay){
  const x=viewX+t*ax,y=viewY+t*ay;
  let color=surfacePixel(cell,idx,t,x,y);
  if(lanes&&!cell.ceiling)for(let i=0;i<lanes.length;i++){
   const pixel=lanes[i](x,y,cell.top,color);
   if(pixel){color=pixel;break}
  }
  const marks=danger&&danger.marked[idx];
  return marks?.length?powerArt.warningPixel(marks,x,y,color):color
 }
 function surfacePixel(cell,idx,t,x,y){
  // Soffit indices follow both floor layers, beyond the impact arrays.
  if(cell.ceiling)return floorColor(cell,idx,t,x,y);
  const {top}=cell;
  const rift=floorRifts[cell.tileIndex];
  if(rift&&top===terrain[idx%(D*D)]){
   const pixel=riftPixel(rift,x,y);
   if(pixel)return pixel
  }
  // The profile index identifies the exact floor, including lower spans.
  const patch=stains?.tiles[idx],debris=stains?.debrisTiles[idx];
  if(patch||debris){
   const at=(floor(x*32)&15)+((floor(y*32)&15)<<4);
   const blood=patch?.[at],mark=debris?.[at];
   if(blood||mark){
    const k=floor(x*lightScale)+floor(y*lightScale)*lightSize;
    const v=1/(1+t*f*.113)/128,l=floorLight[k]+flashes[k];
    let base=floorColor(cell,idx,t,x,y);
    if(mark)base=stains.blendDebris(base,shade(mark,v,l),mark);
    return blood?stains.blend(base,shade(blood,v,l),blood>>>24):base
   }
  }
  return floorColor(cell,idx,t,x,y)
 }
 function floorColor(cell,idx,t,x,y){
  const {kind,top,plateArt}=cell;
  if(plateArt){
   backdrop.plate=launchFrame>>1;
   return plateArt[launchFrame>>1][(floor(x*128)&127)+((floor(y*128)&127)<<7)]
  }
  const art=cell.floorArt??(cell.grate?grateArt:floorArt);
  if(cell.plain)return floorSample(art,t,x,y);
  const u=floor(x*64),r=floor(y*64);
  const j=(u&63)+((r&63)<<6);
  if(mint&&cell.base===0&&!cell.solid&&!cell.ceiling&&!cell.tread&&(!cell.span||cell.under)){
   backdrop.flow=flow;
   if(u>=480&&u<736&&r>=896&&r<1088)return watcher.pixels[(r-896)*256+u-480];
   if(cell.bx===9&&cell.by>=12&&cell.by<=24&&(u&63)>8&&(u&63)<56)return tex.drain[j];
   return pool[(j+flow)&4095]
  }
  if(!mint&&kind==='~'&&!cell.ceiling&&(!ice||!cell.span||cell.under)){
   backdrop.flow=flow;
   return (cell.floorArt??pool)[(j+flow)&4095]
  }
  const k=(u>>3)+(r>>3)*lightSize;
  const l=floorLight[k]+flashes[k];
  const v=1/(1+t*f*.113)/128;
  let c=art[j];
  if(meridian){
   if(cell.ceiling)return shade(tex['#'][j],v*.88,l);
   if(cell.bx===18&&cell.by>=5&&cell.by<=31&&tex.line)c=tex.line[j];
   if(cell.tread&&((steps[idx]===1?r:u)&31)<3)c=0x004fb5ff;
   return shade(c,v*1.28,l)
  }
  if(cell.under){
   if(orchard){
    const wood=cell.ceiling,roots=cell.span.kind==='bridge';
    return shade((wood?grateArt:roots?pool:floorArt)[j],v*(wood?.83:1.28),l)
   }
   if(mint)return shade(cell.ceiling?tex.P[j]:c,v*.87,l);
   if(ice){
    // Glowing seams break up the hanging ice and mark the buried turns.
    const seam=((u+(r>>1)+((r>>3)&3))&127)<2;
    if(cell.ceiling)return seam?0xfffdd48e:shade(c,v*.68,iceLight);
    if((u&127)<2&&(r&63)<22)return 0xffecb066;
    return shade(c,v*.8,l)
   }
   if(mill){
    const rail=(r&63)<5,vent=(u&31)<3;
    if(cell.ceiling)return rail&&vent?0xff50b6ff:shade(rail?0x002b2630:grateArt[j],v*.69,l);
    if(rail&&(u&31)<19)return 0xff207ad6;
    return shade(c,v*.84,l)
   }
   // Recessed stone ribs and brass fire strips mark the buried route.
   const crypt=cell.span.kind==='crypt';
   if(cell.ceiling){
    const rib=(u&63)<5||(r&63)<5;
    return shade(rib?0x00395571:tex['#'][j],v*.57,crypt?neutralLight:l)
   }
   if(crypt&&((u&63)<2||(r&63)<2))return 0xff2256ac;
   return shade(c,v*(crypt?.72:.62),l)
  }
  if(cell.span?.kind==='balcony'&&((r&63)<5||(u&63)<5))c=0x004784be;
  if(ice&&cell.span?.kind==='knife'&&((r+3)&63)<6)c=0x00fff2ac;
  if(mill&&cell.span){
   const crane=cell.span.kind==='crane',lip=cell.span.kind==='crown'&&cell.bx===23;
   if((crane&&((cell.by===15?r:u)&63)<9)||(lip&&(u&63)<12)){
    c=((u+r)&15)<8?0x001d9df0:0x0012111a
   }
  }
  if(cell.tread){
   const horizontal=steps[idx]===2,along=horizontal?u:r;
   const mask=cell.longTread?63:31;
   const edge=cell.reverse?mask-(along&mask):along&mask;
   if(edge<3)c=ice?0x00ffffce:mill?0x0021a2ed:0x007eaddc;else if(edge<5)c=0x0015151d;
   if(((horizontal?r:u)&63)<3)c=0x002b2630
  }else if(!orchard&&kind==='='&&(mint?cell.bx===25&&(u&63)<7:(u&63)<4||(r&63)<4))c=0x001eabff;
  return shade(c,v,l)
 }
 // Reuse scenery and depth together when only the actors or HUD change.
 // Animated surfaces invalidate the image only if they were in the view.
 const cached=!useGPU&&!dynamic&&(!cycle||backdrop.beat===beat)&&backdrop.frame===frame&&backdrop.level===activeLevel&&backdrop.blood===blood&&
  backdrop.x===viewX&&backdrop.y===viewY&&backdrop.eye===eye&&backdrop.angle===a&&
  backdrop.pitch===look&&backdrop.mid===mid&&backdrop.f===f&&
  (backdrop.portal<0||backdrop.portal===portalStart)&&
  (backdrop.plate<0||backdrop.plate===(launchFrame>>1))&&
  (backdrop.flow<0||backdrop.flow===flow);
 let gpuCanvas;
 if(useGPU){
  try{
   const detail=clamp(round(ctx.canvas.width/w),1,3);
   gpuCanvas=gpu.draw({w,h:H,detail,scale:quality,x:viewX,y:viewY,eye,f,mid,c,s,cs,sn,flow,clock,beat,
    portal:portalStart,plate:launchFrame>>1,flashes,lighting:activeLevel.lighting,
    art:layout.art,cells,steps,portals,stains,danger,lanes,floorRifts,track:powerArt.trackArt,lava:lavaSea});
   if(gpuCanvas){
    // Lighting, animation and combat marks change color, not terrain
    // depth. The depth buffer itself changes whenever the grid resizes.
    if(maskView.depth!==depth||maskView.cells!==cells||maskView.x!==viewX||maskView.y!==viewY||
       maskView.eye!==eye||maskView.angle!==a||maskView.pitch!==look||maskView.f!==f||maskView.mid!==mid){
     const input={rw,rh,dx,dy,w,c,s,f,mid,cs,sn,eye,view,cells,highest:activeLevel.highest,
      bins,stride,profiles:viewProfiles,create:rayProfile,trace:traceProfile,resolve:profileCell,depth,stamp};
     // Most spawns face straight ahead. Exercise the tilted mask during
     // loading too, then restore the real view before clipping any actors.
     if(preview&&!s){
      const tilt=lens(w,h,.25);
      const warmMask=gpu.visibility({...input,c:tilt.c,s:tilt.s,stamp:-stamp});
      warmMask(0,0,rw-1,rh-1)
     }
     depthAt.prepare=gpu.visibility(input);
     Object.assign(maskView,{depth,cells,x:viewX,y:viewY,eye,angle:a,pitch:look,f,mid})
    }
    backdrop.frame=null
   }
  }catch(error){gpuCanvas=null;disableGPU(error)}
 }
 // If an attack buffer overflows, render this frame in full on Canvas.
 if(!gpuCanvas&&!cached){
  maskView.depth=maskView.cells=null;
  depthAt.prepare=null;
  backdrop.portal=backdrop.plate=backdrop.flow=-1;
  const reuse=cachedPitch===look&&cachedMid===mid&&cachedF===f;
  if(!reuse)skyRows.fill(0);
  cachedPitch=look;cachedMid=mid;cachedF=f;
  if(!s)levelView();else tiltedView();
  if(orchard)layout.art.paintTrees(buf,depth,rw,rh,dx,dy,w,camera,viewX,viewY,eye,cs,sn);
  // Only bypass the overlay pass on undecorated floor spans.
  function bareFloor(cell,idx){
   return cell.plain&&!lanes&&!danger?.marked[idx]?.length&&!floorRifts[cell.tileIndex]&&!stains?.tiles[idx]&&!stains?.debrisTiles[idx]
  }
  // With a level camera the bearing is constant down each column.
  // Walk the profile once and shade a whole visible span at a time.
  function levelView(){
   for(let y=0;y<rh;y++){
    rises[y]=-((y+.5)*dy-mid);
    slopes[y]=rises[y]/f
   }
   for(let x=0;x<rw;x++){
    const right=(x+.5)*dx-w/2,v=round(right*bins/f)/bins;
    const ray=viewProfiles[x]??=rayProfile();
    traceProfile(ray,view,eye,cs-v*sn,sn+v*cs,cells,activeLevel.highest);
    const ax=cs*f-sn*right,ay=sn*f+cs*right;
    let y=rh-1,at=y*rw+x;
    for(let n=0;y>=0;n++){
     const edge=ray.slope[n];
     if(slopes[y]>edge)continue;
     const idx=ray.cell[n];
     if(idx<0){
      for(;y>=0&&slopes[y]<=edge;y--,at-=rw){
       depth[at]=100;
       buf[at]=rises[y]<0&&eye>2&&!meridian?belowMap(rises[y],ax,ay):skyPixel(ray,slopes[y],at)
      }
      continue
     }
     const cell=profileCell(cells,idx),face=ray.front[n];
     if(face){
      const d=abs(face);
      faceLight(ray,face,d,cell);
      // The span climbs from the bottom. Once above the plinth,
      // an unmarked wall can skip overlay checks for the entire run.
      if(eye+slopes[y]*d>=ray.masonryBase){
       do{
        depth[at]=d;
        buf[at]=masonry(ray,eye+slopes[y]*d,cell);
        y--;at-=rw
       }while(y>=0&&slopes[y]<=edge)
       continue
      }
      do{
       depth[at]=d;
       buf[at]=wallPixel(ray,cell,eye+slopes[y]*d);
       y--;at-=rw
      }while(y>=0&&slopes[y]<=edge)
     }else{
      const height=cell.top-eye;
      // Resolve the texture once per run only when no overlay can
      // replace it. Stains, portals and attack lanes keep their full pass.
      const bare=bareFloor(cell,idx);
      const art=cell.floorArt??(cell.grate?grateArt:floorArt);
      do{
       const t=height/rises[y];
       depth[at]=t*f;
       buf[at]=bare?floorSample(art,t,viewX+t*ax,viewY+t*ay):floorPixel(cell,idx,t,ax,ay);
       y--;at-=rw
      }while(y>=0&&slopes[y]<=edge)
     }
    }
   }
  }
  function tiltedView(){
   // Divide bearings into four 90-degree sectors. Quantize only the
   // smaller horizontal component, so the poles never stretch a column.
   // Yaw, walking, recoil-free firing and head bob do not affect the
   // screen-to-bearing projection. Reuse its indices across those frames.
   // Keep the lookup dense even when the first ray is in a side sector.
   // The much larger profile buffers are still allocated only on demand.
   while(viewProfiles.length<stride*4)viewProfiles.push(null);
   // A jump can expose the sea or a portal for the first time. Give
   // the pixel loop a fresh entry point on each row if it deoptimizes.
   for(let y=rh-1;y>=0;y--)drawRow(y);
   function drawRow(y){
    const down=(y+.5)*dy-mid,forward=f*c+down*s,rise=f*s-down*c;
    const row=y*rw,straight=abs(forward)>=w/2;
    // Most rows face one sector. Share both projection factors across
    // the row, preserving the per-pixel fallback for steep views.
    const rowScale=max(1e-8,abs(forward)),rowSlope=rise/rowScale;
    const rowBin=bins/rowScale,rowDepth=f/rowScale,origin=(forward<0?stride:0)+bins;
    const across=cs*forward,along=sn*forward;
    // Adjacent floor pixels on one terrace share the projection distance.
    if(!reuse){
     // Compute the common case in a tight pass without a sector test.
     if(straight){
      for(let x=0;x<rw;x++)bearingKeys[row+x]=origin+round(((x+.5)*dx-w/2)*rowBin)
     }else for(let x=0;x<rw;x++){
      const right=(x+.5)*dx-w/2;
      bearingKeys[row+x]=abs(right)>rowScale?(right<0?3:2)*stride+bins+round(forward*bins/abs(right)):origin+round(right*rowBin)
     }
    }
    const below=rise<0&&eye>2&&!meridian;
    let lastHeight=NaN,t;
    for(let x=0;x<rw;x++){
     const at=row+x,key=bearingKeys[at],right=(x+.5)*dx-w/2;
     const sideways=key>=stride*2;
     const ray=viewProfiles[key]??=rayProfile();
     if(ray.stamp!==stamp){
      const sector=floor(key/stride),minor=(key-sector*stride-bins)/bins;
      const sign=sector&1?-1:1;
      const u=sideways?minor:sign,v=sideways?sign:minor;
      traceProfile(ray,view,eye,u*cs-v*sn,u*sn+v*cs,cells,activeLevel.highest);
      ray.stamp=stamp
     }
     const elevation=sideways?rise/abs(right):rowSlope;
     // Neighboring rows usually stay on one surface. Its slope interval
     // is open at the bottom, closed at the top, even for inverted views.
     if(elevation>ray.high||elevation<=ray.low){
      let n=ray.cursor;
      while(elevation>ray.slope[n])n++;
      while(n&&elevation<=ray.slope[n-1])n--;
      ray.cursor=n;
      ray.low=n?ray.slope[n-1]:-Infinity;
      ray.high=ray.slope[n];
      const idx=ray.index=ray.cell[n];
      const face=ray.front[n];
      ray.faceDepth=abs(face);
      // Resolve the cell and its floor material once for the whole
      // slope interval. A fresh trace invalidates the interval each frame.
      const cell=ray.surface=idx<0?null:profileCell(cells,idx);
      if(face){
       faceLight(ray,face,ray.faceDepth,cell);
      }else{
       ray.masonryBase=Infinity;
       ray.plainArt=cell&&bareFloor(cell,idx)?cell.floorArt??(cell.grate?grateArt:floorArt):null
      }
     }
     const d=ray.faceDepth,z=eye+elevation*d;
     if(z>=ray.masonryBase){
      buf[at]=masonry(ray,z,ray.surface);
      depth[at]=sideways?d*f/abs(right):d*rowDepth;
      continue
     }
     const idx=ray.index;
     if(idx<0){
      depth[at]=100;
      buf[at]=below?belowMap(rise,across-sn*right,along+cs*right):skyPixel(ray,elevation,at);
      continue
     }
     const cell=ray.surface;
     if(d){
      buf[at]=wallPixel(ray,cell,z);
      depth[at]=sideways?d*f/abs(right):d*rowDepth;
      continue
     }
     const top=cell.top;
     if(top!==lastHeight){lastHeight=top;t=(top-eye)/rise}
     depth[at]=t*f;
     const ax=across-sn*right,ay=along+cs*right;
     buf[at]=ray.plainArt?floorSample(ray.plainArt,t,viewX+t*ax,viewY+t*ay):floorPixel(cell,idx,t,ax,ay)
    }
   }
  }
  if(dynamic)backdrop.frame=backdrop.level=null;
  else Object.assign(backdrop,{frame,beat,level:activeLevel,blood,x:viewX,y:viewY,eye,angle:a,pitch:look,mid,f});
 }
 // Keep the offscreen canvas in sync with the cached depth buffer, even
 // when the solo spawn is prepared before the first visible frame.
 if(!gpuCanvas&&!probe&&reduced&&!cached)reduced.putImageData(frame,0,0);
 if(warmCells)return;
 g=scene;
 // At 1x the scene normally draws directly to the screen. Keep the
 // opening preview offscreen at every density, including at low resolution.
 if(preview&&scene===ctx){
  g=surface(w,H);g.imageSmoothingEnabled=false
 }
 if(gpuCanvas){
  // Compose the sky at output density. Terrain, actors and their shared
  // depth grid retain the game's pixel scale, including at reduced quality.
  if(g!==ctx)g.clearRect(0,0,w,H);
  if(!preview)ctx.drawImage(gpu.sky,0,0,w,H);
  g.imageSmoothingEnabled=false;
  g.drawImage(gpuCanvas,0,0,w,H)
 }else if(reduced)g.drawImage(reduced.canvas,0,0,rw,rh,0,0,w,H);
 else g.putImageData(frame,0,0);
 if(timing){
  timing.sceneryMs=trace.split();
  timing.renderer=gpuCanvas?'WebGPU':useGPU?'Canvas fallback':'Canvas';
  timing.cached=cached;
  timing.tilted=!!s;
  timing.width=gpuCanvas?gpuCanvas.width:rw;
  timing.height=gpuCanvas?gpuCanvas.height:rh
 }
 // Keep the architecture and status overlay, but never draw stale actors,
 // pickups or shots during a connection retry or the between-map countdown.
 if(arenaWaiting()){presentScene();hud(h);return}
 const list=[],labels=[],fighters=[];
 const meleeReady=!m.dead&&!m.finish&&!m.pound&&(!room||canSlash)&&!(m.ready?.[fang]>clock||m.meleeLocked);
 const focus=meleeReady&&finishTarget(m);
 const charged=meleeReady&&m.blast;
 let close=false;
 let discharge;
 function project(p,z,size,img,extra={}){
 const x=p.x-viewX,y=p.y-viewY,forward=x*cs+y*sn,right=y*cs-x*sn;
 const point=camera.project(forward,right,z-eye);
 if(!point)return;
 const {d}=point;
 let {X,Y}=point,s=extra.fragment?min(h*.046,f*size/d):extra.jet?min(h*.38,f*size/d):extra.threat?max(8,f*size/d):f*size/d;
 if(closeup&&extra.q===victim){
  // The grab moves the sprite into camera space. Its floor shadow and
  // stunned outline must not follow the enlarged close-up.
  extra.shadow=false;
  // Grow around the feet as we approach, even on a full seven-meter dash.
  X+=(closeup.X-X)*lock;
  s+=(closeup.s-s)*lock;
  if(lock===1)Y=closeup.Y;
  else{
   const feet=camera.project(forward,right,z-size/2-eye);
   if(feet)Y=feet.Y-s/2
  }
 }
 // Let the player see through the center of Judgment at point blank.
 if(extra.pillar&&d<.65)return;
 if(extra.threat)extra.trail=powerArt.shotTrail(extra.threat,camera,cs,sn,forward,right,z-eye,point,s);
 if(extra.rocket){
  const rocket=rocketView(extra.threat??p,cs,sn,camera,forward,right,z-eye,img.width/img.height);
  const rx=s*rocket.width/2,ry=s*rocket.height/2;
  const shot={X,Y,s,d,img,baseY:Y,...extra,rocket,aspect:rocket.width};
  if(X+rx>=0&&X-rx<w&&Y+ry>=0&&Y-ry<H)list.push(shot);
  return shot
 }
 if(X+s<0||X-s>=w||Y+s<0||Y-s>=H)return;
 const base=extra.shadow&&camera.project(forward,right,surfaceZ(p.x,p.y,activeLevel,p.z??ground(p.x,p.y))-eye);
 list.push({X,Y,s,d,img,baseY:base?base.Y:Y,...extra,shadow:base&&extra.shadow})
 }
 // Position the landmark beyond the central lift, above the playing lanes.
 // Draw it before the fighters even when a pilot jumps behind it.
 if(meridian&&layout.art.eclipse){
  const {eclipse,scope,dome}=layout.art;
  // A fixed northern bearing keeps the sun lined up with the meridian.
  // Leave the flight path and the walk around the instrument clear.
  project({x:18.5,y:-12},10.8,14.4,eclipse,{aspect:1.16,landmark:1});
  for(const [x,y,size] of [[5,2,7],[32,5,8],[37,17,7.5],[1,35,6],[32,36,6]]){
   const tower={x,y};
   if(dist(m,tower)>3)project(tower,size*.5+1.5,size,dome,{aspect:.9,landmark:clamp((dist(m,tower)-3)/3)})
  }
  const stand={x:31,y:18.5},gap=dist(m,stand);
  if(gap>1.3)project(stand,3.02,2.52,scope,{aspect:.86,landmark:clamp((gap-1.3)/1.1)})
 }
 if(relic){
  const pos=mint?{x:18.5,y:8.8}:ice?{x:23.5,y:16.65}:mill?{x:23.5,y:20.5}:{x:18.5,y:12.5};
  const distance=dist(pos,m);
  // On wide screens the clock occupies more of the view above the lift.
  // Fit the crown into the opening while retaining its world position.
  const scale=ice||mill?1:clamp(2.06*h/w,.75,1);
  if(distance>2.5)project(pos,mint?9.13:mill?7.44:ice?4.1:.55+2.81*scale,mint?13.2:mill?4.8:3.7*scale,
   relic[tick&7],{landmark:clamp(distance-2.5)})
 }
 const heights=actorHeights;
 for(const q of players)if(q!==m){
  if(q===victim&&age>=.24)continue;
  if(q.rift){
   const {point,id}=q.rift,tier=botRoles[id].tier,height=heights[tier];
   const rift=floorRifts[floor(point.x)+floor(point.y)*N],{t,open,radius}=rift;
   const actor={...point,angle:spawnAngle(point),anim:rift.anim};
   const img=currentArt.enemy(actor,view,tier,clock);
   const z=ground(point.x,point.y),hover=tier===4?.09*clamp((t-.8)*5):0;
   project(point,z+height*.5+hover,height,img,{rift,shadow:true,aspect:1.4});
   for(let i=0;i<14&&open>0;i++){
    const phase=(i*.373+t*1.65)%1,a=i*2.4+t*2,r=radius*(.9-.32*phase);
    const spark={x:point.x+cos(a)*r,y:point.y+sin(a)*r};
    project(spark,z+phase*open*(.4+i%4*.2),.028*(1-.65*phase),null,{color:i%3?'#ff6020':'#fff895'})
   }
   continue
  }
  if(q.dead)continue;
  const tier=q.peer?0:botRoles[q.id].tier;
  // The painted windup already crouches. Keep the feet and claw span fixed.
  const height=heights[tier];
  const phase=tier&&room?.motion?room.motion.phase(q):q.anim;
  const hover=tier===4?.09+(q===victim?0:.035*sin(floor(phase*2)/2)):0;
  const ray=meridian&&q.laser;
  const onRay=ray&&railDistance({x:q.x,y:q.y,z:q.z+.54},ray.dx,ray.dy,ray.slope,m)<=ray.range+.002;
  const sprite=q.peer?null:q===victim?currentArt.hurt(tier):currentArt.enemy(q,view,tier,clock,phase,onRay);
  const blast=charged&&inBlast(m,q);
  if(blast)close=true;
  const pose=renderPose(q);
  project(pose,pose.z+height*.5+hover,height,sprite,{q,blast,aspect:q.peer?modelAspect:undefined,shadow:true});
  if(q.torch)projectTorch(q,segment,project,quality<.4,pose,sprite,height,{cs,sn,c,s});
  if(q.laser){
   if(meridian)powerArt.projectParallax(q,segment,project,clock,pose,sprite,height,{viewX,viewY,eye,cs,sn,c,s});
   else{
    const origin=sprite.muzzle&&powerArt.laserOrigin(pose,sprite,height,{cs,sn,c,s});
    powerArt.projectLaser(q,segment,project,clock,origin,botRoles[q.id].key)
   }
  }
 }
 const beatTime=floor(clock*12)/12;
 if(powerDrop?.x!=null){
  const d=powerDrop;
  project(d,ground(d.x,d.y)+.65+.09*sin(beatTime*3.6),.82,collectibles.orbs[d.kind],{pickup:powers[d.kind].color,orb:true,shadow:true})
 }
 // Hand the close-up back to the world over the same fade interval.
 if(stains)for(const part of stains.halves){
  if(part.age<=.125)continue;
  if(!part.img){
   part.frame??=currentArt.half(part);
   if(part.progress===1){part.img=part.frame(1);part.frame=null}
  }
  const img=part.img??part.frame(part.progress);
  const unit=heights[part.tier]/128;
  const bodyAlpha=clamp((part.age-.125)/.065)*remainsOpacity(part.age);
  project(part,part.z+part.lift+img.height*unit/2,img.height*unit,img,{shadow:clamp(1-part.lift/.28),bodyAlpha})
 }
 for(const p of corpses){
  // Keep the living scale throughout the collapse. Airborne bodies
  // descend to the local floor independently of the pose timer.
  const tier=p.peer?0:botRoles[p.id].tier,height=heights[tier],age=p.lifetime-p.t;
  const lift=max(0,p.startZ-p.z+(tier===4?.09:0)-12*age*age);
  const bodyAlpha=remainsOpacity(age);
  if(p.peer)project(p,p.z+lift+height*.5,height,null,{corpse:p,aspect:modelAspect,shadow:true,bodyAlpha});
  else project(p,p.z+lift+height*.5,height,currentArt.enemy(p,view,tier),{shadow:true,bodyAlpha})
 }
 for(const group of [drops,enemyDrops])for(const d of group)if(d.t<=0&&dist(m,d)>(d.k==='w'?.35:.44)){
  if(d.until&&d.until-clock<2&&floor(clock*6)%2)continue;
  const z=d.z??ground(d.x,d.y);
  if(d.k==='w'){
   project(d,z+.41+.045*sin(beatTime*3+d.x),.56,pickupSprites[d.gun][floor(clock*10+d.x)&7],{pickup:tierColors[rank(d.gun)-1],shadow:true});
   continue
  }
  const ammo=d.k==='i',image=ammo?collectibles.ammo[d.gun]:collectibles[d.k];
  const pickup=ammo?ammoColors[d.gun]:supplyColors[d.k];
  const age=d.until?enemyDropLife+clock-d.until:1;
  const pop=age<.45 ? .34*sin(floor(age*20)*Math.PI/9) : 0;
  const icon=ammo?minimap.mapAmmo[d.gun]:minimap.mapItems[d.k];
  const useful=ammo?needsAmmo(m,d.gun):d.k==='h'?m.hp<100:m.armor<armorCap;
  project(d,z+.22+pop+.035*sin(beatTime*3+d.x),d.until ? .27 : ammo ? .35 : .31,image,{pickup,icon,useful,shadow:true})
 }
 for(const [x,y,tier] of layout.fields){
  // Keep the central lift's three chevrons below the king's face.
  const altar=layout.theme===0&&tier===3;
  const field=travel[x+y*N],height=orchard&&tier===3?.65:altar?1.46:1+tier*.28;
  if(dist(m,field)>.48)project(field,ground(field.x,field.y)+height/2,height,
    fieldArt[tier].frames[launchFrame],{lift:true,light:lifts[tier].color+'44',aspect:altar?.72:undefined})
 }
 function segment(last,x,y,z,tint,width,alpha,core='#fff5ff',warning=false){
  const point=camera.project((x-viewX)*cs+(y-viewY)*sn,(y-viewY)*cs-(x-viewX)*sn,z-eye);
  if(last&&point){
   const {X,Y,d}=point,px=floor((X+last.X)/2),py=floor((Y+last.Y)/2);
   // Test the depth at the screen midpoint. The far endpoint of a
   // receding arc can lie behind the floor at its midpoint.
   const middle=warning?2*d*last.d/(d+last.d):d;
   if(px>=0&&px<w&&py>=0&&py<h&&depthAt(px,py)>=middle){
    list.push({X,Y,d,s:f*width/d,stroke:{last,tint,alpha,core,warning}})
   }
  }
  return point
 }
 function warningLine(last,x,y,z,tint,width,alpha,core,beam=false){
  return segment(last,x,y,z,tint,width,alpha,core,!beam)
 }
 for(const p of players)if(!p.dead){
  if(p.strike)projectStrike(p,warningLine,project,quality<.4)
 }
 projectZones(warningLine,project,quality<.4);
 for(const o of rocketBursts)projectRocketBurst(o,segment,project,quality<.4);
 for(const o of orbs){
  if(o.wave)powerArt.projectWave(o,segment,quality<.4,botRoles[veilId],waveRadius(o));
  else projectOrb(o,project,m,quality<.4)
 }
 for(const r of rails){
  // Clip the world beam to the same depth buffer as the other sprites.
  const travel=r.age*railSpeed,head=min(travel,r.range),length=railSpeed*railTail;
  if(travel>=r.range+length)continue;
  const height=d=>r.z+r.slope*d;
  if(r.owner===m&&visibleGun(m)===3&&dist(m,r)<1.6){
   const dx=r.x+r.dx*head-viewX,dy=r.y+r.dy*head-viewY;
   const tip=camera.project(dx*cs+dy*sn,dy*cs-dx*sn,height(head)-eye);
   if(tip){
    const {X,Y,d}=tip;
    if(abs(X-w/2)<w*.23&&Y>=0&&Y<h&&depthAt(floor(X),floor(Y))+.07>=d){
     discharge={r,X,Y};continue
    }
   }
  }
  // Overlap discs at the bolt's true diameter so even the edges of a wide
  // trail use the sprite depth mask. Fade the tail without narrowing it.
  const diameter=2*plasmaRadius(r.charge),step=diameter*(quality<.4?.32:.19);
  for(let t=head;t>=0&&travel-t<length;t-=step){
   const heat=1-(travel-t)/length;
   const img=powerArt.plasmaFrame(r.age+(head-t)*.14);
   const x=r.x+r.dx*t,y=r.y+r.dy*t;
   project({x,y},height(t),diameter,img,{plasma:t===head?heat:heat*.62});
   // Give the orbiting sparks the same wall and floor mask as the core.
   if(quality>=.4){
    const a=2*t-r.age*23,orbit=diameter*(.53+.09*sin(11*t));
    const side=orbit*cos(a);
    project({x:x-r.dy*side,y:y+r.dx*side},height(t)+orbit*sin(a),diameter*.14,items.prism[floor(r.age*16+t*3)&7],{plasma:heat})
   }
  }
 }
 if(!layout.theme)for(let p of torches)project(p,(p.z??ground(p.x,p.y))+(p.z<0?.65:.96),.65,flames[floor(clock*9+p.y)%6],{decoration:true,light:'#ff68164a'});
 if(quality>=.4){
  const vents=mill?torches:layout.art.vents;
  for(let i=0;i<vents.length;i++){
   const p=vents[i],d=(p.x-viewX)**2+(p.y-viewY)**2;
   if(d<2||d>(quality<=.4?25:64))continue;
   const size=ice?.6:mill?1.12:.45;
   project(p,ground(p.x,p.y)+size*.5,size,layout.art.plumes[(beat+i)&7],{decoration:true,aspect:ice?3:1.33})
  }
 }
 // Keep weather specks out of the near field where they resemble shots.
 for(let i=0;i<(mint?0:ice?210:orchard?100:120);i+=quality<=.4?3:1){
  const x=1+(i*79.34)%(N-2),y=1+(i*21.127)%(N-2);
  if(abs(viewX-x)>=7||abs(viewY-y)>=7||(viewX-x)**2+(viewY-y)**2<4)continue;
  const z=orchard?5-(i*.478+clock*.61)%5:ice?4-(i*.478+clock*.79)%4:(i*.478+clock*.33)%3;
  const color=meridian?'#ffcd6888':orchard?i%2?'#ea69478c':'#b30a288c':ice?'#d7faff88':i%2?'#ff8b3880':'#ff421c70';
  project({x:x+(ice?.38:.14)*sin(clock+i),y},z,orchard?.024:ice?.017:.012,null,{color})
 }
 // Keep close-up fragments from covering the reward as they pass the eye.
 for(const p of particles){
  if(p.jetIndex!=null){
   const height=(.45+.12*sin(p.jetIndex*7))*clamp(p.t/.12);
   project(p,p.z+height*.24,height,powerArt.slamFlame(viewTime,p.jetIndex),{jet:true})
  }else if(p.impact!=null)items.projectImpact(p,project);
  else project(p,p.z,p.size,null,{color:p.c,fragment:true,blood:p.blood})
 }
 list.sort((a,b)=>a.landmark?-1:b.landmark?1:b.d-a.d);
 if(timing){
  timing.projectionMs=trace.split();
  timing.sprites=list.length
 }
 g.save();g.beginPath();g.rect(0,0,w,H);g.clip();
 for(let {X,Y,s,d,img,q,corpse,bodyAlpha,light,pickup,lift,decoration,orb,icon,useful,landmark,pillar,shadow,color,blood,aspect,baseY,plasma,stroke,rocket,rift,blast,threat,trail} of list){
 if(stroke){
  const {last,tint,alpha,core}=stroke,size=clamp(s,.7,5);
  g.globalAlpha=alpha;
  if(stroke.warning){
   const width=clamp(s,2.6,4);
   line(X,Y,last.X,last.Y,'#120d1d',width+2.5);
   line(X,Y,last.X,last.Y,tint,width);
   line(X,Y,last.X,last.Y,core,1);
   g.globalAlpha=1;
   continue
  }
  if(quality>=.4)line(X,Y,last.X,last.Y,tint+'44',size*5);
  line(X,Y,last.X,last.Y,tint,size*2.35);
  line(X,Y,last.X,last.Y,core,size*.68);
  g.globalAlpha=1;
  continue
 }
 const inCloseup=q&&q===victim;
 const stunned=!inCloseup&&q?.stagger>clock;
 const powerKind=holdsPower(q)?powerDrop.kind:null;
 // Leave room for the soft falloff inside the fighter's wall and floor mask.
 const blur=q&&!inCloseup&&q.immune<=0&&!powerKind&&!blast&&!stunned?clamp(s*.24,8,33):0;
 const aura=threat?2+(trail?.length??0):pickup?s*.72:powerKind?min(32,max(4,s*.2)):blast||stunned?min(26,max(5,s*.16)):blur*1.5;
 let wide=s*(aspect||(img?img.width/img.height:1)),l=max(0,floor(X-wide*.5-aura)),r=min(w,Math.ceil(X+wide*.5+aura));
 if(l>=r)continue;
 if(color){
  if(X>=0&&X<w&&Y>=0&&Y<H&&depthAt(floor(X),floor(Y))>=d){
   if(blood)bloodArt.drop(g,X,Y,s,color,blood);
   else rect(l,Y,r-l,max(1,s),color)
  }
  continue
 }
 // Clip each sprite to the nearest visible step, including partial cover.
 const halfHeight=rocket?s*rocket.height*.5:s*.52;
 let y0=max(0,floor(Y-halfHeight-aura)),y2=min(H,Math.ceil(max(Y+halfHeight+aura,baseY+wide*.1)));
 if(y0>=y2)continue;
 // Skip hidden sprites before touching the canvas. Adjacent columns
 // sharing a depth texel have the same silhouette even at steep pitch.
 let visible=false,clip=true;
 if(q||rift||corpse)visible=depthAt.clipActor(g,l,r,y0,y2,d);
 else for(let start=l,last=depthAt.bottom(l,y0,y2,d),i=depthAt.ends[l];;i=depthAt.ends[i]){
  const end=i>=r,b=end?y0:depthAt.bottom(i,y0,y2,d);
  if(last!==b){
   if(last>y0){
    if(!visible){
     g.save();visible=true;
     // A plain image wholly in view needs no extra clipping path. Keep
     // masks for effects, shadows and anything crossing a depth boundary.
     clip=!(end&&start===l&&last===y2&&!aura&&!shadow&&!img?.flip);
     if(clip)g.beginPath()
    }
    if(clip)g.rect(start,y0,min(i,r)-start,last-y0)
   }
   start=i;last=b
  }
  if(end)break
 }
 if(!visible)continue;
 // Projection and clipping only need the aspect ratio. Build poses on demand
 // so players behind cover don't evict visible frames from the sprite cache.
 if(q?.peer||corpse){
  const actor=corpse??q,paint=palette(actor),gun=heldWeapon(actor);
  const resting=corpse||q.immune>0||q.lastGun!=null&&q.burst<=0&&!showingSlash(q);
  const shot=q?.pound?(q.vz>0?0:2):resting?-1:firingFrame(gun,q.burst-(q.slam?.1:0));
  const pose=corpse??renderPose(q);
  const angle=pilotFacing(actor,pose,gun,shot)-atan2(viewY-pose.y,viewX-pose.x);
  const left=q?.discharge?.left??(q?.mag?.[5]??q?.ammo[5])%2;
  img=model(suitArt,visibleSuit(actor),angle,pose.anim??0,pose.air,shot,paint,gun,left?-1:1,actor,pose)
 }
 if(clip)g.clip();
 const opacity=pickup||lift||decoration?scenery.markerOpacity(X,Y,wide,s,fighters,depthAt,w,H):1;
 if(opacity<1)g.globalAlpha=opacity;
 // Fade nearby loot with the grab so a fresh drop can't fill the close-up.
 if(pickup&&lock)g.globalAlpha*=1-lock*clamp(2-d);
 // Fade out near the eye when the camera turns through its own trail.
 if(plasma!=null)g.globalAlpha=plasma*clamp(h/s);
 if(landmark)g.globalAlpha=landmark;
 if(pillar)g.globalAlpha=clamp(d-.65);
 if(powerKind==='PHANTOM'){
  if(blast)glow(X,Y,s*.74,'#ffb518ce');
  powerArt.cloak(g,img,X,Y,wide,s,viewTime);
  powerArt.aura(g,img,powerKind,X,Y,wide,s,viewTime);
  g.restore();continue
 }
 if(trail)powerArt.drawTrail(g,X,Y,trail);
 if(threat&&!rocket)scenery.traceSprite(g,img,X,Y,wide,s,shotRim);
 if(img.flip){g.translate(2*X,0);g.scale(-1,1)}
 if(rift!=null){drawRift(img,X,Y,s,baseY,rift);g.restore();continue}
 if(bodyAlpha!=null)g.globalAlpha=bodyAlpha;
 if(shadow){
  const alpha=g.globalAlpha;
  g.globalAlpha=alpha*shadow;
  g.beginPath();g.ellipse(X,baseY,wide*.45,wide*.1,0,0,TAU);g.fillStyle='#10091496';g.fill();
  g.globalAlpha=alpha
 }
 if(q&&q.immune>0)g.globalAlpha=.5+sin(clock*24)*.25;
 let stunAlpha=0;
 if(pickup){
  // Leave the painted face clear. Keep the halo inside the wall mask.
  if(orb)glow(X,Y,s*.91,pickup+'91');
  else if(useful===false)g.globalAlpha*=.64;
  else if(s>9&&quality>=.4)glow(X,Y,s*.74,pickup+'65');
  // Use the minimap silhouette in place of unreadably small painted art.
  if(icon&&s<13)img=icon;
  else if(s<img.height){g.imageSmoothingEnabled=true;g.imageSmoothingQuality='medium'}
 }else if(blast||stunned){
  const highlighted=img.sheet?drawFighter.prepare(img,layout.theme,q):img;
  stunAlpha=scenery.highlightEnemy(g,glow,drawSprite,highlighted,X,Y,wide,s,viewTime,blast,stunned,q===focus);
  if(!stunned)g.filter='brightness(123%) saturate(135%)';
 }
 if(!blast&&!stunned){
  if(chilled(q))g.filter='grayscale(1) sepia(1) hue-rotate(155deg) saturate(4)';
  else if(q?.windup>0)g.filter='brightness(180%) saturate(180%)';
  else if(q&&q.hurt>(q.peer?0:.07))g.filter='brightness(180%)';
 }
 let brow;
 if(q)brow=drawFighter(g,img,layout.theme,q,viewTime,X,Y,wide,s,glow,blur,stunAlpha);
 else if(rocket)items.drawRocket(g,img,X,Y,s,rocket,threat,scenery.traceSprite,floor(viewTime*16)&7);
 else drawSprite(img,X,Y,wide,s);
 if(pickup&&useful!==false&&s>=13)collectibles.sparkle(g,X,Y,wide,s,pickup,orb,clock);
 if(powerKind)powerArt.aura(g,img,powerKind,X,Y,wide,s,viewTime);
 if(q&&!room){
  if(crowned(q)&&brow){
   // The canvas mirror also reflects the illustrated weak point.
   const [u,v]=brow;
   const x=X+wide*(u/img.width-.5),y=Y+s*(v/img.height-.5),r=max(2,s*.044);
   if(q.broken){
    poly(ink,x-r,y,x,y-r*1.35,x+r,y,x,y+r*1.35);
    line(x+.4*r,y-r,x-.4*r,y+r,'#ff4328',max(1,r*.22))
   }else glow(x,y,r*2.7,'#ff9b2066')
  }else if(q.id===bastionId&&!(q.grounded>clock)){
   const v=Y+s*.28,r=max(2,s*.044);
   glow(X,v,r*3,'#ff5a0ac9');poly('#fff573',X-r,v,X,v-r,X+r,v,X,v+r)
  }
 }
 g.restore();
 let center=depthAt(floor(X),floor(Y));
 if(q)fighters.push({X,Y,s,d,q});
 if(X>=0&&X<w&&Y>=0&&Y<h&&center>=d){
  if(light&&(quality>=.4||q||s>=16)){
   g.globalAlpha=opacity;
   glow(X,Y-s*.1,min(s*1.1,h*.54),light);
   g.globalAlpha=1
  }
  if(q&&!inCloseup&&(!room||q.stagger>clock||q.exposed>clock)){
   const label=stunned?'STUNNED':q.charging>clock?weaponNames[1]+' TO CANCEL':q.exposed>clock?'EXPOSED':'';
   if(label)heavy(label,X,max(1,Y-s*.6-10),1,gold,'center');
   if(q.hp<q.spawnHealth){
    rect(X-16,Y-s*.53,32,2,black);
    rect(X-16,Y-s*.53,32*q.hp/q.spawnHealth,2,q.stagger>clock?gold:fire)
   }
  }
  if(q?.windup>0){
   glow(X,Y-s*.16,s*.5,'#ff4014c0');
   heavy('RUSH',X,max(1,Y-s*.6-10),1,gold,'center')
  }


 }
 }
 let vig=g.createRadialGradient(w/2,h/2,h*.33,w/2,h/2,w*.59);vig.addColorStop(0,'#09030700');vig.addColorStop(1,'#0e0309b0');rect(0,0,w,H,vig);
 for(let i=0;i<fighters.length;i++){
  const {X,Y,s,d,q}=fighters[i];
  if(!q.peer)continue;
  const anchor=scenery.badgeAnchor(X,Y,s,d,depthAt,w,h,fighters,i+1);
  if(anchor)labels.push({anchor,q,marked:identity(q)===revengeTarget})
 }
 if(labels.length)drawBadges(labels,w,h);
 g.restore();
 // Don't advance the weapon draw, combat hints or any visible HUD state.
 if(preview)return;
 if(timing)timing.actorsMs=trace.split();
 presentScene();
 g.save();
 let pickupAge,ready;
 if(!m.dead){
 const size=h/310;
 const bottom=h+round(size*3);
 if(heatBonus(m)>=25&&kick>.16)glow(w/2,h*.83,62*size,frenzy()?'#fd3429bc':'#ff922764');
 const recoil=round((visibleGun(m)===3?21:10)*size*kick)*(opts.shake?1:0);
 clipArms();
 if(finish){
  // Wait for the authoritative hit before playing the dismemberment.
  const pose=finish.landed?max(age,gloryImpact):min(age,gloryImpact-.015);
  const ink=bloodFor(victim);
  drawWeapon.execute(g,currentArt,palette(m),victimTier,w,h,pose,finish,opts.shake,glow,ink);
  if(finish.landed)scenery.bloodSplash(g,w,h,clamp((pose-gloryImpact)/(gloryDuration-gloryImpact)),ink)
 }
 if(!finish||age<.09||finish.landed&&age>.515){
 const lower=finish?clamp(min(age/.09,(gloryDuration-age)/.105)):0;
 const slashing=showingSlash(m);
 const motion=opts.shake?{walk,speed:velocity,now:viewTime,round:roundId,dashDuration,w,h}:null;
 // Settle the weight as the ball grows to keep the reticle clear.
 const brace=m.gun===3?size*12*max(railStrength(m),discharge?discharge.r.charge*clamp(1-discharge.r.age/.22):0):0;
 const muzzle=drawWeapon(g,m,palette(m),h*.51,m.burst>0?0:swap,w/2,bottom+recoil+brace+h*lower,size,glow,slashing?fang:visibleGun(m),motion,reloadTime(m),
  holdsPower(m)?powerDrop.pickup:null);
 pickupAge=muzzle.pickupAge;
 if(players.some(p=>p.arc))drawLightning(camera,m,cs,sn,eye,muzzle.x,muzzle.y,size,view);
 if(discharge)railDischarge(discharge.r,muzzle.x,muzzle.y,discharge.X,discharge.Y,size);
 if(!swap)chargeDisplay(m,muzzle.x,bottom,size,muzzle.y);
 if(m.hook&&m.cable){
  const {x,y,z}=m.hook.pin||renderPose(m.hook),dx=x-viewX,dy=y-viewY;
  const target=camera.project(dx*cs+dy*sn,dy*cs-dx*sn,z+(m.hook.fixed?0:.54)-eye);
  scenery.drawCable(g,w,h,target,m.cable,glow,muzzle.glove,items.grapple)
 }
 }
 g.restore();
 if(flash>0){g.globalAlpha=flash;rect(0,0,w,H,m.slam&&showingSlash(m)?'#54baff':'#ffcf50');g.globalAlpha=1}
 if(ouch>0){
  if(m.flinch)damageCue(w,h,m.flinch);
  else{
   // Older arenas send health changes without a direction.
   g.globalAlpha=ouch*1.6;bloodArt.hit(g,w,H);g.globalAlpha=1
  }
 }
 if(holdsPower(m)&&!empowered(m)){
  powerArt.overlay(g,powerDrop.kind,w,h,viewTime,powerDrop.life+clock-powerDrop.until,!!(powerDrop.reveal>clock))
 }
 if(empowered(m)){
  // Keep the reticle, HUD and white eyes at full contrast above the tint.
  g.save();g.globalCompositeOperation='multiply';rect(0,0,w,H,'#ff6165');
  g.globalCompositeOperation='source-over';
  const pulse=berserkPulse(viewTime);
  g.globalAlpha=.8+.2*pulse;
  const burn=g.createRadialGradient(w/2,h/2,h*.14,w/2,h/2,w*(.58-.06*pulse));
  burn.addColorStop(0,'#ff00001e');burn.addColorStop(1,'#da0014ad');
  rect(0,0,w,H,burn);g.restore()
 }
 }else if(!nextIn)deathView(m,w,h,fall);
 g.restore();
 if(timing)timing.weaponAndCompositeMs=trace.split();
 // Draw sights and captions above the weapon effects at HUD resolution.
 g=overlay;
 if(!m.dead){
 if(!finish&&(danger?.inside||lanes?.some(lane=>lane(m.x,m.y,m.z,0,true))))powerArt.groundAlert(g,w/2,h*.51);
 if(!finish&&(!room||canGrapple))ready=hookTarget(m,look);
 if(!finish&&!warmCells)drawAttackWarnings(m,w,h);
 if(!finish)reticle(w,h,hit>0&&(m.marker||'#ff3e1b'));
 if(!finish&&m.air&&m.gun===3&&m.charge>.1){
  const count=railLineup(m,look),y=round(h*.51)-23;
  rect(w/2-18,y-6,36,12,'#150825dc');
  for(let i=0;i<3;i++){
   const x=round(w/2)+(i-1)*11;
   poly(count>i?count>=3?'#ffe569':'#ed9cff':'#603f72',x-4,y,x,y-4,x+4,y,x,y+4)
  }
 }
 }else if(!nextIn)deathCaption(m,w,h,fall);
 hud(h,pickupAge,ready,meleeReady,focus,close);return !cached
}
function presentScene(){
 g=ctx;
 if(scene!==ctx)ctx.drawImage(scene.canvas,0,0,W,H)
}
// Scores need only the faces. Load the directional suits on match entry.
let pilotRow,pilotLoad,suitArt;
async function playerImage(source){
 const image=new Image();
 image.src=(await source).default;
 await image.decode();
 return image
}
const playerSheet=async(source,height)=>tintedSprites(await playerImage(source),surface,height);
// Both sheets use live IDs. A HUD page holds four players with four expressions each.
const previewPage=pageCache(8,i=>playerSheet(media('preview-'+i),80));
const portraitPage=pageCache(2,i=>playerSheet(media('portraits-'+i),80));
const headPage=pageCache(32,async i=>{
 const image=await playerImage(media('faces-'+i));
 return {faces:tintedSprites(image,surface,40,80,0,0,1),turns:tintedSprites(image,surface,40,120,0,80,1)}
});
const headRetry=new Map();
function visibleSuit(actor){
 const id=actor.suit??actor.id;
 if(id<4)return id;
 const page=(id-4)>>3;
 if(headPage.peek(page))return id;
 // A slow or missing page must never hide an opponent. Use the compatible
 // body ID in both the badge and pose cache until its custom head arrives.
 if(!(headRetry.get(page)>performance.now())){
  if(headRetry.size>=32)headRetry.delete(headRetry.keys().next().value);
  headRetry.set(page,Infinity);
  headPage(page).then(()=>headRetry.delete(page),()=>headRetry.set(page,performance.now()+5000))
 }
 return id%4
}
function loadPilots(){
 return pilotLoad??=(offline?portraitPage(0):playerSheet(import('./pilots.webp?inline'),40)).then(base=>{
  pilotRow=(paint,id,preview=false)=>{
   if(preview){
    const idle=previewPage.peek(id>>3);
    if(idle)return idle(paint,id%8)
   }
   const page=portraitPage.peek(id>>2)??base;
   return page(paint,id%4)
  }
 }).catch(()=>{pilotLoad=null})
}
// Keep only the current panel. Online snapshots replace player objects
// at 20 Hz, so compare displayed values rather than player references.
let scorePanel,scoreKey;
const scoreColumnWidth=103,scoreInset=12;
function leaderboard(order,prepareOnly=false){
 const perColumn=16,width=scoreColumnWidth,columns=Math.ceil(order.length/perColumn);
 const top=13,rows=min(order.length,perColumn),bottom=top+4+rows*15;
 if(!columns)return bottom;
 let key=(room?'online':'limit'+limit)+'|'+uiDetail;
 for(const q of order)key+='|'+seatName(q)+':'+q.kills+':'+palette(q)[1]+(q===me?'*':'');
 if(key!==scoreKey){
  const w=columns*width,h=rows*15;
  if(scorePanel?.canvas.width!==w*uiDetail||scorePanel.canvas.height!==h*uiDetail)
   scorePanel=uiSurface(w,h);
  const previous=g;
  g=scorePanel;
  g.clearRect(0,0,w,h);
  paintStandings(order,perColumn,width,columns);
  g=previous;scoreKey=key
 }
 if(prepareOnly)return;
 const left=W-scoreInset-columns*width;
 g.drawImage(scorePanel.canvas,left,top,columns*width,rows*15);
 const [first,second]=order;
 if(first.kills>0&&(!second||first.kills>second.kills||first.deaths<second.deaths)){
  const y=top+4+floor(tNow*3)%2;
  rect(left+2,top+1,11,12,'#20141a');
  poly(gold,left+3,y,left+5,y+3,left+7,y-1,left+9,y+3,left+11,y,left+10,y+6,left+4,y+6);
  rect(left+4,y+5,7,1,'#ffefb0')
 }
 return bottom
}
function paintStandings(order,perColumn,width,columns){
 for(let col=0;col<columns;col++){
  const x=col*width,group=order.slice(col*perColumn,(col+1)*perColumn);
  group.forEach((q,i)=>{
   const y=i*15,mine=q===me,accent=mine?gold:palette(q)[1];
   rect(x,y,width-2,15,'#100d15df');
   rect(x,y,1,15,'#887564');rect(x+width-3,y,1,15,'#53484a');
   if(!i)rect(x,y,width-2,1,'#a39175');
   rect(x+1,y+14,width-4,1,i===group.length-1?'#6a5a54':'#3e2e31');
   if(mine)poly(gold,x+4,y+2,x+10,y+7,x+4,y+12);
   else rect(x+4,y+4,5,7,accent);
   txt(seatName(q),x+15,y+3,1,mine?gold:'#d5bfa9','left',1,1,1.2);
   txt(room?q.kills:q.kills+'/'+limit,x+width-6,y+3,1,mine?gold:bone,'right',1,1,1.2)
  })
 }
}
// The timer and map title change once per second at most. Keep the
// half-pixel origin when centering glyphs on odd-width canvases.
let clockPanel,clockKey;
function clockCenter(count){
 return count>16?min(W/2,W-scoreInset-2*scoreColumnWidth-84):W/2
}
function clockTime(seconds){
 return floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function matchClock(center,timer,prepareOnly=false){
 drawClock(center,layouts[mapId].name,timer,room&&secondsLeft<=10?'#ff583e':gold,prepareOnly)
}
function drawClock(center,title,timer,accent,prepareOnly=false){
 const offset=center-floor(center);
 const key=title+'|'+timer+'|'+accent+'|'+offset+'|'+uiDetail;
 if(clockKey!==key){
  const previous=g;
  if(clockPanel?.canvas.width!==180*uiDetail)clockPanel=uiSurface(180,60);
  g=clockPanel;
  g.clearRect(0,0,180,60);
  paintClock(90+offset,title,timer,accent);
  g=previous;clockKey=key
 }
 if(!prepareOnly)g.drawImage(clockPanel.canvas,floor(center)-90,0,180,60)
}
function paintClock(center,title,timer,accent){
 g.save();g.translate(round(center),0);
 g.scale(2,1);glow(0,23,36,'#0b0607fc');g.restore();
 heavy(title,center,7,1,bone,'center',1);
 // Each timer digit advances 17 pixels, including tracking.
 const half=round(timer.length*8.5);
 for(const x of [center-half-36,center+half+7]){
  rect(x,25,29,2,'#170b09');rect(x,24,29,2,accent)
 }
 txt(timer,center+1,21,2.5,black,'center',2);
 txt(timer,center,19,2.5,accent,'center',2)
}
function drawMedal(center,top,age){
 const size=W<600?1.5:2,stack=medal.aerial&&medal.title!==aerialTitle;
 const label=stack?aerialTitle:medal.revenge&&medal.title!=='REVENGE'?'REVENGE  /  '+streak+' STREAK':streak+' STREAK';
 const half=max(round(medal.title.length*(6.5*size+1)/2)+15,stack?96:label.length*3.5+5);
 g.save();g.translate(round(center),top);
 g.globalAlpha=clamp(((medal.aerial?3.2:1.6)-age)*4);
 rect(-half,0,half*2,36,medal.aerial?'#180a2df2':'#230910e8');
 rect(-half,0,half*2,1,medal.aerial?'#db93ff':fire);
 if(medal.aerial){
  // Swept violet wings unfold away from the reticle.
  const span=round(14*clamp(age*8));
  for(const side of [-1,1]){
   g.save();g.scale(side,1);
   for(let i=0;i<3;i++){
    const y=4+i*8,x=half+span-i*3;
    poly(i?'#bd68ff':'#fff0ff',half-4,y,x,y,x-5,y+5,half-4,y+5)
   }
   g.restore()
  }
 }
 heavy(medal.title,0,4,size,gradient(4,14,'#fff9d8','#ffdd8a','#ff6229'),'center');
 if(stack)heavy(label,0,21,1.5,'#edc3ff','center');
 else txt(label,0,24,1,gold,'center',1);
 g.restore()
}
// A compass bearing stays useful through cover and when looking
// straight up or down. Keep the two edge arrows outside the reticle.
function dropBearing(p,drop,w,h){
 if(p.dead||drop?.x==null||drop.until<=clock)return;
 const turn=wrap(atan2(drop.y-p.y,drop.x-p.x)-p.angle);
 const f=max(w*.51,h*.77),limit=Math.atan((w/2-34)/f);
 const side=abs(turn)>limit?Math.sign(turn):0;
 const x=side?w/2+side*(w/2-34):w/2+f*Math.tan(turn);
 const z=ground(drop.x,drop.y)-p.z;
 return {x:round(x),side,distance:max(1,round(hypot(dist(p,drop),z))),z}
}
function drawDrop(p,h){
 const mark=dropBearing(p,powerDrop,W,h);
 if(!mark)return;
 const {x,side,distance,z}=mark;
 // Stay below the map and clear the crosshair when facing the drop.
 const edge=clamp((178-min(x,W-x))/31);
 const y=round(h*.51-53+edge*53);
 const {kind}=powerDrop,accent=powers[kind].color,paper='#fff6d7';
 // Use the existing compass marker. Keep it compact near the edge arrows.
 const extra=side||edge?0:kind.length*6+5,half=26+round(extra/2);
 rect(x-half,y-11,half*2,22,'#1b0309ee');
 rect(x-half,y-11,half*2,1,accent);
 if(extra)txt(kind,x-half+19,y-3,1,paper);
 txt(distance+'M',x+half-20,y-5,1.5,paper,'center',1);
 const u=x-half+9;
 poly(accent,u,y-7,u+6,y,u,y+7,u-6,y);
 poly(paper,u,y-3,u+3,y,u,y+3,u-3,y);
 const dx=side,dy=side?0:z>1?-1:1;
 const ax=x+dx*28,ay=y+dy*13;
 for(const [size,color] of [[9,ink],[6,accent]]){
  poly(color,ax+dx*size,ay+dy*size,ax-dy*size,ay+dx*size,ax+dy*size,ay-dx*size)
 }
}
// Paint counters in the artwork's pixel coordinates, independently of
// scenery resolution. CSS scales the whole strip without reflowing slots.
const statusCanvas=document.getElementById('status');
let statusStrip,statusKey,panel;
// Online snapshots replace the player and advance the portrait and meter
// clock together. Between updates only reuse a frame if the predicted
// meters, expression and counters still show the same pixels.
let statusFrame;
statusCanvas.addEventListener('contextrestored',()=>{statusFrame=null});
function drawStatus(p,showHeat,prepareOnly=false){
 const height=round(statusWidth*201/2111);
 if(!prepareOnly&&statusCanvas.width!==statusWidth){
  statusCanvas.width=statusWidth;statusCanvas.height=height;
  statusFrame=null
 }
 if(statusStrip?.canvas.width!==statusWidth){
  statusStrip=uiSurface(2111,201,statusWidth,height);
  statusKey=statusFrame=null
 }
 const capacity=p.spawnHealth??(100+2*round(25*crowdPressure(32)));
 const key=[mapId,p.gun,p.ammo,p.mag?.[p.gun],boosted(p),p.owned,p.hp,capacity,p.armor,p.kills,streak].join('|');
 const avatar=p.suit??p.id;
 const reusable=room?.ready&&!nextIn&&!menuCanvas&&activeLevel.cells&&
  portraitPage.peek(avatar>>2);
 const reload=!p.dead&&reloading(p)?round(198*clamp(1-p.cool/reloadTime(p))):-1;
 const side=pain>0?Math.sign(sin(yawHit-p.angle)):null;
 const firing=p.burst>0,grinning=smirk>0;
 if(reusable&&statusFrame?.player===p&&statusKey===key&&statusFrame.reload===reload&&
  statusFrame.side===side&&statusFrame.firing===firing&&statusFrame.grinning===grinning&&
  statusFrame.heat===showHeat&&statusFrame.hook===p.hookReady)return;
 const previous=g;
 if(key!==statusKey){
  g=statusStrip;
  panel.paintStatus(g,p,capacity,streak,collectibles.ammo);
  statusKey=key;g=previous
 }
 if(prepareOnly){
  statusFrame=null;
  pilotRow?.(palette(p),avatar);
  return
 }
 g=statusCanvas.getContext('2d');
 g.clearRect(0,0,statusCanvas.width,statusCanvas.height);
 g.drawImage(statusStrip.canvas,0,0);
 g.save();g.scale(statusCanvas.width/2111,statusCanvas.height/201);
 if(reload>=0){
  rect(166,146,198,5,'#451719');
  rect(166,146,reload,5,gold)
 }
 if(secondWindActive()&&!p.dead&&p.recovery<recoveryTarget){
  rect(827,150,120,5,'#451719');
  rect(827,150,floor(120*p.recovery/recoveryTarget),5,'#ff815e')
 }
 panel.portrait(g,p,clock,medal,pain,smirk,streak,yawHit);
 if(showHeat||arenaWaiting()||!activeLevel.cells){
  scenery.drawMeters({rect,glow},p,clock,hookDelay,room?p.danger:underPressure(p),showHeat);
  g.drawImage(panel.grapnel[+((p.hookReady??0)<=clock)],1748,103,46,47)
 }
 g.restore();g=previous;
 statusFrame=reusable?{player:p,reload,side,firing,grinning,heat:showHeat,hook:p.hookReady}:null;
 // A paused match is composited below the menu dimmer.
 if(menuCanvas){
  const height=statusHeight();
  g.drawImage(statusCanvas,0,H-height,W,height)
 }
}
function drawResults(count){
 const current=layouts[mapId],next=layouts[nextMap()];
 const result=recap.result??{outcome:roundOutcome()};
 const rows=standings().map(p=>({
  name:p===me?'YOU':human(p)?seatName(p):seatName(p)+' '+combatName(p),self:p===me,
  avatar:human(p)?p.suit??p.id:null,paint:palette(p),
  color:p===me?gold:palette(p)[1],kills:p.kills,deaths:p.deaths
 }));
 drawRecap(g,W,H,current,next,result,rows,count);
 // Keep a winner portrait in the empty gateway if its illustration is unavailable.
 if(room&&!recapArt.peek(next.sheet)){
  g.save();g.translate(0,round(H*.32)-20);
  panel.throne(g,W*.75,H,W,true,tNow,recap,roundId,mapId,nextIn,winner,champion,next);
  g.restore()
 }
 if(mode!=='play'&&room)return;
 const label=current.name+'. '+(result.description??result.outcome)+'. '+next.name+' in '+count+
  (room?'.':'. Escape returns to the menu.');
 if(screenEl.getAttribute('aria-label')!==label)screenEl.setAttribute('aria-label',label)
}
function hud(h,pickupAge,ready,meleeReady,focus,close){
 g=overlay;
 const p=me,showHeat=p.heat!=null&&!p.dead&&!arenaWaiting();
 drawStatus(p,showHeat);
 // Keep the grab clear of combat banners and pickup markers.
 if(p.finish&&!arenaWaiting())return;
 const order=standings();
 const center=clockCenter(order.length),timer=clockTime(room?secondsLeft:floor(clock));
 if(!room||room.ready){
  matchClock(center,timer);
  const rival=room?null:order.find(q=>q!==me);
  const feedY=leaderboard(rival?order.filter(q=>q===me||q===rival):order);
  if(!room&&alertUntil>clock){
   rect(center-78,82,156,15,'#390b09ed');
   txt(alertText,center,86,1,gold,'center',1)
  }
  for(const [i,event] of activity.entries()){
   const y=(medal&&clock-medal.time<(medal.aerial?3.2:1.6)?82:65)+i*14;
   rect(center-59,y,118,12,'#10090dd9');
   txt(event.name,center+4,y+3,1,bone,'right',1);
   txt(event.action,center+10,y+3,1,event.action==='JOINED'?'#81ff9a':'#ffa982','left',1)
  }
  for(const [i,e] of feed.entries()){
   const y=feedY+i*14;
   rect(W-144,y,135,12,'#10090db5');
   txt(e.killer,W-86,y+3,1,palette(e.p)[1],'right',1);
   skull(W-77,y+7,.53,dim);
   txt(e.victim,W-68,y+3,1,palette(e.q)[1],'left',1)
  }
 }
 if(medal&&!p.dead&&clock-medal.time<(medal.aerial?3.2:1.6)){
  drawMedal(center,42,clock-medal.time)
 }else if(noteTime>0&&!p.dead&&Array.isArray(notice)){
  if(opts.tooltips)drawControlPrompt({rect,txt},center,notice[2]?58:42,notice)
 }else if(noteTime>0&&!p.dead){
  const size=2;
  const half=Math.ceil(notice.length*(6.5*size+1)/2)+6;
  rect(center-half,42,half*2,7*size+7,'#10090de0');
  heavy(notice,center,45,size,gold,'center')
 }
 else if(!p.dead&&p.armor>=armorCap&&drops.some(d=>d.k==='a'&&d.t<=0&&inReach(p,d)))heavy('ARMOR FULL',center,45,2,'#55dfed','center');
 const guard=spawnGuard(p),shielded=p.immune>0&&!p.dead;
 const aboveHud=H-Math.ceil(statusHeight());
 if(showPowerStatus()){
  const remaining=powerDrop.until-clock;
  const waiting=!powerDrop.holder&&powerDrop.x==null;
  const mine=holdsPower(p),{kind}=powerDrop,{color}=powers[kind];
  const name=mine&&kind==='PHANTOM'&&!cloaked(p)?'REVEALED':kind;
  const label=waiting?kind+' IN '+max(1,Math.ceil(remaining-1e-8))+'S':
   mine?name+'  /  '+max(1,Math.ceil(remaining))+'S':kind+' DROP';
  if(mine||waiting||remaining>orbLife-2){
   const y=aboveHud-(shielded||guard?56:30);
   // Leave the hands visible through the catch, then fade in the timer.
   g.save();
   if(mine&&pickupAge!=null)g.globalAlpha=clamp((pickupAge-.45)*4);
   rect(W/2-111,y,222,24,'#120b16ee');
   rect(W/2-111,y,222,1,color);
   heavy(label,W/2,y+5,1.5,'#fff4de','center');
   const duration=mine?powerDrop.life:waiting?dropWarning:0;
   if(duration)rect(W/2-80,y+19,round(160*clamp(remaining/duration)),3,color);
   g.restore()
  }
 }
 if(chilled(p)&&!p.dead)txt('SLOWED',W/2,h*.51-42,1.5,'#89eaff','center',1);
 if((shielded||guard)&&!arenaWaiting()){
  const width=round(96*(guard||clamp(p.immune/spawnShield)));
  const label=guard?'GUARD '+Math.ceil(100*guard)+'%':'SPAWN SHIELD';
  rect(W/2-51,aboveHud-28,102,21,'#041323de');
  txt(label,W/2,aboveHud-24,1,guard?'#92ffcf':'#91faff','center',1);
  rect(W/2-48,aboveHud-14,96,3,'#244754');rect(W/2-48,aboveHud-14,width,3,guard?'#58efb9':'#67efff')
 }
 if(showHeat&&!p.pound){
  const onlineMoves=!room||canGrapple;
  const wall=onlineMoves&&p.airJumped&&kickWall(p);
  const hint=opts.tooltips&&combatHint(p,viewTime,ready,wall,focus,meleeReady,close);
  scenery.drawCombatHud({rect,txt},p,W,h,clock,ready,hint)
 }
 if(showMap&&!arenaWaiting())minimap.draw(g,activeLevel,me,players,enemyDrops,powerDrop,powerArt,clock);
 if(!arenaWaiting())drawDrop(p,h);
 if(offline&&clock<3.4&&!medal)heavy('FIRST TO '+limit+' FRAGS',W/2,66,1,gold,'center');
 if(room){
  const phase=timer+' remaining';
  const status=layouts[mapId].name+'. '+phase+'. You are '+me.name+'. Armor '+me.armor+'. Frags. '+order.map(q=>seatName(q)+' '+q.kills).join(', ');
  if(screenEl.getAttribute('aria-label')!==status)screenEl.setAttribute('aria-label',status);
 }
 tabScores(h,order)
}
function tabScores(h,order){
 if(keys.Tab&&mode==='play'){rect(0,0,W,h,'#0e050bd1');scores(max(8,h/2-order.length*14-13),order)}
}
function scores(y,order=standings(),center=W/2,height=H-77-y){
 g.save();const scale=min(1,height/(order.length*28+22));g.translate(center,y);g.scale(scale,scale);g.translate(-W/2,-y);
 let x=W/2;txt('FIGHTER',x-115,y,1,dim,'left',1,2);txt('FRAGS',x+32,y,1,dim,'center',1,2);txt('DEATHS',x+96,y,1,dim,'center',1,2);
 order.forEach((p,i)=>{
 const name=seatName(p)+(human(p)?'':' '+combatName(p));
 let t=y+17+i*28;rect(x-127,t,254,26,p===me?'#771b17bf':'#100d10de');skull(x-110,t+14,.89,palette(p)[1]);heavy((p===me&&p.peer?'YOU ':'' )+name,x-90,t+6,(p.peer&&p===me)||name.length>6?1:2,palette(p)[1]);heavy(p.kills,x+32,t+6,2,bone,'center');heavy(p.deaths,x+96,t+6,2,dim,'center')
 });g.restore()
}
let minimap;

let ac,bus,muffled;
const updateScore=createScore(offline?media:undefined);
// A piston hits a stop, then the latch settles. Keep the low-rate, 8-bit
// sound separate from both confirmation and the lazy combat sound bank.
function makeCursorSound(context){
 const rate=11025,buffer=context.createBuffer(1,Math.round(.185*rate),rate);
 const samples=buffer.getChannelData(0);
 let seed=42,noise=0;
 for(let i=0;i<samples.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  noise+=(seed/2147483648-1-noise)*.66;
  const t=i/rate,u=max(0,t-.039);
  const strike=(.49*noise+.23*sin(TAU*1390*t)+.18*sin(TAU*734*t))*Math.exp(-t*92);
  const body=.52*sin(TAU*(119*t+1.6*(1-Math.exp(-t*53))))*Math.exp(-t*25);
  const catchSound=u?(.42*noise+.26*sin(TAU*479*u)+.28*sin(TAU*207*u))*Math.exp(-u*38):0;
  samples[i]=round(127*Math.tanh((strike+body+catchSound)*1.6))/128
 }
 return {buffer,level:.72,tail:buffer.duration,last:-1}
}
function moveCursor(index,hover=false){
 if(sel===index)return;
 sel=index;
 if(page!=='home')return;
 // A hover cannot unlock Web Audio. Never queue a backlog of suspended clicks.
 if(hover&&ac?.state!=='running')return;
 audioInit();
 if(!hover||ac?.state==='running')sound('cursor')
}
function audioInit(){
 if(!window.AudioContext)return;
 if(!ac){
 try{ac=new AudioContext()}catch{return}
 bus=ac.createGain();bus.gain.value=.44;
 muffled=ac.createBiquadFilter();muffled.type='lowpass';muffled.frequency.value=1500;muffled.connect(bus);
 let comp=ac.createDynamicsCompressor();bus.connect(comp);comp.connect(ac.destination);
 soundBank.set('cursor',makeCursorSound(ac));
 }
 if(ac.state==='suspended')ac.resume().catch(()=>{})
}
const soundBank=new Map();
const voices=new Map();
let speaking,lastDropCall,dropVoice;
const closingCalls=["TIME'S UP!",'MATCH OVER!','ROUND COMPLETE!','CEASE FIRE!'];
let remainingCalls=[],lastClosingCall;
function canAnnounce(){
 return ac?.state==='running'&&opts.voice&&opts.sound&&!document.hidden
}
function finishCountdown(){
 if(!room?.ready||mode!=='play'||nextIn!==breakSeconds||!canAnnounce())return;
 // Draw without replacement and avoid repeating across the shuffle boundary.
 if(!remainingCalls.length)remainingCalls=closingCalls.filter(title=>voices.has(title));
 if(!remainingCalls.length)return;
 const options=remainingCalls.filter(title=>title!==lastClosingCall);
 lastClosingCall=choice(options.length?options:remainingCalls);
 remainingCalls.splice(remainingCalls.indexOf(lastClosingCall),1);
 speak([lastClosingCall],.36,{})
}
function timeCall(){
 if(!room?.ready||nextIn||secondsLeft<=0){
  if(speaking?.timed)speaking.stop();
  return
 }
 if(room.timedRound!==roundId){
  room.timedRound=roundId;room.lastSecond=Infinity
 }
 // Only the accepted server clock can trigger a call. A skipped second
 // stays silent, even on reconnect or when an inactive tab wakes up.
 if(secondsLeft>=room.lastSecond)return;
 room.lastSecond=secondsLeft;
 if(secondsLeft<=10||[20,30,40].includes(secondsLeft))return 'TIME '+secondsLeft
}
// Other pilots signal possession through their aura alone.
function showPowerStatus(){
 return powerDrop&&!arenaWaiting()&&(!powerDrop.holder||holdsPower(me))
}
function callAnnouncer(){
 const timed=timeCall();
 if(nextIn)return;
 // Compare stages, not object identity. Each network snapshot rebuilds them.
 const call=showPowerStatus()&&powerDrop.x==null?(powerDrop.holder?powerDrop.kind:'DROP INBOUND'):null;
 const fresh=call&&lastDropCall!==call&&powerDrop.until-clock>(powerDrop.holder?powerDrop.life:dropWarning)-.4;
 lastDropCall=call;
 if(fresh&&call!=='BERSERK'&&call!=='DROP INBOUND'){
  if(ac?.state==='running'&&opts.sound&&!document.hidden){
   if(call==='OVERDRIVE')powerArt.windup(ac,bus,opts.sound);
   else sound('power',.8,null,me,call==='HASTE'?1.5:call==='VAMPIRE'?.7:1)
  }
  if(!timed)return
 }
 const award=medal&&!medal.called&&clock-medal.time<=.4;
 if(medal)medal.called=true;
 if(!canAnnounce())return;
 if(timed&&voices.has(timed)){
  return speak([timed],.3+.006*max(0,10-secondsLeft),{timed:true})
 }
 // Leave the short gaps between numbers clear. If the optional audio
 // failed to load, retain the usual award and drop announcements.
 if(speaking?.timed||room?.ready&&secondsLeft<=10&&voices.has('TIME '+secondsLeft))return;
 const signature=award&&medal.pierced>=3;
 if(!signature&&(speaking?.signature||!fresh&&(!award||dropVoice)))return;
 const drop=fresh&&!signature;
 const words=[drop?call:medal.title];
 if(!drop&&medal.aerial&&medal.title!==aerialTitle)words.push(aerialTitle);
 // Let successive impacts of one bolt upgrade the call before it starts.
 const pendingBolt=!drop&&medal.pierced>0&&medal.pierced<3;
 speak(words,drop ? .26 : .24+min(4,chain)*.025,{signature,drop,pendingBolt})
}
function speak(words,level,{timed,signature,drop,pendingBolt}){
 const buffers=words.map(word=>voices.get(word)).filter(Boolean);
 if(!buffers.length)return;
 speaking?.stop();
 const gain=ac.createGain(),sources=[];
 gain.gain.value=opts.sound*level;gain.connect(bus);
 let when=ac.currentTime+(pendingBolt ? .16 : 0);
 const phrase=speaking={signature,timed,stop(){for(const src of sources)src.stop()}};
 dropVoice=drop;
 for(const buffer of buffers){
  const src=ac.createBufferSource();
  sources.push(src);src.buffer=buffer;src.connect(gain);
  if(buffer===buffers.at(-1))src.onended=()=>{
   if(speaking===phrase){speaking=null;dropVoice=false}
  };
  src.start(when);when+=buffer.duration+.035
 }
}
function loadSamples(samples){
 for(const [key,[source,hz,level,tail,data,delta]] of Object.entries(samples)){
  const bytes=atob(data),buffer=ac.createBuffer(1,bytes.length,hz),channel=buffer.getChannelData(0);
  let value=0;
  for(let i=0;i<bytes.length;i++){
   value=((delta?value:0)+bytes.charCodeAt(i))&255;
   channel[i]=(value-128)/128
  }
  soundBank.set(key,{buffer,level,tail,last:-1})
 }
}
let spatialAudio;
const arenaSamples={};
let enemyAudio;
function movementSounds(){
 if(!spatialAudio)return;
 if(ac.state!=='running'||!opts.sound||mode!=='play'||!me||me.dead||
    document.hidden||arenaWaiting()||winner){
  spatialAudio.reset();return
 }
 spatialAudio.update(players,me,botRoles,layouts[mapId].theme,activeLevel,roundId,clock)
}
function loadVoices(calls,save=(title,clip)=>voices.set(title,clip)){
 // Decode once, off the combat path. Visual awards work without audio.
 for(const [title,encoded] of Object.entries(calls)){
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  ac.decodeAudioData(bytes.buffer).then(clip=>save(title,clip)).catch(()=>{})
 }
}
function loadPilotVoices({grunts,deaths}){
 function prepare(key,encoded){
  if(!soundBank.has(key))loadVoices({[key]:encoded},(name,buffer)=>{
   soundBank.set(name,{buffer,level:1,tail:buffer.duration,last:-1})
  })
 }
 // Pain is local. Any online opponent can die within earshot.
 // Offline rematches can roll any of the four original pilots.
 const local=offline?pilotVoices.slice(0,4):[pilotVoices[suit]];
 for(const [voice] of local){
  prepare('hurt-'+voice,grunts[voice]);
  if(offline)prepare('death-'+voice,deaths[voice])
 }
 if(!offline)for(const voice in deaths)prepare('death-'+voice,deaths[voice])
}
// Let loading paint between clips. A late audio unlock on an already
// prepared match still needs the bank synchronously in the input handler.
function loadEffects(effects,pause){
 const clips=effectClips(effects);
 function batch(){
  const start=pause&&performance.now();
  while(!clips.next().done){
   if(pause&&performance.now()-start>=3)return pause().then(batch)
  }
 }
 return batch()
}
function* effectClips({bakeSpatialSounds,createEnemyAudio,recordings=arenaSamples,calls,samples,forgeShot}){
 loadVoices(calls);
 loadSamples(samples);
 yield;
 const themes=1+max(...layouts.map(layout=>layout.theme));
 spatialAudio=yield* bakeSpatialSounds(ac,soundBank,themes,sound);
 enemyAudio=createEnemyAudio(ac,recordings);
 enemyAudio.warm(botRoles);
 soundBank.set('shatter',soundBank.get('blast'));
 for(const name of weaponSounds){
  yield;
  soundBank.set(name,forgeShot(ac,name,soundBank.get(name)))
 }
 for(const name of ['fracture','thump']){
  const clip=ac.createBuffer(1,3969,22050),out=clip.getChannelData(0);
  let phase=0;
  for(let i=0;i<out.length;i++){
   const t=i/22050;
   phase+=TAU*(51+100*Math.exp(-t*45))/22050;
   out[i]=name==='thump'?sin(phase)*Math.exp(-t*22):
    (sin(i*.67)+sin(i*1.03)+sin(i*.41))*.28*Math.exp(-t*21)
  }
  soundBank.set(name,{buffer:clip,level:.74,tail:.18,last:-1})
 }
}
// Start fetching on cursor movement. Coalesce confirmations during a cold
// load and discard stale clicks if the menu has already closed.
let menuLoading=false,confirmUntil=0;
function prepareMenuSound(confirm){
 if(confirm)confirmUntil=ac.currentTime+.3;
 if(menuLoading)return;
 menuLoading=true;
 import('./menu.json').then(({default:samples})=>{
  loadSamples(samples);
  if(ac.currentTime<confirmUntil&&mode==='menu'&&!document.hidden)sound('menu')
 }).catch(()=>{menuLoading=false})
}
function sound(name,vol=1,where=null,listener=me,pitch=1){
 if(!ac||!opts.sound||vol<=0)return;
 if((name==='menu'||name==='cursor')&&!soundBank.has('menu')){
  prepareMenuSound(name==='menu');
  if(name==='menu')return
 }
 const spatial=where&&where!==listener,t=ac.currentTime;
 let output=bus,balance=0;
 if(spatial){
  if(listener.finish){vol*=.28;output=muffled}
  // Fade each short sample at its source. Cull distant bursts before tracing
  // cover or allocating Web Audio nodes, even on devices without stereo pan.
  const dx=where.x-listener.x,dy=where.y-listener.y,d2=dx*dx+dy*dy+(where.z-listener.z)**2;
  // Openings are commonly 5–10 tiles away. Keep the warning audible there.
  const rift=name==='rift',warning=name.startsWith('warn-'),range2=rift?18*18:14*14;
  if(!warning&&d2>=range2)return;
  if(rift&&dx*cos(listener.angle)+dy*sin(listener.angle)<0)name='riftRear';
  // A creature's approach has to carry farther than incidental damage and
  // debris. Keep the same cutoff, wall filter and pan as other world sounds.
  const approach=name.startsWith('enemy/')&&/\/(alert|chase|wind|release)$/.test(name);
  if(warning)vol*=.7+.3*clamp(1-d2/range2);
  else if(approach)vol*=(1-d2/range2)/(1+d2/95);
  else vol*=(1-d2/range2)**2/(1+d2/(rift?60:20));
  if(!sight(listener,where)){vol*=.35;output=muffled}
  balance=.78*sin(atan2(dy,dx)-listener.angle);
  if(spatialAudio)vol=spatialAudio.mix(name,vol,balance,t)
 }
 const enemy=name.startsWith('enemy/');
 if(enemy&&(vol<=.001||!enemyAudio||document.hidden||ac.state!=='running'))return;
 const dying=name==='fall'||name==='gib';
 let key=name;
 if(name==='hurt'||dying){
  const pilot=where??listener;
  const [voice,rate]=pilotVoices[pilot.suit??pilot.id]??pilotVoices[0];
  key=(dying?'death-':'hurt-')+voice;
  pitch=rate
 }
 const clip=enemy?enemyAudio.clip(...name.split('/').slice(1)):soundBank.get(key);
 if(!clip)return;
 const len=min(clip.buffer.duration,clip.tail)/pitch;
 // Repeated damage still moves the portrait, but never stacks the same voice.
 if(name==='hurt'&&t-clip.last<max(.24,len))return;
 clip.last=t;
 const src=ac.createBufferSource(),gain=ac.createGain();
 src.buffer=clip.buffer;
 if(src.playbackRate)src.playbackRate.value=pitch;
 const peak=vol*clip.level*opts.sound*.23;
 const fade=min(.09,len*.26);
 gain.gain.setValueAtTime(0,t);
 gain.gain.linearRampToValueAtTime(peak,t+.0015);
 gain.gain.setValueAtTime(peak,t+len-fade);
 gain.gain.linearRampToValueAtTime(0,t+len);
 src.connect(gain);
 if(spatial&&ac.createStereoPanner){
  const pan=ac.createStereoPanner();
  pan.pan.value=balance;
  gain.connect(pan);pan.connect(output)
 }else gain.connect(output);
 // Let the entire cry play at the portrait's rate. A local death
 // replaces any pain grunt still playing from the preceding hit.
 if(name==='hurt'||dying){
  if(name==='hurt')activeGrunt=src;
  else if(!spatial){activeGrunt?.stop(t);activeGrunt=null}
  src.start(t)
 }else src.start(t,0,len)
}
let activeGrunt;
// Voice and playback rate in HUD portrait order, including the four originals.
const pilotVoices=[
 // Gold stripe, Riveted helm, Silver lens, Winged helm
 ['guard',1],['veteran',.87],['scout',1],['fury',.97],
 // Redwake, Moth, Knuckle, Switch
 ['brute',.88],['blade',.96],['brute',.72],['scout',1.08],
 // Sundial, Graves, Vesper, Brimstone
 ['veteran',.79],['hollow',.81],['witch',.97],['brute',.78],
 // Hex, Cinder, Prowl, Rook
 ['witch',1.05],['brute',.95],['fang',1],['beak',1.08],
 // Snapjaw, Snowblind, Tusk, Fuse
 ['fang',.77],['fang',1.17],['brute',.83],['fury',1.08],
 // Jury, Arc, Boiler, Relay
 ['steel',.92],['fury',.89],['veteran',.93],['steel',.76],
 // Koi, Tempest, Thorn, Lionheart
 ['blade',1.09],['guard',.82],['scout',1.04],['guard',.94],
 // Rime, Mirage, Spore, Gambit
 ['guard',.88],['blade',1.02],['hollow',.74],['hollow',1],
 // Scarab, Nail, Howl, Volt
 ['steel',1.16],['witch',.88],['wolf',.9],['fury',1.02]
];
let chargingTone;
function music(){
 if(!ac)return;
 const audible=!document.hidden&&ac.state==='running';
 const active=audible&&mode==='play'&&(!room||room.ready);
 spatialAudio?.reel(active&&!winner&&!nextIn&&!me.dead&&me.hook?me.cable:null,opts.sound,bus);
 const charge=active&&opts.sound&&me.gun===3&&!me.dead?railStrength(me):0;
 if(charge&&!chargingTone){
  const tone=ac.createOscillator(),gain=ac.createGain();
  tone.type='triangle';gain.gain.value=0;
  tone.connect(gain);gain.connect(bus);tone.start();chargingTone={tone,gain}
 }
 if(chargingTone){
  const {tone,gain}=chargingTone,now=ac.currentTime;
  gain.gain.setTargetAtTime(charge*opts.sound*.034,now,.012);
  if(charge)tone.frequency.setTargetAtTime(115+525*charge,now,.022);
  else{tone.stop(now+.06);chargingTone=null}
 }
 if(browsing())updateScore(ac,ac.destination,audible?opts.music*.4:0,'iron-vespers');
 else{
  // The score's gain ramp smooths the short dip without restarting the song.
  const duck=opts.sound&&spatialAudio?.foreground(ac.currentTime)?.72:1;
  updateScore(ac,ac.destination,active&&activeLevel.cells?opts.music*duck:0,layouts[mapId].track)
 }
}
let completed=false,countdownAudio;
roundEvent=event=>{
 if(event==='start'){
  if(ac)countdownAudio??=import('./countdown.json').then(({default:calls})=>loadVoices(calls))
   .catch(()=>{countdownAudio=null});
  track('match_start',{mode:'arena'});
  if(completed)track('play_again',{mode:'arena'});
  completed=false
 }else{
  finishCountdown();
  track('match_complete',{mode:'arena'});
  completed=true
 }
};
const sparks=Array.from({length:94},()=>[rng(),rng(),rng(),rng()]);
let tNow=0,from='home',buttons=[];
// The first two indices preserve the original off/on preference.
const crtModes=['OFF','SUBTLE','’90S CRT'];
const settings=[
 ...(offline?[['skill','BOT SKILL',3]]:[]),
 ['sens','MOUSE SPEED',6],['sound','SOUND FX',6],['music','MUSIC',6],
 ['shake','SHAKE',2],['voice','ANNOUNCER',2],['autoEquip','AUTO EQUIP',2],['tooltips','TOOLTIPS',2],['crt','CRT SCANLINES',crtModes.length],
 ['scenery','RESOLUTION',16]
];
// Keep the original Tooltips key and save each preference independently.
function savedSetting(key,count,fallback){
 try{
  const raw=localStorage.getItem('riftburn.'+key),value=Number(raw);
  if(String(value)===raw&&Number.isInteger(value)&&value>=0&&value<count)return value
 }catch{} // Storage can be unavailable in private browsing.
 return fallback
}
function saveSetting(key,value){
 try{localStorage.setItem('riftburn.'+key,String(value))}catch{}
}
opts.tooltips=1;
opts.scenery=15; // 100% on the 25% to 100% slider
for(const [key,,count] of settings)opts[key]=savedSetting(key,count,opts[key]);
screenEl.setAttribute('data-crt',opts.crt);
showMap=!!savedSetting('showMap',2,1);
function toggleMap(){
 showMap=!showMap;
 saveSetting('showMap',+showMap)
}
const names={
 home:[offline?'PLAY':'JOIN ARENA','CONTROLS','OPTIONS'],
 get pause(){return ['RESUME',...(room?.code?['INVITE FRIENDS']:[]),'CONTROLS','OPTIONS','END MATCH']},
 get unavailable(){return ['INVITE EXPIRED','ARENA IDLE'].includes(unavailableReason)?['MAIN MENU']:['TRY AGAIN','MAIN MENU']},
 options:[...settings.map(([,label])=>label),'BACK'],
 controls:['BACK']
};
function browsing(){
 return mode==='menu'&&(page==='home'||(from==='home'&&(page==='controls'||page==='options')))
}
// Try autoplay once. If blocked, even a click on the background or a dialog
// can resume the same context before a control consumes the event.
if(opts.music)audioInit();
document.addEventListener('click',()=>{
 if(browsing()&&ac?.state!=='running')audioInit()
},{capture:true});
function change(delta){
 if(!settings[sel])return;
 const [key,,n]=settings[sel];
 opts[key]=key==='scenery'?clamp(opts[key]+delta,0,n-1):(opts[key]+delta+n)%n;
 saveSetting(key,opts[key]);
 if(key==='crt')screenEl.setAttribute('data-crt',opts.crt);
 if(!opts.voice||!opts.sound)speaking?.stop()
}
const joinDialog=document.getElementById('join');
const nameInput=document.getElementById('nickname');
const hint=joinDialog.querySelector('#hint');

// Use the same pixel lettering and shaded edges as the menu.
function arenaHeading(dialog,title){
 const previous=g,canvas=dialog.querySelector('header canvas');
 // Dialog headings can stretch to 1.5 times their design width.
 const scale=Math.ceil(1.5*clamp(devicePixelRatio,2,4));
 canvas.width=(title.length*19-2)*scale;canvas.height=32*scale;
 canvas.textContent=title;
 g=canvas.getContext('2d');
 g.scale(scale,scale);
 txt(title,0,4,3,'#681805','left',1,1,4);
 txt(title,0,0,3,gradient(0,28,'#fffbe6','#ffe5ac','#ff9038'),'left',1,1,4);
 g=previous
}
const profileKey='riftburn.player.v1';
const avatars=['Gold stripe','Riveted helm','Silver lens','Winged helm',...roster.characters];
const swatches=[[17,'Red'],[12,'Orange'],[7,'Yellow'],[2,'Lime'],[0,'Teal'],[16,'Blue'],[6,'Violet'],[1,'Pink']];
function savedPlayer(){
 try{
  const p=JSON.parse(localStorage.getItem(profileKey));
  if(allowedName(p?.nickname)&&Number.isInteger(p.suit)&&avatars[p.suit]&&swatches.some(([i])=>i===p.color))return p
 }catch{} // Storage can be unavailable in private browsing.
}
function savePlayer(profile){
 try{localStorage.setItem(profileKey,JSON.stringify(profile))}catch{}
}
function rollPlayer(previous){
 return {
  nickname:rollName(previous.nickname),
  suit:Number.isInteger(previous.suit)?(previous.suit+1+floor(rand()*(avatars.length-1)))%avatars.length:floor(rand()*avatars.length),
  color:choice(swatches.filter(([i])=>i!==previous.color))[0]
 }
}
const joinForm=joinDialog.querySelector('form');
function addChoice(group,name,value,title,type='radio'){
 const label=document.createElement('label'),input=document.createElement('input');
 input.type=type;input.name=name;input.value=value;
 input.setAttribute('aria-label',title);label.title=title;
 label.append(input);joinForm.querySelector(group).append(label);
 return label
}
const previews=new Map();
const portraitGrid=joinForm.querySelector('.avatars');
const visibleTiles=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  const id=Number(target.firstChild.value);
  if(!isIntersecting||!joinDialog.open){
   previews.get(id)?.canvas.remove();
   previews.delete(id);
   continue
  }
  if(previews.has(id))continue;
  const canvas=document.createElement('canvas');
  canvas.width=88;canvas.height=80;canvas.setAttribute('aria-hidden','true');
  target.append(canvas);
  previews.set(id,canvas.getContext('2d'));
  drawPreview(id);
  previewPage(id>>3).then(()=>drawPreview(id)).catch(()=>{})
 }
},{root:portraitGrid});
function setupChoices(){
 if(portraitGrid.childElementCount)return;
 for(const [i,title] of avatars.entries())visibleTiles.observe(addChoice('.avatars','suit',i,title))
}
for(const [i,title] of swatches){
 const label=addChoice('.swatches','color',i,title);
 label.style.setProperty('--paint',humanColors[i][0])
}
function drawPreview(id){
 const preview=previews.get(id);
 if(!preview)return;
 const paint=humanColors[joinForm.elements.color.value];
 const idle=previewPage.peek(id>>3);
 preview.clearRect(0,0,88,80);
 if(idle){
  preview.drawImage(idle(paint,id%8),0,0)
 }else if(id<4&&pilotRow){
  const strip=pilotRow(paint,id);
  preview.drawImage(strip,0,0,strip.width/4,strip.height,0,0,88,80)
 }else{
  preview.fillStyle=paint[1];preview.font='bold 32px monospace';preview.fillText(id+1,24,52)
 }
}
function drawPreviews(){
 for(const id of previews.keys())drawPreview(id)
}
function revealCharacter(keepVisible=false){
 const id=Number(joinForm.elements.suit.value),tile=portraitGrid.children[id];
 document.getElementById('character-name').textContent=avatars[id]+' '+(id+1)+'/'+avatars.length;
 const grid=portraitGrid.getBoundingClientRect(),bounds=tile.getBoundingClientRect();
 if(keepVisible&&bounds.top>=grid.top&&bounds.bottom<=grid.bottom)return;
 // Start on a full page even when the saved or rolled character is midway through it.
 const style=getComputedStyle(portraitGrid);
 const pageSize=style.getPropertyValue('--columns')*style.getPropertyValue('--rows');
 const first=portraitGrid.children[id-id%pageSize];
 portraitGrid.scrollTop+=first.getBoundingClientRect().top-grid.top-parseFloat(style.paddingTop)
}
portraitGrid.onchange=()=>revealCharacter(true);
new ResizeObserver(()=>{if(joinDialog.open&&portraitGrid.clientWidth)revealCharacter()}).observe(portraitGrid);
for(const button of joinForm.querySelectorAll('[data-page]')){
 button.onclick=()=>{
  const delta=Number(button.dataset.page),grid=portraitGrid,end=grid.scrollHeight-grid.clientHeight;
  if(delta<0&&grid.scrollTop<=1)grid.scrollTop=end;
  else if(delta>0&&grid.scrollTop>=end-1)grid.scrollTop=0;
  else grid.scrollTop+=delta*grid.clientHeight
 }
}
joinForm.querySelector('.swatches').onchange=drawPreviews;
let suggested;
function updateName(){
 const raw=nameInput.value.trim(),name=raw.toUpperCase();
 const error=!raw?'Enter a nickname.':
  raw.length>8?'Use up to 8 characters.':
  !/^[a-zA-Z0-9]+$/.test(raw)?'Use only letters (A–Z) or digits (0–9).':
  !allowedName(name)?'Please choose another nickname.':'';
 if(error)nameInput.setAttribute('aria-invalid','true');
 else nameInput.removeAttribute('aria-invalid');
 if(hint.textContent!==error)hint.textContent=error;
 return !error
}
function playerSelection(){
 return {nickname:nameInput.value.trim().toUpperCase(),suit:parseInt(joinForm.elements.suit.value,10),color:parseInt(joinForm.elements.color.value,10)}
}
function showPlayer(saved){
 const profile=saved??rollPlayer(playerSelection());
 // Restored names are deliberate choices, even if originally rolled.
 suggested=saved?null:profile.nickname;
 nameInput.value=profile.nickname;
 joinForm.elements.suit.value=String(profile.suit);
 joinForm.elements.color.value=String(profile.color);
 drawPreviews();
 revealCharacter();
 updateName();
 nameInput.focus();nameInput.select()
}
const loading=document.getElementById('loading');
loading.addEventListener('keydown',event=>event.stopPropagation());
// The live arena can change during preparation. Work only on the requested
// level, yield between batches and publish cells last as the ready flag.
// Resume after the browser gets a chance to process input and paint.
// Avoid stacking timer delays across the scenery and pose batches.
const yieldPaint=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));
const loadRoster=rosterLoader((id,...parts)=>mapSprites(layouts[id].theme,...parts),surface,
 async id=>({enemies:(await media(layouts[id].sheet+'-art')).default}));
requestLayout=id=>{
 const layout=layouts[id];
 if(layout.loading||layout.retryAt>performance.now())return;
 // Start both transfers together. Accept only a fresh snapshot once the
 // small layout page arrives, never replay a stale snapshot after a load.
 loadRoster(id).catch(()=>{});
 layout.loading=loadLayout(id).then(data=>{
  Object.assign(layout,data)
 }).catch(()=>{layout.retryAt=performance.now()+2000}).finally(()=>{layout.loading=null})
};
showRoster=id=>{
 enemyAudio?.warm(botRoles);
 if(layouts[id].sprites)showArt(layouts[id].sprites)
};
function prepareScene(level){
 if(level.cells)return;
 if(level.retryAt>performance.now())return;
 return level.preparing??=bakeScene(level).catch(error=>{
  if(offline)throw error;
  // A missed countdown preload must not disconnect the current match.
  if(activeLevel===level&&room){disconnect();menu('unavailable')}
  else level.retryAt=performance.now()+2000
 }).finally(()=>{level.preparing=null})
}
async function bakeScene(level){
 const {id}=level,layout=layouts[id];
 // Loading next round's voices must not change the active roster. A failed
 // optional audio request leaves the match and weapon effects playable.
 const calls=!offline&&window.AudioContext?loadEnemySamples(id).then(async samples=>{
  Object.assign(arenaSamples,samples);
  if(activeLevel===level)enemyAudio?.warm(botRoles)
  if(residentMaps.has(id)&&opts.sound)await enemyAudio?.prepare(level.roster.botRoles,yieldPaint)
 }).catch(()=>{}):null;
 // Tint the assigned suit while scenery and voices load. The next map's
 // speculative load must never replace art in the current arena.
 const roster=loadRoster(id).then(async sprites=>{
  if(activeLevel===level&&room?.ready){
   showArt(sprites);
   await yieldPaint();
   while(activeLevel===level&&room?.ready&&!drawWeapon.prepare(palette(me)))await yieldPaint()
  }
  return sprites
 });
 const [sprites]=await Promise.all([roster,prepareScenery(level),calls]);
 if(!residentMaps.has(id))return;
 layout.sprites=sprites;
 const cells=renderCells(level);
 if(activeLevel===level){
  showArt(sprites);
  await prepareView(level,cells,sprites)
 }
 // The preview may have used Canvas while the GPU pipeline compiled.
 // Only replace the current arena during loading or its intermission.
 if(prepareGPU&&(activeLevel===level||nextIn&&id===nextMap())){
  prepareGPU({cells,lighting:level.lighting,art:layout.art,steps:level.steps,
   portals,track:powerArt.trackArt,lava:lavaSea})
 }
 level.cells=cells
}
// Run both projection loops at low resolution during the first load.
// Looking up and down exercises the sky and floor before the first turn.
let viewPrepared=false,rapidFrames=0;
async function prepareView(level,cells,sprites){
 if(!viewPrepared){
  const start=level.starts[0],times=[];
  const camera={...start,z:ground(start.x,start.y),angle:spawnAngle(start),vx:0,vy:0};
  for(const pitch of [0,.25,-.25]){
   await yieldPaint();
   if(activeLevel!==level)return;
   const began=performance.now();
   renderView(camera,pitch,.3,cells);
   times.push(performance.now()-began)
  }
  resolution.warmup(times,rapidFrames>=2);
  await yieldPaint();
  if(activeLevel!==level)return;
  if(room?.ready&&!nextIn){
   // Run the real depth test before preparing visible poses and badges.
   // Keep cells unpublished so another frame cannot enter play mid-load.
   room.motion?.frame();
   const previous=g;
   try{renderView(me,look,resolution.value,cells,'actors')}
   finally{g=previous}
  }else renderView(camera,0,resolution.value,cells,offline?'spawn':undefined);
  viewPrepared=true
 }
 // The first atlas readback and armor tint can cost more than a frame.
 // Use the latest snapshot after each yield. Never evict the live map's art
 // for a speculative countdown load.
 await yieldPaint();
 if(activeLevel!==level)return;
 if(room?.ready){
  const order=standings();
  matchClock(clockCenter(order.length),clockTime(secondsLeft),true);
  leaderboard(order,true)
 }
 await yieldPaint();
 if(activeLevel!==level)return;
 if(room?.ready&&!nextIn){
  // Prime the offscreen counters and portrait without showing a stale
  // bar or advancing the live portrait while the connection view is up.
  drawStatus(me,false,true);
  await yieldPaint();
  if(activeLevel!==level)return
 }
 const theme=layouts[level.id].theme;
 if(room?.ready){
  let began=performance.now();
  for(const p of players)if(!p.peer&&!p.dead){
   drawFighter.prepare(sprites.enemy(p,me,botRoles[p.id].tier,clock),theme,p);
   if(performance.now()-began>4){
    await yieldPaint();
    if(activeLevel!==level||!room?.ready)return;
    began=performance.now()
   }
  }
 }else if(offline){
  // Build the reverse walking graph before the opening swarm is placed.
  walkCosts(level.starts[0],true);
  matchClock(W/2,clockTime(0),true);
  await yieldPaint();
  if(activeLevel!==level)return;
  // The solo suit is rolled after loading. Prepare each possible portrait
  // and weapon set without consuming a random number.
  for(let id=0;id<4;id++){
   pilotRow?.(colors[id],id);
   while(!drawWeapon.prepare(colors[id])){
    await yieldPaint();
    if(activeLevel!==level)return
   }
   await yieldPaint();
   if(activeLevel!==level)return
  }
  // The starting counters are independent of suit. The first draw still
  // checks the live inventory against the strip key before reusing it.
  drawStatus({id:0,gun:1,ammo:[0,capacities[1],0,0,0,0],mag:[,arsenal[1].magazine],
   owned:2,hp:100,spawnHealth:100,armor:25,kills:0},false,true);
  // The first wave uses tier one. Mirrored angles share the same nine
  // lit views, including the rear of the monster just ahead of the player.
  const actor={x:0,y:0,anim:0,burst:-1,immune:0};
  for(let turn=0;turn<=8;turn++){
   if(turn%3===0){
    await yieldPaint();
    if(activeLevel!==level)return
   }
   actor.angle=turn*Math.PI/8;
   drawFighter.prepare(sprites.enemy(actor,{x:1,y:0},1),theme)
  }
 }
}
async function prepareScenery(level){
 const {id}=level,layout=layouts[id];
 await yieldPaint();
 if(!layout.art){
  const rotation=layout.theme?await import('./rotation-art.js'):null;
  const sheet=await decodeSheet((await media(layout.sheet+'-scene')).default);
  if(!residentMaps.has(id))return;
  layout.art=layout.theme===5?rotation.createMeridian(sheet,surface):layout.theme===4?rotation.createOrchard(sheet,surface):layout.theme===3?rotation.createMint(sheet,surface):environment(layout.theme,rotation,sheet);
  const vents=layout.art.vents=[];
  for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
   if(layout.theme<3&&level.map[y][x]==='~'&&(x+y)%3===0)vents.push({x:x+.5,y:y+.5})
  }
  await yieldPaint()
 }
 if(layout.theme!==1&&layout.theme<3&&!lavaSea){
  lavaBake??=scenery.createLava(yieldPaint);
  lavaSea=await lavaBake;
  await yieldPaint()
 }
 level.art=layout.art;
 level.lighting=lighting(level);
 if(layout.art.cycle&&layout.theme!==1)layout.art.cycle.flicker(level.lighting,0,lightScale);
 level.mini=minimap.mapFloor(level);
 if(layout.theme)level.lowerMini=minimap.mapFloor(level,true);
 await yieldPaint();
}
// A standalone link can start on a named arena without changing rotation.
const openingMap=offline?Math.max(0,layouts.findIndex(layout=>location.hash==='#'+layout.sheet)):0;
let drawRecap,drawConnection,connectRoom;
const match=matchLoader(async()=>{
 // Never block a match on the optional adapter or shader compilation.
 if(navigator.gpu)gpuLoad??=import('./webgpu.js').then(m=>m.createRenderer(prepare=>{prepareGPU=prepare}))
  .then(renderer=>{gpu=renderer}).catch(disableGPU);
 const view=import('./weapon-view.js');
 // Warm the address book in parallel with shared art, before matchmaking.
 const index=offline?null:import('./media.js');
 const network=offline?null:import('./room.js');
 const audio=window.AudioContext?import('./match-audio.js'):null;
 const powerEffects=import('./power-effects.js');
 // Restore the compact atlas to the mockup's coordinates once, before
 // extracting the strip, meters and wrist with integer source rectangles.
 const bronzeArt=playerImage(import('./bronze-hud.webp?inline')).then(image=>{
  const atlas=surface(2111,353);
  atlas.drawImage(image,0,0,2111,353);
  return atlas.canvas
 });
 const relics=playerImage(import('./landmarks.webp?inline'));
 const loot=playerImage(import('./collectibles.webp?inline'));
 const launch=playerImage(import('./launch.webp?inline'));
 const gates=playerImage(import('./portals.webp?inline')).then(portalPixels);
 const suits=offline?null:import('./suits-play.webp?inline').then(async m=>{
  const sheet=await decodeSheet(m.default);
  try{
   // The top strip holds the original helmets. Below it are 16 poses
   // with five views each. Keep canvas readbacks out of live combat.
   const base=tintedSprites(sheet,surface,40,320,0,0,1);
   const body=tintedSprites(sheet,surface,128,160,40);
   await base.prepare(1,yieldPaint);
   await body.prepare(16*5,yieldPaint);
   return {base,body}
  }finally{sheet.close?.()}
 });
 const angles=offline?null:playerSheet(import('./avatars/originals.webp?inline'),40);
 const [effects,armor,turns,renderer,visuals,sheet,gatePixels,launchSheet,environmentArt,relicSheet,bronze,transport,hookSheet]=await Promise.all([
  audio,suits,angles,view,powerEffects,loot,gates,launch,import('./environments.js'),relics,bronzeArt,network,
  playerImage(import('./grapple.webp?inline')),loadPilots(),loadRoster.arsenal(),index
 ]);
 connectRoom=transport?.connectRoom;
 scenery=environmentArt;
 resolution=scenery.renderScale(matchMedia('(pointer: coarse)').matches);
 Object.assign(items,scenery.attackArt(surface));
 ({rocketNose,rocketMotor}=items);
 landmarks=relicSheet;
 ({lightScale,bakeLights}=scenery);
 lightSize=N*lightScale;
 combatLights=scenery.weaponLights(lightSize);
 bloodArt=scenery.createBlood(D,surfaceZ);
 const savedSeed=seed;
 panel=scenery.matchPanel({rect,glow,bevel,gradient,bronze,skull,surface,sprite,txt,heavy,
  armorCap,slots,tierColors,supply,reloading,boosted,dim,
  palette,frenzy,empowered,human,pilotRow,bloodArt,king:scenery.king(landmarks),colors,gold,bone,fire,breakSeconds});
 seed=savedSeed;
 minimap=panel.createMinimap({N,layouts,lifts,ammoColors,humanColors,black,wall,indexAt,levelOf,
  needsAmmo,rank,phantom,renderPose,powers,free,poly});
 recap=scenery.createRoundSummary();
 recapArt=pageCache(2,sheet=>playerImage(media(sheet+'-gate')));
 drawConnection=scenery.createConnectionView?.({art,logo:logo.canvas,recapArt,rect,poly,glow,gradient,heavy,txt,
  portrait:(id,color)=>pilotRow?.(humanColors[color],id,true),loadPortal:()=>playerImage(media('reconnect'))});
 drawRecap=scenery.createRecapView({surface,rect,txt,trophy,gradient,bone,gold,fire,recapArt,breakSeconds,landmarks,
  previewPage:offline?null:previewPage,portraitPage});
 drawFighter=scenery.createEnemyLighting(surface,bloodArt.palette);
 combatHint=scenery.combatHints(learnedMoves);
 portals=gatePixels;
 items.grapple=hookSheet;
 await yieldPaint();
 ({plates,fieldArt}=scenery.launchArt(launchSheet,surface,lifts));
 powerArt=visuals.createPowerEffects(surface,powers,{foci:items.foci,fireball:items.fireball,steam:items.steam,parallaxSight:items.parallaxSight,skirmisherCharge,laserFade,chargeTrack});
 ({equipArt,pickupFrames}=renderer);
 collectibles=renderer.collectibleArt(surface,sheet,ammoColors,powers,supplyColors);
 drawWeapon=renderer.createWeaponView(surface,collectibles,bronze,powerArt.slamFlame,offline?4:1);
 ({model,modelAspect,firingFrame,createPilotMotion,mapSprites}=renderer);
 if(armor){
  suitArt={blood:bloodArt.pilot,...armor,
   faces:(paint,i,mask)=>headPage.peek(i>>3).faces(paint,i%8,mask),
   turns:(paint,id,mask)=>id<4?turns(paint,id,mask):headPage.peek((id-4)>>3).turns(paint,(id-4)%8,mask)};
  model.prepareDamage(suitArt,humanColors[0])
 }
 if(offline){
  // A map chosen by URL needs the same projection warmup as map zero.
  activateMap(openingMap);
  await prepareScene(activeLevel)
 }
 if(ac&&effects&&!soundBank.has('begin')){
  await yieldPaint();
  await loadEffects(effects,yieldPaint)
 }
 return effects
},loading);
function startPrepared(play){
 match.start(effects=>{
  if(ac&&effects&&!soundBank.has('begin'))loadEffects(effects);
  play();
  if(ac&&effects)loadPilotVoices(effects);
  // Solo simulation starts at spawn. The last menu frame may predate
  // a long loading task, including the final audio and scenery batches.
  if(offline)last=performance.now()
 })
}
const inviteDialog=document.getElementById('invite');
const inviteBanner=document.getElementById('invite-banner');
const bannerCopy=inviteBanner.querySelector('button');
const bannerHint=inviteBanner.querySelector('p');
let invitePending=false,copyingRoom=null;
function setRoomAddress(code){
 // Keep the code in the fragment and leave tracking parameters out of invites.
 const path=location.pathname+(code?'#room/'+code:location.search);
 history.replaceState(history.state,'',path)
}
function hideInviteBanner(){
 invitePending=false;
 inviteBanner.hidden=true;
 inviteBanner.querySelector('code b').textContent=''
}
function prepareInviteBanner(code){
 arenaHeading(inviteBanner,'INVITE FRIENDS');
 if(pilotRow)inviteBanner.querySelectorAll('.pilot').forEach((canvas,i)=>{
  const image=pilotRow(humanColors[i?16:17],i?3:0);
  canvas.getContext('2d').drawImage(image,0,0,image.width/4,image.height,0,0,44,40)
 });
 inviteBanner.querySelector('code span').textContent=location.host+location.pathname;
 inviteBanner.querySelector('code b').textContent='#room/'+code;
 bannerHint.textContent='Send this link to friends so they can join your match.';
 inviteBanner.classList.remove('compact');
 invitePending=true
}
function updateInviteBanner(){
 const hidden=arenaWaiting()||!activeLevel.cells||!!keys.Tab;
 if(inviteBanner.hidden!==hidden)inviteBanner.hidden=hidden;
 // Keep the shortcut available without covering the reticle during play.
 if(!hidden&&!inviteBanner.classList.contains('compact')&&(players.length>1||mouse||keys.KeyJ||me.air||
    keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight)){
  inviteBanner.classList.add('compact')
 }
}
function inviteURL(){
 return location.origin+location.pathname+'#room/'+room.code
}
const linkField=inviteDialog.querySelector('textarea');
const [copyLink,enterGame]=inviteDialog.querySelectorAll('button');
const copyLabel=copyLink.querySelector('span');
function showInvite(){
 arenaHeading(inviteDialog,'PRIVATE ARENA');
 linkField.value=inviteURL();
 copyLabel.textContent='Copy link';
 inviteDialog.showModal()
}
linkField.onclick=()=>linkField.select();
// Only check the clipboard directly after a requested write. Never poll it.
async function copyInvite(){
 if(!room?.code||copyingRoom===room)return;
 const target=room,url=inviteURL();
 copyingRoom=target;
 let written=false,verified=false;
 try{
  await navigator.clipboard.writeText(url);
  if(room!==target)return;
  written=true;
  verified=await navigator.clipboard.readText()===url
 }catch{
  // Some browsers allow copying but block reading the result.
 }finally{
  if(copyingRoom===target)copyingRoom=null
 }
 if(room!==target)return;
 if(verified){
  hideInviteBanner();
  if(inviteDialog.open)copyLabel.textContent='Copied!';
  else if(mode==='play'){
   notify('LINK COPIED');
   if(!document.pointerLockElement)capture()
  }
  return
 }
 if(!written&&!inviteDialog.open&&mode==='play'){pause();showInvite()}
 if(inviteDialog.open){
  linkField.focus();linkField.select();
  copyLabel.textContent=written?'Not verified':'Copy manually'
 }
 bannerHint.textContent='Could not verify the link. Check clipboard access and try again.';
 if(mode==='play'&&inviteBanner.classList.contains('compact'))notify('COPY UNVERIFIED')
}
// Do not let a tap on the button start a drag-to-aim gesture.
bannerCopy.onpointerdown=e=>e.stopPropagation();
bannerCopy.onclick=copyLink.onclick=copyInvite;
enterGame.onclick=()=>{inviteDialog.close();play()};
inviteDialog.oncancel=e=>{e.preventDefault();enterGame.click()};
function askName(target=null){
 invitation=target;
 match.warm();
 release();
 if(target==='create')chooseMap(page!=='unavailable');
 else choosePlayer()
}
const mapPicker=joinForm.querySelector('.map-picker');
const submitJoin=joinForm.querySelector('[type=submit]');
let mapBrowser;
async function chooseMap(reset){
 mapPicker.hidden=false;
 joinForm.querySelector('.join-options').hidden=true;
 submitJoin.disabled=true;
 if(!joinDialog.open)joinDialog.showModal();
 if(!mapBrowser){
  let picker;
  try{picker=await import('./map-picker.js')}
  catch{mapPicker.querySelector('strong').textContent='Maps unavailable. Reopen to retry.';return}
  if(!joinDialog.open||mapPicker.hidden||mapBrowser)return;
  mapBrowser=picker.createMapPicker(mapPicker,layouts,{
   addChoice,choosePlayer,roundDurations,roundSeconds,pageCache,
   title:text=>arenaHeading(joinDialog,text),loadGate:sheet=>playerImage(media(sheet+'-gate'))
  });
  reset=true
 }
 mapBrowser.show(reset)
}
function choosePlayer(restore=false){
 const create=invitation==='create';
 mapPicker.hidden=true;
 submitJoin.disabled=false;
 joinForm.querySelector('[data-maps]').hidden=!create;
 joinForm.querySelector('.join-options').hidden=false;
 arenaHeading(joinDialog,create?'START ARENA':'JOIN ARENA');
 joinDialog.querySelector('.arena-label').textContent=create?mapBrowser.summary():invitation?'Private arena':'Public arena';
 submitJoin.querySelector('span').textContent=create?'Start private arena':invitation?'Join private arena':'Enter arena';
 setupChoices();
 if(!joinDialog.open)joinDialog.showModal();
 joinForm.scrollTop=0;
 if(restore)revealCharacter();
 else showPlayer(savedPlayer());
 nameInput.focus();
 loadPilots().then(drawPreviews)
}
joinDialog.querySelector('[data-random]').onclick=()=>showPlayer();
joinDialog.querySelector('[data-cancel]').onclick=()=>joinDialog.close();
nameInput.onfocus=()=>nameInput.select();
nameInput.oninput=updateName;
joinForm.onsubmit=e=>{
 e.preventDefault();
 if(!mapPicker.hidden){mapBrowser?.advance();return}
 if(!updateName()){nameInput.focus();return}
 audioInit();
 const profile=playerSelection(),name=profile.nickname,random=name===suggested;
 const settings=invitation==='create'?mapBrowser.settings():undefined;
 portraitPage(profile.suit>>2).catch(()=>{});
 joinDialog.close();
 startPrepared(()=>{
  savePlayer(profile);
  online(name,random,profile.suit,profile.color,createPilotMotion(),settings);
  screenEl.focus()
 })
};
function action(){
 if(page==='end')return;
 audioInit();const s=names[page][sel];
 if(s!=='PLAY'&&page!=='options')sound('menu');
 if(s==='RESUME')play();
 else if(s==='JOIN ARENA')askName();
 else if(s==='INVITE FRIENDS')showInvite();
 else if(s==='TRY AGAIN')askName(invitation);
 else if(offline&&s==='PLAY')startPrepared(()=>startMatch(openingMap));
 else if(s==='END MATCH'||s==='MAIN MENU'){const ranked=room&&!room.code;disconnect();menu();if(ranked)loadRecords()}
 else if(s==='BACK')menu(from);
 else if(s==='CONTROLS'||s==='OPTIONS'){from=page;menu(s.toLowerCase())}
 else if(page==='options'){change(1);sound('menu')}
}
function back(){
 if(mode==='play'){pause();return}
 if(page==='pause')play();else if(page==='controls'||page==='options')menu(from);else if(page==='end'||page==='unavailable'){disconnect();menu()}
}
function art(){
 rect(0,0,W,H,'#160507');
 if(cover.naturalWidth){
 let w=max(W,H*1.7778),h=w/1.7778;
 g.drawImage(cover,(W-w)*.69,(H-h)*.24,w,h)
 }
 for(let [x,y,v,j] of sparks){
 let u=(x*W+tNow*v*6+5*sin(j*100+tNow))%W,t=H-((y*H+tNow*(7+v*16))%H);
 g.globalAlpha=.5+.38*sin(tNow*3+j*55);if(j>.65)glow(u,t,4,'#ff3500');rect(u,t,1+j,1+v,j>.6?'#ffaf3b':'#ff450f')
 }
 g.globalAlpha=1;
}
function row(i,x,y,w,label,size=2){
 const h=page==='options'&&offline?26:29;
 buttons.push({i,x,y,w,h});let selct=i===sel;
 if(selct){
 let gr=g.createLinearGradient(x,y,x+w,y);gr.addColorStop(0,'#65100d');gr.addColorStop(.24,'#c2260c');gr.addColorStop(.65,'#9b1308');gr.addColorStop(1,'#670a0500');
 rect(x,y,w,h-1,gr);rect(x,y,2,h-1,'#ff7024');rect(x+2,y,1,h-1,'#ffc251');
 for(let i=0;i<w;i+=3){g.globalAlpha=(1-i/w)*.87;rect(x+i,y,3,1,'#ff6921');rect(x+i,y+h-2,3,1,'#ff310b')}
 g.globalAlpha=1;skull(x+20,y+15,1.04,'#fff0c1','#76170d')
 }
 heavy(label,x+39,y+round((28-size*7)/2),size,selct?'#fff5d5':'#d7c2a8','left',label.length>15?1:1.5);
}
function recordPortrait(row,x,y){
 const paint=row&&(humanColors[row.color]??colors[row.suit]);
 const w=34,h=30;
 bevel(x-w/2-1,y-h/2-1,w+2,h+2,paint?.[1]??'#59372f',ink,paint?.[2]??'#301a19');
 if(paint&&pilotRow){
  const strip=pilotRow(paint,row.avatar??row.suit,true);
  g.drawImage(strip,0,0,44*strip.height/40,strip.height,x-w/2,y-h/2,w,h)
 }else skull(x,y,1,paint?.[1]??'#533635')
}
function trophy(x,y,scale=1){
 // A little two-handled gold cup.
 g.save();g.translate(x,y);g.scale(scale,scale);
 for(const side of [1,-1]){
  g.save();g.scale(side,1);
  rect(4,3,6,2,gold);rect(8,5,2,3,'#ea8629');rect(5,8,4,2,'#be591b');
  g.restore()
 }
 rect(-2,11,4,5,gold);rect(-5,15,10,2,'#ffd56c');rect(-6,17,12,2,'#bb5a20');
 rect(-6,2,12,7,'#ffb733');rect(-4,9,8,2,'#ea7b17');rect(-2,11,4,1,'#b6511a');
 rect(-7,1,14,2,'#fff2a1');rect(-4,3,2,5,'#ffeb85');rect(4,3,2,5,'#dd6815');
 g.restore();
}
// Keep eight-character names legible over the brightest parts of the armor.
function scoreStrip(rows,message,w,h){
 const shade=g.createLinearGradient(0,0,w,0);
 shade.addColorStop(0,'#10030700');shade.addColorStop(.06,'#100307eb');
 shade.addColorStop(.94,'#100307eb');shade.addColorStop(1,'#10030766');
 rect(0,0,w,h,shade);
 const center=w/2;
 for(const x of [18,center+64])rect(x,9,center-82,1,'#b96328');
 trophy(center-50,2,.65);
 txt('HIGH SCORES',center+10,5,1,bone,'center',1,2,1.3);
 if(!rows?.length){
  skull(w/2,32,1.35,gold,'#70200c');
  heavy(message||'SET THE RECORD',w/2,46,2,bone,'center');
  if(!message)txt('FINISH A ROUND WITH A KILL',w/2,68,1,gold,'center',0,2);
  return
 }
 for(let i=0;i<5;i++){
  const row=rows[i],x=center+(i-2)*60;
  if(i<4)rect(x+30,22,1,51,'#854221');
  recordPortrait(row,x,35);
  txt(row?.name??'OPEN',x,54,1,row?bone:dim,'center');
  if(row)heavy(row.kills,x,64,2,i===0?'#fff4b8':bone,'center')
 }
}
const recordScale=()=>max(2,uiDetail);
function recordsPanel(rows,message){
 const previous=g,w=310,h=82,scale=recordScale();
 g=uiSurface(w,h,w*scale,h*scale);
 g.imageSmoothingEnabled=false;
 scoreStrip(rows,message,w,h);
 const panel=g.canvas;g=previous;
 panel.setAttribute('aria-label',message||'High scores');
 return panel;
}
// Repaint cached scores on density changes without fetching them again.
let recordData;
function layoutRecords(){
 records.hidden=mode!=='menu'||page!=='home';
 if(records.hidden)return;
 if(recordData.scale!==recordScale())return showRecords(recordData.rows,recordData.message);
 const scale=W<=H?min(W/340,H/460):1;
 const w=records.width/recordData.scale*scale,h=records.height/recordData.scale*scale;
 Object.assign(records.style,{
  left:100*(W<=H?(W-w)/2:620+2*OX-w)/W+'%',top:100*(348+2*OY-h)/H+'%',
  width:100*w/W+'%',height:100*h/H+'%'
 })
}
function showRecords(rows,message){
 recordData={rows,message,scale:recordScale()};
 records?.remove();
 records=recordsPanel(rows,message);
 records.id='home-records';
 records.setAttribute('aria-hidden','true');
 layoutRecords();
 screenEl.after(records);
 const description=message||'All-time online high scores. '+rows.map((p,i)=>
  (i+1)+'. '+p.name+', '+p.kills+(p.kills===1?' kill.':' kills.')).join(' ');
 screenEl.setAttribute('aria-description',description);
}
async function loadRecords(){
 if(!records)showRecords(null,'LOADING SCORES');
 try{
  const rows=await readHighScores();
  if(rows.length){
   const pages=new Set(rows.map(p=>(p.avatar??p.suit)>>3));
   await Promise.allSettled([loadPilots(),...Array.from(pages,previewPage)])
  }
  showRecords(rows);
 }catch{
  showRecords(null,'SCORES OFFLINE');
 }
}

function homeRow(label,i){
 const x=22,y=148+29*i,active=i===sel;
 buttons.push({i,x,y,w:290,h:29});
 if(active){
  // Leave the last 30 pixels for embers beyond the label.
  const w=max(265,37+label.length*12+34);
  const band=g.createLinearGradient(x,0,x+w,0);
  band.addColorStop(0,'#6b0805');band.addColorStop(.4,'#b72009');
  band.addColorStop(.8,'#720b03e6');band.addColorStop(1,'#60040000');
  rect(x,y,w,27,band);
  g.save();
  g.shadowColor='#ff4400';g.shadowBlur=5*uiDetail;
  for(const edge of [y,y+26]){
   rect(x,edge,w-24,1,'#ff760e');
   rect(x+12,edge,w-60,1,'#ffdf81')
  }
  g.restore();
  // Reuse the spark pattern without advancing the simulation's RNG.
  for(const [u,v,t] of sparks){
   const offset=round(u*26);
   if(offset<6||offset>20||t<.22)rect(x+w-30+v*30,y+offset,1,1,t>.65?gold:fire)
  }
  skull(x+18,y+15,.95,'#fff0c1','#76170d')
 }
 heavy(label,x+(active?37:12),y+6,2,active?'#fff5d5':bone,'left',.5)
}
// Cache the lettering, shadows and hit areas until the selection changes.
// The background sparks and score strip update independently.
let homePanel;
function drawHomePanel(){
 // Only cache the left column. Keep the buttons in logical coordinates.
 const w=352,h=348;
 if(homePanel?.selection!==sel||homePanel.detail!==uiDetail){
  const previous=g;
  g=homePanel?.detail===uiDetail?homePanel.layer:uiSurface(w,h);
  g.clearRect(0,0,w,h);
  g.imageSmoothingEnabled=false;
  g.lineJoin='round';
  g.save();
  g.shadowColor='#080305';g.shadowBlur=6*uiDetail;g.shadowOffsetY=3*uiDetail;g.drawImage(logo.canvas,28,36,286,82);g.restore();
  for(let side of [-1,1]){
   let x=165+side*87;
   rect(side<0?38:x,116,40,1,'#b5471b');
   poly('#ffab39',x,113,x+3,116,x,119,x-3,116)
  }
  txt('DEATHMATCH',165,110,2,'#ffb453','center',0,3);
  names.home.forEach(homeRow);
  if(offline)txt('FIRST TO '+limit+' FRAGS.',43,294,1,bone,'left',1);
  const select=drawControlPrompt({rect,txt},71,322,[[{key:'< >'}],'SELECT'],true);
  const confirm=drawControlPrompt({rect,txt},178,322,[[{key:'ENTER'}],'CONFIRM'],true);
  homePanel={layer:g,detail:uiDetail,selection:sel,buttons,select,confirm};
  g=previous
 }
 buttons=homePanel.buttons;
 g.drawImage(homePanel.layer.canvas,0,0,w,h)
}
// Align a native range input to the menu's logical grid, including the
// portrait transform. Its keyboard and mouse targets follow the same row.
const slider=document.getElementById('scenery-resolution');
const sliderIndex=settings.findIndex(([key])=>key==='scenery');
slider.onfocus=()=>moveCursor(sliderIndex);
slider.oninput=()=>{
 moveCursor(sliderIndex);
 change((slider.valueAsNumber-25)/5-opts.scenery);
 slider.setAttribute('aria-valuetext',slider.value+'%')
};
function drawResolution(y){
 const {a,d,e,f}=g.getTransform();
 const value=25+opts.scenery*5;
 slider.hidden=false;
 if(slider.valueAsNumber!==value)slider.value=value;
 slider.style.setProperty('--fill',opts.scenery*100/15+'%');
 slider.setAttribute('aria-valuetext',value+'%');
 slider.style.left=(e+174*a)*100/screenEl.width+'%';
 slider.style.top=(f+y*d)*100/screenEl.height+'%';
 slider.style.width=93*a*100/screenEl.width+'%';
 slider.style.height=25*d*100/screenEl.height+'%';
 txt(value+'%',303,y+11,1,gold,'right',1)
}
function drawMenu(){
 // A direct invitation can go straight into a private match without ever
 // showing the leaderboard or loading its character portraits.
 if(!offline&&!records&&page==='home'&&!joinDialog.open&&!loading.open)loadRecords();
 slider.hidden=page!=='options';
 buttons=[];g=ctx;menuTransform=null;
 if(page==='end')return drawResults(max(1,Math.ceil(recapTime)));
 if(page==='pause'||((page==='options'||page==='controls')&&from==='pause')){
  world();
  // Leave the playfield visible beside Options when tuning resolution.
  if(page!=='options'||sel!==sliderIndex)rect(0,0,W,H,'#0e060ade')
 }
 else art();
 g.save();g.translate(OX,OY);
 if(browsing()&&W<=H){
  // Stack the desktop menu above the score strip in portrait windows.
  const scale=min(W/340,H/(offline?360:460));
  g.translate(320,180-(offline?0:50*scale));g.scale(scale,scale);g.translate(-175,-180);
  menuTransform=g.getTransform().inverse()
 }
 if(page==='home'){
 let shade=g.createLinearGradient(0,0,355,0);shade.addColorStop(0,'#13020744');shade.addColorStop(.68,'#1302076b');shade.addColorStop(1,'#13020700');rect(-OX,-OY,370+OX,360+2*OY,shade);
 // Let the menu move toward the left edge on wider displays.
 if(OX){g.translate(-round(OX/2),0);menuTransform=g.getTransform().inverse()}
 drawHomePanel();
 }else if(page==='unavailable'){
 rect(116,51,408,253,'#10090def');rect(116,51,408,2,fire);
 heavy(unavailableReason,320,79,3,gold,'center');
 const hint=unavailableReason==='INVITE EXPIRED'?'ASK FOR A NEW LINK':
  unavailableReason==='ARENA IDLE'?'CLOSED AFTER 5 MINUTES WITHOUT PLAY':
  unavailableReason==='RATE LIMITED'?'WAIT A MINUTE BEFORE CREATING AN ARENA':'TRY AGAIN OR RETURN TO MENU';
 txt(hint,320,125,1,bone,'center',1,2);
 names.unavailable.forEach((s,i)=>row(i,214,172+i*43,212,s))
 }else if(page==='pause'){
 if(inviteDialog.open){g.restore();return}
 if(room)heavy(room.code?'PRIVATE ARENA':'ARENA MENU',320,85,4,bone,'center');
 else{
  heavy('PAUSED',320,66,4,bone,'center');
  txt(layouts[mapId].name,320,112,1,gold,'center',0,3);
 }
 names.pause.forEach((s,i)=>row(i,210,133+i*32,235,s));
 if(recap.best&&(recap.best.frags||recap.best.streak)&&(!room||room.ready)){
  const y=room?311:272;
  txt('MAP BEST  /  '+recap.best.frags+' FRAGS  /  '+recap.best.streak+' STREAK',320,y,1,gold,'center',1,2)
 }
 }else{
 // Leave room for the extra Bot Skill row offline.
 const extra=page==='options'?21:0;
 rect(20,25-extra,310,310+extra*2,'#0f0609e6');rect(20,25-extra,310,1,'#b74317');rect(20,335+extra,310,1,'#862814');
 heavy(page,40,45-extra,3,bone);
 if(page==='controls'){
 const rows=[
  ['MOVE','W A S D'],['LOOK','MOUSE / ARROWS'],['CENTER VIEW','Q'],['FIRE','CLICK / J'],
  ['SLOT 5','HOLD TO CHARGE'],['JUMP / DOUBLE','SPACE ONCE / TWICE'],['SPRINT','SHIFT'],
  ['AIR DASH','TAP SHIFT IN AIR'],['WEAPON','0-6 / WHEEL'],['SCORES','HOLD TAB'],['MAP','M'],
  ['PAUSE','ESC / P'],['FULLSCREEN','F'],['QUICK MELEE','E'],['GRAPPLE / RELEASE','R / MIDDLE CLICK']
 ];
 rows.forEach(([a,b],i)=>{txt(a,40,78+i*12,1,dim,'left',1,2);txt(b,308,78+i*12,1,bone,'right',1,2)});
 row(0,34,292,200,'BACK')
 }else{
 txt('SOUND FX / FREEDOOM 0.13.0',41,73-extra,1,dim);
 if(from==='pause')txt(gpu?'WEBGPU':'CANVAS',305,73-extra,1,gold,'right');
 const vals={skill:['EASY','NORMAL','HARD'][opts.skill],sens:opts.sens+1,sound:opts.sound||'OFF',music:opts.music||'OFF',
  crt:crtModes[opts.crt],shake:opts.shake?'ON':'OFF',voice:opts.voice?'ON':'OFF',autoEquip:opts.autoEquip?'ON':'OFF',tooltips:opts.tooltips?'ON':'OFF'};
 names.options.forEach((s,i)=>{
  const y=85-extra+i*(offline?26:29),key=settings[i]?.[0];
  row(i,31,y,284,s,key?1:2);
  if(key==='scenery')drawResolution(y);
  else if(key){
   txt('<',221,y+11,1,gold,'center',1);
   txt(vals[key],260,y+11,1,gold,'center',1);
   txt('>',299,y+11,1,gold,'center',1)
  }
 })
 }
 }
 g.restore();
}
function point(e){
 const box=screenEl.getBoundingClientRect();
 const x=(e.clientX-box.left)*W/box.width,y=(e.clientY-box.top)*H/box.height;
 // The inverse canvas transform takes backing pixels, including on Retina.
 const p=menuTransform?.transformPoint({x:x*screenEl.width/W,y:y*screenEl.height/H});
 return p?[p.x,p.y]:[x-OX,y-OY]
}
function locate(e){
 const [x,y]=point(e);
 return buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)
}
document.addEventListener('keydown',e=>{
 if(loading.open||inviteDialog.open||joinDialog.open||e.ctrlKey||e.altKey||e.metaKey)return;
 let k=e.code;
 if(mode==='menu'&&page==='home'&&!offline){
  if(k==='Tab')return;
  if(e.target.id==='home-github'){
   if(k==='Enter'||e.key==='Shift')return;
   screenEl.focus()
  }
 }
 if(mode==='menu'&&page==='options'&&!slider.hidden){
  if(k==='Tab'){
   e.preventDefault();
   if(e.target===slider)screenEl.focus();else slider.focus();
   return
  }
  if(e.target===slider){
   if(['ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(k))return;
   screenEl.focus()
  }
 }
 if(['Space','Tab','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Enter'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyB'&&mode==='play'&&trace){trace.bookmark();return}
 if(k==='KeyL'&&trace){trace.download();return}
 if(k==='KeyF'){toggleFullscreen(document);return}
 if(k==='Escape'||k==='KeyP'){back();return}
 if(k==='KeyC'&&mode==='play'&&!inviteBanner.hidden){copyInvite();return}
 if(mode==='menu'){
 if(page==='end')return;
 if(k==='Enter'||k==='Space'){action();return}
 let dir=['ArrowUp','KeyW','ArrowLeft','KeyA'].includes(k)?-1:['ArrowDown','KeyS','ArrowRight','KeyD'].includes(k)?1:0;
 if(dir){
  let n=names[page].length;
  if(page==='options'&&sel<settings.length&&['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k))change(dir);
  else moveCursor((sel+dir+n)%n);
  if(page!=='home'){audioInit();sound('menu')}
 }
 return
 }
 keys[k]=true;if(k==='KeyM')toggleMap();
 if(k==='ShiftLeft'||k==='ShiftRight')requestDash();
 if(k==='KeyE')quickFang();
 if(k==='KeyR')clickHook();
 if(k==='Space')requestJump();if(k==='KeyJ')held=true;if(k==='KeyQ')look=0;
 if(/^Digit[0-6]$/.test(k))selectGun(slots[+k.slice(-1)])
});
document.addEventListener('keyup',e=>{
 const firing=e.code==='KeyJ'&&keys.KeyJ;
 keys[e.code]=false;
 if(firing)releaseRail()
});
document.addEventListener('mousemove',e=>{
 if(loading.open||inviteDialog.open||joinDialog.open)return;
 if(mode==='menu'){
  const r=locate(e);
  screenEl.style.cursor=r?'pointer':'default';
  if(r)moveCursor(r.i,true)
 }
 else if(!me.dead&&(document.pointerLockElement||mouse)){
 const sensitivity=.0013+.00056*opts.sens;
 aimBy(clamp(e.movementX,-180,180),e.movementY,sensitivity)
 }
});
function tapMenu(e){
 let r=locate(e);
 if(!r&&page==='home'&&homePanel){
  const [x,y]=point(e);
  const {select,confirm}=homePanel;
  const hits=p=>x>=p.left&&x<p.left+p.width&&y>=p.top&&y<p.top+p.height;
  if(hits(confirm))action();
  else if(hits(select))moveCursor((sel+(x<select.keyCenter?names.home.length-1:1))%names.home.length)
 }
 if(r){
 e.preventDefault();sel=r.i;
 if(page==='options'&&sel<settings.length&&point(e)[0]>=206&&point(e)[0]<259){change(-1);audioInit();sound('menu')}else action()
 }
}
screenEl.addEventListener('pointerdown',e=>{
 if(e.button!==0||e.pointerType!=='mouse'||joinDialog.open)return;
 if(mode==='menu')tapMenu(e);
 else{
  if(!document.pointerLockElement){screenEl.style.cursor='none';capture()}
  mouse=held=true
 }
});
// The wheel rocks slightly just before and after a middle press. Hold a
// deliberate scroll briefly so the press can cancel that pending switch.
let wheelDelta=0,wheelLast=0,wheelBlocked=0,wheelDue=0;
function stepWheel(time){
 if(!wheelDue||time<wheelDue)return;
 if(mode==='play'&&!me.dead&&time-wheelDue<160)cycleWeapon(Math.sign(wheelDelta));
 wheelDue=wheelDelta=0
}
addEventListener('wheel',e=>{
 if(mode!=='play'||e.ctrlKey||!e.deltaY)return;
 e.preventDefault();
 const t=e.timeStamp;
 if((e.buttons&4)||t<wheelBlocked||wheelDue)return;
 if(t-wheelLast>160||wheelDelta*e.deltaY<0)wheelDelta=0;
 wheelLast=t;
 wheelDelta+=e.deltaY*(e.deltaMode===1?36:e.deltaMode===2?100:1);
 if(abs(wheelDelta)>=72){wheelDue=t+80;wheelBlocked=t+200}
},{passive:false});
// Mouse events still fire when the primary button is held down to shoot.
screenEl.addEventListener('mousedown',e=>{
 if(e.button!==1||mode!=='play')return;
 e.preventDefault();
 wheelDue=wheelDelta=0;wheelBlocked=e.timeStamp+250;
 if(!document.pointerLockElement)capture();
 clickHook()
});
screenEl.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
document.addEventListener('mouseup',e=>{
 if(e.button===0&&mouse){mouse=false;releaseRail()}
 if(e.button===1)wheelBlocked=e.timeStamp+250
});
screenEl.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse'){mouse=false;cancelTrigger()}});
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement)return;
 // Browsers can consume Escape themselves while the mouse is captured.
 if(mode==='menu'&&page==='end'&&!document.hidden)back();
 else pause()
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  if(loading.open)loading.close();
  pause();room?.update(performance.now());music()
 }
});
addEventListener('blur',()=>{release();pause();music()});
addEventListener('pagehide',()=>{
 if(loading.open)loading.close();
 if(room){disconnect();menu()}
 spatialAudio?.reel(null);
 if(ac)updateScore(ac,ac.destination,0)
});
function openInvitation(){
 if(room?.code&&room.ready){
  if(inviteCode(location.hash)!==room.code)setRoomAddress(room.code);
  return
 }
 if(!location.hash.startsWith('#room/'))return;
 const code=inviteCode(location.hash);
 setRoomAddress(null);
 if(room||page!=='home'||joinDialog.open||loading.open)return;
 if(code)askName(code);
 else{unavailableReason='INVITE EXPIRED';menu('unavailable')}
}
if(!offline){
 openInvitation();
 addEventListener('hashchange',openInvitation)
}
const params=new URLSearchParams(location.search);
const recovery=createFrameRecovery(document,{
 active:()=>mode==='play'&&!arenaWaiting()&&!loading.open&&(!room||room.ready)&&!!activeLevel.cells,
 submitted:()=>gpu?.submitted(),
 draw:loop
},params.get('recover')!=='0');
let meter,trace;
if(params.has('fps')&&params.get('fps')!=='0')import('./frame-meter.js').then(({createFrameMeter})=>{
 meter=createFrameMeter(location.search,document,recovery);
 trace=meter?.trace
}).catch(()=>console.warn('Frame diagnostics unavailable'));
let last=0,lastMenu=-99,viewTime=0;
function loop(time){
 const began=performance.now();
 if(density!==devicePixelRatio)resize();
 // A queued animation timestamp can itself predate spawn. Use actual
 // elapsed time until the display clock catches up, so input stays live.
 if(time<last)time=began;
 const interval=time-last;
 stepWheel(time);
 let delta=min(.09,interval/1000);last=time;tNow=time/1000;
 smirk=max(0,smirk-delta);pain=max(0,pain-delta);
 // Learn the display cadence from menu frames before the first probe.
 if(!viewPrepared&&interval>0&&interval<13)rapidFrames++;
 const timing=trace&&mode==='play'?trace.begin(began):null;
 const snapshotWork=room?.takeSnapshotWork(timing)??0;
 if(mode==='play'||room){
  while(delta>0&&(mode==='play'||room)){
   let dt=min(1/90,delta);
   if(timing)timing.steps++;
   if(room){if(room.ready){predict(dt);viewTime+=dt}}
   else if(offline&&!winner&&activeLevel.cells){
    if(me.freeze>0){
     if(timing)timing.hitPauseMs+=dt*1000;
     me.freeze-=dt
    }else{tick(dt);viewTime+=dt}
   }
   delta-=dt
  }
  room?.update(time);
  if(mode==='play'||page==='end')callAnnouncer();
 }
 if(timing)timing.simulationMs=trace.split();
 movementSounds();
 music();
 if(timing)timing.audioMs=trace.split();
 if(offline&&mode==='menu'&&page==='end'){
  const level=prepareMap(nextMap());
  if(!level.cells&&!level.preparing){
   prepareScene(level).catch(()=>{if(page==='end'&&mode==='menu'&&level.id===nextMap())menu()})
  }
  advanceRecap(min(.1,interval/1000),level)
 }else if(nextIn&&room?.ready){
  const id=nextMap();
  if(!layouts[id].tiles)requestLayout(id);
  else prepareScene(prepareMap(id,!!layouts[id].pillars&&players.length>=perimeterAt))
 }
 // A cached arena skips prepareView on rejoin. The server may have
 // assigned a different suit color, even with the same preference.
 const waiting=!!room&&(!room.ready||(!nextIn&&(!activeLevel.cells||!drawWeapon.prepare(palette(me)))));
 screenEl.toggleAttribute('data-connecting',waiting);
 const intermission=!!(room?.ready&&nextIn)||(offline&&mode==='menu'&&page==='end');
 if(showingRecap!==intermission){
  showingRecap=intermission;
  if(!intermission)drawRecap?.release();
  screenEl.toggleAttribute('data-recap',intermission);
  resize()
 }
 if(menuCanvas!==(mode==='menu')){
  menuCanvas=mode==='menu';statusCanvas.hidden=menuCanvas;resize();lastMenu=-99
  if(!menuCanvas){homePanel=null;slider.hidden=true}
  if(menuCanvas&&invitePending)inviteBanner.hidden=true
 }
 const measuring=!menuCanvas&&!waiting&&!intermission&&activeLevel.cells&&(!trace||timing);
 if(!measuring){recovery.stop();meter?.stop()}
 if(menuCanvas){if(time-lastMenu>=32){drawMenu();lastMenu=time}}
 else{
  const recording=measuring&&timing;
  if(recording)timing.setupMs=trace.split();
  const drawn=world(waiting,recording);
  if(recording){
   timing.hudMs=trace.split();
   timing.map=layouts[mapId].name;
   timing.online=!!room;
   timing.players=players.length;
   timing.particles=particles.length;
   timing.projectiles=orbs.length;
   timing.rails=rails.length;
   timing.bursts=rocketBursts.length;
   timing.zones=zones.length;
   timing.corpses=corpses.length;
   timing.gun=me.gun;
   timing.execution=!!me.finish;
   timing.minimap=showMap
  }
  if(invitePending)updateInviteBanner();
  if(!gpu&&drawn&&!arenaWaiting())resolution.sample(performance.now()-began+snapshotWork,interval,look===0&&!me.finish)
  if(measuring){
   recovery.sample(began,timing);
   meter?.sample(time,began,performance.now()-began,snapshotWork,!!gpu)
  }
 }
}
// A diagnostic timer draw must never start another animation chain.
function animate(time){
 loop(time);
 requestAnimationFrame(animate)
}
requestAnimationFrame(animate);
}
