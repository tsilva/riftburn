// Eight light samples per tile, aligned with the half-tile geometry. RGB
// multipliers use ten bits each (128 = neutral), leaving room for flashes.
export const lightScale=8;
function packLight(r,g,b){
 return (r|0)|((g|0)<<10)|((b|0)<<20)
}
const palettes=[
 // Skylight, shade, fire / ice, spill from windows.
 [[136,122,123],[63,43,65],[102,39,9],[85,29,8]],
 [[105,128,152],[38,61,97],[11,68,106],[9,43,81]],
 [[132,135,145],[49,53,79],[108,42,10],[89,39,10]],
 [[149,139,145],[80,96,124],[93,56,15],[70,48,23]],
 [[152,147,153],[98,83,99],[20,10,6],[82,40,16]],
 [[141,144,167],[98,105,139],[45,31,9],[103,57,13]]
];

export function bakeLights(id,heights,sources){
 const side=Math.sqrt(heights.length),size=side*4;
 const [sun,shade,fire,window]=palettes[id];
 const floor=new Uint32Array(size*size),walls=new Uint32Array(size*size);
 const horizon=new Float32Array(size*size);
 const red=new Float32Array(size*size),green=new Float32Array(size*size),blue=new Float32Array(size*size);
 for(const {x,y,color,radius,strength} of sources){
  const rgb=color==='fire'?fire:color==='window'?window:color;
  const cx=x*lightScale-.5,cy=y*lightScale-.5,r=radius*lightScale;
  for(let j=Math.max(0,Math.ceil(cy-r));j<=Math.min(size-1,cy+r);j++){
   for(let i=Math.max(0,Math.ceil(cx-r));i<=Math.min(size-1,cx+r);i++){
    const d=((i-cx)**2+(j-cy)**2)/(r*r);
    if(d>=1)continue;
    const k=j*size+i,v=Math.round((1-d)**3*strength*12)/12;
    red[k]+=v*rgb[0];green[k]+=v*rgb[1];blue[k]+=v*rgb[2]
   }
  }
 }
 // Sweep diagonally from the northwest. Carry only the highest shadow
 // edge to the next sample. Walls can emerge above that edge.
 const drop=[.84,1.14,.94,1.1,1.08,1.18][id]/lightScale;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y>>2)*side+(x>>2),k=y*size+x,z=heights[i];
  const up=y-(x&1);
  const ceiling=x&&up>=0?horizon[up*size+x-1]-drop:-1;
  horizon[k]=Math.max(ceiling,z);
  const lit=ceiling>z?shade:sun;
  // Short contact bands at raised neighbors, strongest inside corners.
  const west=x&3,east=3-west,north=y&3,south=3-north;
  const contact=(x>=4&&heights[i-1]>z?east:0)+(x<size-4&&heights[i+1]>z?west:0)
    +(y>=4&&heights[i-side]>z?south:0)+(y<size-4&&heights[i+side]>z?north:0);
  const ao=1-contact*.127;
  const r=Math.min(210,red[k]),g=Math.min(180,green[k]),b=Math.min(190,blue[k]);
  floor[k]=packLight((lit[0]+r)*ao,(lit[1]+g)*ao,(lit[2]+b)*ao);
  walls[k]=packLight(sun[0]+r,sun[1]+g,sun[2]+b)
 }
 return {floor,walls,horizon,heights}
}

// One reusable scratch field for the current view, independent of how many
// maps are cached. Keep the strongest light at each sample to avoid clipping.
export function weaponLights(size){
 const field=new Uint32Array(size*size),intensity=new Uint8Array(size*size);
 const lights=Array.from({length:6},()=>({}));
 let count=0,dirty=false;
 function add(x,y,z,color,power,distance){
  if(power<=0||distance>12)return;
  const score=power/(1+distance);
  let i=count;
  while(i&&score>lights[i-1].score)i--;
  if(i>=lights.length)return;
  const light=lights[Math.min(count,lights.length-1)];
  for(let j=Math.min(count,lights.length-1);j>i;j--)lights[j]=lights[j-1];
  lights[i]=light;
  light.x=x;light.y=y;light.z=z;light.color=color;light.power=power;light.score=score;
  count=Math.min(count+1,lights.length)
 }
 function paint(heights,visible){
  if(dirty){field.fill(0);intensity.fill(0)}
  // An occluded flash or a projectile high above the floor may contribute
  // no samples. Keep stationary scenery reusable in that case.
  let painted=false;
  for(let n=0;n<count;n++){
   const light=lights[n];
   if(!visible(light))continue;
   const {x,y,z,color,power}=light;
   const cx=x*lightScale-.5,cy=y*lightScale-.5,r=lightScale*2.35;
   for(let j=Math.max(0,Math.ceil(cy-r));j<=Math.min(size-1,cy+r);j++){
    for(let i=Math.max(0,Math.ceil(cx-r));i<=Math.min(size-1,cx+r);i++){
     const k=j*size+i;
     const dz=(heights[(j>>2)*(size>>2)+(i>>2)]-z)*lightScale;
     const d=((i-cx)**2+(j-cy)**2+dz*dz)/(r*r);
     if(d>=1)continue;
     const v=power*(1-d)**2;
     if(v<=intensity[k])continue;
     painted=true;
     intensity[k]=v;
     field[k]=packLight(v*color[0],v*color[1],v*color[2])
    }
   }
  }
  dirty=painted;
  count=0;
  return field
 }
 return {add,paint,get active(){return dirty}}
}
