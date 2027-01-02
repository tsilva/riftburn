// The same half-tile grid, quantized bearings, packed light and nearest
// texel rules as the software renderer. Trace slabs as well as solid cells.
struct Camera {
 pos:vec2f, eye:f32, width:f32,
 f:f32, mid:f32, c:f32, s:f32,
 yaw:vec2f, portal:f32, animation:f32,
 repeats:f32, ground:f32, deck:f32, pool:f32,
 stone:f32, gates:f32, side:f32, lights:f32,
 count:f32, chevron:f32, halfWidth:f32, columns:f32,
 pixelSize:vec2f, theme:f32, beat:f32,
 brick:f32, edge:f32, lintel:f32, drain:f32,
 lava:f32, clock:f32, rifts:f32, lanes:f32,
 pulse:array<vec4f,2>,
 engravings:vec4f,
 skyPixelSize:vec2f, watcher:f32
}
struct Cell {
 low:f32, bottom:f32, top:f32, base:f32,
 art:f32, flags:f32, gain:f32, plate:f32,
 gate:vec2f, surface:f32, cliff:f32,
 floorArt:f32, under:f32, ceiling:f32, unused:f32
}
struct Tree {
 pos:vec2f, base:f32, width:f32,
 height:f32, w:f32, h:f32, offset:f32,
 alongY:f32, arch:f32, pad:vec2f
}
@group(0) @binding(0) var<uniform> cam:Camera;
@group(0) @binding(1) var<storage,read> cells:array<Cell>;
@group(0) @binding(2) var<storage,read> tex:array<u32>;
@group(0) @binding(3) var<storage,read> light:array<u32>;
@group(0) @binding(4) var<storage,read> flash:array<u32>;
@group(0) @binding(5) var<storage,read> trees:array<Tree>;

@group(0) @binding(6) var<storage,read> marks:array<u32>;

@vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 return vec4f(select(-1.,3.,i==1u),select(-1.,3.,i==2u),0.,1.);
}
fn rgb(u:u32)->vec3f {return vec3f(vec3u(u,u>>8u,u>>16u)&vec3u(255));}
fn shade(u:u32,v:f32,l:u32)->vec3f {
 let tone=vec3f(vec3u(l,l>>10u,l>>20u)&vec3u(1023));
 return min(vec3f(255),floor(rgb(u)*(v/128.)*tone+vec3f(6,4,9)));
}
fn layer(base:vec3f,slot:i32,j:i32,v:f32,l:u32,life:f32)->vec3f {
 let offset=marks[slot];
 if(offset==0u){return base;}
 // The low half is the first texel on the original face, the high half
 // is the number uploaded. Earlier texels wrap outside the unsigned range.
 let span=marks[offset];
 let at=u32(j)-(span&65535u);
 if(at>=(span>>16u)){return base;}
 let ink=marks[offset+1u+at];
 if(ink==0u){return base;}
 return round(mix(base,shade(ink,v,l),min(1.,(life-f32(ink>>24u))/30.)));
}
const neutral=128u+(128u<<10u)+(128u<<20u);
const iceLight=120u+(146u<<10u)+(152u<<20u);
fn floorColor(cell:Cell,tile:vec2i,depth:f32,xy:vec2f,lower:bool,ceiling:bool)->vec3f {
 let flags=i32(cell.flags);
 let theme=i32(cam.theme);
 let block=tile/2;
 let coord=vec2i(floor(xy*64.));
 let uv=coord&vec2i(63);
 let j=uv.x+64*uv.y;
 if(cell.plate>0. && !lower){
  let p=vec2i(floor(xy*128.))&vec2i(127);
  return rgb(tex[i32(cell.plate)+(i32(cam.animation)&15)*16384+p.x+p.y*128]);
 }
 let slab=cell.bottom<999.;
 if(theme==3){
  if(select(cell.base,cell.low,lower)==0. && (flags&33)==0 && !ceiling && (!slab||lower)){
   let local=coord-vec2i(480,896);
   if(all(local>=vec2i(0)) && all(local<vec2i(256,192))){
    return rgb(tex[i32(cam.watcher)+local.y*256+local.x]);
   }
   if(block.x==9 && block.y>=12 && block.y<=24 && uv.x>8 && uv.x<56){return rgb(tex[i32(cam.drain)+j]);}
   return rgb(tex[i32(cam.pool)+((j+(i32(cam.animation)>>4))&4095)]);
  }
 }else if((flags&8)!=0 && !ceiling && (theme!=1|| !slab||lower)){
  let art=select(cam.pool,select(cell.floorArt,cell.under,lower),theme==1);
  return rgb(tex[i32(art)+((j+(i32(cam.animation)>>4))&4095)]);
 }
 let k=vec2i(floor(xy*8.));
 let index=k.x+k.y*i32(cam.lights);
 let l=light[index]+flash[index];
 let v=1./(1.+depth*.113);
 let art=select(select(cell.floorArt,cell.under,lower),cell.ceiling,ceiling);
 var color=tex[i32(art)+j];
 if((flags&131072)!=0){return shade(color,v,l);}
 let along=select(uv.y,uv.x,(flags&64)!=0);
 if(theme==5){
  if(ceiling){return shade(tex[i32(cam.brick)+j],v*.88,l);}
  if((flags&32)!=0 && (along&31)<3){color=0x004fb5ffu;}
  return shade(color,v*1.28,l);
 }
 if(lower){
  switch theme {
   case 4:{
    let wood=select(select(cam.ground,cam.pool,(flags&16)!=0),cam.deck,ceiling);
    return shade(tex[i32(wood)+j],v*select(1.28,.83,ceiling),l);
   }
   case 3:{return shade(select(color,tex[i32(cam.stone)+j],ceiling),v*.87,l);}
   case 1:{
    if(ceiling){
     if(((coord.x+coord.y/2+((coord.y/8)&3))&127)<2){return rgb(0xfdd48eu);}
     return shade(color,v*.68,iceLight);
    }
    if((coord.x&127)<2 && uv.y<22){return rgb(0xecb066u);}
    return shade(color,v*.8,l);
   }
   case 2:{
    let rail=uv.y<5;
    if(ceiling){
     if(rail && (uv.x&31)<3){return rgb(0x50b6ffu);}
     return shade(select(tex[i32(cam.deck)+j],0x2b2630u,rail),v*.69,l);
    }
    if(rail && (uv.x&31)<19){return rgb(0x207ad6u);}
    return shade(color,v*.84,l);
   }
   default:{
    let crypt=(flags&4096)!=0;
    if(ceiling){
     return shade(select(tex[i32(cam.brick)+j],0x395571u,min(uv.x,uv.y)<5),v*.57,select(l,neutral,crypt));
    }
    if(crypt && min(uv.x,uv.y)<2){return rgb(0x2256acu);}
    return shade(color,v*select(.62,.72,crypt),l);
   }
  }
 }
 if((flags&8192)!=0 && min(uv.x,uv.y)<5){color=0x4784beu;}
 if((flags&16384)!=0 && ((uv.y+3)&63)<6){color=0xfff2acu;}
 if(((flags&32768)!=0 && select(uv.x,uv.y,block.y==15)<9) ||
    ((flags&65536)!=0 && block.x==23 && uv.x<12)){
  color=select(0x12111au,0x1d9df0u,((uv.x+uv.y)&15)<8);
 }
 if((flags&32)!=0){
  let mask=select(31,63,(flags&128)!=0);
  let edge=select(along&mask,mask-(along&mask),(flags&256)!=0);
  if(edge<3){color=select(select(0x7eaddcu,0x21a2edu,theme==2),0xffffceu,theme==1);}
  else if(edge<5){color=0x15151du;}
  if(select(uv.x,uv.y,(flags&64)!=0)<3){color=0x2b2630u;}
 }else if(theme!=4 && (flags&1024)!=0 && select(min(uv.x,uv.y)<4,block.x==25 && uv.x<7,theme==3)){
  color=0x1eabffu;
 }
 return shade(color,v,l);
}
fn riser(cell:Cell,lip:f32,z:f32,u:i32,v:f32,l:u32,column:i32,side:bool,xy:vec2f,lower:bool)->vec3f {
 let drop=lip-z;
 let j=clamp(i32(floor(drop*66.)),0,127);
 let theme=i32(cam.theme);
 if((i32(cell.flags)&512)!=0 && drop<.16){
  if(abs(fract(select(xy.x,xy.y,side))-.5)<.001){
   let p=tex[i32(cell.plate)+(i32(cam.animation)&15)*16384+select(column*128+64,column+8192,side)];
   if(p!=0u){return rgb(((p&0xfefefeu)>>1u)+((p&0xfcfcfcu)>>2u));}
  }
  return rgb(select(select(0x171119u,0x12489bu,j==2 && u%16<10),0x468bd6u,j==0));
 }
 if(theme==5){
  if(j<3){return rgb(0x5eb5ffu);}
  return shade(tex[i32(cam.brick)+j*64+u],v,l);
 }
 if(theme==4){
  let start=select(i32(cam.stone)+j*64,i32(cam.deck)+(j&63)*64,lip>1.1);
  return shade(tex[start+u],v,l);
 }
 if(theme==3 && j>=6){
  if(lip>2. && j<18){return shade(tex[i32(cam.lintel)+(j-6)*64+u],v,l);}
  return shade(tex[i32(cam.stone)+(select(64,0,lip>2.)+j%64)*64+u],v,l);
 }
 if(j<2){return shade(select(0xc5d0e0u,0x9ee5ffu,theme==3),v,l);}
 if(j<4){
  let trim=select(select(0x2f9bffu,0xffd351u,lip>1.08),0x1d9df0u,theme>=2);
  return shade(select(trim,0xfdef95u,theme==1),1.08,neutral);
 }
 if(theme==1 && cell.bottom<999. && !lower){
  let row=clamp(i32(128.*drop/(cell.top-cell.bottom)),0,127);
  return shade(tex[i32(cam.edge)+row*64+u],v,l);
 }
 if(j<6){return rgb(0x151015u);}
 if(cell.cliff>0.){
  let row=clamp(i32(drop*128./select(1.44,2.88,theme==1)),0,127);
  return shade(tex[i32(cell.cliff)+row*64+u],v*.76,l);
 }
 if(j>7 && (u<4||u>=60)){return shade(tex[i32(cam.stone)+j*64+u],v,l);}
 if(j>6 && j%16<2){return shade(0x292b34u,v,l);}
 return shade(tex[i32(cam.brick)+j*64+u],v*.76,l);
}
fn wall(cell:Cell,tile:vec2i,dir:vec2f,d:f32,z:f32,side:bool,lower:bool)->vec3f {
 let xy=cam.pos+dir*d;
 let facing=select(dir.x,dir.y,side);
 let column=i32(floor(select(xy.y,xy.x,side)*128.))&127;
 let u=select(column,127-column,select((dir.x<0.),(dir.y>0.),side));
 let point=xy*8.-select(vec2f(.5,0),vec2f(0,.5),side)*sign(facing);
 let k=clamp(vec2i(floor(point)),vec2i(0),vec2i(i32(cam.lights)-1));
 let index=k.x+k.y*i32(cam.lights);
 let size=i32(cam.lights*cam.lights);
 let base=cells[(k.x/4)+(k.y/4)*i32(cam.side)].surface;
 let shadow=select(bitcast<f32>(light[index+2*size]),base,facing<0.);
 let gap=z-base;
 let detailed=cam.theme!=1.;
 let slope=select(select(select(1.04,.82,side),.59,facing<0.),select(select(1.15,1.04,side),.95,facing<0.),detailed);
 var v=slope/(1.+d*select(.092,.079,detailed))*cell.gain
       *select(1.,.55,z<shadow)*select(select(1.,.8,gap<.24),.58,gap<.1);
 var l=light[index+size]+flash[index];
 let flags=i32(cell.flags);
 if((flags&4)!=0 && (cam.theme==0. || cam.theme==2.)){
  let i=(i32(cam.beat)+tile.x/2+tile.y/2)&7;
  v*=cam.pulse[i/4][i%4];
 }
 if(!detailed && d>7.){l=((l&0x3feffbfeu)>>1u)+select(0x0430fc3cu,0x0380bc2au,d>13.);}
 if((flags&1)==0 || z<cell.base){
  let lip=select(select(cell.top,cell.low,lower),cell.base,(flags&1)!=0);
  return riser(cell,lip,z,u/2,v,l,column,side,xy,lower);
 }
 if(select(cell.gate.x,cell.gate.y,side)*facing>0. && z<cell.base+1.44){
  let row=183-i32(floor((z-cell.base)*184./1.44));
  let p=tex[i32(cam.gates+cam.portal)+u+row*768];
  if(p!=0u){return rgb(p);}
 }
 let row=clamp(i32(floor((cell.top-z)*128./(cell.top-cell.base))),0,127);
 var color=tex[i32(cell.art)+row*64+u/2];
 let lit=select((color&255u)>178u && ((color>>16u)&255u)<94u,((color>>8u)&255u)>210u,cam.theme==1.);
 if((flags&4)!=0 && lit){return select(shade(color,.74,neutral),rgb(color),detailed);}
 if(!detailed && d>7. && cam.pixelSize.x<2.5){
  let gray=(((color&255u)+2u*((color>>8u)&255u)+((color>>16u)&255u))>>2u)*0x010101u;
  let muted=((color&0xfefefeu)+(gray&0xfefefeu))>>1u;
  color=select(((color&0xfefefeu)+(muted&0xfefefeu))>>1u,muted,d>13.);
 }
 let area=i32(cam.side*cam.side);
 let key=((tile.x/2)+(tile.y/2)*i32(cam.side*.5))*4+select(0,2,side)+select(0,1,facing<0.);
 let j=row*64+u/2;
 let marked=layer(shade(color,v,l),4*area+key,j,v,l,90.);
 return layer(marked,5*area+key,j,v,l,60.);
}

