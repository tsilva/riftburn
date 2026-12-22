// Local view state only. The arena replaces player objects on each snapshot,
// so follow flight transitions and the spent dash flag, not object identity.
export function createAirMotion(){
 let state;
 return (player,motion)=>{
  if(!motion||player.dead){
   state=null;
   return null
  }
  const {now,round,dashDuration}=motion;
  const {air,vz,airJumped,dash,angle}=player;
  if(state&&(state.round!==round||state.deaths!==player.deaths||now<state.start))state=null;
  if(air){
   if(!state||state.landed!=null){
    state={start:now,round,deaths:player.deaths,launch:Math.min(1,Math.max(0,vz/16)),
     impact:0,lateral:0,forward:0}
   }
   if(airJumped&&state.second==null)state.second=now;
   // A refund clears the spent dash. Its follow-through can finish while
   // another dash becomes available. Remember the direction at launch.
   if(!dash)state.spent=false;
   else if(dash.t>0&&!state.spent){
    state.spent=true;
    state.dashAt=now-Math.max(0,dashDuration-dash.t);
    const c=Math.cos(angle),s=Math.sin(angle);
    state.lateral=dash.y*c-dash.x*s;
    state.forward=dash.x*c+dash.y*s
   }
   state.vz=vz
  }else if(state&&state.landed==null){
   state.landed=now;
   state.impact=Math.min(1.25,Math.max(0,(-state.vz-3)/13))
  }
  if(!state)return null;
  const landed=state.landed==null?-1:now-state.landed;
  if(landed>=.46){state=null;return null}
  return {elapsed:now-state.start,second:state.second==null?-1:now-state.second,
   dash:state.dashAt==null?-1:now-state.dashAt,landed,launch:state.launch,
   lateral:state.lateral,forward:state.forward,impact:state.impact,vz:state.vz}
 }
}

function airEase(t){
 return t<=0?0:t>=1?1:t*t*(3-2*t)
}
// Damped response normalized to unit displacement at its first peak.
function airImpulse(t,frequency,decay){
 if(t<=0||t>.7)return 0;
 const peak=Math.atan2(frequency,decay);
 return Math.exp(-decay*(t-peak/frequency))*Math.sin(frequency*t)/Math.sin(peak)
}

export function airPose(flight,weight,dual,blade,side){
 const {elapsed,second,dash,landed,lateral,forward,impact,vz,launch}=flight;
 const delay=dual&&side<0?.02:0;
 const kick=(launch*airImpulse(elapsed-delay,20-3*weight,12)+
  .97*airImpulse(second-delay,21-3*weight,12))*(.82+.24*weight);
 const hit=airImpulse(landed-delay,21-4*weight,11+weight)*impact*(.78+.27*weight);
 const floating=airEase(elapsed/.25)*(1-airEase((landed+.04)/.21));
 const fall=airEase((4-vz)/16)*(1-airEase((landed+.02)/.13));
 const rise=airEase(second/.18);
 const sweep=airEase((dash-delay)/.105)*(1-airEase((dash-.128-delay)/.145));
 const bank=sweep-.33*airImpulse(dash-.146-delay,24-3*weight,13);
 const sideways=lateral*bank;
 const rest=1-airEase((landed-.30)/.16);
 let dx=side*((blade?12:19)*floating+kick*7+hit*7+6*rise*floating);
 dx+=-sideways*(dual?43:58)+side*(dual?22:14)*forward*bank;
 let dy=kick*30+hit*39+floating*(1-6*fall)+sweep*(11+11*Math.max(0,forward));
 let roll=side*(floating*(blade?.113:.156)+kick*.10-hit*.135+rise*floating*.06);
 roll+=-sideways*.295+side*.15*forward*bank;
 if(dual){
  dy+=side*(kick*6+5*floating+sideways*15+hit*5);
  dx+=side*8*fall
 }
 const depth=kick*.035-hit*.074-.04*floating+.088*forward*bank+side*.036*sideways;
 const reach=airEase((elapsed-.04)/.235)*(1-airEase((landed-.005)/.32));
 return {dx:dx*rest,dy:dy*rest,roll:roll*rest,depth:depth*rest,hit,kick,reach,sideways,sweep}
}

// Draw in viewport space, independent of weapon tilt, recoil and hand scale.
export function airEffects(g,flight,w,h,theme){
 const {dash,landed,lateral,forward,impact}=flight;
 const dashActive=dash>=0&&dash<.26;
 const dust=landed>0&&landed<.32&&impact>0;
 if(!dashActive&&!dust)return;
 const ink=['#ff983a','#68eaff','#ffaf50','#ffda67','#f99185','#73e6ff'][theme];
 const x=w/2,y=h*.51,scale=h/248;
 g.save();
 if(dashActive){
  const f=dash/.26;
  for(let i=0;i<48;i++){
   const a=2.399*i,t=(f*.96+i*.618)%1;
   let px,py,dx,dy;
   if(Math.abs(lateral)>.5){
    px=x+Math.sign(lateral)*w*(.68-t*1.35);py=h*(.03+(i*.32)%.94);
    dx=lateral*(47+23*Math.sin(i))*scale;dy=(py-y)*.025
   }else{
    const r=(forward>0?t:1-t)*.68+.46;
    px=x+Math.cos(a)*x*r;py=y+Math.sin(a)*y*r;
    dx=(px-x)*.29*forward;dy=(py-y)*.29*forward
   }
   const edge=Math.min(1,(Math.hypot((px-x)/x,(py-y)/y)-.48)*2.1);
   if(edge<=0)continue;
   g.globalAlpha=Math.sin(f*Math.PI)**.7*edge*.72;
   g.strokeStyle=i%3?ink:'#fff4da';g.lineWidth=i%7?1:2;
   g.beginPath();g.moveTo(px,py);g.lineTo(px+dx,py+dy);g.stroke()
  }
 }
 if(dust){
  const t=landed/.32;
  g.globalAlpha=(1-t)*.64*impact;g.strokeStyle=ink;g.lineWidth=1;
  g.beginPath();
  for(let i=0;i<23;i++){
   const sign=i%2?-1:1;
   const px=x+sign*(38+i*17%90+t*(45+i*2))*scale;
   const py=h-(35+42*Math.abs(Math.sin(i*11)))*4*t*(1-t)*scale;
   g.moveTo(px,py);g.lineTo(px+sign*2,py+2)
  }
  g.stroke()
 }
 g.restore()
}
