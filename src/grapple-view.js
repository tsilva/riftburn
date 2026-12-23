// The fist throws forward, then braces under tension. Only the hand moves
// during the pull. The other end stays on the projected world contact.
export function drawCable(g,w,h,point,c,glow,glove,hook){
 if(!c)return;
 const s=h/310,age=c.age,cast=Math.min(1,age/c.cast),pull=Math.max(0,age-c.cast);
 const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
 // The fist has held poses while the tip stays on its world trajectory.
 const hand=Math.floor(age*25)/25,tension=Math.max(0,hand-c.cast);
 const wind=ease(hand/(c.cast*.4)),brace=ease(tension/.145),drop=ease((tension/c.reel-.76)/.28);
 const x=w*.29+s*(-39+63*wind-34*brace-13*drop);
 const y=h+s*(15-70*wind+23*brace+116*drop);
 const ink='#100e19',hot='#ffbb4a';
 g.save();
 if(point){
  const dx=point.X-x,dy=point.Y-y;
  // Fast cast, then a short travelling bend as the slack snaps out.
  // Never run the tip backwards on this path, even as the arm lowers.
  const t=Math.max(0,(cast-.13)/.87),fly=t*(1.72-.72*t);
  const u=x+dx*fly,v=y+dy*fly;
  const length=Math.hypot(u-x,v-y),angle=Math.atan2(v-y,u-x);
  const size=s*(.66-.17*fly+.12*ease(pull/c.reel));
  // Stop the braid inside the socket, leaving the steel point exposed.
  const limit=Math.hypot(w,h)*1.5;
  const end=Math.max(0,Math.min(length-118*size,limit));
  const bend=s*Math.min(1,end/(110*s))*(1-ease(pull/.07));
  g.save();g.translate(x,y);g.rotate(angle);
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
  const strand=(color,width,offset,from=0,to=end)=>{
   g.beginPath();
   for(let i=3*s;i<end-2*s&&i<to;i+=6*s){
    if(i<from)continue;
    const t=1-i/end,r=1-t;
    const px=end*t*(.9*r*r+2.04*r*t+t*t);
    const py=3*t*r*(r*wave-12*bend*t)+offset*s;
    g.moveTo(px-1.6*s,py-1.8*s);g.lineTo(px+1.6*s,py);
    g.lineTo(px-.9*s,py+1.8*s)
   }
   g.lineWidth=width*s;g.strokeStyle=color;g.stroke()
  };
  strand('#232332',2.2,.35);strand('#eef4e9',1.15,-.6);
  // A hot band travels back along the actual braid as the hook bites.
  if(cast===1&&pull<.24){
   const front=(end+36*s)*pull/.24;
   strand('#ff5114',3.4,0,front-36*s,front);
   strand(hot,2.4,0,front-24*s,front);
   strand('#fffbd4',1.4,-.45,front-12*s,front)
  }
  if(length<=limit){
   g.translate(length,0);
   // Both poses share the spike tip at (126,44). Open the blades on
   // contact and keep the skull upright on casts to either side.
   g.scale(size,dx<0?-size:size);
   if(cast<1&&end>0){
    const flare=Math.min(1,end/(52*size));
    glow(-120,0,37*flare,'#ff6216bf');
    for(const side of [-1,1]){
     const jet=flare*(41+(Math.floor(age*40)+side+1)%3*12);
     g.fillStyle='#ff4b12';g.fillRect(-118-jet,side*6-2,jet,4);
     g.fillRect(-118-jet*.6,side*6-4,jet*.6,8);
     g.fillStyle=hot;g.fillRect(-118-jet*.72,side*6-2,jet*.72,4);
     g.fillStyle='#fff9b5';g.fillRect(-118-jet*.43,side*6-1,jet*.43,2);
     g.fillRect(-130-jet,side*12,8,3)
    }
   }
   g.imageSmoothingEnabled=true;
   g.drawImage(hook,0,cast<1?0:88,128,88,-126,-44,128,88)
  }
  g.restore();
  if(cast===1&&pull<.12&&u>=0&&v>=0&&u<=w&&v<=h){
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
  const open=cast<.78,width=s*(open?146:140);
  const height=width*glove.height/glove.width;
  g.translate(x,y);
  g.drawImage(glove,-width*(open ? .68 : .75),-height*(open ? .31 : .24),width,height)
 }
 g.restore()
}
