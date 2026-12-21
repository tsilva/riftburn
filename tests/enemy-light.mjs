import test from 'node:test';
import {crc32} from 'node:zlib';
import assert from 'node:assert/strict';
import {createEnemyLighting} from '../src/enemy-light.js';
import {mapSprites} from '../src/map-art.js';

function surface(width,height){
 return {canvas:{width,height},drawImage(){},putImageData(){},
  getImageData(){return {data:new Uint8ClampedArray(width*height*4)}}}
}

test('all fifteen enemies brighten their own features before an attack',()=>{
 const draw=createEnemyLighting(surface);
 for(const id of [0,1,2]){
  const art=mapSprites(id,{width:3200},{},surface);
  for(let tier=1;tier<=5;tier++){
   function sample(threat,angle=0,pose={}){
    const actor={slot:1,x:0,y:0,angle,anim:0,burst:-1,immune:0,threat,...pose};
    const image=art.enemy(actor,{x:1,y:0},tier);
    const lights=[],context={drawImage(){},save(){},restore(){},fillRect(){}};
    draw(context,image,id,actor,1,80,64,160,128,(x,y,r,color)=>{
     assert(x>0&&x<160&&y>0&&y<128&&r>0);
     assert(context.globalAlpha>0&&context.globalAlpha<=1);
     lights.push({x,y,r,color})
    });
    return lights
   }
   for(const angle of [0,Math.PI/4,-Math.PI/4]){
    const idle=sample(0,angle),warning=sample(.9,angle);
    assert(idle.length>0&&warning[0].r>idle[0].r);
    assert.equal(warning[0].x,idle[0].x);
    assert.equal(warning[0].y,idle[0].y)
   }
   assert.deepEqual(sample(1,Math.PI),[]);
   assert.deepEqual(sample(0,0,{immune:.5}),[]);
   if(tier===2||tier===3)assert(sample(.9,0,{windup:.1}).length)
  }
 }
});

test('native shading reuses a tile across mirrored views and sizes, never across sheets',()=>{
 let shaded=0;
 const draw=createEnemyLighting((w,h)=>{shaded++;return surface(w,h)});
 const g={drawImage(){},save(){},restore(){},fillRect(){}};
 for(const id of [0,1]){
  const art=mapSprites(id,{width:3200},{},surface);
  for(const angle of [-Math.PI/4,Math.PI/4]){
   const actor={slot:3,x:0,y:0,angle,anim:1,burst:-1,immune:0};
   const image=art.enemy(actor,{x:1,y:0},1);
   draw.prepare(image,id);
   assert.equal(shaded,id+1);
   for(const scale of [.2,1,2])draw(g,image,id,actor,1,80,64,160*scale,128*scale,()=>{})
  }
  assert.equal(shaded,id+1)
 }
});

test('close combat uses every dense pose without shifting motion, lights or weak points',()=>{
 const draw=createEnemyLighting(surface);
 const g={drawImage(){},save(){},restore(){},fillRect(){}};
 for(const id of [0,1,2]){
  const art=mapSprites(id,{}, {},surface);
  const actor={x:0,y:0,slot:1,angle:0,anim:0,burst:-1,immune:0};
  const viewer={x:1,y:0},first=art.enemy(actor,viewer,1);
  assert.equal(art.combatFrame(first,500),first);
  art.combat={width:3840,height:4096};
  const regular=draw.prepare(first,id);
  const tiles=new Set();
  for(let tier=1;tier<=5;tier++){
   for(let turn=0;turn<16;turn++){
    const pose={...actor,angle:turn*Math.PI/8};
    for(const state of [{anim:0},{anim:1},{anim:2},{anim:3},{burst:tier>=4?-.12:-.2},
     {hurt:-.03},{windup:.1},{burst:.095},{burst:tier>=4?-.02:-.08},{hurt:.1}]){
     const img=art.enemy({...pose,...state},viewer,tier);
     assert.equal(art.combatFrame(img,128),img);
     const hd=art.combatFrame(img,129);
     assert.equal(hd.sheet,art.combat);
     assert.equal(hd.flip,img.flip);
     assert.equal(hd.x%320+hd.y%256,0);
     tiles.add(hd.x/320+12*hd.y/256)
    }
    const fall=art.enemy({...pose,lifetime:8,t:8},viewer,tier);
    assert.equal(art.combatFrame(fall,500),fall)
   }
  }
  assert.deepEqual([...tiles].sort((a,b)=>a-b),Array.from({length:190},(_,i)=>i));
  function anchors(img){
   const lights=[];
   const brow=draw(g,img,id,actor,1,200,160,400,320,(...args)=>lights.push(args));
   return {brow,lights}
  }
  for(const angle of [0,Math.PI/8,Math.PI/4,-Math.PI/2]){
   const img=art.enemy({...actor,angle,anim:.5},viewer,5);
   const hd=art.combatFrame(img,320),canvas=draw.prepare(hd,id);
   assert.deepEqual([canvas.width,canvas.height],[320,256]);
   assert.deepEqual(anchors(hd),anchors(img));
   assert.equal(draw.prepare(hd,id),canvas)
  }
  assert.equal(draw.prepare(first,id),regular)
 }
});

