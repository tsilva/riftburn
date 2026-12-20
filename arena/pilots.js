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
// Positive rivalry favors a rematch. Cautious pilots avoid their killer.
const pilotPersonalities=[
  {persona:'rookie',      caution:  6,rivalry:-2},
  {persona:'tryhard',     caution: -5,rivalry: 3},
  {persona:'camper',      caution: 12,rivalry:-4},
  {persona:'avenger',     caution:  0,rivalry: 7},
  {persona:'opportunist', caution:  8,rivalry: 1},
  {persona:'daredevil',   caution:-13,rivalry: 2}
];
function pilotProfile(style,skill,random=rand,persona=1+floor(random()*(pilotPersonalities.length-1))){
  const personality=pilotPersonalities[skill.level==='rookie'?0:persona];
  return {...style,...skill,...personality,sector:random()*TAU,side:random()<.5?-1:1,
    sprint:.4+random()*.56,charge:.28+random()*.92,
    burst:.45+random()*1.15,pause:.08+random()*.3}
}

// Keep the schedule independent of combat randomness, including on cold starts.
function visitRandom(roomIndex,index){
  let state=Math.imul(roomIndex+1,0x9e3779b1)^index;
  return ()=>{
    state=(state+0x6d2b79f5)|0;
    let n=Math.imul(state^(state>>>15),1|state);
    n^=n+Math.imul(n^(n>>>7),61|n);
    return ((n^(n>>>14))>>>0)/4294967296
  }
}
function pilotVisits(roomIndex=0){
  const visits=new Map();
  let people=[],next=Infinity,exitAfter=0;
  const target=()=>people.length?min(3,max(0,5-people.length)):0;
  function sync(){
    const roster=people.slice();
    for(const [id,v] of visits)roster.push([id,v.appearance]);
    arena.roster(null,roster)
  }
  // Keep the minute slots even when nobody arrives. Visits end 9–18 seconds
  // either side of the slot two minutes later, so departures stay staggered.
  const interval=60000;
  const arrival=(i,random=visitRandom(roomIndex,i))=>i*interval+floor(random()*20000);
  const cycle=(i,n)=>((i%n)+n)%n;
  // Skip two consecutive arrivals per ten minutes. Existing visits wind
  // down normally, leaving about a minute alone. Stagger blocks by room.
  function skipped(i){
    const slot=i+roomIndex;
    const block=floor(slot/10);
    const first=block*10+1+floor(visitRandom(roomIndex,block)()*6);
    return slot===first||slot===first+1
  }
  // Replay the same schedule on every reopen, counting only new events.
  // The first five cumulative idle seconds are quiet.
  function idleEvents(seed,pace,previous,total){
    const random=visitRandom(roomIndex,seed);
    let nextAt=5001+floor(random()*(pace-5000)),count=0;
    while(nextAt<=total){
      if(nextAt>previous)count++;
      nextAt+=pace*(.4+random()*1.2)
    }
    return count
  }
  function scheduled(time){
    let last=floor(time/interval);
    if(arrival(last)>time)last--;
    next=arrival(last+1);
    const active=[];
    for(let i=last-2;i<=last;i++){
      if(skipped(i))continue;
      const random=visitRandom(roomIndex,i);
      const start=arrival(i,random);
      const gap=random()-.5;
      const until=arrival(i+2)+(gap<0?-1:1)*(9000+floor(abs(gap)*18000));
      if(until<=time)continue;
      const id='pilot:'+roomIndex+':'+i;
      const style=pilotStyles[cycle(i+roomIndex,pilotStyles.length)];
      const skill=pilotSkills[cycle(i+floor(i/pilotStyles.length)+roomIndex,pilotSkills.length)];
      const profile=pilotProfile(style,skill,random,1+cycle(i+roomIndex,pilotPersonalities.length-1));
      // Use disjoint slices of the name deck for adjacent visits, so a
      // previous pilot leaving cannot change another pilot's nickname.
      const nameIndex=cycle(i,129)+129*floor(random()*floor(nicknames.length/129));
      const appearance={nickname:nicknames[nameIndex],
        suit:floor(random()*avatarCount),color:cycle(i,4)+4*floor(random()*2),impSeats:true};
      active.push({id,start,until,profile,appearance})
    }
    return active
  }
  return {
    roster(peers,time){
      const previous=people.length;
      people=peers;
      if(!roundId&&people.length===1&&!visits.size){
        for(const v of scheduled(time))visits.set(v.id,v)
      }else if(visits.size>=target()){
        next=Infinity
      }else if(people.length!==previous){
        next=min(next,time+between(2000,7000))
      }
      // Only excess pilots yield. Cancel an early exit if the crowd thins
      // before they leave, without ever extending the scheduled visit.
      if(people.length!==previous){
        const byEnd=[...visits.values()].sort((a,b)=>a.until-b.until);
        for(const [i,v] of byEnd.entries()){
          if(i<visits.size-target())v.yieldAt??=time+between(15000,75000);
          else v.yieldAt=undefined
        }
      }
      sync()
    },
    seedScores(start,time,saved){
      // Older records lack a closing time. Keep their live totals intact.
      const scores=new Map(saved?.scores);
      const gap=max(0,time-(saved?.closedAt??time));
      const swarm=players.filter(p=>!p.peer);
      let victim=0;
      for(const p of players){
        const v=visits.get(p.peer);
        if(!v)continue;
        const score=scores.get(p.peer);
        const [kills,deaths,previous=0]=score??[0,0];
        const elapsed=score?gap:max(0,time-max(start,v.start));
        const total=previous+elapsed;
        const pace={rookie:12000,regular:9000,veteran:7000}[v.profile.level];
        // Keep the existing frag sequence and give deaths a separate seed.
        const seed=v.start^start;
        p.kills=kills+idleEvents(seed,pace,previous,total);
        p.deaths=deaths+idleEvents(~seed,24000-pace,previous,total);
        if(saved)p.idleMs=total;
        if(!swarm.length)continue;
        for(let i=0;i<p.kills;i++)swarm[victim++%swarm.length].deaths++;
        for(let i=0;i<p.deaths;i++)swarm[victim++%swarm.length].kills++
      }
    },
    update(time,elapsed,cutoff){
      // Scheduled exits follow the same clock even on a cold start.
      // Pilots yielding to people prefer to leave during respawn.
      for(const [id,v] of visits){
        const yielding=time>=exitAfter&&time>=v.yieldAt;
        if(time>=v.until||yielding&&(time>=v.yieldAt+12000||players.some(p=>p.peer===id&&p.dead))){
          visits.delete(id);exitAfter=time+between(4500,14000);
          if(visits.size<target()&&!Number.isFinite(next))next=time+between(2000,7000);
          sync();break
        }
      }
      if(time>=next&&visits.size<target()){
        const missing=scheduled(time).filter(v=>!visits.has(v.id));
        if(missing.length){
          const v=missing.at(-1);
          visits.set(v.id,v);sync();
          if(missing.length>1)next=min(next,time+between(4500,14000))
        }
      }
      if(!visits.size)return;
      for(const p of players){
        const visit=visits.get(p.peer);
        if(!visit)continue;
        if(p.dead)rememberKiller(p);
        else pilotInput(p,visit.profile,clamp(elapsed,0,.12),cutoff)
      }
    }
  }
}

