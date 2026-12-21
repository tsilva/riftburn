// The active map's roster selects a creature key. Store canvas colors and
// their packed floor/wall equivalents together, outside the particle loop.
function fluid(rim,dark,body,bright,glint){
 function bgr(hex){
  const rgb=parseInt(hex.slice(1),16);
  return ((rgb&255)<<16)|(rgb&0xff00)|(rgb>>16)
 }
 return {rim,dark,body,bright,glint,edge:bgr(rim),pool:bgr(dark),trail:bgr(body),
  wet:bgr(bright),wall:0xff000000+bgr(dark)}
}
const red=fluid('#530518','#820615','#c40d1a','#ff1b19','#ff5740');
const fluids={
 // Crucible flesh, sacramental wine, burning incense and the Judge's gold.
 wick:fluid('#540919','#961311','#d52009','#ff3c10','#ffae47'),
 penitent:red,
 cantor:fluid('#410827','#740932','#ae0b4b','#ee1758','#ff7691'),
 thurible:fluid('#5b1806','#a33103','#eb5704','#ff9815','#fff287'),
 'high-judge':fluid('#522709','#925008','#d18b12','#ffce31','#fff6ae'),
 // Frost Vault crystal, blue blood and luminous wing membranes.
 skitter:fluid('#290d51','#531796','#9422cd','#df46ff','#ffb3ff'),
 tusk:fluid('#141c5b','#243f96','#3567d5','#519fff','#b7edff'),
 mirror:fluid('#331865','#55389d','#7954d6','#ae8aff','#f3deff'),
 manta:fluid('#320750','#6a119f','#9a28ef','#bb50ff','#efaeff'),
 whiteout:fluid('#073365','#085a9e','#139fda','#4be4ff','#e0ffff'),
 // Cinder Spire lubricant, hydraulic fluid, welding fuel, plasma and slag.
 clamp:fluid('#0b1014','#1d2630','#354858','#607d89','#b6dddc'),
 piston:fluid('#391608','#75320b','#ae5b0d','#e69424','#ffe083'),
 welder:fluid('#0e372b','#126846','#1c9a60','#48ed8c','#c3ffbc'),
 bellows:fluid('#063235','#056365','#0ca794','#26f7d8','#c0fff3'),
 foreman:fluid('#561403','#a42a06','#e94b07','#ff7a0d','#ffe27a')
};

