import shader from './world.wgsl?raw';

// Only the active arena holds GPU buffers. Canvas draws actors, weapons
// and menus over the result without reading back GPU pixels.
export async function createRenderer(onPrepare){
 const adapter=await navigator.gpu?.requestAdapter();
 if(!adapter||adapter.info?.isFallbackAdapter)return null;
 const device=await adapter.requestDevice();
 try{return await renderer(device,onPrepare)}
 catch(error){device.destroy();throw error}
}

async function renderer(device,onPrepare){
 const canvas=document.createElement('canvas'),context=canvas.getContext('webgpu');
 const format=navigator.gpu.getPreferredCanvasFormat();
 const queue=device.queue;
 let failure;
 device.onuncapturederror=e=>{failure=e.error};
 device.lost.then(e=>{failure=Error(e.message||'Device lost')});
 context.configure({device,format,alphaMode:'premultiplied'});
 const sky=document.createElement('canvas'),skyContext=sky.getContext('webgpu');
 skyContext.configure({device,format,alphaMode:'opaque'});
 const sampler=device.createSampler({addressModeU:'repeat',magFilter:'linear',minFilter:'linear'});
 const module=device.createShaderModule({code:shader});
 function buffer(data,usage=GPUBufferUsage.STORAGE){
  const b=device.createBuffer({size:data.byteLength,usage:usage|GPUBufferUsage.COPY_DST});
  queue.writeBuffer(b,0,data);
  return b
 }
 const camera=new Float32Array(52),uniform=buffer(camera,GPUBufferUsage.UNIFORM);
 let theme,map,bindings,buffers,flash,treeBuffer,treeList,treeData;
 // Pack only occupied stain tiles and damaged faces. The first six
 // sections store offsets for two floor layers and the four wall faces.
 const patches=new Uint32Array(2*1024*1024);
 const marks=device.createBuffer({size:patches.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
 let revision=-1;
 function paint(stains){
  if(!stains){
   if(revision!==-1)queue.writeBuffer(marks,0,patches.fill(0,0,6*map.length),0,6*map.length);
   revision=-1;return
  }
  const next=stains.surfaceRevision??stains.revision;
  if(next===revision)return;
  revision=next;
  const count=map.length;
  let cursor=6*count;
  patches.fill(0,0,cursor);
  function put(slot,data,tints){
   if(cursor+1+data.length>patches.length)throw Error('Mark atlas capacity exceeded');
   patches[slot]=cursor;
   // Each patch starts with its original texel offset and stored length.
   // Floors start at zero. Wall spans are views into the full face.
   patches[cursor++]=(data.length<<16)|(data.byteOffset/data.BYTES_PER_ELEMENT);
   if(!tints)patches.set(data,cursor);
   else for(let j=0;j<data.length;j++){
    const u=data[j];
    patches[cursor+j]=u?(tints[u&255]&0xffffff)|((u>>8)<<24):0
   }
   cursor+=data.length
  }
  for(let i=0;i<2*count;i++){
   if(stains.tiles[i])put(i,stains.tiles[i]);
   if(stains.debrisTiles[i])put(2*count+i,stains.debrisTiles[i])
  }
  for(const [key,data] of stains.walls)put(4*count+key,stains.wallSpan(data));
  for(const [key,data] of stains.wallBlood)put(5*count+key,stains.wallSpan(data),stains.palette(theme).wall);
  queue.writeBuffer(marks,0,patches,0,cursor)
 }
 // Each half-tile has a bit mask of visible attacks on each floor.
 // Extra records describe ice charges (height tested) and spawn rifts.
 const capacity=32,record=40;
 let effects,words,effectBuffer;
 function writeEffects({danger,lanes=[],floorRifts}){
  const count=map.length*2,ids=new Map();
  let end=count;
  function lane(at,{dx,dy,paint}){
   effects.set([dx,dy,paint.length,paint.start,paint.slope,paint.rowsPerMeter,paint.offset,paint.crest],at+4);
   words.set(paint.colors,at+16)
  }
  if(danger){
   words.fill(0,0,count);
   for(const [key,list] of danger.marked.entries()){
    if(!list?.length)continue;
    for(const area of list){
     if(!ids.has(area)){
      if(ids.size>=capacity)return false;
      ids.set(area,ids.size);
      effects.set([area.x,area.y,area.heat,area.lane?-1:0],end);
      if(area.lane)lane(end,area.lane);
      else{
       effects.set(area.shape??[0],end+3);
       effects.set([area.ring?.inner??0,area.ring?.r??0,area.step],end+7);
       if(area.art){
        const {offset,dx,dy,handX,handY,size}=area.art;
        effects.set([offset,dx,dy,handX,handY,size],end+10)
       }
      }
      end+=record
     }
     words[key]|=1<<ids.get(area)
    }
   }
  }
  camera[20]=ids.size;
  camera[35]=lanes.length;
  if(lanes.length>capacity)return false;
  for(const sample of lanes){
   effects.set([sample.x,sample.y,sample.z],end);
   lane(end,sample);end+=record
  }
  camera[34]=0;
  for(const rift of floorRifts)if(rift){
   if(camera[34]++>=capacity)return false;
   effects.set([rift.point.x,rift.point.y,rift.radius,rift.t],end);end+=4
  }
  if(end>count)queue.writeBuffer(effectBuffer,0,effects,0,end);
  return true
 }
 const resources=[];
 let atlas,lights,animate,lastBeat,skyTexture,skyBindings;
 function resident(data){
  const b=buffer(data);resources.push(b);return b
 }
 function prepare({cells,lighting,art,steps,portals,track,lava}){
  for(const b of resources)b.destroy();
  resources.length=0;
  map=cells;theme=art.theme;revision=-1;lastBeat=-1;
  queue.writeBuffer(marks,0,patches.fill(0,0,6*cells.length),0,6*cells.length);
  const {tex,trees=[],horizon,cycle,outlets}=art;
  const chunks=[],offsets=new Map();
  let length=0;
  function pack(pixels){
   if(!pixels)return 0;
   if(offsets.has(pixels))return offsets.get(pixels);
   const offset=length;
   offsets.set(pixels,offset);
   for(const chunk of Array.isArray(pixels)?pixels:[pixels]){
    chunks.push(chunk);length+=chunk.length
   }
   return offset
  }
  const id=[horizon.repeats,...[tex.f,tex.d,tex['~'],tex.P,portals].map(pack)];
  const {width,height}=horizon;
  skyTexture=device.createTexture({size:[width,height],format:'rgba8unorm',
   usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
  resources.push(skyTexture);
  skyBindings=null;
  function uploadSky(y,rows){
   queue.writeTexture({texture:skyTexture,origin:[0,y]},horizon.pixels,
    {offset:y*width*4,bytesPerRow:width*4},[width,rows])
  }
  uploadSky(0,height);
  camera.set([pack(track.chevron),track.half,track.columnsPerMeter],21);
  const {pixels:engravings,tiles}=track.engravings;
  camera.set([pack(engravings),tiles.rift0.offset,tiles.rift0.size,0],44);
  camera[50]=pack(art.watcher?.pixels);
  camera.set([theme,0,pack(tex['#']),pack(tex.edge),pack(tex.lintel),pack(tex.drain),
   theme===0||theme===2?pack([lava.crust,lava.current,lava.palette]):0],26);
  effects=new Float32Array(cells.length*2+capacity*(2*record+4));
  words=new Uint32Array(effects.buffer);
  effectBuffer=resident(effects);
  const grid=new Float32Array(cells.length*16);
  const floor=cell=>pack(cell?.floorArt??(cell?.grate?tex.d:tex.f));
  for(const [i,tile] of cells.entries()){
   const {solid,kind,span,bx,by,gate}=tile;
   let col=tile.wallArt??tex[kind],gain=1;
   if(theme===3&&solid&&((bx===6||bx===12)&&(by===14||by===22)||(bx===13||bx===23)&&by===10)){
    col=outlets[0]
   }else if(theme===4&&solid){
    if(kind==='T'){
     if((bx+by)%2)col=tex.trunk;
     gain=.86
    }else if(bx>=35&&by>=10&&by<=26){
     col=by%4?tex.harvest:tex.banner;gain=1.6
    }
   }else if(theme===5&&solid){
    if(bx>=30&&bx<=31&&by>=17&&by<=19)col=tex.gear;
    if(kind==='W'||kind==='T')gain=1.22
   }
   const flags=+solid+2*tile.grate+4*tile.emissive+8*(kind==='~')+
    16*(span?.kind==='bridge')+32*!!tile.tread+64*(steps[i]===2)+
    128*!!tile.longTread+256*!!tile.reverse+512*!!tile.ramp+
    1024*(kind==='=')+4096*(span?.kind==='crypt')+
    8192*(span?.kind==='balcony')+16384*(span?.kind==='knife')+
    32768*(span?.kind==='crane')+65536*(span?.kind==='crown')+131072*tile.plain;
   grid.set([span?.low??tile.top,span?.bottom??1000,tile.top,tile.base,
    solid?pack(col):0,flags,gain,pack(tile.plateArt),
    gate?.dx??0,gate?.dy??0,lighting.heights[i],pack(tile.riserArt),
    theme===5&&bx===18&&by>=5&&by<=31?pack(tex.line):floor(tile),
    floor(tile.lower),floor(tile.soffit),0],16*i)
  }
  treeList=trees.map(t=>({...t,offset:pack(t.pixels)}));
  treeData=new Float32Array(12*Math.max(1,trees.length));
  treeBuffer=resident(treeData);
  const pixels=new Uint32Array(length);
  let start=0;
  for(const chunk of chunks){pixels.set(chunk,start);start+=chunk.length}
  atlas=resident(pixels);
  const size=lighting.floor.length;
  const field=new Uint32Array(size*3);
  field.set(lighting.floor);field.set(lighting.walls,size);
  field.set(new Uint32Array(lighting.horizon.buffer),size*2);
  lights=resident(field);
  flash=resident(new Uint32Array(size));
  camera.set([...id,Math.sqrt(cells.length),Math.sqrt(size)],12);
  buffers=[uniform,resident(grid),atlas,lights,flash,treeBuffer,marks,effectBuffer];
  bindings=null;
  // Refresh only the moving parts of the atlas at the game's animation tick.
  function upload(original,frame){
   if(offsets.has(original))queue.writeBuffer(atlas,4*offsets.get(original),frame)
  }
  animate=beat=>{
   if(art.watcher)upload(art.watcher.pixels,art.watcher.pixels);
   if(outlets)upload(outlets[0],outlets[beat&7]);
   if(!cycle)return;
   const band=cycle.skyBand;
   if(band)uploadSky(band.start,band.end-band.start);
   if(theme===1)return;
   const frame=cycle.frames[beat&7];
   for(const key of ['B','P','~'])if(frame[key]!==tex[key])upload(tex[key],frame[key]);
   camera.set(cycle.pulse,36);
   queue.writeBuffer(lights,0,lighting.floor);
   queue.writeBuffer(lights,size*4,lighting.walls)
  }
 }
 // Map uploads only need the device. Let the loader do that work even
 // when the first shader is still compiling. Canvas stays available.
 onPrepare?.(input=>{
  if(failure||map===input.cells)return;
  try{prepare(input)}catch(error){failure=error}
 });
 const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
 if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'));
 const compile=entryPoint=>device.createRenderPipelineAsync({
  layout:'auto',vertex:{module,entryPoint:'vertex'},
  fragment:{module,entryPoint,targets:[{format}]}
 });
 const [pipeline,skyPipeline]=await Promise.all([compile('pixel'),compile('skyPixel')]);
 if(failure)throw failure;
 function draw(input){
  if(failure)throw failure;
  if(map!==input.cells)prepare(input);
  bindings??=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
   entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))});
  skyBindings??=device.createBindGroup({layout:skyPipeline.getBindGroupLayout(0),entries:[
   {binding:0,resource:{buffer:uniform}},{binding:1,resource:skyTexture.createView()},{binding:2,resource:sampler}
  ]});
  const {w,h,x,y,eye,f,mid,c,s,cs,sn,flow,portal,plate,flashes,beat,clock,scale,detail}=input;
  if(!writeEffects(input))return null;
  const animationTick=theme===3?Math.floor(clock*8):beat;
  if(lastBeat!==animationTick){animate(beat);lastBeat=animationTick}
  const rw=Math.round(w*scale),rh=Math.round(h*scale);
  if(canvas.width!==rw)canvas.width=rw;
  if(canvas.height!==rh)canvas.height=rh;
  if(sky.width!==w*detail)sky.width=w*detail;
  if(sky.height!==h*detail)sky.height=h*detail;
  camera[48]=camera[49]=1/detail;
  camera[24]=w/rw;camera[25]=h/rh;
  camera[27]=beat&7;camera[33]=clock;
  paint(input.stains);
  const distance=t=>(t.x-x)**2+(t.y-y)**2;
  treeList.sort((a,b)=>distance(b)-distance(a));
  for(let i=0;i<treeList.length;i++){
   const t=treeList[i];
   treeData.set([t.x-x,t.y-y,t.base-eye,t.width,t.height,t.w,t.h,t.offset,
    t.axis==='y'?1:0,t.axis?1:0,0,0],i*12)
  }
  camera.set([x,y,eye,w,f,mid,c,s,cs,sn,portal,plate+16*flow]);
  queue.writeBuffer(uniform,0,camera);
  if(treeList.length)queue.writeBuffer(treeBuffer,0,treeData);
  queue.writeBuffer(flash,0,flashes);
  const encoder=device.createCommandEncoder();
  function render(target,program,group){
   const pass=encoder.beginRenderPass({colorAttachments:[{view:target.getCurrentTexture().createView(),
    loadOp:'clear',storeOp:'store',clearValue:[0,0,0,0]}]});
   pass.setPipeline(program);pass.setBindGroup(0,group);pass.draw(3);pass.end()
  }
  render(skyContext,skyPipeline,skyBindings);
  render(context,pipeline,bindings);
  queue.submit([encoder.finish()]);
  return canvas
 }
 return {draw,sky,visibility,submitted:()=>queue.onSubmittedWorkDone(),close:()=>device.destroy()}
}

