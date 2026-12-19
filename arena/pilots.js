// Inlined inside createMatch with the simulation. The roster owns combat
// state, while visits and preferences survive round resets and respawns.
const pilotStyles=[
  {style:'rusher',    range:2.1,gun:0,retreat:19,jump:.32,strafe:.36},
  {style:'marksman',  range:9.5,gun:3,retreat:48,jump:.06,strafe:.24},
  {style:'duelist',   range:5.5,gun:5,retreat:31,jump:.22,strafe:.86},
  {style:'scavenger', range:4.2,gun:4,retreat:58,jump:.10,strafe:.52},
  {style:'rocketeer', range:7.5,gun:2,retreat:35,jump:.42,strafe:.63},
  {style:'flanker',   range:3.3,gun:5,retreat:27,jump:.26,strafe:.95}
];
const between=(lo,hi)=>lo+rand()*(hi-lo);
const pilotSkills=[
  {level:'rookie', reaction:.41,error:.16,turn:3.6,lead:.53,hesitate:.27,fumble:.58},
  {level:'regular',reaction:.27,error:.10,turn:5.1,lead:.78,hesitate:.13,fumble:.25},
  {level:'veteran',reaction:.16,error:.05,turn:6.5,lead:.96,hesitate:.04,fumble:.07}
];
function pilotProfile(style,skill){
  return {...style,...skill,sector:rand()*TAU,side:choice([-1,1]),
    sprint:between(.4,.96),charge:between(.28,1.2),
    burst:between(.45,1.6),pause:between(.08,.38)}
}
function pilotVisits(){
  const visits=new Map();
  let people=[],serial=0,next=Infinity,exitAfter=0,lastStyle;
  const target=()=>people.length?max(0,5-people.length):0;
  function sync(){
    const roster=people.slice();
    for(const [id,v] of visits)roster.push([id,v.appearance]);
    arena.roster(null,roster)
  }
  function schedule(time){
    next=visits.size>=target()?Infinity:time+(visits.size?between(30000,180000):between(2000,7000))
  }
  function arrive(time){
    const active=[...visits.values()].map(v=>v.profile);
    const style=choice(pilotStyles.filter(s=>s.style!==lastStyle&&!active.some(p=>p.style===s.style)));
    lastStyle=style.style;
    const fresh=pilotSkills.filter(s=>!active.some(p=>p.level===s.level));
    const profile=pilotProfile(style,choice(fresh.length?fresh:pilotSkills));
    const appearance={suit:floor(rand()*avatarCount),color:floor(rand()*8),impSeats:true};
    visits.set('pilot:'+(++serial),{appearance,profile,until:time+between(4,12)*60000})
  }
  return {
    roster(peers,time){
      const joins=peers.filter(([id])=>!people.some(([old])=>old===id)).length;
      people=peers;
      if(joins)for(const v of visits.values()){
        // Shorten remaining time independently. Re-syncs and departures
        // never move the deadline. Keep a grace period even during a burst.
        const remaining=v.until-time;
        let shorter=remaining*between(.56,.82)**joins;
        if(!target())shorter=min(shorter,between(15000,75000));
        v.until=time+min(remaining,max(between(12000,27000),shorter))
      }
      if(!roundId&&people.length===1){
        const count=1+floor(rand()*3);
        for(let i=0;i<count;i++)arrive(time)
      }
      if(!Number.isFinite(next)||visits.size>=target())schedule(time);
      sync()
    },
    update(time,elapsed){
      // Prefer leaving during respawn. Bound the wait for surviving pilots
      // and stagger exits even if many sessions were shortened together.
      let departing;
      if(time>=exitAfter)for(const [id,v] of visits){
        if(time>=v.until&&(time>=v.until+12000||players.some(p=>p.peer===id&&p.dead))){
          departing=id;break
        }
      }
      if(departing){
        visits.delete(departing);exitAfter=time+between(4500,14000);
        sync();schedule(time)
      }else if(time>=next&&visits.size<target()){
        arrive(time);sync();schedule(time)
      }
      if(!visits.size)return;
      for(const p of players){
        const visit=visits.get(p.peer);
        if(visit&&!p.dead)pilotInput(p,visit.profile,clamp(elapsed,0,.12))
      }
    }
  }
}