// One 8 x 8 patch per stained half-tile. The second layer belongs to
// passages beneath bridges. Repeated kills repaint the same bounded map.
export function createBlood(width,surfaceZ){
 const {abs,cos,sin,floor,round,min,max}=Math;
 const area=width*width,tiles=Array(2*area).fill(null),halves=[],launched=[];
 function clear(){
  halves.length=launched.length=0;walls.clear();tiles.fill(null);this.revision++
 }
 // Reuse the floor patches for small debris. Keep damage separate from the
 // moving banners and pistons. Recycle the oldest overlay at capacity.
 // FIFO eviction caps wall storage at 48 x 32 KiB.
 const walls=new Map();
 function debris(p,level,kind,ink=red){
  const turn=(p.slot||0)*1.3+p.x+p.y*2+this.revision*.67;
  const scorch=kind==='blast',trail=kind==='blood',armor=kind==='armor',ice=kind==='ice';
  const base=surfaceZ(p.x,p.y,level,p.z);
  if(!Number.isFinite(base)||base>p.z+.15)return;
  for(let i=0;i<(scorch?90:trail?15:armor||ice?9:2);i++){
   const a=trail?turn+sin(i)*.2:turn+i*2.4;
   const r=scorch?Math.sqrt(i)*.9:trail?i:5+sin(i*1.6)*3;
   const x=floor(p.x*16+r*cos(a)),y=floor(p.y*16+r*sin(a));
   if(x<0||y<0||x>=width*8||y>=width*8||surfaceZ((x+.5)/16,(y+.5)/16,level,p.z)!==base)continue;
   const cell=(x>>3)+(y>>3)*width;
   const idx=level.spans[cell]?.top>base?cell+area:cell;
   const patch=tiles[idx]??=new Uint32Array(64),at=(x&7)+(y&7)*8;
   patch[at]=scorch?(i<36?0x120c10:0x20182b):trail?ink.trail:ice?0xffefb4:armor?0xec9626:0x329beb;
   if(!scorch&&!trail&&(x&7)<7)patch[at+1]=ice?0xd37427:armor?0x6a371c:0x0c3660
  }
  this.revision++
 }
 function mark(level,art,x,y,z,dx,dy,kind,ink=red){
  const bx=floor(x),by=floor(y),side=width/2;
  if(!art||bx<0||by<0||bx>=side||by>=side)return;
  const cell=level.cells?.[bx*2+by*2*width];
  if(!cell?.solid||z<cell.base||z>cell.top)return;
  const across=floor(y-dy)!==by,back=across?dy<0:dx<0;
  const key=(bx+by*side)*4+2*across+Number(back);
  if(!walls.has(key)){
   if(walls.size===48){
    const oldest=walls.keys().next().value;
    const pixels=walls.get(oldest);
    walls.delete(oldest);
    walls.set(key,pixels.fill(0))
   }else walls.set(key,new Uint32Array(64*128))
  }
  const pixels=walls.get(key),u=floor((across?x:y)*64)&63;
  const cx=(across?!back:back)?63-u:u,cy=floor((cell.top-z)*128/(cell.top-cell.base));
  const blood=kind==='blood',blast=kind===2,ice=art.theme===1&&!blood;
  const radius=blood?7:blast?10:kind===3?4:kind===0?5:2;
  for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   const d=Math.hypot(i,j),noise=sin(i*37+j*14);
   if(d>radius*(.86+.25*noise)||cx+i<0||cx+i>=64||cy+j<0||cy+j>=128)continue;
   if((blood||kind===0)&&d>1.5&&noise<.37)continue;
   pixels[(cy+j)*64+cx+i]=blood?ink.wall:ice?j<0?0xffffe490:0xff6d2915:
    d<radius*.65?0xff130c0e:blast?0xff201a31:kind===3?0xffb04282:kind===4?0xff44bc42:j<0?0xff251924:0xff677c98
  }
  this.revision++;
  if(ice)this.debris({x:x-dx,y:y-dy,z},level,'ice')
 }
 // Cosmetic traces for observed shots, independent of aim assist, damage
 // and the server RNG. Step less than half a terrain cell even at high pitch.
 function shot(p,level,art,a,slope,kind,range,ink=red){
  if(kind===0||kind===1||kind===5)this.debris(p,level,'brass');
  const step=.12/Math.hypot(1,slope),dx=step*cos(a),dy=step*sin(a);
  const reach=range/Math.hypot(1,slope);
  for(let d=step;d<=reach;d+=step){
   const x=p.x+dx*(d/step),y=p.y+dy*(d/step),z=p.z+.54+slope*d;
   if(surfaceZ(x,y,level,z)<z)continue;
   this.mark(level,art,x,y,z,dx,dy,kind,ink);
   return
  }
 }
 function spatter(p,level,ink){
  this.debris(p,level,'blood',ink);
  for(let i=0;i<5;i++)this.shot(p,level,level.art,i*1.257,0,'blood',1.4,ink);
 }
 function stain(p,level,ink=red){
  spatter.call(this,p,level,ink);
  pool.call(this,p,level,ink,p.executed?8:6)
 }
 function pool(p,level,ink,radius){
  const z=surfaceZ(p.x,p.y,level,p.z);
  const x=floor(p.x*16),y=floor(p.y*16);
  // Keep the pattern independent of the simulation's random stream.
  const turn=x*1.73+y*.37+(p.slot||0)*2.4;
  function paint(dx,dy,c){
   const u=x+dx,v=y+dy;
   if(u<0||v<0||u>=width*8||v>=width*8)return;
   const cell=(u>>3)+(v>>3)*width;
   if(surfaceZ((u+.5)/16,(v+.5)/16,level,p.z)!==z)return;
   const span=level.spans[cell];
   const index=span&&z<span.top?cell+area:cell;
   const patch=tiles[index]??=new Uint32Array(64);
   patch[(u&7)+((v&7)<<3)]=c
  }
  // Packed floor colors are in BGR order. A dark rim and a few bright
  // wet facets give the pool depth under the arena's own lighting.
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
   const a=Math.atan2(dy,dx)+turn;
   const edge=radius*(.76+.15*sin(3*a)+.11*cos(7*a));
   const d=Math.hypot(dx,dy*1.18)/edge;
   if(d>1)continue;
   const fleck=sin(turn+dx*35+dy*17);
   paint(dx,dy,d>.84?ink.edge:fleck>.88?ink.wet:d<.54?ink.pool:ink.trail)
  }
  if(radius>=6)for(let i=0;i<19;i++){
   const a=turn+i*2.4,r=radius*(.86+.92*sin(i*31)**2);
   const dx=round(r*cos(a)),dy=round(r*sin(a));
   paint(dx,dy,ink.trail);
   if(i%3===0){
    paint(dx,dy+1,ink.edge);
    paint(dx+1,dy,ink.pool)
   }
  }
  this.revision++
 }

 const severed=[
  {kind:'head',reach:1.55,offset:.58,speed:.9,poolSize:6},
  {kind:'body',reach:.8,offset:0,speed:0,poolSize:8}
 ];
 const sliced=[
  {kind:'half',reach:1.18,offset:.58,speed:1.55,poolSize:7},
  {kind:'half',reach:1.04,offset:.24,speed:.95,poolSize:7}
 ];
 const uppercut=[{kind:'whole',reach:2.25,offset:0,speed:4.65,poolSize:10}];
 // Try wider paths near a wall. Keep the impact on the original deck.
 function finish(p,level,ink,pilot,tier,age,headroom){
  spatter.call(this,p,level,ink);
  const {angle=0,move}=pilot.finish,yaw=Math.atan2(p.y-pilot.y,p.x-pilot.x);
  const z=surfaceZ(p.x,p.y,level,p.z);
  const parts=move==='uppercut'?uppercut:move==='signature'?severed:sliced;
  for(const [index,{kind,reach,offset,speed,poolSize}] of parts.entries()){
   const whole=kind==='whole',side=whole||index===1?1:-1;
   const sign=angle>.15?-side:side;
   const initialLimit=whole?headroom(p.x,p.y,z,level):Infinity;
   let dx=0,dy=0,best=0,ceiling=initialLimit;
   // Send the body past the side of the loot dropped under the fist.
   const turns=whole?[.85,-.85,.65,-.65,1.08,-1.08,.35,-.35,0]:[kind==='head'?.8:.91,1.3,.52,1.72,2.2];
   for(const turn of turns){
    const a=yaw+sign*turn,ux=cos(a),uy=sin(a);
    let limit=initialLimit;
    for(let i=1;i<=12;i++){
     const d=i*reach/12,x=p.x+ux*d,y=p.y+uy*d;
     if(surfaceZ(x,y,level,p.z)!==z)break;
     if(whole){
      // Check the body's footprint too. A diagonal can clip a corner
      // between two otherwise clear samples of its center.
      const r=.18;
      if(surfaceZ(x-r,y-r,level,z)!==z||surfaceZ(x+r,y-r,level,z)!==z||
         surfaceZ(x-r,y+r,level,z)!==z||surfaceZ(x+r,y+r,level,z)!==z)break;
      limit=min(limit,headroom(x,y,z,level))
     }
     if(d>best){best=d;dx=ux*d;dy=uy*d;ceiling=limit}
    }
    if(best>=reach*.8)break
   }
   const height=max(0,p.z-z)+(tier===4?.09:0)+offset;
   // Cap the apex under a bridge without holding the body at the ceiling.
   const vz=min(speed,Math.sqrt(20*max(0,ceiling-z-height)));
   const arc=(vz+Math.sqrt(vz*vz+20*height))/10;
   const flight=whole||kind==='body'?max(.4,arc):arc;
   const group=whole?launched:halves;
   const pose=whole?{angle:yaw+Math.PI,lifetime:.7,t:.7,arc}:{angle,side};
   group.push({x:p.x,y:p.y,z,slot:p.slot,ox:p.x,oy:p.y,dx,dy,height,speed:vz,flight,
    kind,tier,...pose,ink,age,lift:height,progress:0,spin:0,radius:0,poolSize})
  }
 }
 function advance(dt,level,crash){
  for(const group of [halves,launched])for(const part of group){
   if(part.radius===part.poolSize)continue;
   part.age+=dt;
   // The close-up holds the impact for 60 ms before the release.
   const t=max(0,part.age-.06),landed=t-part.flight;
   let u=min(1,t/part.flight),rest=landed;
   if(part.kind==='whole'){
    // A low ceiling leaves room for a recoil but not a full turn.
    const turn=min(1,t/(part.flight-.16));
    part.spin=part.flight<.6?.4*sin(Math.PI*turn):2*Math.PI*turn;
    part.t=max(0,part.lifetime-3*max(0,landed+.16))
   }
   if(part.kind==='body')u*=u;
   if(part.kind==='head'){
    // Keep horizontal speed through the bounce, then brake uniformly.
    // Travel sets the spin, so a wall also shortens the roll.
    const duration=.7,roll=min(duration,max(0,landed));
    u=(min(t,part.flight)+roll*(1-roll/(2*duration)))/(part.flight+duration/2);
    part.spin=-u*Math.hypot(part.dx,part.dy)/.14;
    rest-=duration
   }
   part.progress=u;
   part.x=part.ox+part.dx*u;part.y=part.oy+part.dy*u;
   const air=part.kind==='whole'?part.arc*u:t;
   part.lift=max(0,landed<0?part.height+part.speed*air-5*air*air:landed*(.85-5*landed));
   if(rest<0)continue;
   if(part.kind==='whole'&&!part.radius){
    this.debris(part,level,'blood',part.ink);
    crash?.(part)
   }
   const radius=min(part.poolSize,2+floor(rest*9));
   if(radius===part.radius)continue;
   part.radius=radius;
   pool.call(this,part,level,part.ink,radius)
  }
 }

 // Draw on whole display pixels even when the scenery is rendered at a
 // reduced resolution. Small, distant flecks remain a single bright cell.
 function drop(g,x,y,size,color,ink=red){
  const unit=max(1,round(size/3));
  x=round(x/unit)*unit;y=round(y/unit)*unit;
  g.fillStyle=color;
  if(size<2){g.fillRect(x,y,1,1);return}
  g.fillRect(x-unit,y,unit*2,unit);
  g.fillRect(x,y-unit,unit,unit);
  g.fillStyle=ink.rim;g.fillRect(x,y+unit,unit,unit);
  if(size>=4){g.fillStyle=ink.glint;g.fillRect(x-unit,y,unit,unit)}
 }
 function wounds(g,x,y,size,wear,ink=red){
  const unit=max(1,round(size/42));
  for(let i=0;i<(wear<.36?5:2);i++){
   const u=round((x+((i*7%5)-2)*size*.067)/unit)*unit;
   const v=round((y+((i*3%5)-2)*size*.088)/unit)*unit;
   g.fillStyle=ink.rim;g.fillRect(u,v,2*unit,unit);
   g.fillRect(u+unit,v+unit,2*unit,unit);
   g.fillRect(u+2*unit,v+2*unit,unit,(1+i%3)*unit);
   g.fillStyle=ink.bright;g.fillRect(u+unit,v,unit,2*unit)
  }
 }
 function portrait(g,hp){
  function cut(x,y,w,h){
   g.fillStyle='#760611';g.fillRect(x,y,w,2);
   g.fillRect(x+1,y+1,w-2,3);
   g.fillRect(x+w-4,y+3,2,h);
   g.fillStyle='#dc2115';g.fillRect(x+1,y,w-3,1);
   g.fillRect(x+w-3,y+1,1,h)
  }
  if(hp<85)cut(8,18,7,3);
  if(hp<65)cut(25,8,8,11);
  if(hp<45){cut(16,30,7,6);cut(18,22,5,3)}
  if(hp<25){cut(27,17,8,10);cut(8,11,6,5);cut(24,31,6,4)}
 }
 // Keep the center and the hit-direction arrow clear. A fixed pattern
 // follows the incoming bearing while the caller fades it out.
 function hit(g,w,h,angle){
  const unit=max(2,round(h/96));
  for(let i=0;i<96;i++){
   const a=angle==null?i*2.4:angle+sin(i*17)*1.12;
   const dx=sin(a),dy=-cos(a),reach=.5/max(abs(dx)/w,abs(dy)/h);
   const d=reach*(1-.26*sin(i*23)**4);
   const x=round((w/2+dx*d)/unit)*unit,y=round((h/2+dy*d)/unit)*unit;
   const size=(1+i%4)*unit;
   g.fillStyle=i%3?'#800617a8':'#e31e12b8';
   g.fillRect(x,y,size,size);
   if(i%3===0)g.fillRect(x+unit,y+size,unit,unit*(2+i%7))
  }
 }
 return {palette:key=>fluids[key]??red,halves,launched,finish,advance,walls,mark,debris,shot,tiles,revision:0,clear,stain,drop,wounds,portrait,hit}
}
