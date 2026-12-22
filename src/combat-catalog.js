// Tiers own the odds and network IDs. Adding a variant never adds another
// ticket to the draw. Weapon tiers follow keyboard order, even when a
// lower slot unlocks later in the round.
export const enemyTiers=[
 {tier:1,id:4,base:'imp',      unlock:0, weight:45,late:30,packSize:2,joinChance:1},
 {tier:2,id:1,base:'ravager',  unlock:8, weight:28,late:26,packSize:2,joinChance:.4},
 {tier:3,id:3,base:'veil',     unlock:20,weight:16,late:23,packSize:2,joinChance:.1},
 {tier:4,id:2,base:'bastion',  unlock:40,weight:8, late:14,unique:true},
 {tier:5,id:0,base:'skeleton', unlock:60,weight:3, late:7, unique:true}
];

export const weaponTiers=[
 {tier:0,id:6,base:'fang',   source:'always', weight:0},
 {tier:1,id:1,base:'pulse',  source:'starter',weight:0},
 {tier:2,id:5,base:'reapers',source:'cache',  weight:54,unlock:0, frags:0},
 {tier:3,id:0,base:'scatter',source:'cache',  weight:28,unlock:10,frags:3},
 {tier:4,id:4,base:'arc',    source:'cache',  weight:14,unlock:25,frags:7},
 {tier:5,id:3,base:'railgun',source:'cache',  weight:1, unlock:70,frags:15},
 {tier:6,id:2,base:'nova',   source:'cache',  weight:3, unlock:45,frags:11}
];

// Enemy delivery describes the bot's attack, even when it uses a player
// weapon slot. Loadouts reference shared weapon tiers.
export const enemies={
 imp:{
  tier:1,name:'IMP',type:'swarm',movement:'ground',intelligence:'basic',
  delivery:'melee',loadout:[],range:.83,armor:0,damage:12,recovery:.96
 },
 ravager:{
  tier:2,name:'RAVAGER',type:'charger',movement:'ground',intelligence:'reactive',
  delivery:'melee',loadout:[],range:1.03,armor:10,speed:1.18,damage:30,recovery:1.08
 },
 veil:{
  tier:3,name:'VEIL',type:'skirmisher',movement:'ground',intelligence:'tactical',
  delivery:'hitscan',loadout:[1],range:4,armor:15,speed:1,accuracy:1.54
 },
 bastion:{
  tier:4,name:'BASTION',type:'gunship',movement:'flying',intelligence:'tactical',
  delivery:'projectile',loadout:[1],range:11,minRange:2.4,armor:65,accuracy:2.1,boltSpeed:7
 },
 skeleton:{
  tier:5,name:'SKELETON',type:'hunter',movement:'ground',intelligence:'adaptive',
  delivery:'projectile',loadout:[1,6],range:12,armor:140,speed:1.55,accuracy:2.55,boltSpeed:9
 }
};

export const weapons={
 fang:{
  tier:0,name:'CHAINBREAKER',type:'blade',delivery:'melee',range:1.35,
  power:45,cooldown:.46,sound:'slash',recoil:.28
 },
 pulse:{
  tier:1,name:'GHOSTLIGHT',type:'pistol',delivery:'hitscan',range:12,
  power:14,cooldown:.22,sound:'pulse',recoil:.25,
  capacity:48,magazine:12,reload:.85,pack:24,refill:24,ammoDelay:5
 },
 reapers:{
  tier:2,name:'SPITE & MALICE',type:'dual-pistols',delivery:'hitscan',range:9,
  power:17,cooldown:.14,sound:'twins',recoil:.18,
  capacity:36,magazine:16,reload:1,pack:20,refill:16,ammoDelay:6
 },
 scatter:{
  tier:3,name:'GRAVEBELL',type:'shotgun',delivery:'hitscan',range:6,
  power:63,cooldown:.46,sound:'blast',recoil:1,
  capacity:10,magazine:4,reload:1.05,pack:5,refill:3,ammoDelay:7
 },
 arc:{
  tier:4,name:'BLACK HALO',type:'coil',delivery:'area',range:5,
  power:70,cooldown:.48,sound:'arc',recoil:.45,
  capacity:8,magazine:4,reload:1.2,pack:5,refill:3,ammoDelay:8
 },
 railgun:{
  tier:5,name:'KINGSLAYER',type:'piercing-rifle',delivery:'projectile',range:Infinity,
  power:110,cooldown:.61,sound:'railgun',recoil:.95,
  capacity:5,magazine:2,reload:1.3,pack:3,refill:2,ammoDelay:13
 },
 nova:{
  tier:6,name:'HELLMOUTH',type:'rocket-launcher',delivery:'projectile',range:16,
  power:230,cooldown:.85,sound:'nova',recoil:.72,
  capacity:3,magazine:1,reload:1.45,pack:1,refill:1,ammoDelay:11
 }
};

