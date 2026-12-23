// Play roughly one 50 ms update behind the arena, with 10 ms for arrival
// jitter. Keep only motion samples, never a chain of old combat snapshots.
const delay=.06;
export function createPilotMotion(){
 let tracks=new Map(),offset,lastTime,lastArrival,shown;
 // Prediction moves the local player between packets. Cancel only the
 // jump introduced by replacing that player, then let the view catch up.
 const settle=.12;
 let pilot,dx=0,dy=0,dz=0,until=0;
 // Match the server's input acknowledgment to the local time of the
 // command. Reconstruct only ordinary walking, never button actions.
 const pending=[];
 let confirmed;
 function sent(sequence,input,now=performance.now()/1000){
  const [forward,strafe,flags,yaw]=input;
  pending.push({sequence,at:now,forward,strafe,sprint:flags&1,yaw});
  if(pending.length>16)pending.shift()
 }
 function replay(ack,time,player,step,actors,now=performance.now()/1000){
  if(!Number.isSafeInteger(ack)||ack<0)return;
  while(pending.length&&pending[0].sequence<=ack){
   confirmed=pending.shift();
   // The first snapshot already applied this command for one tick.
   confirmed.through=time-Math.min(.05,Math.max(0,time-lastTime))
  }
  if(confirmed&&confirmed.sequence!==ack)return;
  let at=confirmed?confirmed.at+time-confirmed.through:now;
  if(pending.length)at=Math.min(at,pending[0].at);
  if(!(at<now)||now-at>.85)return;
  // Bound the work without dropping a whole walk on a jitter spike.
  at=Math.max(at,now-.35);
  const pose={...player};
  let command=confirmed;
  for(let i=0;i<=pending.length;i++){
   const end=pending[i]?.at??now;
   while(command&&end-at>1e-8){
    const dt=Math.min(end-at,1/90);
    if(!step(pose,dt,command,actors))return;
    at+=dt
   }
   at=Math.max(at,end);command=pending[i]
  }
  player.x=pose.x;player.y=pose.y;player.vx=pose.vx;player.vy=pose.vy
 }
 function resetCamera(){pilot=null;until=0;pending.length=0;confirmed=null}
 function correct(p,reset,now){
  const old=pilot;
  pilot=p;
  const end=until;
  until=0;
  if(reset||!p||!old||old===p||p.slot!==old.slot||p.peer!==old.peer||
     p.dead||old.dead||p.deaths!==old.deaths||p.finish||old.finish||
     p.pound||old.pound||p.lift!==old.lift)return;
  const x=old.x-p.x,y=old.y-p.y,z=old.z-p.z;
  if(Math.hypot(x,y)>=1.1||Math.abs(z)>.5)return;
  // An update that agrees with prediction must not restart the timer.
  if(!x&&!y&&(!p.air||!old.air||!z)){
   if(!p.air||!old.air)dz=0;
   until=end;
   return
  }
  const left=Math.max(0,(end-now)/settle);
  // Packets can arrive together. Carry the unspent correction forward
  // once and bound the total, even if the connection keeps stalling.
  dx=x+dx*left;dy=y+dy*left;
  dz=p.air&&old.air?z+dz*left:0;
  const length=Math.hypot(dx,dy,dz);
  if(length<.0001)return;
  if(length>.45){
   const scale=.45/length;
   dx*=scale;dy*=scale;dz*=scale
  }
  until=now+settle
 }
 function camera(p,clear,now=performance.now()/1000){
  if(p!==pilot||now>=until)return p;
  const left=(until-now)/settle;
  const x=p.x+dx*left,y=p.y+dy*left,z=p.z+(p.air?dz*left:0);
  if(p.dead||p.finish||p.pound||!clear(x,y,z)){
   until=0;
   return p
  }
  return {x,y,z}
 }
 function receive(players,local,time,reset,now=performance.now()/1000){
  if(reset||local?.dead||pilot?.deaths!==local?.deaths)resetCamera();
  correct(local,reset,now);
  const gap=time-lastTime;
  if(reset||lastTime==null||gap<=0||gap>.2||now-lastArrival>.2){
   tracks.clear();
   offset=time-now;
   shown=time-delay
  }else{
   // Follow clock drift gradually. A late packet shouldn't rewind everyone.
   const error=time-now-offset;
   // A burst of queued packets can put the clock well behind after a
   // stall. Catch up immediately rather than replaying the backlog.
   offset+=error>delay?error:Math.max(-.001,Math.min(.001,error*.1))
  }
  lastTime=time;lastArrival=now;
  const next=new Map();
  for(const p of players){
   if(p===local||p.dead)continue;
   let track=tracks.get(p.slot);
   const old=track?.player;
   // Never draw a path through a portal or between occupants of a seat.
   // Allow fast travel, including a dash on top of existing velocity.
   if(!old||old.peer!==p.peer||old.deaths!==p.deaths||old.id!==p.id||p.anim<old.anim||
      Math.hypot(p.x-old.x,p.y-old.y,p.z-old.z)>.5+45*gap){
    track={samples:[],pose:{}}
   }
   const {x,y,z,angle,anim,air,vx,vy}=p;
   track.player=p;
   track.samples.push(p.peer?{time,x,y,z,angle,anim,air,vx,vy}:{time,anim});
   if(track.samples.length>6)track.samples.shift();
   next.set(p.slot,track)
  }
  tracks=next
 }
 function frame(now=performance.now()/1000){
  if(lastTime==null)return;
  // Hold the last known position during a stall instead of walking through walls.
  shown=Math.min(lastTime,Math.max(shown,now+offset-delay));
  for(const {samples,pose,player} of tracks.values()){
   while(samples.length>1&&samples[1].time<=shown)samples.shift();
   const [a,b]=samples;
   if(!b||shown<=a.time){
    Object.assign(pose,a);
    continue
   }
   const t=(shown-a.time)/(b.time-a.time);
   // Fast charges can cross multiple half steps in a single packet.
   // Monsters keep their live attack bearing and target position.
   pose.anim=a.anim+(b.anim-a.anim)*t;
   if(!player.peer)continue;
   pose.x=a.x+(b.x-a.x)*t;
   pose.y=a.y+(b.y-a.y)*t;
   pose.z=a.z+(b.z-a.z)*t;
   const turn=b.angle-a.angle;
   pose.angle=a.angle+Math.atan2(Math.sin(turn),Math.cos(turn))*t;
   pose.vx=a.vx+(b.vx-a.vx)*t;
   pose.vy=a.vy+(b.vy-a.vy)*t;
   pose.air=t<.5?a.air:b.air
  }
 }
 function pose(p){
  if(!p.peer)return p;
  const track=tracks.get(p.slot);
  return track?.player===p?track.pose:p
 }
 function phase(p){
  const track=tracks.get(p.slot);
  return track?.player===p?track.pose.anim??p.anim:p.anim
 }
 return {receive,frame,pose,phase,camera,resetCamera,sent,replay}
}
