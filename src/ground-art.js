// Nearest-neighbor floor engravings. Both renderers sample the same RGBA
// tiles. Alpha controls how much of the lit paving shows through the enamel.
let atlas;
export function groundArt(){
 if(atlas)return atlas;
 const {abs,atan2,cos,sin,hypot,min,max,PI}=Math;
 const tiles={},sheets=[];
 let length=0;
 const wave=x=>abs(x-Math.round(x));
 function tile(name,palette,draw,size=128){
  const pixels=new Uint32Array(size*size);
  tiles[name]={offset:length,size};
  length+=pixels.length;
  sheets.push(pixels);
  // Obsidian cut, shadow, enamel, metal, glint, hot core, jewel.
  const alpha=[241,181,154,215,244,255,242];
  // A fan only uses the forward half of its texture.
  const start=name==='pendulum'||name==='bellows'?size/2:0;
  for(let j=start;j<size;j++)for(let i=0;i<size;i++){
   const x=(i+.5)*2/size-1,y=(j+.5)*2/size-1;
   const r=hypot(x,y),a=atan2(x,y);
   const id=i+j*size;
   const grain=((Math.imul(id^(id>>>5),0x6ab43b19)>>>24)/255-.5);
   const tone=draw(x,y,r,a,grain),color=palette[tone];
   const gain=1+.22*grain+.07*cos(a+2);
   const red=min(255,(color>>16)*gain),green=min(255,(color>>8&255)*gain),blue=min(255,(color&255)*gain);
   pixels[id]=red|(green<<8)|(blue<<16)|(alpha[tone]<<24)
  }
 }
 const brass=[0x140e25,0x23112c,0x474195,0xc96a28,0xffc257,0xfff6bf,0x53f5ff];
 const forge=[0x180f1c,0x3e1924,0x9b2518,0xf5470e,0xff9a22,0xfff8ac,0x9fa7ad];
 const orchard=[0x260d24,0x510c32,0xad123a,0xff2446,0xffae7a,0xfff4ca,0xd5ff44];
 const mint=[0x1e1127,0x10232b,0x0f7973,0xba5d24,0xffbf4b,0xfff6be,0x62ffce];
 // A sweep dial with alternating long and short graduations and an
 // escapement. The advancing hand is added at sample time.
 tile('pendulum',brass,(x,y,r,a)=>{
  const t=abs(a)*3/PI,d=min(1-r,(1-t)*r);
  if(d<.016)return 0;
  if(d<.034)return 5;
  if(d<.05)return 3;
  if(r>.79){
   const tick=wave(t*16);
   if(tick<.115&&r>(wave(t*4)<.06?.79:.86))return tick<.07?5:3;
   return r<.815?4:1
  }
  if(r<.29)return r<.19?6:r<.24?0:4;
  const star=abs(r-.6)+wave(t*4)*.64;
  if(star<.155)return star<.073?6:star<.113?0:4;
  if(abs(r-.6)<.014||abs(r-.36)<.012)return 3;
  return wave(t*4)<.045?4:wave(t*8)<.06?1:2
 },384);
 tile('bellows',forge,(x,y,r,a,g)=>{
  const t=abs(a)/Math.acos(.86),edge=min((1-t)*r*.54,1-r);
  if(edge<.013)return 0;
  if(edge<.029)return 5;
  if(edge<.047)return 3;
  const rib=wave(t*4.5),vent=wave((r-.4)*6);
  if(rib>.42)return rib>.46?0:6;
  if(r>.87)return r<.9?0:rib<.08?5:2;
  const flame=r+.1*abs(sin(t*21+r*6))+.04*g+.28*rib;
  if(flame<.58)return flame<.45?5:4;
  if(vent<.105)return 0;
  if(vent<.19)return 3;
  return rib<(.94-r)*.49?4:rib<.25?3:2
 },384);
 // Six meters compressed along y. The eclipse and the star knots
 // interrupt two continuous gold rails.
 tile('the-astronomer',brass,(x,y)=>{
  const u=abs(x),v=abs(y)*12,d=min(1-u,12-v);
  if(d<.09)return 0;
  if(d<.2)return 5;
  if(d<.32)return 3;
  const sun=hypot(x,v);
  if(sun<.64)return sun<.34?0:sun<.48?5:4;
  const star=u+wave(v/2.8)*1.8;
  if(star<.49)return star<.25?5:6;
  return u<.1?6:u<.27?1:2
 });
 // Each rupture is spaced .9 m apart. Continue the same fractured
 // seam across overlaps, even as the leading spikes leave the floor.
 tile('whiteout',[0x151637,0x2d206d,0x365ce3,0x818bff,0x49eaff,0xf3ffff,0xf16fff],(x,y,r,a,g)=>{
  const t=y*.65/.9,v=wave(t),spine=wave(3*t)*.46-wave(5*t)*.28;
  const edge=abs(x)+.07*g,crack=abs(x-spine+.05*g);
  if(crack<.065)return 5;
  if(crack<.18)return 4;
  const branch=abs(wave(t+.32*abs(x))-.24);
  if(branch<.036&&edge<.86)return edge<.53?5:4;
  if(edge>.85-.38*v)return edge>.94-.38*v?1:4;
  return branch<.087?3:crack<.4?2:1
 });
 // Nested rims frame each seal. Cut the inner rim on the hollow ring, too.
 function seal(name,palette,count,draw,inner=0){
  tile(name,palette,(x,y,r,a,g)=>{
   const edge=inner?min(1-r,r-inner):1-r,t=wave(a*count/(2*PI));
   if(edge<.032)return 0;
   if(edge<.061)return 5;
   if(edge<.096)return 3;
   if(edge<.17){
    if(t*2+abs(edge-.131)*12<.47)return t<.09?5:4;
    return edge>.145?4:1
   }
   return draw(x,y,r,a,t,g)
  },inner?192:128)
 }
 seal('vesper',orchard,12,(x,y,r,a,t)=>{
  const eye=hypot((r-.72)*8,t*2.7);
  if(eye<.24)return 0;
  if(eye<.56)return 6;
  if(eye<.76)return 1;
  return eye<.92?4:t>.42?5:3
 },1/2.2);
 seal('the-widow',orchard,8,(x,y,r,a,t)=>{
  const bud=hypot(1.7*x,y);
  if(bud<.27)return bud<.1?6:bud<.19?1:5;
  const petal=r+.47*wave(a*4/PI+.5*r);
  if(petal>.8)return t<.08?6:1;
  if(petal>.735)return 4;
  if(petal>.63)return 3;
  return wave(a*4/PI-.5*r)<.09?4:petal<.43?3:2
 });
 // Mint dies share milled edges. Tally carries a balance and the
 // Mintmaster carries the three-pointed crown.
 seal('tally',mint,28,(x,y,r,a,t)=>{
  const u=abs(x),pan=hypot(u-.4,y-.12);
  if(y>.1&&pan<.25)return pan>.19?5:4;
  if(abs(abs(u-.4)-.62*(y+.24))<.035&&y<.12&&y>-.24)return 4;
  if(u+abs(y+.43)<.18||u<.07&&abs(y)<.49||u<.55&&abs(y+.24)<.052||u<.32&&abs(y-.46)<.06)return 5;
  return r>.68&&t<.14?4:r>.61?1:2
 });
 seal('mintmaster',mint,32,(x,y,r,a,t)=>{
  const u=abs(x),v=y+.57-min(2*u,1.04-1.62*u);
  if(u<.52-.26*y&&v>0&&y<.39){
   if(y>.28||v<.07)return 5;
   if(abs(y-.19)<.043)return 0;
   return abs(y-.04)+wave(x*3.1)*.43<.105?6:4
  }
  return r>.68&&t<.16?4:r>.57?1:2
 });
 seal('high-judge',[0x210f20,0x5c1524,0xb33116,0xff7d19,0xffc629,0xfffee1,0xffff92],16,(x,y,r,a,t)=>{
  const arm=min(abs(x),abs(y));
  if(arm<.075||arm+r*.52<.31)return 5;
  if(abs(r-.42)<.04)return 4;
  return r<.39?1:r<.55+.24*cos(a*12)?4:t<.13?3:2
 });
 seal('foreman',forge,12,(x,y,r,a,t)=>{
  const arm=min(abs(x),abs(y));
  if(arm<.055)return r<.14||r>.4?5:0;
  if(arm<.12&&r>.44)return 2;
  if(r<.28)return r<.155?3:r<.21?4:0;
  if(r<.49)return r>.43?5:2;
  if(t<.29&&r<.69)return r>.62?6:1;
  return r>.74?0:3
 });
 seal('thurible',forge,9,(x,y,r,a,t,g)=>{
  const curl=wave(3*a/PI+1.24*r+.16*sin(r*7)+.055*g);
  if(r<.22)return r<.135?5:4;
  if(curl<.09)return r<.47?5:4;
  if(curl<.2)return 3;
  return curl<.32?2:1
 });
 // Thirteen opening frames. Broken slag floats on counter-rotating
 // streams of molten rock around a dark, receding throat.
 for(let i=0;i<=12;i++)tile('rift'+i,forge,(x,y,r,a,g)=>{
  const flow=a+i*.19+r*3.4,lip=r+.027*sin(a*7-i*.5)+.035*g;
  if(lip>.97)return 0;
  if(lip>.9&&wave(a*6/PI)<.34)return lip>.94?1:2;
  if(lip>.8)return lip<.84?5:4;
  const swirl=wave(flow*2/PI+.12*sin(7*a+i*.6)+.06*g);
  if(swirl<.27*r)return r>.62?5:r>.49?4:3;
  if(swirl<.4*r)return 3;
  return r>.64?2:r>.38?1:0
 },96);
 const pixels=new Uint32Array(length);
 let offset=0;
 for(const sheet of sheets){pixels.set(sheet,offset);offset+=sheet.length}
 return atlas={pixels,tiles}
}
