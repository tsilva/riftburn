// Irregular smears and droplets use only the chamber's blood colors.
// Keep highlights broken up so they never outline a hole in the sprite.
const smear=[
 '          .   o   ',
 '   .    o   :     ',
 '      .   .:o:  . ',
 '        .:oOo:    ',
 '  o  .:ooOO:o   . ',
 '    .:oO*ooo: .   ',
 '   :ooOoo:o.      ',
 ' .:oOOoo: :   o   ',
 ' :o*o:oo. o       ',
 ' .o:  :O  o .     ',
 '  .  .:o  :       ',
 '      :o  .       ',
 '      :O          ',
 '      :o          ',
 '       :          ',
 '       o          ',
 '       .          '
];
const splatter=[
 '   .    o     o  ',
 '    :  .   .     ',
 '  o  ::.. o:  .  ',
 '   .:oOO:o:..    ',
 '  .:o*Oooo:o:  . ',
 ' .:OoooOooOo:    ',
 '  :oo:ooo*Ooo:.  ',
 '  .:o:ooOo:o::.. ',
 ' o :Oooo:oO:o   .',
 '   .:oOO:o: .    ',
 '  .  :O::oo   o  ',
 '     :o .:O      ',
 '      :  :O      ',
 '      o  :o      ',
 '         :o      ',
 '         :       ',
 '         o       '
];
// A wider, ragged stain behind critical wounds keeps the damage legible
// when a distant fighter occupies only a few dozen screen pixels.
const spill=[
 '     .      o   .  ',
 ' o   : .   :  .    ',
 '   .oo::..:o::.  o ',
 '  .:oooo:oOOo:..   ',
 ' .:oOOOo::oOoo:.:. ',
 '  :ooo:oooo:oooo:  ',
 ' .:Ooo:oooo:ooOo:. ',
 ' .oo:ooooo:ooo::.  ',
 'o  .:Oooo::oOo: .o ',
 '   :oO:ooOo:o::    ',
 ' . :o: :oO: :o.  o ',
 '   :o.  :o: .:     ',
 '    :   :o:  o     ',
 ' .  o   .o.        ',
 '    .    :         ',
 '         o         '
];

const bends=[0,1,0,0,-1,0,1,1];

function runoffBrush(data,ink,width=160,height=128){
 function dab(x,y,color){
  if(x<0||x>=width||y<0||y>=height)return;
  const i=y*width+x,alpha=data[i]&0xff000000;
  if(alpha)data[i]=alpha|color
 }
 // Follow the surface in whole pixels. Pool along the rims, then split
 // into short rivulets with a dark edge and intermittent wet highlights.
 function streak(x,y,toX,toY,width,side){
  const length=Math.max(1,Math.abs(toY-y),Math.abs(toX-x));
  for(let j=0;j<=length;j++){
   const t=j/length,py=Math.round(y+(toY-y)*t);
   const px=Math.round(x+(toX-x)*t)+side*bends[py>>2&7];
   const r=Math.round(width*(1-.62*t))+(j%13<3?1:0);
   for(let k=-r;k<=r;k++){
    const shade=Math.abs(k)===r?ink.edge:k===1&&j%9<6?ink.wet:k<=0?ink.trail:ink.pool;
    dab(px+k*side,py,shade)
   }
   if(j%13===3){
    const edge=px+side*r;
    for(let d=0;d<width+4;d++){
     dab(edge,py+d,ink.pool);
     dab(edge+side,py+d,d<3?ink.wet:ink.trail)
    }
    dab(edge+side*4,py+1,ink.wet)
   }
  }
 }
 function splash(x,y,dir){
  for(let j=-7;j<=7;j++){
   const reach=6-Math.abs(j)+bends[j&7];
   const left=x+dir*bends[(j+2)&7];
   for(let k=-reach;k<=reach;k++){
    dab(left+k,y+j,Math.abs(k)===reach?ink.pool:(k+j)%4?ink.trail:ink.wet)
   }
  }
  streak(x+dir*5,y,x+dir*5,y+9,1,dir);
  dab(x-6*dir,y-3,ink.shine);
  dab(x-7*dir,y-2,ink.wet)
 }
 // Follow the brow and temple, then turn inward along the cheek and jaw.
 function head(x,y,stage,r,faceX=x){
  const left=x-r;
  streak(left,y-3,left-1,y+(stage===1?2:r+4),stage,-1);
  dab(left+4,y,ink.wet);
  if(stage>=2)streak(left,y-3,x+2,y-1,2,1);
  if(stage===3){
   splash(left+2,y-3,-1);
   streak(x-2,y-7,x+r-2,y-3,3,1);
   streak(x+r-1,y-3,x+r,y+r+5,2,1);
   streak(left,y+4,left+2,y+r+8,2,-1)
  }
  if(faceX==null)return;
  const cheek=faceX-Math.round(r*.45),jaw=y+3*r;
  streak(left,y+2,cheek,y+r+3,stage,-1);
  if(stage===1)return;
  streak(cheek,y+r+2,faceX-2,jaw-(stage===2?4:0),stage,-1);
  if(stage===3){
   streak(x+r,y+r,faceX+3,jaw-3,3,1);
   streak(faceX+1,y+r+4,faceX,jaw-1,1,1);
   dab(faceX-2,jaw,ink.wet)
  }
 }
 return {data,streak,splash,head}
}

