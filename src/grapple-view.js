// Mark the actual destination, keeping the center clear for shooting.
export function drawHookMarker(g,w,h,point,fixed){
 if(!point)return;
 const x=Math.round(point.X),y=Math.round(point.Y)-(fixed?3:12);
 if(x<10||x>w-10||y<13||y>h-10||
    (Math.abs(x-w/2)<25&&y>h*.51-18&&y<h*.51+42))return;
 g.save();g.translate(x,y);
 for(const [color,width] of [['#091321',6],['#7efaff',3]]){
  g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';
  g.beginPath();g.moveTo(-7,-6);g.lineTo(0,0);g.lineTo(7,-6);g.stroke()
 }
 g.restore()
}

// The fist throws forward, then braces under tension. Only the hand moves
// during the pull. The other end stays on the projected world contact.
export function drawCable(g,w,h,point,c,glow,palette){
 if(!c)return;
 const s=h/310,age=c.age,cast=Math.min(1,age/c.cast),pull=Math.max(0,age-c.cast);
 const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
 const wind=ease(age/.105),brace=ease(pull/.145),drop=ease((pull/c.reel-.76)/.28);
 const x=w*.29+s*(-39+63*wind-34*brace-13*drop);
 const y=h+s*(15-104*wind+29*brace+116*drop);
 const ink='#120f19',metal='#b9c9d0',hot='#ffc464';
 g.save();
 if(point){
  const dx=point.X-x,dy=point.Y-y;
  // Fast cast, then a short travelling bend as the slack snaps out.
  // Never run the tip backwards on this path, even as the arm lowers.
  const t=Math.max(0,(cast-.13)/.87),fly=t*(1.72-.72*t);
  const u=x+dx*fly,v=y+dy*fly;
  const length=Math.hypot(u-x,v-y),angle=Math.atan2(v-y,u-x);
  const bend=s*Math.min(1,length/(110*s))*(1-ease(pull/.07));
  g.save();g.translate(x,y);g.rotate(angle);
  const end=Math.min(length,Math.hypot(w,h)*1.5);
  const path=(color,width,offset)=>{
   g.beginPath();g.moveTo(0,offset);
   g.bezierCurveTo(end*.3,offset+bend*(26-12*fly),end*.68,offset-12*bend,end,offset);
   g.lineWidth=width*s;g.strokeStyle=color;g.stroke()
  };
  g.lineCap='round';
  path(ink,4.2,0);path('#91603b',2.45,0);path('#ffdc94',.95,-.66*s);
  if(length===end){
   g.translate(end,0);
   const size=s*(1-.55*fly+.38*ease(pull/c.reel));
   g.scale(size,size);
   // A narrow harpoon with swept barbs and a bright collar.
   g.beginPath();g.moveTo(2,0);g.lineTo(-8,-6);g.lineTo(-6,-2);
   g.lineTo(-14,-2);g.lineTo(-14,2);g.lineTo(-6,2);g.lineTo(-8,6);g.closePath();
   g.strokeStyle=ink;g.lineWidth=3;g.stroke();g.fillStyle=metal;g.fill();
   g.fillStyle=hot;g.fillRect(-13,-3,4,6)
  }
  g.restore();
  if(pull>0&&pull<.12&&u>=0&&v>=0&&u<=w&&v<=h){
   const f=pull/.12;
   glow(u,v,s*(1-f)*23,'#ffb539b0');
   g.save();g.translate(u,v);g.scale(s,s);g.fillStyle='#ffedaf';
   for(let i=0;i<7;i++){
    g.rotate(2.69);g.fillRect(3+(11+i)*f,-1,7*(1-f),1.5)
   }
   g.restore()
  }
 }
 // The wrist stays below the fist even when the camera turns past the hook.
 g.translate(x,y);g.scale(s,s);g.rotate(.66-.18*brace);
 const shape=(color,...coords)=>{
  g.fillStyle=color;g.beginPath();g.moveTo(coords[0],coords[1]);
  for(let i=2;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
  g.closePath();g.fill()
 };
 shape(ink,-20,22,15,20,37,190,-51,190);
 shape(palette[0],-17,30,11,30,24,190,-44,190);
 shape('#28303e',-4,38,12,35,32,190,-5,190);
 shape(palette[1],-17,39,-10,39,-16,93,-27,107);
 shape(ink,-21,18,17,18,20,37,7,44,-22,38);
 shape('#525968',-19,22,13,22,17,34,6,40,-20,35);
 shape('#1c1c26',-11,23,11,23,13,32,5,37,-12,34);
 g.fillStyle=hot;g.fillRect(-9,27,17,3);
 shape(ink,-21,1,-10,-9,4,-10,12,-4,19,7,14,23,3,28,-16,23,-22,15);
 shape('#413944',-19,4,-10,-6,9,-2,14,12,8,21,-4,24,-16,20);
 for(let i=0;i<4;i++){
  const a=-18+i*7,b=-6+Math.abs(i-1.6)*2;
  g.fillStyle=ink;g.fillRect(a-1,b-2,9,15);
  g.fillStyle='#65555a';g.fillRect(a,b,6,10);
  g.fillStyle=metal;g.fillRect(a,b,5,2);
  g.fillStyle='#342937';g.fillRect(a,b+6,6,3)
 }
 shape(ink,17,4,11,-4,3,-2,-7,11,0,17,14,13);
 shape('#82695a',16,5,10,-1,4,1,-3,10,1,14,13,10);
 shape('#c9a67d',11,0,4,1,-3,10,5,6);
 g.restore()
}