fn noiseAt(offset:i32,p:vec2f)->f32 {
 let xy=vec2i(floor(p));
 let a=xy&vec2i(255);
 let b=(xy+vec2i(1))&vec2i(255);
 let u=fract(p);
 let c=offset+256*a.y;
 let d=offset+256*b.y;
 return mix(mix(f32(tex[c+a.x]),f32(tex[c+b.x]),u.x),mix(f32(tex[d+a.x]),f32(tex[d+b.x]),u.x),u.y);
}
fn lava(xy:vec2f,d:f32)->vec3f {
 let uv=xy*14.;
 let rock=noiseAt(i32(cam.lava),uv+cam.clock*vec2f(1.7,-.9));
 let heat=noiseAt(i32(cam.lava)+65536,uv*vec2f(.73,.87)+cam.clock*vec2f(-4,3));
 let fog=i32(31.*d*d/(d*d+1156.));
 return rgb(tex[i32(cam.lava)+131072+fog*256+clamp(i32(rock+heat-61.),0,255)]);
}
fn trace(dir:vec2f,slope:f32,raw:vec2f,rise:f32,scale:f32)->vec4f {
 var tile=vec2i(floor(cam.pos*2.));
 let step=select(vec2i(-1),vec2i(1),dir>=vec2f(0));
 let delta=.5/max(abs(dir),vec2f(1e-10));
 let fractPos=fract(cam.pos*2.);
 var edge=select(fractPos,vec2f(1)-fractPos,dir>=vec2f(0))*delta;
 var enter=0.;
 var side=false;
 for(var i=0;i<160;i++){
  if(any(tile<vec2i(0))||any(tile>=vec2i(i32(cam.side)))){break;}
  let cell=cells[tile.x+tile.y*i32(cam.side)];
  let end=min(edge.x,edge.y);
  let z=cam.eye+enter*slope;
  let slab=cell.bottom<999.;
  if(enter>0. && (z<=cell.low || (slab && z>=cell.bottom && z<=cell.top))){
   return vec4f(wall(cell,tile,dir,enter,z,side,slab && z<=cell.low),enter*scale);
  }
  let lower=slab && z<cell.bottom;
  let ceiling=lower && slope>0.;
  let plane=select(select(cell.top,cell.low,lower),cell.bottom,ceiling);
  if((slope<0. || ceiling) && (z-plane)*(cam.eye+slope*end-plane)<=0.){
   let t=(plane-cam.eye)/rise;
   let xy=cam.pos+t*raw;
   var color=floorColor(cell,tile,t*cam.f,xy,lower,ceiling);
   if(!ceiling){color=overlays(color,tile,lower,xy,plane,t*cam.f,cell);}
   return vec4f(color,t*cam.f);
  }
  side=edge.x>=edge.y;
  if(side){tile.y+=step.y;edge.y+=delta.y;}else{tile.x+=step.x;edge.x+=delta.x;}
  enter=end;
 }
 if(cam.theme!=5. && cam.eye>2. && rise<0.){
  let t=-(cam.eye+3.)/rise;
  if(cam.lava>0.){return vec4f(lava(cam.pos+t*raw,t*cam.f),100);}
  let uv=vec2i(floor((cam.pos+t*raw)*9.))&vec2i(63);
  return vec4f(shade(tex[i32(cam.pool)+uv.x+64*uv.y],.65/(1.+t*cam.f*.055),120u+(146u<<10u)+(152u<<20u)),100);
 }
 // Negative red marks open sky. Keep normal depth for canopy tests.
 return vec4f(-1,0,0,100);
}

