// Irregular smears and droplets follow the wounded actor's palette.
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
  stain(data,y*width+x,color)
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
// Several pilots can take their first hit on one snapshot. Track the
// painted pixels in 32-pixel groups instead of scanning each entire tile.
const stained=new Uint32Array(cleanPixels.length/32);
function stain(data,i,color){
 const alpha=data[i]&0xff000000;
 if(!alpha)return;
 data[i]=alpha|color;
 stained[i>>>5]|=1<<(i&31)
}
function beginStains(bytes){
 cleanTile.set(bytes);
 stained.fill(0)
}
function paintHeads({data:bytes,width=bytes.length/(40*4)},stage,ink){
 const data=new Uint32Array(bytes.buffer,bytes.byteOffset,width*40);
 beginStains(bytes);
 const {head}=runoffBrush(data,ink,width,40);
 // Profiles face left in the second half of each front/profile strip.
 // The turn strip holds a three-quarter face followed by two rear views.
 for(let x=20;x<width;x+=40){
  const faceX=width===120?(x===20?x-4:null):x>=width/2?x-8:x;
  head(x,12,stage,8,faceX)
 }
 blendStains(bytes,data,width,ink)
}
// The same three wound stamps are used by every armor color and monster.
// Store only painted dots, in row order, at the three drawing scales.
function woundStamp(rows,scale){
 const dots=[];
 for(let y=0;y<rows.length*scale;y++){
  const row=rows[Math.floor(y/scale)];
  for(let x=0;x<row.length*scale;x++){
   const tone='.:oO*'.indexOf(row[Math.floor(x/scale)]);
   if(tone>=0)dots.push(y,x,tone)
  }
 }
 return {center:Math.round((rows[0].length>>1)*scale),dots:Uint8Array.from(dots)}
}
function woundPatterns(scale){
 return {spill:woundStamp(spill,scale),smear:woundStamp(smear,scale),splatter:woundStamp(splatter,scale)}
}
const woundStamps=new Map([1,1.5,2].map(scale=>[scale,woundPatterns(scale)]));
function paintWounds({data:bytes},stage,[x,y,u,v,a,b],colors,ink,criticalScale=2,runoff){
 const data=new Uint32Array(bytes.buffer,bytes.byteOffset,cleanPixels.length);
 beginStains(bytes);
 if(runoff)runoff(runoffBrush(data,ink));
 const scale=stage===3?criticalScale:1;
 const patterns=woundStamps.get(scale)??woundPatterns(scale);
 function stamp({center,dots},x,y,dir,height){
  const left=x-dir*center,top=y-Math.round(5*scale);
  for(let i=0;i<dots.length&&dots[i]<height*scale;i+=3){
   const py=top+dots[i],px=left+dir*dots[i+1];
   if(py<0||py>=128||px<0||px>=160)continue;
   stain(data,py*160+px,colors[dots[i+2]])
  }
 }
 if(stage===3)stamp(patterns.spill,x,y,1,spill.length);
 if(stage>=2)stamp(patterns.spill,u,v,-1,spill.length);
 stamp(patterns.smear,x,y,1,8+stage*3);
 if(stage>=2)stamp(patterns.splatter,u,v,1,stage===2?13:17);
 if(stage===3)stamp(patterns.smear,a,b,-1,15);
 blendStains(bytes,data,160,ink)
}
function blendStains(bytes,data,width,ink){
 const stride=width*4;
 // Consume the lowest set bit each time. Overlapping strokes blend once.
 for(let k=0;k<stained.length;k++)for(let bits=stained[k];bits;bits&=bits-1){
  const i=k*32+31-Math.clz32(bits&-bits);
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

// Store each fluid's canvas colors and
// their packed floor/wall equivalents together, outside the particle loop.
function fluid(rim,dark,body,bright,glint){
 function bgr(hex){
  const rgb=parseInt(hex.slice(1),16);
  return ((rgb&255)<<16)|(rgb&0xff00)|(rgb>>16)
 }
 const colors=[rim,dark,body,bright,glint].map(bgr);
 const [edge,pool,trail,wet,shine]=colors;
 const ink={rim,dark,body,bright,glint,edge,pool,trail,wet,shine,
  wall:[0,dark,body,bright].map(c=>c?0xff000000+bgr(c):0),
  heads:(pixels,stage)=>paintHeads(pixels,stage,ink),
  wounds:(pixels,stage,spots,scale,runoff)=>paintWounds(pixels,stage,spots,colors,ink,scale,runoff)}
 return ink
}
const red=fluid('#530518','#820615','#c40d1a','#ff1b19','#ff5740');
const fluids=[
 red, // The Crucible
 fluid('#092752','#0b4d91','#128fdb','#46caff','#b5f3ff'), // Frost Vault
 fluid('#050407','#0c0a10','#1b1924','#49465a','#cbc7df'), // Cinder Spire oil
 fluid('#512240','#792744','#ad3846','#f75b47','#ffb96a'), // The Drowned Mint
 fluid('#3b0922','#750c34','#b91634','#fb3835','#ff9772'), // The Widow’s Orchard
 fluid('#251746','#38267b','#9e4414','#ff9814','#fff19d') // The Last Meridian
];

// Wall pixels index the chamber shades (1-3) or pilot red (5-7).
// Keep both on the same face when two actors bleed against one wall.
const redWall=red.wall;
for(const ink of fluids)ink.wall=ink.wall.concat(redWall);

// One 16 x 16 patch per stained half-tile. The second layer belongs to
// passages beneath bridges. Repeated kills repaint the same bounded map.
export function createBlood(width,surfaceZ){
 const {abs,cos,sin,floor,round,min,max}=Math;
 const area=width*width,tiles=Array(2*area).fill(null),debrisTiles=tiles.slice(),halves=[];
 const markedTiles=new Set(),wallBlood=new Map(),walls=new Map();
 // Keep full faces for direct Canvas lookups. Aging and GPU uploads only
 // need the rows that could contain impacts, including older strikes.
 const wallRows=new WeakMap();
 const wallSpan=pixels=>wallRows.get(pixels)??pixels;
 // Hits refresh only the pixels they touch. Wall blood stores the tint
 // in the low byte and age in the high byte. Other marks use age + RGB.
 const rate=15,fadeTime=2*rate,bloodLife=4*rate,debrisLife=6*rate;
 let elapsed=0;
 function floorPatch(index,layer=tiles){
  if(!layer[index]){
   markedTiles.add(index);
   layer[index]=new Uint32Array(256)
  }
  return layer[index]
 }
 function clean(){
  return !markedTiles.size&&!wallBlood.size&&!walls.size
 }
 function fade(dt){
  if(clean()){elapsed=0;return}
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
  for(const [face,pixels] of wallBlood)if(!agePatch(wallSpan(pixels),8,bloodLife))wallBlood.delete(face);
  for(const [face,pixels] of walls)if(!agePatch(wallSpan(pixels),24,debrisLife))walls.delete(face);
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
 // All floor brushes sample the landing surface per texel, including
 // chips crossing a patch boundary. The lower deck has its own layer.
 function floorBrush(p,level,layer){
  const z=surfaceZ(p.x,p.y,level,p.z);
  if(!Number.isFinite(z)||z>p.z+.15)return;
  const x=floor(p.x*32),y=floor(p.y*32);
  return (dx,dy,color)=>{
   const u=x+dx,v=y+dy;
   if(u<0||v<0||u>=width*16||v>=width*16||surfaceZ((u+.5)/32,(v+.5)/32,level,p.z)!==z)return;
   const cell=(u>>4)+(v>>4)*width;
   const index=level.spans[cell]?.top>z?cell+area:cell;
   floorPatch(index,layer)[(u&15)+((v&15)<<4)]=color
  }
 }
 function debris(p,level,kind,ink=red){
  const turn=(p.slot||0)*1.3+p.x+p.y*2+this.revision*.67;
  const trail=kind==='blood',paint=floorBrush(p,level,trail?tiles:debrisTiles);
  if(!paint)return;
  if(kind==='blast'){
   // Fractured coal, raised lip and short streaks of ash. Break the
   // outline along the same radii as the hot cracks in the crater.
   for(let y=-19;y<=19;y++)for(let x=-19;x<=19;x++){
    const a=Math.atan2(y,x)+turn,r=Math.hypot(x,y);
    const grit=sin(43*x+17*y+7*x*y+turn);
    const seam=cos(a*9+2*sin(4*a)+r*.35+grit*.48);
    const d=r-11-1.6*sin(a*5)-sin(a*13)-grit*1.3;
    if(d>2+5*seam||d>4&&grit<.35)continue;
    const c=seam>.93&&d<0&&r>3?grit>.35?0x359eff:0x1745b2:
     d>1?grit>.4?0x392f36:0x241d24:d>-.7&&y>0?0x455679:
     d>-3?grit>0?0x2a2331:0x1e1821:grit>.55?0x201923:0x100d14;
    paint(x,y,c)
   }
  }else if(trail){
   // A narrow jet breaks into beads as it loses momentum.
   for(let i=0;i<24;i++){
    const a=turn+sin(i*17)*.047,r=i*1.26;
    const x=round(cos(a)*r),y=round(sin(a)*r);
    if(i>12&&i%3===0)continue;
    if(i<14){paint(x-1,y+1,ink.pool);paint(x-1,y,ink.trail)}
    paint(x,y+1,ink.edge);paint(x,y,ink.trail);
    if(i<10||i%5===0){paint(x-1,y,ink.pool);paint(x,y-1,ink.wet)}
    if(i%4===0)paint(x+round(sin(i)*5),y-3,ink.trail)
   }
  }else{
   const brass=kind==='brass',ice=kind==='ice';
   // BGR from shadow to specular highlight.
   const colors=brass?[0x13101b,0x193978,0x257bd2,0x65ceff,0xd3faff]:
    ice?[0x642d27,0xae522b,0xf69642,0xffe98f,0xfffdf1]:
    [0x2c1919,0x593721,0xb36a24,0xfabc52,0xfff5cc];
   for(let i=0;i<(brass?2:8);i++){
    const a=turn+2.4*i,r=brass?9:10+sin(i*1.6)*6;
    const x=round(r*cos(a)),y=round(r*sin(a)),side=cos(a)>0?1:-1;
    const shape=brass?['   340','  4320',' 33210','43210 ','2100  ','00    ']:
     ice?i%2?['   4','  43',' 421','210 ']:[' 4 ',' 32','431',' 10']:
     i%3?[' 43 ','3221','100 ']:[' 343 ','32221','21100','100  '];
    shape.forEach((row,v)=>{
     for(let u=0;u<row.length;u++)if(row[u]!==' ')paint(x+side*(u-2),y+v-2,colors[row[u]])
    })
   }
  }
  this.revision++
 }
 function mark(level,art,x,y,z,dx,dy,kind,ink){
  const bx=floor(x),by=floor(y),side=width/2;
  if(!art||bx<0||by<0||bx>=side||by>=side)return;
  const cell=level.cells?.[bx*2+by*2*width];
  if(!cell?.solid||z<cell.base||z>cell.top)return;
  const across=floor(y-dy)!==by,back=across?dy<0:dx<0;
  const key=(bx+by*side)*4+2*across+Number(back);
  const blood=kind==='blood',blast=kind===2,ice=art.theme===1&&!blood;
  if(blood){
   if(!wallBlood.has(key))wallBlood.set(key,new Uint16Array(64*128))
  }else if(!walls.has(key)){
   // Recycle the oldest face at the 48 x 32 KiB wall damage limit.
   if(walls.size===48){
    const oldest=walls.keys().next().value;
    const pixels=walls.get(oldest);
    walls.delete(oldest);
    wallRows.delete(pixels);
    walls.set(key,pixels.fill(0))
   }else walls.set(key,new Uint32Array(64*128))
  }
  const pixels=(blood?wallBlood:walls).get(key),u=floor((across?x:y)*64)&63;
  const cx=(across?!back:back)?63-u:u,cy=floor((cell.top-z)*128/(cell.top-cell.base));
  const radius=blood?10:blast?14:kind===3?7:kind===0?9:kind===4?5:4;
  const bottom=blood?12:radius,previous=wallRows.get(pixels);
  let start=max(0,cy-radius)*64,end=min(128,cy+bottom+1)*64;
  if(previous){
   const offset=previous.byteOffset/previous.BYTES_PER_ELEMENT;
   start=min(start,offset);end=max(end,offset+previous.length)
  }
  wallRows.set(pixels,pixels.subarray(start,end));
  const turn=cx*.47+cy*1.7;
  for(let j=-radius;j<=bottom;j++)for(let i=-radius;i<=radius;i++){
   if(cx+i<0||cx+i>=64||cy+j<0||cy+j>=128)continue;
   const at=(cy+j)*64+cx+i;
   const a=Math.atan2(j,i)+turn,d=Math.hypot(i,j),noise=sin(i*37+j*14+i*j*6+turn);
   if(blood){
    const main=round(2*sin(turn)),side=main<=0?3:-3;
    const run=j>1&&(i===main&&j<=12||i===side&&j<=9||i===main+1&&j===11);
    const edge=5.1+sin(a*5)+1.4*sin(a*9)+noise-d;
    if(!run&&edge<0&&(d>10||noise<.88+d*.009))continue;
    const glint=j<0&&edge>.5&&edge<1.6||noise>.94;
    const tint=run&&j>4?j===11?3:1:edge>1.8?1:glint?3:2;
    pixels[at]=ink===red?4+tint:tint;
    continue
   }
   const seam=cos(a*7+d*.28+sin(3*a)*1.5+noise*.35);
   const r=(d+noise*.46)/radius;
   if(r>.58+.08*sin(a*5)&&seam<.7+r*.29)continue;
   const lit=j-i*.48>0;
   // Broken bevel around the dark bore. Ice exposes glassy blue
   // facets, while energy weapons leave a fused, colored rim.
   if(ice)pixels[at]=r<.28?0x5e2618:r>.62?0xffefb8:
    lit?noise>0?0xffffef:0xffdd74:seam>.3?0xffb039:0xb05932;
   else if(r<.3||d<1)pixels[at]=0x100b10;
   else if(r>.62)pixels[at]=0x211620;
   else if(blast)pixels[at]=seam>.79?noise>0?0x44caff:0x1052e8:
    r<.42?0x241825:lit?noise>.38?0x455a80:0x2e273d:0x1d1521;
   else if(kind===3)pixels[at]=lit?0xffb7fb:0xaf37a1;
   else if(kind===4)pixels[at]=lit?0xa4ffaf:0x318038;
   else pixels[at]=lit?noise>0?0x8394ae:0x535f72:0x28202a
  }
  this.revision++;
  if(ice)this.debris({x:x-dx,y:y-dy,z},level,'ice')
 }
 // Cosmetic traces for observed shots, independent of aim assist, damage
 // and the server RNG. Step less than half a terrain cell even at high pitch.
 function shot(p,level,art,a,slope,kind,range,height=.54,ink){
  if(kind===0||kind===1||kind===5)this.debris(p,level,'brass');
  const step=.12/Math.hypot(1,slope),dx=step*cos(a),dy=step*sin(a);
  const reach=range/Math.hypot(1,slope);
  for(let d=step;d<=reach;d+=step){
   const x=p.x+dx*(d/step),y=p.y+dy*(d/step),z=p.z+height+slope*d;
   if(surfaceZ(x,y,level,z)<z)continue;
   this.mark(level,art,x,y,z,dx,dy,kind,ink);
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
   this.shot(p,level,level.art,i*2*Math.PI/count,slope,'blood',landing?1.05:1.55,landing?.18:.54,ink)
  }
 }
 function stain(p,level,ink=red){
  spatter.call(this,p,level,ink);
  pool.call(this,p,level,ink,p.executed?8:6)
 }
 function pool(p,level,ink,radius){
  const paint=floorBrush(p,level,tiles);
  if(!paint)return;
  const turn=floor(p.x*16)*1.73+floor(p.y*16)*.37+(p.slot||0)*2.4;
  // Keep the original spread in world units. The liquid gathers in
  // dark lobes with a reflected crescent just inside the wet edge.
  const extent=radius*2;
  for(let y=-extent;y<=extent;y++)for(let x=-extent;x<=extent;x++){
   const a=Math.atan2(y,x)+turn;
   const edge=extent*(.76+.14*sin(3*a)+.1*cos(7*a)+.045*sin(13*a));
   const d=edge-Math.hypot(x,y*1.18),fleck=sin(turn+x*35+y*17);
   if(d<0)continue;
   const shine=y<0&&d>1.3&&d<2.6&&fleck>-.55;
   paint(x,y,d<1?ink.edge:shine?fleck>.6?ink.shine:ink.wet:
    d>extent*.33?ink.pool:fleck>.86?ink.wet:ink.trail)
  }
  if(radius>=6)for(let i=0;i<19;i++){
   const a=turn+i*2.4,r=extent*(.9+.78*sin(i*31)**2);
   const x=round(r*cos(a)),y=round(r*sin(a));
   paint(x,y,ink.trail);
   if(i%3===0){
    paint(x,y+1,ink.edge);paint(x+1,y,ink.pool);
    paint(x-1,y,ink.trail);paint(x,y-1,ink.wet)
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
  if(size>=5){
   const u=max(1,round(size/6));
   x=round(x/u)*u;y=round(y/u)*u;
   g.fillStyle=ink.rim;g.fillRect(x-u,y-2*u,3*u,5*u);g.fillRect(x-2*u,y-u,5*u,3*u);
   g.fillStyle=color;g.fillRect(x-u,y-2*u,2*u,4*u);g.fillRect(x-2*u,y-u,4*u,2*u);
   g.fillStyle=ink.glint;g.fillRect(x-u,y-u,u,u);
   return
  }
  const unit=max(1,round(size/3));
  x=round(x/unit)*unit;y=round(y/unit)*unit;
  g.fillStyle=color;
  if(size<2){g.fillRect(x,y,1,1);return}
  g.fillRect(x-unit,y,unit*2,unit);
  g.fillRect(x,y-unit,unit,unit);
  g.fillStyle=ink.rim;g.fillRect(x,y+unit,unit,unit);
  if(size>=4){g.fillStyle=ink.glint;g.fillRect(x-unit,y,unit,unit)}
 }
 // Each pixel belongs to one cut so the 85% tint never stacks.
 // Follow the brow, cheeks and chin in the HUD's 44 x 40 space.
 const cuts=[
  [85,8,18,['     .o','   .oo.',' .ooo.','.oo.',' o.',' .']],
  [65,24,7,['      .o','    .oo.','  .ooo.','.oooo.',' .oo. .','  .o.','   o.','   .o','    .','    .']],
  [45,16,30,['.     .','  ..oo..','.oooo.',' .oo.','  .o.','   o','   .','  .o','   .']],
  [45,18,22,[' .','.o.',' .oo','  .ooo','    .o','     .']],
  [25,27,17,['      .','   .oo.',' .ooo.','..oo.  .','  .oo','   o.','   .o','    o.','    .','    .','    o','    .']],
  [25,8,10,['  .   .','   .oo',' .ooo.','.oo.',' .o.',' .o','  .','  o']],
  [25,24,31,['   ..o',' .ooo.','.oo.',' o.',' .o','  .','  .']]
 ];
 function portrait(g,hp){
  if(hp>=85)return;
  const dark=red.dark+'d9',body=red.body+'d9';
  for(const [threshold,x,y,rows] of cuts){
   if(hp>=threshold)break;
   for(let j=0;j<rows.length;j++){
    const row=rows[j];
    for(let i=0;i<row.length;i++){
     if(row[i]===' ')continue;
     g.fillStyle=row[i]==='o'?body:dark;
     g.fillRect(x+i,y+j,1,1)
    }
   }
  }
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
   g.fillStyle=i%3?red.dark+'a8':red.body+'b8';
   g.fillRect(x,y,size,size);
   if(i%3===0)g.fillRect(x+unit,y+size,unit,unit*(2+i%7))
  }
 }
 return {pilot:()=>red,palette:theme=>fluids[theme]??red,wallBlood,wallSpan,halves,finish,advance,walls,mark,debris,shot,tiles,debrisTiles,blend,blendDebris,revision:0,clear,stain,drop,portrait,hit,
  // Clearing an already clean map leaves the scenery unchanged.
  get surfaceRevision(){return clean()?0:this.revision}
 }
}