// Record the site of our own death while the kill is still on the HUD.
// The killer's subsequent movements are unknown until spotted again.
function rememberKiller(p){
  const b=p.brain;
  if(!b||b.fallen)return;
  b.fallen=true;
  if(p.incoming)b.memory.danger={x:p.x,y:p.y,yaw:p.incoming.yaw};
  if(p.killedBy?.peer)b.remembered={peer:p.killedBy.peer,x:p.x,y:p.y,until:clock+(b.style.persona==='avenger'?30:16)}
}

function pilotScore(p,b){
  // Match the scoreboard's frag and death tiebreak. Tied pilots still
  // need a frag to win. Monsters never count towards the lead.
  if(secondsLeft>(b.style.persona==='tryhard'?40:25))return 0;
  let ahead=false;
  for(const q of players){
    if(q===p||!q.peer)continue;
    if(q.kills>p.kills||q.kills===p.kills&&q.deaths<=p.deaths)return 1;
    ahead=true
  }
  return ahead?-1:0
}

// Sound provides a rough bearing, never an identity or a point to shoot at.
function pilotListen(p,b){
  if(b.listenUntil>clock)return;
  const hit=p.incoming;
  let yaw,nearest=10;
  if(hit&&hit.at>clock-.35)yaw=hit.yaw;
  else for(const q of players){
    if(q===p||q.dead||q.burst<=0||q.gun===fang||melee(q))continue;
    const d=dist(p,q);
    if(d>=nearest)continue;
    nearest=d;yaw=atan2(q.y-p.y,q.x-p.x)
  }
  if(yaw==null)return;
  b.bearing=wrap(yaw+between(-.34,.34));
  b.listenAt=clock+b.style.reaction;
  b.listenUntil=b.listenAt+.85
}