// Reuse Riftburn's exact profile geometry for the CPU sprite masks.
// No color sampling here. The GPU does not need to stall for a readback.
function visibility({rw,rh,dx,dy,w,c,s,f,mid,cs,sn,eye,view,cells,highest,
 bins,stride,profiles,create,trace,resolve,depth,stamp}){
 const slopes=new Float64Array(rh),scales=new Float64Array(rh);
 for(let y=0;y<rh;y++){
  const down=(y+.5)*dy-mid;
  slopes[y]=(f*s-down*c)/f;
  scales[y]=1/(c+down*s/f)
 }
 if(!s){
  // Level rays cover an entire column. Trace each touched column once
  // and leave empty stretches of sky and floor to the GPU.
  return (left,top,right)=>{
   for(let x=left;x<=right;x++){
    const ray=profiles[x]??=create();
    if(ray.stamp===stamp)continue;
    const v=Math.round(((x+.5)*dx-w/2)*bins/f)/bins;
    trace(ray,view,eye,cs-v*sn,sn+v*cs,cells,highest);
    ray.stamp=stamp;
    let y=rh-1;
    for(let n=0;y>=0;n++){
     const edge=ray.slope[n],idx=ray.cell[n];
     const d=idx<0?100:Math.abs(ray.front[n]);
     const height=d?0:resolve(cells,idx).top-eye;
     for(;y>=0&&slopes[y]<=edge;y--)depth[y*rw+x]=d||height/slopes[y]
    }
   }
  }
 }
 // The GPU already draws the world. Only sample CPU depth where a
 // sprite, label or shot touches it. Nearby queries share 16 by 8 tiles.
 const columns=Math.ceil(rw/16),ready=new Uint8Array(columns*Math.ceil(rh/8));
 return (left,top,right,bottom)=>{
  const firstRow=top>>3,lastColumn=right>>4;
  for(let y=bottom>>3;y>=firstRow;y--){
   const offset=y*columns;
   let x=left>>4;
   while(x<=lastColumn){
    if(ready[offset+x]){x++;continue}
    const first=x;
    do{ready[offset+x++]=1}while(x<=lastColumn&&!ready[offset+x]);
    draw(first*16,y*8,Math.min(x*16,rw),Math.min(y*8+8,rh))
   }
  }
 };
 function draw(left,top,rightEdge,bottom){
  for(let y=bottom-1;y>=top;y--){
   const forward=f/scales[y],major=Math.abs(forward);
   const origin=(forward<0?stride:0)+bins;
   for(let x=left;x<rightEdge;x++){
    const right=(x+.5)*dx-w/2,sideways=Math.abs(right)>major;
    const key=sideways?(right<0?3:2)*stride+bins+Math.round(forward*bins/Math.abs(right)):
     origin+Math.round(right*bins/major);
    const ray=profiles[key]??=create();
    if(ray.stamp!==stamp){
     const sector=Math.floor(key/stride),minor=(key-sector*stride-bins)/bins;
     const sign=sector&1?-1:1;
     const u=sideways?minor:sign,v=sideways?sign:minor;
     trace(ray,view,eye,u*cs-v*sn,u*sn+v*cs,cells,highest);
     ray.stamp=stamp
    }
    const scale=sideways?f/Math.abs(right):Math.abs(scales[y]),elevation=slopes[y]*scale;
    if(elevation>ray.high||elevation<=ray.low){
     let n=ray.cursor;
     while(elevation>ray.slope[n])n++;
     while(n&&elevation<=ray.slope[n-1])n--;
     ray.cursor=n;
     ray.low=n?ray.slope[n-1]:-Infinity;
     ray.high=ray.slope[n];
     ray.index=ray.cell[n];
     ray.faceDepth=Math.abs(ray.front[n]);
     if(ray.index>=0&&!ray.faceDepth)ray.surface=resolve(cells,ray.index)
    }
    depth[y*rw+x]=ray.index<0?100:ray.faceDepth?ray.faceDepth*scale:(ray.surface.top-eye)/slopes[y]
   }
  }
 }
}