// Body tiles and 40px helmet strips share one scratch buffer. Blend
// overlapping stains only once, before projection.
const cleanTile=new Uint8ClampedArray(160*128*4);
const cleanPixels=new Uint32Array(cleanTile.buffer);
function paintHeads({data:bytes,width=bytes.length/(40*4)},stage,ink){
 const data=new Uint32Array(bytes.buffer,bytes.byteOffset,width*40);
 cleanTile.set(bytes);
 const {head}=runoffBrush(data,ink,width,40);
 // Profiles face left in the second half of each front/profile strip.
 // The turn strip holds a three-quarter face followed by two rear views.
 for(let x=20;x<width;x+=40){
  const faceX=width===120?(x===20?x-4:null):x>=width/2?x-8:x;
  head(x,12,stage,8,faceX)
 }
 blendStains(bytes,data,width,ink)
}
function paintWounds({data:bytes},stage,[x,y,u,v,a,b],colors,ink,criticalScale=2,runoff){
 const data=new Uint32Array(bytes.buffer,bytes.byteOffset,cleanPixels.length);
 cleanTile.set(bytes);
 if(runoff)runoff(runoffBrush(data,ink));
 const scale=stage===3?criticalScale:1;
 function stamp(rows,x,y,dir,height){
  const left=x-dir*Math.round((rows[0].length>>1)*scale),top=y-Math.round(5*scale);
  for(let j=0;j<height*scale;j++){
   if(top+j<0||top+j>=128)continue;
   const row=rows[Math.floor(j/scale)],start=(top+j)*160;
   for(let i=0;i<row.length*scale;i++){
    const color=colors[row[Math.floor(i/scale)]],px=left+dir*i;
    if(color==null||px<0||px>=160)continue;
    const at=start+px,alpha=data[at]&0xff000000;
    if(alpha)data[at]=alpha|color
   }
  }
 }
 if(stage===3)stamp(spill,x,y,1,spill.length);
 if(stage>=2)stamp(spill,u,v,-1,spill.length);
 stamp(smear,x,y,1,8+stage*3);
 if(stage>=2)stamp(splatter,u,v,1,stage===2?13:17);
 if(stage===3)stamp(smear,a,b,-1,15);
 blendStains(bytes,data,160,ink)
}
function blendStains(bytes,data,width,ink){
 const stride=width*4;
 for(let i=0;i<data.length;i++){
  if(data[i]===cleanPixels[i])continue;
  const color=data[i]&0xffffff;
  const wet=color===ink.wet||color===ink.shine;
  const opacity=wet ? .85 : color===ink.edge ? .75 : .6;
  // Carry fine surface detail through the stain. Ignore transparent
  // neighbors so horns, armor edges and gaps never acquire a halo.
  const interior=i+width<data.length&&
   (cleanPixels[i]&cleanPixels[i-1]&cleanPixels[i+1]&cleanPixels[i-width]&cleanPixels[i+width]&0x80000000);
  for(let j=4*i;j<4*i+3;j++){
   const base=cleanTile[j];
   const detail=interior?base-(cleanTile[j-4]+cleanTile[j+4]+cleanTile[j-stride]+cleanTile[j+stride])*.25:0;
   bytes[j]=base+(bytes[j]-base)*opacity+Math.max(-32,Math.min(32,detail*.7))
  }
 }
}