// Watch a fight only when both participants are in view. A flash and
// the shooter's facing are clues a spectator could use too.
function pilotIntervene(p,b,seen,target){
  b.waitUntil=0;
  if(clock>=b.watchEnd)b.pair=null;
  if(!target||melee(target)||seen.length<2||p.hurt>0||p.incoming?.at>clock-.5||b.push>0||
    dist(p,target)<3||b.commitUntil>clock)return target;
  const firing=(a,q)=>(a.peer?a.discharge?.at>clock-.5&&a.discharge.gun!==fang:a.burst>0)&&
    abs(wrap(atan2(q.y-a.y,q.x-a.x)-a.angle))<.32;
  if(seen.some(q=>firing(q,p))){b.watchEnd=0;return target}
  // Keep watching the same pair between bursts while both are visible.
  const watching=b.pair?.includes(target);
  const other=seen.find(q=>{
    if(q===target)return false;
    const exchanging=watching&&b.pair.includes(q)||firing(q,target)&&hostile(q,target)||
      firing(target,q)&&hostile(target,q);
    return exchanging&&sight(q,target)
  });
  if(!other)return target;
  const prey=other.hp<target.hp?other:target;
  if(prey.hp<45||dist(p,prey)<3){
    b.commitUntil=clock+2;
    return prey
  }
  if(clock>=b.watchAgain){
    b.watchAgain=clock+5;
    if(b.style.persona==='opportunist'||rand()<.35){
      b.watchEnd=clock+between(.65,1.45);b.pair=[target,other]
    }
  }
  if(b.pair?.includes(target)&&b.pair.includes(other))b.waitUntil=b.watchEnd;
  return prey
}

function pilotTarget(p,b){
  let target,cost=Infinity;
  const seen=[];
  b.threats=0;
  if(b.rival){
    const rival=players.find(q=>q.peer===b.rival.peer);
    if(!rival||clock>=b.rival.until||rival.killedBy===p)b.rival=null
  }
  const focused=b.target&&!b.target.dead&&p.hurt<=0;
  for(const q of players){
    if(q===p||q.dead||q.immune>0||cloaked(q))continue;
    const d=dist(p,q),angle=abs(wrap(atan2(q.y-p.y,q.x-p.x)-p.angle));
    // Narrow attention during a duel. Once noticed, an opponent can be
    // followed to the edge of vision without rolling detection every frame.
    if(angle>1.4)continue;
    if(q!==b.target&&d>1.8){
      const cone=focused?.48:.88;
      if(angle>cone&&rand()<(focused?.76:.36)+b.style.error)continue
    }
    if(!sight(p,q))continue;
    if(!melee(q))seen.push(q);
    if(d<6||q.peer&&d<10)b.threats++;
    // Both kinds of pilots carry guns. Prefer a nearby firefight over a
    // distant swarm, but respond to melee enemies already within reach.
    const wounded=q.hp<35?(b.style.persona==='opportunist'?5:1):0;
    const revenge=b.rival&&q.peer===b.rival.peer?b.style.rivalry:0;
    const score=d+angle*2-(b.target===q?2:0)-wounded-revenge-(q.peer?2:d<1.6?3:0);
    if(score<cost){target=q;cost=score}
  }
  if(target)b.listenUntil=0;
  else pilotListen(p,b);
  return pilotIntervene(p,b,seen,target)
}