test('each monster renders eight steps, six combat poses and five fall stages in all sixteen directions',()=>{
 // Give each source tile an asymmetric texture. Compare the resulting
 // pixels so duplicate poses cannot pass by using different cache keys.
 function textured(w,h){
  const ctx=surface(w,h);
  ctx.drawImage=(_,x,y)=>{
   const data=new Uint8ClampedArray(w*h*4);
   for(let v=8;v<h-4;v++)for(let u=24;u<w-24;u++){
    const i=4*(v*w+u);
    data[i]=u;data[i+1]=v;data[i+2]=(x/w+20*y/h)%256;data[i+3]=255
   }
   ctx.getImageData=()=>({data})
  };
  ctx.putImageData=({data})=>{ctx.canvas.data=data};
  return ctx
 }
 const draw=createEnemyLighting(textured);
 for(const id of [0,1,2]){
  const art=mapSprites(id,{width:3200},{},surface);
  for(let tier=1;tier<=5;tier++){
   const states=[
    ...Array.from({length:8},(_,i)=>({anim:i/2})),
    {burst:tier>=4?-.12:-.20},{hurt:-.03},{windup:.3},{burst:.095},{burst:tier>=4?-.02:-.08},{hurt:.1},
    ...[0,.25,.4,.6,.75].map(age=>({lifetime:8,t:8-age}))
   ];
   const seen=new Set();
   for(let turn=0;turn<16;turn++)for(const [i,state] of states.entries()){
    const actor={x:0,y:0,angle:turn*Math.PI/8,anim:0,burst:-1,immune:0,...state};
    const img=art.enemy(actor,{x:1,y:0},tier);
    assert.equal(img.frame,i);
    if(i<8)assert.equal(art.enemy(actor,{x:1,y:0},tier,0,actor.anim+4.49),img);
    const {width,height,data}=draw.prepare(img,id);
    assert.equal(width,160);assert.equal(height,128);
    const pixels=new Uint32Array(data.slice().buffer);
    if(img.flip)for(let y=0;y<height;y++)pixels.subarray(y*width,(y+1)*width).reverse();
    seen.add(crc32(pixels))
   }
   assert.equal(seen.size,16*19)
  }
 }
});

test('windups and contact use painted weapons with glints only on visible faces',()=>{
 const draw=createEnemyLighting(surface);
 const context={drawImage(){},save(){},restore(){},fillRect(){}};
 for(const [id,tier,kind] of [[1,1,'skitter'],[1,2,'tusk'],[2,1,'clamp'],[2,2,'piston'],
  [0,2,'penitent'],[0,1,'wick'],[2,4,'bellows'],[0,5,'high-judge'],[1,5,'whiteout'],[2,5,'foreman'],[2,5,'rotary']]){
  const art=mapSprites(id,{}, {},surface);
  function frame(angle,age){
   const actor={x:0,y:0,slot:1,angle,threat:.8,strike:{age,kind}};
   const img=art.enemy(actor,{x:1,y:0},tier);
   const spots=[];
   draw(context,img,id,actor,1,80,64,160,128,(x,y,r,color)=>{
    assert(x>=0&&x<160&&y>=0&&y<128&&r>0,kind);
    if(color.endsWith('99')||color==='#ffed91')spots.push([x,y])
   });
   return {pose:img.pose,spots}
  }
  for(const angle of [0,Math.PI/8,Math.PI/4,Math.PI/2]){
   const wind=frame(angle,-.05),hit=frame(angle,.05);
   assert(wind.spots.length&&hit.spots.length,kind);
   assert.notEqual(wind.pose,hit.pose,kind);
   assert.deepEqual(frame(-angle,-.05),wind,'Mirroring reuses the same lit pose')
  }
  assert.deepEqual(frame(Math.PI,-.05).spots,[]);
  if(kind==='piston')assert.deepEqual([frame(0,-.05).pose,frame(0,0).pose],[7,8])
 }
});
