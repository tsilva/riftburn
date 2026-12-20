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
export function drawCable(g,w,h,point,c,glow,glove){
 if(!c)return;
 const s=h/310,age=c.age,cast=Math.min(1,age/c.cast),pull=Math.max(0,age-c.cast);
 const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
 const wind=ease(age/.105),brace=ease(pull/.145),drop=ease((pull/c.reel-.76)/.28);
 const x=w*.29+s*(-39+63*wind-34*brace-13*drop);
 const y=h+s*(15-95*wind+23*brace+116*drop);
 const ink='#100e19',hot='#ffbb4a';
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
  const wave=(26-12*fly)*bend;
  const path=(color,width,offset)=>{
   g.beginPath();g.moveTo(0,offset);
   g.bezierCurveTo(end*.3,offset+wave,end*.68,offset-12*bend,end,offset);
   g.lineWidth=width*s;g.strokeStyle=color;g.stroke()
  };
  g.lineCap='round';
  path(ink,7,0);path('#4b4451',5.2,0);path('#9dabb4',3.3,-.4*s);
  // Opposing twists ride the same cubic as the cord. Keep the braids
  // fixed to the hook so they feed into the fist as the line shortens.
  const strand=(color,width,offset)=>{
   g.beginPath();
   for(let i=3*s;i<end-2*s;i+=6*s){
    const t=1-i/end,r=1-t;
    const px=end*t*(.9*r*r+2.04*r*t+t*t);
    const py=3*t*r*(r*wave-12*bend*t)+offset*s;
    g.moveTo(px-1.6*s,py-1.8*s);g.lineTo(px+1.6*s,py);
    g.lineTo(px-.9*s,py+1.8*s)
   }
   g.lineWidth=width*s;g.strokeStyle=color;g.stroke()
  };
  strand('#232332',2.2,.35);strand('#eef4e9',1.15,-.6);
  if(length===end){
   g.translate(end,0);
   const size=s*(1.15-.39*fly+.28*ease(pull/c.reel));
   g.scale(size,size);
   // Forged, hooked flukes around a steel spike with a brass ferrule.
   for(const side of [-1,1]){
    g.save();g.scale(1,side);
    g.beginPath();g.moveTo(-1,0);g.lineTo(-7,10);g.lineTo(-15,10);
    g.lineTo(-19,5);g.lineTo(-11,7);g.lineTo(-7,0);g.closePath();
    g.strokeStyle=ink;g.lineWidth=3;g.stroke();g.fillStyle='#8495a6';g.fill();
    g.fillStyle='#fff4c9';g.fillRect(-14,8,6,1.4);g.restore()
   }
   g.fillStyle=ink;g.fillRect(-23,-4,20,8);
   g.fillStyle='#cbd7df';g.fillRect(-17,-2,16,4);
   g.fillStyle='#fff8e4';g.fillRect(-17,-2,16,1);
   g.fillStyle='#9e471e';g.fillRect(-21,-4,7,8);
   g.fillStyle=hot;g.fillRect(-20,-3,5,4);
   g.fillStyle='#fff2af';g.fillRect(-20,-3,5,1)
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
 // Position the cable between the fingers. Keep the cuff below the HUD
 // even on the widest reach, using the same atlas scale as the weapons.
 if(glove){
  const open=cast<.78,width=s*(146-12*wind+10*brace);
  const height=width*glove.height/glove.width;
  g.translate(x,y);g.rotate(-.08+.13*brace);
  g.drawImage(glove,-width*(open ? .68 : .75),-height*(open ? .31 : .24),width,height)
 }
 g.restore()
}