function pilotLife(p,profile){
  const last=p.brain;
  const losses=last?.round===roundId&&p.deaths>last.deaths&&p.kills<=last.kills?last.losses+1:0;
  // After two lives without a frag, approach from the other side and
  // disengage earlier. A productive life or new map restores usual habits.
  const style=losses<2?profile:{...profile,side:-profile.side,sector:profile.sector+TAU/2,
    retreat:profile.retreat+18,range:profile.range+2};
  const sector={x:N*(.5+.32*cos(style.sector)),y:N*(.5+.32*sin(style.sector))};
  const sameRound=last?.round===roundId;
  const rival=sameRound?last.remembered:null;
  const memory=sameRound?last.memory:{supplies:new Map()};
  return {style,sector,rival,memory,round:roundId,deaths:p.deaths,kills:p.kills,losses,
    nerves:sameRound?last.nerves:0,
    push:0,threats:0,retreat:false,holdUntil:0,escapeUntil:0,
    lastKills:p.kills,confidence:0,coolOff:0,boldness:0,frustratedUntil:losses>=2&&style.caution<=6?clock+5:0,
    watchAgain:0,watchEnd:0,waitUntil:0,commitUntil:0,
    observeAt:0,tryAt:clock+between(4,9),tried:0,
    glanceAt:clock+between(4,9),glanceUntil:0,coastUntil:0,unstickUntil:0,
    think:0,planAt:0,change:0,path:[],jumps:0,side:style.side,forward:0,
    x:p.x,y:p.y,check:clock+.7,jumpAt:clock+1,gun:p.gun}
}

// Ease in across the entire climb and flatten out at the last posted score.
// Smooth multi-kills and board changes over time, including across respawns.
function pilotNerves(b,kills,cutoff,dt){
  const progress=cutoff>0?clamp(kills/cutoff):0;
  const goal=progress*progress*(3-2*progress);
  b.nerves+=(goal-b.nerves)*(1-Math.exp(-dt*.75))
}

function pilotMood(p,b){
  if(p.kills>b.lastKills){
    b.frustratedUntil=0;
    b.confidence=clock<b.coolOff?min(1,b.confidence+.35):.25;
    b.coolOff=clock+7
  }else if(clock>=b.coolOff)b.confidence=0;
  b.lastKills=p.kills;
  b.reckless=clock<b.frustratedUntil;
  b.boldness=b.reckless?1:b.confidence
}

// Keep looking and moving independent. A glance can interrupt a walk,
// but an incoming shot, a pursuit or an escape takes priority.
function pilotTravel(p,b,point){
  const heading=atan2(point.y-p.y,point.x-p.x);
  if(b.retreat||b.listenUntil>clock||b.seenUntil>clock||p.hurt>0||p.air){
    b.glanceUntil=b.coastUntil=b.unstickUntil=0;
    return heading
  }
  if(clock<b.unstickUntil)return b.unstick;
  if(b.waypoint!==point){
    b.waypoint=point;
    const momentum=atan2(p.vy,p.vx),bend=abs(wrap(heading-momentum));
    if(bend>1.1&&bend<2.2&&hypot(p.vx,p.vy)>3&&rand()<b.style.error*2){
      b.coast=momentum;b.coastUntil=clock+between(.07,.17)
    }
  }
  const danger=b.memory.danger;
  if(danger&&!b.checked&&b.style.level==='veteran'&&dist(p,danger)<5){
    b.checked=true;b.glance=danger.yaw;
    b.glanceUntil=clock+.65;b.glanceAt=clock+5;b.pause=false
  }else if(clock>=b.glanceAt){
    b.glanceAt=clock+between(6,13);
    b.glance=wrap(heading+choice([-1,1])*between(1.3,2.85));
    b.glanceUntil=clock+abs(wrap(b.glance-p.angle))/b.style.turn+between(.12,.32);
    b.pause=rand()<.36
  }
  return clock<b.coastUntil?b.coast:heading
}

function pilotRetreat(p,b){
  if(empowered(p))return false;
  if(clock<b.backOffUntil&&b.target&&dist(p,b.target)<5)b.escapeUntil=clock+1.6;
  const {retreat,caution,rivalry}=b.style;
  const outnumbered=b.threats>=2;
  const wary=rivalry<0&&b.rival&&b.target?.peer===b.rival.peer;
  const threshold=clamp(retreat+caution-16*b.push-12*b.boldness+(wary?20:0),15,85);
  const health=p.hp+min(p.armor,30)*.4;
  // Commit to getting clear even as the last opponent disappears from view.
  if(outnumbered&&health<85+caution-15*b.push)b.escapeUntil=clock+1.6;
  return health<threshold||clock<b.escapeUntil
}

