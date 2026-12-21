// Bake at native sprite resolution. Every highlight and chip is fixed to a
// texel, so zooming in cannot smooth the edge or change the grain.
export function attackArt(surface){
 const {abs,atan2,cos,floor,hypot,max,min,sin}=Math;
 const ice=['#110f36','#23175e','#3b238f','#4140c1','#266ce3','#249eff','#4fe6ff','#a2faff','#f4ffff'];
 const heat=['#731327','#a62118','#db3313','#ff5910','#ff8e14','#ffb622','#ffdf5b','#fff49d','#fffdeb'];
 const metal=['#140d18','#2e1920','#532926','#87412a','#ab6032','#de944d','#faca80','#fff4ba'];
 const shade=(colors,i)=>colors[max(0,min(colors.length-1,floor(i)))];
 function sprite(w,h,pixel){
  const g=surface(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const grain=((x*43+y*71+x*y*13)%31)/31-.5;
   const color=pixel(x-(w-1)/2,y-(h-1)/2,grain);
   if(color){g.fillStyle=color;g.fillRect(x,y,1,1)}
  }
  return g.canvas
 }

 // A long split face, a reflected ridge and short fractures on the dark
 // side. Tilt the outer spires away from the center of each rupture.
 function shard(lean){
  return sprite(36,64,(x,y,grain)=>{
   const t=(y+30)/60;
   if(t<0||t>1)return;
   const u=x-lean*(1-t)+sin(11*t)*.65;
   const w=min(17*t,56*(1-t))+sin(19*t)*.6;
   const edge=w-abs(u);
   if(edge<0)return;
   const ridge=u+w*(.23+.19*sin(6*t)),cut=y+u*.88;
   if(edge<1)return ice[u<0?7:5];
   if(abs(ridge)<.8||abs(cut-13)<.65)return ice[8];
   const vein=sin(cut*.47+sin(u*.9)*.6);
   const facet=ridge<0?6-edge*.38:cut>13?4:1+3*ridge/w;
   const shine=vein>.88?2:0;
   return shade(ice,facet+shine+1.6*grain+1.6*cos(9*t+u*.17))
  })
 }
 // Manta's wing blades share a sharpened cyan edge over violet facets.
 const crescent=[1,-1].map(side=>sprite(48,64,(x,y,grain)=>{
  const t=abs(y)/31;
  if(t>1)return;
  const edge=21-41*t*t-side*x;
  const width=23*(1-t*t)-4*abs(sin(t*11));
  if(edge<0||edge>width)return;
  if(edge<1.6)return ice[8];
  if(edge<3.6)return ice[6];
  if(width-edge<1.3)return ice[2];
  const facet=abs(y)-edge*.7;
  if(abs(facet)<.8||abs(facet-12)<.6)return ice[7];
  return shade(ice,3+1.4*grain+2*cos(facet*.25)+1.4*sin(edge*.58)-edge*.04)
 }));

 // The Judge fires a white-hot sun with long cardinal rays and a broken
 // gold corona. The rocket flash has a much wider, turbulent orange rim.
 const sun=sprite(48,48,(x,y,grain)=>{
  const r=hypot(x,y),a=atan2(y,x);
  const rays=max(0,cos(4*a))**14*11+max(0,-cos(4*a))**9*5;
  const rim=12+sin(a*16)*1.3+rays+grain*2-r;
  if(rim<0){
   const haze=floor(7-r*.3);
   return haze>0?'#ff8b00'+(haze*15).toString(16).padStart(2,'0'):null
  }
  if(r<6||min(abs(x),abs(y))<1&&r<19)return heat[8];
  return shade(heat,3+rim*.45+cos(r*1.3+a*2)+grain*3)
 });
 const fireball=sprite(64,64,(x,y,grain)=>{
  const r=hypot(x,y),a=atan2(y,x);
  const billow=sin(a*7+r*.29)*2+sin(a*13-r*.19)*1.5+cos(x*.63+y*.4)*1.8;
  const depth=25-r+billow+grain*3;
  if(depth<0)return depth> -3?'#fb430056':null;
  return shade(heat,depth*.58+grain*2+sin(r*.73+billow))
 });

 // The end-on views carry the side sprite's bronze fins, riveted collar,
 // scorched steel and the cracks in the tip of the warhead.
 function rocketEnd(motor){
  return sprite(64,64,(x,y,grain)=>{
   const r=hypot(x,y),a=atan2(y,x),edge=min(abs(x),abs(y));
   const light=cos(a+2.25),stud=cos(a*8);
   if(r>23){
    if(edge>4-(r-23)*.3||r>30)return;
    return shade(metal,6-edge*2+grain)
   }
   if(r>21.8||r>17&&r<18)return metal[0];
   if(r>=18){
    if(stud>.9&&abs(r-20)<1.4)return r<20?metal[1]:metal[6];
    return shade(metal,4+light*2+grain*2+(r>20?-1:1))
   }
   if(motor){
    if(r>13)return shade(metal,1+stud+grain+light);
    return shade(heat,12-r*.85+stud*.65+grain)
   }
   const crack=cos(a*8+sin(r*1.7)*.4+grain);
   if(r<5||crack>.86&&r<15)return shade(heat,9-r*.37);
   return shade(metal,1+light+crack+grain*2+r*.05)
  })
 }
 return {iceShard:shard(4),spires:[shard(-11),shard(2),shard(10)],crescent,sun,fireball,
  rocketNose:rocketEnd(false),rocketMotor:rocketEnd(true)}
}