// The unquantized camera ray is independent of the terrain sample grid.
@group(0) @binding(1) var panorama:texture_2d<f32>;
@group(0) @binding(2) var linearSky:sampler;
@fragment fn skyPixel(@builtin(position) pos:vec4f)->@location(0) vec4f {
 let screen=pos.xy*cam.skyPixelSize;
 let down=screen.y-cam.mid;
 let forward=cam.f*cam.c+down*cam.s;
 let right=screen.x-cam.width*.5;
 let rise=cam.f*cam.s-down*cam.c;
 let ray=forward*cam.yaw+right*vec2f(-cam.yaw.y,cam.yaw.x);
 let u=atan2(ray.y,ray.x)*cam.repeats/6.283185307;
 let v=(216.-138.*atan2(rise,length(ray)))/256.;
 return vec4f(textureSampleLevel(panorama,linearSky,vec2f(u,v),0.).rgb,1);
}
@fragment fn pixel(@builtin(position) pos:vec4f)->@location(0) vec4f {
 // Project the center of the scaled pixel on the original camera plane.
 let screen=pos.xy*cam.pixelSize;
 let down=screen.y-cam.mid;
 let forward=cam.f*cam.c+down*cam.s;
 let right=screen.x-cam.width*.5;
 let rise=cam.f*cam.s-down*cam.c;
 let lateral=vec2f(-cam.yaw.y,cam.yaw.x);
 let raw=forward*cam.yaw+right*lateral;
 let bins=ceil(cam.f/cam.pixelSize.x);
 let major=max(max(abs(forward),abs(right)),1e-8);
 let bearing=floor(vec2f(forward,right)*bins/major+.5)/bins;
 let hit=trace(bearing.x*cam.yaw+bearing.y*lateral,rise/major,raw,rise,cam.f/major);
 var opacity=select(1.,0.,hit.r<0.);
 var color=hit.rgb*opacity;
 for(var i=0u;cam.theme==4. && i<arrayLength(&trees);i++){
  let t=trees[i];
  let along=t.alongY>0.;
  let plane=select(t.pos.y,t.pos.x,along);
  let origin=select(t.pos.x,t.pos.y,along);
  let alpha=select(1.,min(1.,3.*abs(plane)/max(.01,abs(origin))-2.),t.arch>0.);
  let k=plane/select(raw.y,raw.x,along);
  if(alpha<=0. || abs(plane)<.01 || k*cam.f<=.12 || k*cam.f>=hit.w){continue;}
  let v=(t.base+t.height-k*rise)*t.h/t.height;
  let u=(k*select(raw.x,raw.y,along)-origin+t.width*.5)*t.w/t.width;
  if(u>=0. && u<t.w && v>=0. && v<t.h){
   let p=tex[i32(t.offset)+i32(v)*i32(t.w)+i32(u)];
   if(p>=0x80000000u){
    color=mix(color,rgb(p),alpha);
    opacity=mix(opacity,1.,alpha);
   }
  }
 }
 return vec4f(color/255.,opacity);
}