// Search nearby walkable tiles in travel order. Don't run through an
// attacker or take a lift just because the landing spot looks protected.
function pilotCover(p,threat){
  const pos=landingPoint(p),start=floor(pos.x)+floor(pos.y)*N;
  const links=activeLevel.links??=navigation(),tiles=[start],from=new Map([[start,null]]);
  const clearance=min(3,dist(p,threat)-.3);
  for(let i=0;i<tiles.length&&i<64;i++){
    for(const j of links[tiles[i]]){
      if(from.has(j)||travel[j])continue;
      const step={x:j%N+.5,y:floor(j/N)+.5};
      if(dist(step,threat)<clearance)continue;
      from.set(j,tiles[i]);
      if(!sight(threat,step)){
        const path=[];
        for(let k=j;k!==start;k=from.get(k))path.push({x:k%N+.5,y:floor(k/N)+.5});
        return path.reverse()
      }
      tiles.push(j)
    }
  }
}

// Remember places, not live pickup objects. A relocated weapon must be
// spotted again. Experienced pilots already know the fixed supply sites.
function pilotSupplies(p,b){
  const sites=b.memory.supplies,level=b.style.level;
  const visible=d=>{
    const distance=dist(p,d);
    return distance<12&&(distance<1.2||abs(wrap(atan2(d.y-p.y,d.x-p.x)-p.angle))<1.4)&&sight(p,d)
  };
  for(const [key,site] of sites){
    if(clock>=site.until||site.k==='w'&&visible(site))sites.delete(key)
  }
  for(const d of drops){
    const key=d.x+d.y*N;
    const known=d.k!=='w'&&level!=='rookie';
    const observed=visible(d);
    if(!observed&&(!known||sites.has(key)))continue;
    // Estimate a return time from an empty stand, without reading its timer.
    const empty=observed&&d.t>0;
    if(empty&&d.k==='w')continue;
    const until=d.k!=='w'?Infinity:clock+(level==='veteran'?18:level==='regular'?10:5);
    sites.set(key,{x:d.x,y:d.y,k:d.k,gun:d.gun,until,readyAt:empty?clock+3:clock})
  }
  b.observeAt=clock+.8
}

function pilotRoute(p,b,style){
  const retreat=b.retreat;
  b.planAt=clock+(retreat?.85:between(1.3,2.7));
  if(retreat&&b.target){
    const escape=pilotCover(p,b.lastSeen);
    if(escape){b.path=escape;return}
  }
  let goal,cost=Infinity;
  function consider(d,weight){
    // Break ties between supplies in favor of a familiar part of the map.
    const familiar=style.persona==='rookie'?between(.65,1.3):.7+dist(d,b.sector)/N;
    const exposed=retreat&&b.seenUntil>clock&&sight(b.lastSeen,d);
    const score=dist(p,d)*weight*(retreat?exposed?2:1:familiar);
    if(score<cost){goal=d;cost=score}
  }
  if(powerDrop?.x!=null&&!retreat)consider(powerDrop,.36);
  pilotSupplies(p,b);
  for(const d of b.memory.supplies.values()){
    if(clock<d.readyAt)continue;
    if(d.k==='h'&&p.hp<(retreat?p.spawnHealth:82))consider(d,retreat?.15:.85);
    if(d.k==='a'&&p.armor<55)consider(d,retreat?.32:.85);
    if(retreat)continue;
    if(d.k==='w'&&(!(p.owned&(1<<d.gun))||needsAmmo(p,d.gun)))
      consider(d,d.gun===style.gun?.34:p.owned===2?.52:1.15);
    if(d.k==='i'&&needsAmmo(p,d.gun)&&p.ammo[d.gun]<refills[d.gun])consider(d,.68)
  }
  if(!retreat){
    if(b.seenUntil>clock&&b.push>=0)consider(b.lastSeen,b.push?.15:.43);
    if(b.rival&&style.persona==='avenger'&&b.push>=0&&!b.rival.searched){
      if(dist(p,b.rival)<2)b.rival.searched=true;
      else consider(b.rival,.12)
    }
  }
  if(b.stuck&&!retreat)goal=choice(starts);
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
}