// Weapon slots keep the same identity in every chamber. Only enemies vary.
export function collection(keys){
 const choices={};
 keys.forEach((key,i)=>{
  if(Object.hasOwn(enemies,key)&&enemies[key].tier!==i+1)throw Error('Conflicting combat key '+key);
  enemies[key]??={tier:i+1,name:key.replaceAll('-',' ').toUpperCase()};
  choices[i+1]=key
 });
 return {enemies:choices}
}

function checkVariant(key,variant,base){
 for(const [field,value] of Object.entries(variant)){
  if(!Object.hasOwn(base,field))throw Error('Unknown field '+field+' for '+key);
  const original=base[field];
  if(field==='loadout'){
   if(!Array.isArray(value)||value.length!==original.length||value.some((v,i)=>v!==original[i]))
    throw Error('Unsupported loadout for '+key)
  }else if((field==='movement'||field==='delivery')&&value!==original){
   throw Error('Unsupported '+field+' for '+key)
  }else if(typeof original==='number'){
   if(value!==original&&(!Number.isFinite(value)||value<0||(!value&&field!=='armor'&&field!=='recoil')))
    throw Error('Invalid '+field+' for '+key)
  }else if(typeof value!=='string'||!value.trim())throw Error('Invalid '+field+' for '+key)
 }
}

function resolveTiers(tiers,catalog,choices={}){
 for(const tier of Object.keys(choices)){
  if(!tiers.some(rule=>String(rule.tier)===tier))throw Error('Unknown combat tier '+tier)
 }
 const entries=[];
 for(const rule of tiers){
  const key=Object.hasOwn(choices,rule.tier)?choices[rule.tier]:rule.base;
  const variant=catalog[key],base=catalog[rule.base];
  if(typeof key!=='string'||variant?.tier!==rule.tier||!variant.name)
   throw Error('Invalid tier '+rule.tier+' variant '+key);
  // Variants inherit their tier's mechanics. Reject typos and attempts to
  // redefine the spawn policy or select an unsupported attack controller.
  if(variant!==base)checkVariant(key,variant,base);
  const entry={...base,...variant};
  // Skirmishers share the starter's damage budget and ammo slot.
  if(rule.base==='veil'){
   if(key==='cantor'){entry.delivery='wave';entry.boltSpeed=5.5}
   if(key==='mirror'||key==='scrivener'||key==='grafter'||key==='parallax')entry.delivery='laser'
   if(key==='welder')entry.delivery='torch'
  }
  if(!(entry.range>(entry.minRange??0)))throw Error('Invalid range for '+key);
  if(entry.capacity&&(!Number.isInteger(entry.magazine)||entry.magazine<1||entry.magazine>entry.capacity||
    !(entry.reload>entry.cooldown)))throw Error('Invalid magazine or reload for '+key);
  const band=entry.delivery==='melee'?'melee':entry.range<=6?'short':entry.range<=10?'medium':'long';
  entries[rule.id]={...entry,...rule,key,band,label:rule.tier+' '+entry.name}
 }
 return entries
}

// Each map selects one member per tier. Index by runtime ID for the simulation.
export function combatRoster(choices={}){
 for(const field of Object.keys(choices)){
  if(field!=='enemies'&&field!=='weapons')throw Error('Unknown roster field '+field)
 }
 const botRoles=resolveTiers(enemyTiers,enemies,choices.enemies);
 const arsenal=resolveTiers(weaponTiers,weapons,choices.weapons);
 return {botRoles,arsenal}
}