// Each chamber has one blood color. Store canvas colors and
// their packed floor/wall equivalents together, outside the particle loop.
function fluid(rim,dark,body,bright,glint){
 function bgr(hex){
  const rgb=parseInt(hex.slice(1),16);
  return ((rgb&255)<<16)|(rgb&0xff00)|(rgb>>16)
 }
 const colors={'.':bgr(rim),':':bgr(dark),o:bgr(body),O:bgr(bright),'*':bgr(glint)};
 const ink={rim,dark,body,bright,glint,edge:colors['.'],pool:colors[':'],trail:colors.o,wet:colors.O,shine:colors['*'],
  wall:[0,dark,body,bright].map(c=>c?0xff000000+bgr(c):0),
  heads:(pixels,stage)=>paintHeads(pixels,stage,ink),
  wounds:(pixels,stage,spots,scale,runoff)=>paintWounds(pixels,stage,spots,colors,ink,scale,runoff)}
 return ink
}
const red=fluid('#530518','#820615','#c40d1a','#ff1b19','#ff5740');
const fluids=[
 red, // The Crucible
 fluid('#092752','#0b4d91','#128fdb','#46caff','#b5f3ff'), // Frost Vault
 fluid('#073830','#086150','#0daf86','#32f9bb','#b7ffe6'), // Cinder Spire coolant
 fluid('#512240','#792744','#ad3846','#f75b47','#ffb96a'), // The Drowned Mint
 fluid('#3b0922','#750c34','#b91634','#fb3835','#ff9772'), // The Widow’s Orchard
 fluid('#251746','#38267b','#9e4414','#ff9814','#fff19d') // The Last Meridian
];