// Give an unfamiliar pickup a few shots. Stop forcing it on a miss streak,
// an empty magazine, an unsafe rocket distance or a change of range.
function pilotTrial(p,b,d){
  const usable=k=>available(p,k)&&p.mag[k]!==0&&d<=weaponRange[k]&&(k!==2||d>=3);
  if(!b.trial&&clock>=b.tryAt&&!b.retreat&&!p.charge){
    b.tryAt=clock+between(8,16);
    const options=ranks.filter(k=>k!==1&&k!==b.style.gun&&!(b.tried&(1<<k))&&usable(k));
    if(options.length&&rand()<(b.style.level==='rookie'?.72:.38)){
      const gun=choice(options);
      b.tried|=1<<gun;
      b.trial={gun,shots:0,until:clock+4,previous:p.discharge,marker:p.markerUntil}
    }
  }
  const trial=b.trial;
  if(!trial)return;
  if(clock<trial.until&&usable(trial.gun)&&!b.retreat&&
      (trial.hit||trial.shots<3||clock<trial.lastShot+.35))return trial.gun;
  if(!trial.hit&&trial.shots>=3)b.rejected=trial.gun;
  b.trial=null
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
  const experimenting=pilotTrial(p,b,d);
  if(experimenting!=null)return experimenting;
  let best=fang,score=-Infinity;
  for(const k of ranks){
    if(!available(p,k)||k===2&&d<3)continue;
    const value=(k===style.gun?2:0)+(k===p.gun?.55:0)+(k===1?0:1)
      -(d>weaponRange[k]?5:0)-(p.mag[k]===0?4:0)-(k===b.rejected?2:0);
    if(value>score){best=k;score=value}
  }
  return best
}

