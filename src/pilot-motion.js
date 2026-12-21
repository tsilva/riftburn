// Play roughly one 50 ms update behind the arena, with 10 ms for arrival
// jitter. Keep only motion samples, never a chain of old combat snapshots.
const delay=.06;
export function createPilotMotion(){
 let tracks=new Map(),offset,lastTime,lastArrival,shown;
 function receive(players,local,time,reset,now=performance.now()/1000){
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
 return {receive,frame,pose,phase}
}