// One 8 x 8 patch per stained half-tile. The second layer belongs to
// passages beneath bridges. Repeated kills repaint the same bounded map.
export function createBlood(width,surfaceZ){
 const {abs,cos,sin,floor,round,min,max}=Math;
 const area=width*width,tiles=Array(2*area).fill(null),debrisTiles=tiles.slice(),halves=[];
 const markedTiles=new Set(),wallBlood=new Map(),walls=new Map();
 // Hits refresh only the pixels they touch. Wall blood uses six age bits
 // above its two tint bits. Other marks use the high byte above the RGB.
 const rate=15,fadeTime=2*rate,bloodLife=4*rate,debrisLife=6*rate;
 let elapsed=0;
 function floorPatch(index,layer=tiles){
  if(!layer[index]){
   markedTiles.add(index);
   layer[index]=new Uint32Array(64)
  }
  return layer[index]
 }
 function fade(dt){
  if(!markedTiles.size&&!wallBlood.size&&!walls.size){elapsed=0;return}
  elapsed+=dt*rate;
  const ticks=floor(elapsed+1e-8);
  if(!ticks)return;
  elapsed-=ticks;
  let changed=false;
  function agePatch(pixels,shift,life){
   let visible=false;
   for(let i=0;i<pixels.length;i++){
    const pixel=pixels[i];
    if(!pixel)continue;
    const age=(pixel>>>shift)+ticks;
    if(age>life-fadeTime)changed=true;
    if(age>=life)pixels[i]=0;
    else{pixels[i]=pixel+(ticks<<shift);visible=true}
   }
   return visible
  }
  for(const index of markedTiles){
   if(tiles[index]&&!agePatch(tiles[index],24,bloodLife))tiles[index]=null;
   if(debrisTiles[index]&&!agePatch(debrisTiles[index],24,debrisLife))debrisTiles[index]=null;
   if(!tiles[index]&&!debrisTiles[index])markedTiles.delete(index)
  }
  for(const [face,pixels] of wallBlood)if(!agePatch(pixels,2,bloodLife))wallBlood.delete(face);
  for(const [face,pixels] of walls)if(!agePatch(pixels,24,debrisLife))walls.delete(face);
  if(changed)this.revision++
 }
 function blend(base,color,age,life=bloodLife){
  if(age<=life-fadeTime)return color;
  const a=(life-age)/fadeTime,b=1-a;
  return 0xff000000|round((color&255)*a+(base&255)*b)|
   round((color>>8&255)*a+(base>>8&255)*b)<<8|
   round((color>>16&255)*a+(base>>16&255)*b)<<16
 }
 function blendDebris(base,color,pixel){
  return blend(base,color,pixel>>>24,debrisLife)
 }
 function clear(){
  elapsed=0;halves.length=0;walls.clear();wallBlood.clear();markedTiles.clear();
  tiles.fill(null);debrisTiles.fill(null);this.revision++
 }
 // Keep debris beneath blood so the two layers can fade independently.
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
   const patch=floorPatch(idx,trail?tiles:debrisTiles),at=(x&7)+(y&7)*8;
   patch[at]=scorch?(i<36?0x120c10:0x20182b):trail?ink.trail:ice?0xffefb4:armor?0xec9626:0x329beb;
   if(!scorch&&!trail&&(x&7)<7)patch[at+1]=ice?0xd37427:armor?0x6a371c:0x0c3660
  }
  this.revision++
 }
 function mark(level,art,x,y,z,dx,dy,kind){
  const bx=floor(x),by=floor(y),side=width/2;
  if(!art||bx<0||by<0||bx>=side||by>=side)return;
  const cell=level.cells?.[bx*2+by*2*width];
  if(!cell?.solid||z<cell.base||z>cell.top)return;
  const across=floor(y-dy)!==by,back=across?dy<0:dx<0;
  const key=(bx+by*side)*4+2*across+Number(back);
  const blood=kind==='blood',blast=kind===2,ice=art.theme===1&&!blood;
  if(blood){
   if(!wallBlood.has(key))wallBlood.set(key,new Uint8Array(64*128))
  }else if(!walls.has(key)){
   // Recycle the oldest face at the 48 x 32 KiB wall damage limit.
   if(walls.size===48){
    const oldest=walls.keys().next().value;
    const pixels=walls.get(oldest);
    walls.delete(oldest);
    walls.set(key,pixels.fill(0))
   }else walls.set(key,new Uint32Array(64*128))
  }
  const pixels=(blood?wallBlood:walls).get(key),u=floor((across?x:y)*64)&63;
  const cx=(across?!back:back)?63-u:u,cy=floor((cell.top-z)*128/(cell.top-cell.base));
  const radius=blood?9:blast?10:kind===3?4:kind===0?5:2;
  for(let j=-radius;j<=(blood?16:radius);j++)for(let i=-radius;i<=radius;i++){
   if(cx+i<0||cx+i>=64||cy+j<0||cy+j>=128)continue;
   const d=Math.hypot(i,j);
   const at=(cy+j)*64+cx+i;
   if(blood){
    // Break the rim into flecks and let a few columns run down the masonry.
    const fleck=sin(at*31+at*at*.17+cx),drip=sin((cx+i)*47+cy);
    const run=abs(i)<4&&j>0&&j<5+11*drip**7;
    if(!run&&d>3&&fleck<d/9)continue;
    pixels[at]=d<2||run?1:fleck>.94?3:2;
    continue
   }
   const noise=sin(i*37+j*14);
   if(d>radius*(.86+.25*noise))continue;
   if(kind===0&&d>1.5&&noise<.37)continue;
   pixels[at]=ice?j<0?0xffe490:0x6d2915:
    d<radius*.65?0x130c0e:blast?0x201a31:kind===3?0xb04282:kind===4?0x44bc42:j<0?0x251924:0x677c98
  }
  this.revision++;
  if(ice)this.debris({x:x-dx,y:y-dy,z},level,'ice')
 }
 // Cosmetic traces for observed shots, independent of aim assist, damage
 // and the server RNG. Step less than half a terrain cell even at high pitch.
 function shot(p,level,art,a,slope,kind,range,height=.54){
  if(kind===0||kind===1||kind===5)this.debris(p,level,'brass');
  const step=.12/Math.hypot(1,slope),dx=step*cos(a),dy=step*sin(a);
  const reach=range/Math.hypot(1,slope);
  for(let d=step;d<=reach;d+=step){
   const x=p.x+dx*(d/step),y=p.y+dy*(d/step),z=p.z+height+slope*d;
   if(surfaceZ(x,y,level,z)<z)continue;
   this.mark(level,art,x,y,z,dx,dy,kind);
   return
  }
 }
 function spatter(p,level,ink,landing=false){
  this.debris(p,level,'blood',ink);
  if(!level.art)return;
  // Include all four wall normals. Vary height so the spray forms a fan.
  const count=landing?8:16;
  for(let i=0;i<count;i++){
   const slope=(landing?.12:.33)*sin(i*11+p.x+p.y);
   this.shot(p,level,level.art,i*2*Math.PI/count,slope,'blood',landing?1.05:1.55,landing?.18:.54)
  }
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
   floorPatch(index)[(u&7)+((v&7)<<3)]=c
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

 const poolSize=7;
 const sliced=[
  {side:-1,reach:1.18,offset:.58,speed:1.55},
  {side:1,reach:1.04,offset:.24,speed:.95}
 ];
 // Try wider paths near a wall. Keep the impact on the original deck.
 function finish(p,level,ink,pilot,tier,age){
  spatter.call(this,p,level,ink);
  const {angle}=pilot.finish,yaw=Math.atan2(p.y-pilot.y,p.x-pilot.x);
  const z=surfaceZ(p.x,p.y,level,p.z);
  for(const {side,reach,offset,speed} of sliced){
   const sign=angle>.15?-side:side;
   let dx=0,dy=0,best=0;
   const turns=[.91,1.3,.52,1.72,2.2];
   for(const turn of turns){
    const a=yaw+sign*turn,ux=cos(a),uy=sin(a);
    for(let i=1;i<=12;i++){
     const d=i*reach/12,x=p.x+ux*d,y=p.y+uy*d;
     if(surfaceZ(x,y,level,p.z)!==z)break;
     if(d>best){best=d;dx=ux*d;dy=uy*d}
    }
    if(best>=reach*.8)break
   }
   const height=max(0,p.z-z)+(tier===4?.09:0)+offset;
   const flight=(speed+Math.sqrt(speed*speed+20*height))/10;
   halves.push({x:p.x,y:p.y,z,slot:p.slot,ox:p.x,oy:p.y,dx,dy,height,speed,flight,
    tier,angle,side,ink,age,lift:height,progress:0,radius:0})
  }
 }
 function advance(dt,level,remainsLife){
  fade.call(this,dt);
  for(let i=halves.length-1;i>=0;i--){
   const part=halves[i];
   part.age+=dt;
   // Release the cropped canvases independently of the painted floor and walls.
   if(part.age>=remainsLife)halves.splice(i,1);
   if(part.radius===poolSize)continue;
   // The close-up holds the impact for 60 ms before the release.
   const t=max(0,part.age-.06),landed=t-part.flight;
   const u=min(1,t/part.flight);
   part.progress=u;
   part.x=part.ox+part.dx*u;part.y=part.oy+part.dy*u;
   part.lift=max(0,landed<0?part.height+part.speed*t-5*t*t:landed*(.85-5*landed));
   if(landed<0)continue;
   if(!part.radius)spatter.call(this,part,level,part.ink,true);
   const radius=min(poolSize,2+floor(landed*9));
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
 function portrait(g,hp,ink=red){
  function cut(x,y,w,h){
   g.fillStyle=ink.dark;g.fillRect(x,y,w,2);
   g.fillRect(x+1,y+1,w-2,3);
   g.fillRect(x+w-4,y+3,2,h);
   g.fillStyle=ink.body;g.fillRect(x+1,y,w-3,1);
   g.fillRect(x+w-3,y+1,1,h)
  }
  if(hp<85)cut(8,18,7,3);
  if(hp<65)cut(25,8,8,11);
  if(hp<45){cut(16,30,7,6);cut(18,22,5,3)}
  if(hp<25){cut(27,17,8,10);cut(8,11,6,5);cut(24,31,6,4)}
 }
 // Keep the center and the hit-direction arrow clear. A fixed pattern
 // follows the incoming bearing while the caller fades it out.
 function hit(g,w,h,angle,ink=red){
  const unit=max(2,round(h/96));
  for(let i=0;i<96;i++){
   const a=angle==null?i*2.4:angle+sin(i*17)*1.12;
   const dx=sin(a),dy=-cos(a),reach=.5/max(abs(dx)/w,abs(dy)/h);
   const d=reach*(1-.26*sin(i*23)**4);
   const x=round((w/2+dx*d)/unit)*unit,y=round((h/2+dy*d)/unit)*unit;
   const size=(1+i%4)*unit;
   g.fillStyle=i%3?ink.dark+'a8':ink.body+'b8';
   g.fillRect(x,y,size,size);
   if(i%3===0)g.fillRect(x+unit,y+size,unit,unit*(2+i%7))
  }
 }
 return {palette:theme=>fluids[theme]??red,wallBlood,halves,finish,advance,walls,mark,debris,shot,tiles,debrisTiles,blend,blendDebris,revision:0,clear,stain,drop,portrait,hit}
}