// Generate ordinary controls at snapshot cadence, leaving physics, pickups,
// fire rates, charge times and damage to the same input path as a client.
function pilotInput(p,profile,dt,cutoff=0){
  if(!p.cmd)p.brain=pilotLife(p,profile);
  const b=p.brain,style=b.style;
  pilotNerves(b,p.kills,cutoff,dt);
  const trial=b.trial;
  if(trial){
    if(p.discharge?.gun===trial.gun&&trial.previous!==p.discharge){
      trial.previous=p.discharge;trial.shots++;trial.lastShot=clock
    }
    if(trial.shots&&trial.previous===p.discharge&&p.markerUntil>trial.marker&&p.markerUntil>clock)trial.hit=true;
    trial.marker=p.markerUntil
  }
  if(clock>=b.think){
    b.think=clock+between(.1,.22);
    pilotMood(p,b);
    const push=pilotScore(p,b);
    if(push!==b.push){b.push=push;b.planAt=0}
    const target=pilotTarget(p,b);
    if(b.target!==target){
      b.holdUntil=!target&&style.persona==='camper'?clock+between(1.4,3):0;
      b.target=target;
      const delay=target?.peer ? .18 : .45;
      b.ready=clock+(style.reaction+delay*b.nerves)*between(.75,1.4);
      // Sometimes give up a close monster kill to get clear. Decide once
      // on acquisition so successive bursts cannot keep restarting a retreat.
      b.rushed=target&&!target.peer&&b.nerves>0&&rand()<.78*b.nerves;
      if(target&&!b.reckless&&rand()<style.hesitate+.24*b.nerves)b.ready+=between(.18,.48);
      b.backOffUntil=b.rushed?b.ready+.95*b.nerves:0;
      b.overshoot=between(-2,2)*(style.error+.09*b.nerves);b.settleAt=b.ready+.32;
      b.planAt=0;b.forward=0;b.burstEnd=b.ready+style.burst
    }
    if(target){
      if(clock>=b.observeAt)pilotSupplies(p,b);
      b.lastSeen={x:target.x,y:target.y,z:target.z};b.seenUntil=clock+2+b.push;
      if(b.rival&&target.peer===b.rival.peer)b.rival.searched=true;
      b.error=between(-1,1)*(style.error+.18*b.nerves)*(b.reckless?1.45:1);
      const d=dist(p,target);
      b.gun=pilotGun(p,b,d);
      // Stop inside the preferred range instead of tapping forwards and
      // backwards every frame as the opponent crosses a single threshold.
      const range=max(1.4,style.range-2*b.push-1.6*b.boldness+(style.persona==='camper'?1.5:0));
      const gap=d-min(range,weaponRange[b.gun]*.8);
      b.forward=b.gun===fang?1:abs(gap)<.45?0:abs(gap)>.95?Math.sign(gap):b.forward;
      if(clock>b.burstEnd&&b.gun!==3){
        b.ready=clock+(style.pause+.16*b.nerves)*between(.6,1.45);
        b.burstEnd=b.ready+style.burst*between(.65,1.4)
      }
    }else b.gun=p.gun;
    if(clock>=b.check){
      b.stuck=dist(p,b)<.45&&!p.air&&clock>=b.holdUntil&&clock>=b.glanceUntil&&clock>=b.waitUntil;
      b.x=p.x;b.y=p.y;b.check=clock+.7;
      if(b.stuck){
        b.planAt=0;
        if(!target){
          b.unstick=wrap(p.angle+b.side*2.15);
          b.unstickUntil=clock+.24
        }
      }
    }
    if(clock>=b.change||b.stuck){
      b.side=b.stuck?-b.side:rand()<.68?style.side:-style.side;
      b.change=clock+between(.36,1.25);
      b.sprint=rand()<style.sprint+.2*b.push+.25*b.boldness;
      if(!p.air&&clock>b.jumpAt&&clock>=b.waitUntil&&(b.stuck||target&&rand()<style.jump+(style.persona==='daredevil'?.38:0))){
        b.jumps++;b.jumpAt=clock+between(1.7,4.6);
        b.dash=rand()<.4?clock+between(.14,.43):0
      }
    }
    const retreat=pilotRetreat(p,b);
    if(retreat!==b.retreat){b.retreat=retreat;b.planAt=0}
    if((!target||retreat)&&(clock>=b.planAt||!b.path.length))pilotRoute(p,b,style)
  }
  const t=b.target;
  const visible=t&&!t.dead&&players.includes(t)&&!cloaked(t)&&
    abs(wrap(atan2(t.y-p.y,t.x-p.x)-p.angle))<=1.4&&sight(p,t);
  let forward=0,right=0,aim=p.angle,pitch=0,fire=0,quick=false,sprint=false,travel;
  if(visible){
    b.glanceUntil=b.coastUntil=b.unstickUntil=0;
    // Lead rockets only partway, since a long flight invites a dodge.
    const d=dist(p,t),lead=style.lead*(1-.28*b.nerves)*(b.gun===3?d/railSpeed:b.gun===2?min(.48,d/14):0);
    const correction=b.overshoot*clamp((b.settleAt-clock)/.32);
    aim=atan2(t.y-p.y+t.vy*lead,t.x-p.x+t.vx*lead)+b.error+correction;
    pitch=clamp((t.z-p.z)/max(.4,d),-maxSlope,maxSlope);
    forward=b.forward;
    right=d>1.5&&clock<b.change-.8*(1-style.strafe)?b.side:0;
    sprint=forward>0&&d>6&&b.sprint;
    if(b.retreat&&clock<b.backOffUntil){
      forward=-1;
      if(p.charge)fire=-1
    }else if(clock<b.waitUntil&&!b.retreat&&p.hurt<=0&&t.hp>=45&&d>=3){
      forward=right=0;sprint=false;
      if(p.charge)fire=-1
    }else if(clock>=b.ready&&t.immune<=0){
      const aligned=abs(wrap(aim-p.angle))<.11;
      quick=!b.rushed&&d<1.23&&aligned&&abs(t.z-p.z)<.6&&p.ready[fang]<=clock;
      if(b.gun===3)fire=+(p.charge<style.charge||!aligned);
      else fire=+(aligned&&d<weaponRange[b.gun]+.25)
    }
  }
  if(!visible||b.retreat){
    while(b.path.length&&dist(p,b.path[0])<.37)b.path.shift();
    const point=b.path[0];
    if(point&&(b.retreat||b.push>0||clock>=b.holdUntil)){
      travel=pilotTravel(p,b,point);
      const glancing=clock<b.glanceUntil;
      if(!visible&&clock>=b.unstickUntil)aim=glancing?b.glance:travel;
      if(glancing&&b.pause)travel=undefined;
      sprint=b.retreat||b.sprint&&!glancing&&clock>=b.unstickUntil
    }
    if(!visible&&clock>=b.listenAt&&clock<b.listenUntil)aim=b.bearing;
    if(!visible&&p.charge)fire=-1
  }
  const turn=style.turn*dt,angle=wrap(p.angle+clamp(wrap(aim-p.angle),-turn,turn));
  if(travel!==undefined){
    forward=round(cos(travel-angle));right=round(sin(travel-angle))
  }
  const dash=b.dash&&clock>=b.dash&&p.air;
  if(dash)b.dash=0;
  const request=b.gun|(quick?quickBit:0)|(b.trial?manualPickupBit:0);
  arena.input(p.peer,[forward,right,dash?2:+sprint,angle,pitch,request,fire,b.jumps])
}