function pilotTarget(p,b){
  let target,cost=Infinity;
  for(const q of players){
    if(q===p||q.dead||q.immune>0||cloaked(q))continue;
    const d=dist(p,q),angle=abs(wrap(atan2(q.y-p.y,q.x-p.x)-p.angle));
    // Wide peripheral awareness up close or after being hit. Never
    // update a pursuit from the position of an opponent behind cover.
    if(d>2.5&&angle>1.18&&p.hurt<=0&&q.burst<=0)continue;
    // Both kinds of pilots carry guns. Prefer a nearby firefight over a
    // distant swarm, but respond to melee enemies already within reach.
    const score=d+angle*2-(b.target===q?2:0)-(q.hp<30?1:0)-(q.peer?2:d<1.6?3:0);
    if(score<cost&&sight(p,q)){target=q;cost=score}
  }
  return target
}

function pilotLife(p,profile){
  const last=p.brain;
  const losses=last?.round===roundId&&p.deaths>last.deaths&&p.kills<=last.kills?last.losses+1:0;
  // After two lives without a frag, approach from the other side and
  // disengage earlier. A productive life or new map restores usual habits.
  const style=losses<2?profile:{...profile,side:-profile.side,sector:profile.sector+TAU/2,
    retreat:profile.retreat+18,range:profile.range+2};
  const sector={x:N*(.5+.32*cos(style.sector)),y:N*(.5+.32*sin(style.sector))};
  return {style,sector,round:roundId,deaths:p.deaths,kills:p.kills,losses,
    think:0,planAt:0,change:0,path:[],jumps:0,side:style.side,forward:0,
    x:p.x,y:p.y,check:clock+.7,jumpAt:clock+1,gun:p.gun}
}

function pilotRoute(p,b,style){
  const retreat=p.hp<style.retreat;
  let goal,cost=Infinity;
  function consider(d,weight){
    // Break ties between supplies in favor of a familiar part of the map.
    const score=dist(p,d)*weight*(retreat?1:.7+dist(d,b.sector)/N);
    if(score<cost){goal=d;cost=score}
  }
  if(powerDrop?.x!=null)consider(powerDrop,.36);
  for(const d of drops){
    if(d.t>0)continue;
    if(d.k==='h'&&p.hp<82)consider(d,retreat?.15:.85);
    if(d.k==='a'&&p.armor<55)consider(d,.85);
    if(d.k==='w'&&(!(p.owned&(1<<d.gun))||needsAmmo(p,d.gun)))
      consider(d,d.gun===style.gun?.34:p.owned===2?.52:1.15);
    if(d.k==='i'&&needsAmmo(p,d.gun)&&p.ammo[d.gun]<refills[d.gun])consider(d,.68)
  }
  if(!retreat&&b.seenUntil>clock)consider(b.lastSeen,.43);
  if(b.stuck)goal=choice(starts);
  else if(!goal){
    for(const start of starts){
      if(dist(p,start)<3)continue;
      const score=dist(start,b.sector)+rand()*4-(style.style==='marksman'?ground(start.x,start.y)*3:0);
      if(score<cost){goal=start;cost=score}
    }
    goal??=choice(starts)
  }
  b.path=route(landingPoint(p),landingPoint(goal));
  b.path.push({x:goal.x,y:goal.y});
  b.planAt=clock+between(1.3,2.7)
}

function pilotGun(p,b,d){
  const style=b.style;
  // Magazines refill automatically. Decide once per reload whether to
  // wait it out in the open even when a loaded backup is available.
  if(reloading(p)&&!(p.gun===2&&d<3)){
    if(b.reloadUntil!==p.ready[p.gun]||b.reloadGun!==p.gun){
      b.reloadUntil=p.ready[p.gun];b.reloadGun=p.gun;b.wait=rand()<style.fumble
    }
    if(b.wait)return p.gun
  }
  let best=fang,score=-Infinity;
  for(const k of ranks){
    if(!available(p,k)||k===2&&d<3)continue;
    const value=(k===style.gun?2:0)+(k===p.gun?.55:0)+(k===1?0:1)
      -(d>weaponRange[k]?5:0)-(p.mag[k]===0?4:0);
    if(value>score){best=k;score=value}
  }
  return best
}

