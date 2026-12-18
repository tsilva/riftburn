// Fixed formations for each five-wave cycle. Timers and spawn choices use
// simulation time, never the speed of rendering or the audio clock.
const formations=[
 ['imp','imp','imp','imp','imp','ravager'],
 ['imp','imp','imp','ravager','ravager','veil'],
 ['imp','imp','imp','ravager','veil','veil','bastion'],
 ['imp','imp','imp','ravager','ravager','veil','bastion','veil'],
 ['imp','imp','imp','ravager','veil','bastion','king']
];
export const hordeUpgrades=[
 ['BLOOD PACT','FANG HEALS 10 MORE'],
 ['IRON HIDE','GAIN 40 ARMOR EACH WAVE'],
 ['HOT ROUNDS','WEAPONS DEAL 10% MORE DAMAGE'],
 ['LONG FUSE','FRENZY LASTS 2 SECONDS LONGER'],
 ['AFTERBURN','DODGE SPEED LASTS 1 SECOND LONGER'],
 ['SCAVENGER','DOUBLE FANG AMMO']
];
export function createHorde(day='',seedValue=Math.floor(Math.random()*4294967296)){
 let state=day?Math.imul(Number(day.replaceAll('-','')),2654435761):seedValue;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const map=Math.floor(random()*3);
 const upgrades=new Set();
 const run={day,map,random,upgrades,wave:0,score:0,multiplier:1,choices:[],
  next(){
   this.wave++;
   const cycle=Math.floor((this.wave-1)/5);
   const group=formations[(this.wave-1)%5].slice();
   for(let i=0;i<Math.min(7,cycle+Math.floor(this.wave/3));i++){
    group.push(['imp','ravager','veil','imp','bastion'][i%5])
   }
   return group
  },
  offer(){
   const pool=hordeUpgrades.map((_,i)=>i).filter(i=>!upgrades.has(i));
   this.choices=[];
   while(this.choices.length<3&&pool.length){
    this.choices.push(pool.splice(Math.floor(random()*pool.length),1)[0])
   }
   return this.choices
  },
  frag(chain,boss){
   this.multiplier=Math.min(8,1+Math.floor((this.wave-1)/2)+Math.floor(chain/3));
   this.score+=(boss?500:100)*this.multiplier
  }
 };
 return run
}

// Keep daily results separate from free play. No client scores enter the
// server-authoritative deathmatch table. Storage failure never ends a run.
export function hordeBoard(day,entry){
 const key='riftburn.horde.v1.'+(day?'daily':'open');
 let rows=[];
 try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved?.day===day&&Array.isArray(saved.rows)){
   rows=saved.rows.filter(r=>Number.isSafeInteger(r?.score)&&Number.isSafeInteger(r.wave)).slice(0,5)
  }
 }catch{}
 if(entry){
  rows.push(entry);
  rows.sort((a,b)=>b.score-a.score||b.wave-a.wave);
  rows.length=Math.min(5,rows.length);
  try{localStorage.setItem(key,JSON.stringify({day,rows}))}catch{}
 }
 return rows
}