// Matches the attack records packed by writeEffects.
@group(0) @binding(7) var<storage,read> tracks:array<f32>;
fn trackPixel(base:vec3f,at:i32,along:f32,across:f32)->vec3f {
 let crest=tracks[at+11];
 let pulse=select(0,12,along<=crest && along>crest-1.);
 let remaining=tracks[at+6]-along;
 let front=remaining-across*tracks[at+8];
 let edge=min(min(along-tracks[at+7],cam.halfWidth-across),front);
 let col=i32(floor(along*cam.columns));
 var tone=0;
 var alpha=248.;
 if(front<0.){
  tone=6;alpha=floor(48.*remaining/(cam.halfWidth*tracks[at+8]));
 }else if(edge<.04){
  tone=0;
 }else if(edge<.08){
  tone=10+pulse;alpha=236.;
 }else if(edge<.105){
  tone=select(5,8,(col&15)<3)+pulse;alpha=168.;
 }else if(edge<.12){
  tone=1;alpha=152.;
 }else{
  let u=(col-i32(tracks[at+10]))&63;
  let v=min(31,i32(floor(across*tracks[at+9])));
  tone=i32(tex[i32(cam.chevron)+v*64+u]);
  alpha=select(118.,178.,tone>=8);
  tone+=pulse;
 }
 let ink=rgb(bitcast<u32>(tracks[at+16+tone]));
 return floor((base*(256.-alpha)+ink*alpha)/256.);
}
fn engraving(offset:f32,size:f32,uv:vec2f)->u32 {
 let p=vec2i(clamp((uv+1.)*(size*.5),vec2f(0),vec2f(size-1.)));
 return tex[i32(cam.engravings.x+offset)+p.y*i32(size)+p.x];
}
fn warning(base:vec3f,at:i32,xy:vec2f,delta:vec2f)->vec3f {
 let shape=i32(tracks[at+3]);
 if(shape!=2){
  let dir=vec2f(tracks[at+11],tracks[at+12]);
  var uv=vec2f(dot(delta,vec2f(-dir.y,dir.x)),dot(delta,dir));
  if(shape==1){
   uv=vec2f((abs(uv.x)-tracks[at+6])*4.,uv.y/3.);
  }else{
   uv/=tracks[at+8];
   let hand=vec2f(tracks[at+13],tracks[at+14]);
   if(dot(uv.yx,hand)>.12){
    let d=abs(uv.x*hand.x-uv.y*hand.y);
    if(d<.039){return rgb(select(0x236cfbu,0xbeffffu,d<.017));}
   }
  }
  let ink=engraving(tracks[at+10],tracks[at+15],uv);
  return floor(mix(base,rgb(ink),min(1.,(f32(ink>>24u)+tracks[at+9]*4.)/256.)));
 }
 let c=base/255.;
 let linear=select(pow((c+.055)/1.055,vec3f(2.4)),c/12.92,c<=vec3f(.04045));
 let high=rgb(select(0x9cf6ffu,0x170721u,dot(linear,vec3f(.2126,.7152,.0722))>.17));
 let band=(i32(floor((xy.x+xy.y)*48.))+i32(tracks[at+9])*4)&31;
 let notch=i32(floor((xy.x-xy.y)*48.))&31;
 if(band<4 || (band<9 && notch>12 && notch<19)){return high;}
 if(band<7){return rgb(0x136dfbu);}
 if(band>28){return rgb(0x1d123du);}
 return floor(mix(base,vec3f(255,49,22),.32+.22*tracks[at+2]+select(0.,.18,band<11)));
}
fn localPoint(i:i32,p:vec2f)->vec2f {return p-vec2f(tracks[i],tracks[i+1]);}
fn project(i:i32,p:vec2f)->vec2f {
 let dir=vec2f(tracks[i+4],tracks[i+5]);
 return vec2f(dot(p,dir),abs(dot(p,vec2f(-dir.y,dir.x))));
}
fn overlaps(i:i32,p:vec2f)->bool {
 let q=project(i,p);
 switch i32(tracks[i+3]){
  case -1:{return q.x>=0. && q.x<=tracks[i+6] && q.y<=cam.halfWidth;}
  case 1:{return abs(q.x)<=3. && abs(q.y-tracks[i+6])<=.25;}
  case 2:{return abs(length(p)-tracks[i+4])<=.22 && length(p)<=tracks[i+5];}
  case 3:{return length(p)<=tracks[i+8] && q.x>=length(p)*tracks[i+6];}
  default:{return length(p)>=tracks[i+7] && length(p)<=tracks[i+8];}
 }
}
fn spawnColor(d:vec2f,radius:f32,time:f32)->vec3f {
 let size=cam.engravings.z;
 return rgb(engraving(cam.engravings.y+round(time*12.)*size*size,size,d/radius));
}
fn overlays(base:vec3f,tile:vec2i,lower:bool,xy:vec2f,z:f32,depth:f32,cell:Cell)->vec3f {
 let area=i32(cam.side*cam.side);
 let key=tile.x+tile.y*i32(cam.side)+select(0,area,lower);
 let lanes=2*area+40*i32(cam.count);
 let rifts=lanes+40*i32(cam.lanes);
 var color=base;
 var spawn=false;
 if(lower || (cell.bottom>999. && (i32(cell.flags)&1)==0)){
  for(var j=0;j<i32(cam.rifts);j++){
   let i=rifts+j*4;
   let d=localPoint(i,xy);
   if(length(d)<tracks[i+2]){
    color=spawnColor(d,tracks[i+2],tracks[i+3]);spawn=true;break;
   }
  }
 }
 if(!spawn && (marks[key]!=0u || marks[2*area+key]!=0u)){
  let p=vec2i(floor(xy*32.))&vec2i(15);
  let at=p.x+p.y*16;
  let gain=1./(1.+depth*.113);
  let k=vec2i(floor(xy*8.));
  let index=k.x+k.y*i32(cam.lights);
  let l=light[index]+flash[index];
  color=layer(layer(base,2*area+key,at,gain,l,90.),key,at,gain,l,60.);
 }
 for(var j=0;j<i32(cam.lanes);j++){
  let i=lanes+j*40;
  if(abs(z-tracks[i+2])>.66){continue;}
  let q=project(i,localPoint(i,xy));
  if(q.x>=tracks[i+7] && q.x<=tracks[i+6] && q.y<=cam.halfWidth){
   color=trackPixel(color,i,q.x,q.y);break;
  }
 }
 if(cam.count==0.){return color;}
 var bits=bitcast<u32>(tracks[key]);
 var heat=-1.;
 var at=0;
 while(bits!=0u){
  let i=2*area+40*i32(firstTrailingBit(bits));
  bits=bits&(bits-1u);
  if(tracks[i+2]>heat && overlaps(i,localPoint(i,xy))){at=i;heat=tracks[i+2];}
 }
 if(at==0){return color;}
 let delta=localPoint(at,xy);
 if(tracks[at+3]<0.){
  let q=project(at,delta);
  return trackPixel(color,at,q.x,q.y);
 }
 return warning(color,at,xy,delta);
}