// Generate ordinary controls at snapshot cadence, leaving physics, pickups,
// fire rates, charge times and damage to the same input path as a client.
function pilotInput(p,profile,dt){
  if(!p.cmd)p.brain=pilotLife(p,profile);
  const b=p.brain,style=b.style;
  if(clock>=b.think){
    b.think=clock+between(.1,.22);
    const target=pilotTarget(p,b);
    if(b.target!==target){
      b.target=target;b.ready=clock+style.reaction*between(.75,1.4);
      if(target&&rand()<style.hesitate)b.ready+=between(.18,.48);
      b.overshoot=between(-2,2)*style.error;b.settleAt=b.ready+.32;
      b.planAt=0;b.forward=0;b.burstEnd=b.ready+style.burst
    }
    if(target){
      b.lastSeen={x:target.x,y:target.y};b.seenUntil=clock+2;
      b.error=between(-1,1)*style.error;
      const d=dist(p,target);
      b.gun=pilotGun(p,b,d);
      // Stop inside the preferred range instead of tapping forwards and
      // backwards every frame as the opponent crosses a single threshold.
      const gap=d-min(style.range,weaponRange[b.gun]*.8);
      b.forward=b.gun===fang?1:abs(gap)<.45?0:abs(gap)>.95?Math.sign(gap):b.forward;
      if(clock>b.burstEnd&&b.gun!==3){
        b.ready=clock+style.pause*between(.6,1.45);
        b.burstEnd=b.ready+style.burst*between(.65,1.4)
      }
    }else b.gun=p.gun;
    if(clock>=b.check){
      b.stuck=dist(p,b)<.45&&!p.air;
      b.x=p.x;b.y=p.y;b.check=clock+.7;
      if(b.stuck)b.planAt=0
    }
    if(clock>=b.change||b.stuck){
      b.side=b.stuck?-b.side:rand()<.68?style.side:-style.side;
      b.change=clock+between(.36,1.25);
      b.sprint=rand()<style.sprint;
      if(!p.air&&clock>b.jumpAt&&(b.stuck||target&&rand()<style.jump)){
        b.jumps++;b.jumpAt=clock+between(1.7,4.6);
        b.dash=rand()<.4?clock+between(.14,.43):0
      }
    }
    if((!target||p.hp<style.retreat)&&(clock>=b.planAt||!b.path.length))pilotRoute(p,b,style)
  }
  const t=b.target;
  const visible=t&&!t.dead&&players.includes(t)&&!cloaked(t)&&sight(p,t);
  let forward=0,right=0,aim=p.angle,pitch=0,fire=0,quick=false,sprint=false;
  if(visible){
    // Lead rockets only partway, since a long flight invites a dodge.
    const d=dist(p,t),lead=style.lead*(b.gun===3?d/railSpeed:b.gun===2?min(.48,d/14):0);
    const correction=b.overshoot*clamp((b.settleAt-clock)/.32);
    aim=atan2(t.y-p.y+t.vy*lead,t.x-p.x+t.vx*lead)+b.error+correction;
    pitch=clamp((t.z-p.z)/max(.4,d),-maxSlope,maxSlope);
    forward=b.forward;
    right=d>1.5&&clock<b.change-.8*(1-style.strafe)?b.side:0;
    sprint=forward>0&&d>6&&b.sprint;
    if(clock>=b.ready&&t.immune<=0){
      const aligned=abs(wrap(aim-p.angle))<.11;
      quick=d<1.23&&aligned&&abs(t.z-p.z)<.6&&p.ready[fang]<=clock;
      if(b.gun===3)fire=+(p.charge<style.charge||!aligned);
      else fire=+(aligned&&d<weaponRange[b.gun]+.25)
    }
  }
  if(!visible||p.hp<style.retreat){
    while(b.path.length&&dist(p,b.path[0])<.37)b.path.shift();
    const point=b.path[0];
    if(point){
      const travel=atan2(point.y-p.y,point.x-p.x),delta=wrap(travel-p.angle);
      if(!visible)aim=travel;
      forward=round(cos(delta));right=round(sin(delta));sprint=b.sprint||!!visible
    }
    if(!visible&&p.charge)fire=-1
  }
  const turn=style.turn*dt,angle=wrap(p.angle+clamp(wrap(aim-p.angle),-turn,turn));
  const dash=b.dash&&clock>=b.dash&&p.air;
  if(dash)b.dash=0;
  arena.input(p.peer,[forward,right,dash?2:+sprint,angle,pitch,b.gun|(quick?quickBit:0),fire,b.jumps])
}
