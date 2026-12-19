// Side elevations for the player rig and floating loot. Coordinates are in
// 88 x 44 art pixels. The grip and bore marks anchor the model's hands.
export const equipment=[
 {grip:25,bore:80,reach:36,fire:'#ff921c'}, // Gravebell
 {grip:24,bore:70,reach:26,fire:'#18edff'}, // Ghostlight
 {grip:24,bore:79,reach:33,fire:'#ff5514'}, // Hellmouth
 {grip:23,bore:81,reach:37,fire:'#d76cff'}, // Kingslayer
 {grip:22,bore:80,reach:33,fire:'#36ff93'}, // Black Halo
 {grip:24,bore:70,reach:25,fire:'#ff5422'}, // Spite & Malice
 {grip:14,fire:'#ff5219',blade:true}         // Chainbreaker
];
// Fast cut across the body, brief follow-through, then a slower return.
export function swing(frame){
 return [0,.28,.68,.94,1,1,.97,.92,.84,.73,.60,.46,.32,.19,.08,.02][frame]??0
}
const profiles=new Map();
export function pumpTravel(frame){
 return frame<0?0:[0,0,0,0,0,1,3,6,9,10,10,3,0,0,0,0][frame];
}
// Keep the rig's grip and bore coordinates stable across changes of map.
export function equipArt(art,slots){
 if(equipment[5].profile!==art.profiles[2])profiles.clear();
 equipment[5].leftProfile=art.spite;equipment[5].leftHand=art.spiteHand;
 for(const [tier,gun] of slots.entries()){
  Object.assign(equipment[gun],{theme:art.id,fire:art.flashes[tier],profile:art.profiles[tier],hand:art.hands[tier],
   reload:art.reload,cuts:art.cuts})
 }
}

export function sideWeapon(gun,frame=-1,beat=0,side=1){
 const ivory=gun===5&&side===-1;
 const key=gun+(ivory?'/ivory':'')+'/'+(frame<0?'rest'+beat:frame);
 if(profiles.has(key))return profiles.get(key);
 const canvas=document.createElement('canvas');
 canvas.width=88;canvas.height=44;
 const g=canvas.getContext('2d');
 const {fire,bore=85,blade}=equipment[gun];
 const profile=ivory?equipment[gun].leftProfile:equipment[gun].profile;
 const recoil=blade?0:[2,5,5,4,3,2,1,1][frame]??0;
 const height=Math.min(40,Math.round((bore-3)*profile.height/profile.width));
 g.imageSmoothingQuality='high';
 g.drawImage(profile,3-recoil,Math.round(20-height*.45),bore-3,height);
 if(gun===0&&pumpTravel(frame)){
  const pump=pumpTravel(frame);
  g.drawImage(canvas,48,25,22,10,48-pump,25,22,10)
 }
 if(!blade){
  g.globalCompositeOperation='source-atop';
  g.fillStyle=fire;g.globalAlpha=frame>=0&&frame<3?.52:.16;
  g.fillRect(frame<0?beat*12:0,0,frame<0?4:88,44)
 }
 profiles.set(key,canvas);
 return canvas
}

// A pickup is the same profile at a slight tilt. Keep the rarity outline
// outside the art so the weapon's own identification colors stay intact.
export function pickupFrames(gun,tier,surface){
 return Array.from({length:8},(_,beat)=>{
  const art=surface(96,50);
  art.imageSmoothingEnabled=false;
  art.translate(48,25);art.rotate(-.11);
  const source=sideWeapon(gun,-1,beat);
  if(gun===5){
   art.drawImage(sideWeapon(gun,-1,beat,-1),-42,-23,98,40);
   art.drawImage(source,-57,-11,98,40)
  }else art.drawImage(source,-44,-22);
  const out=surface(100,54);
  for(const [x,y] of [[0,2],[4,2],[2,0],[2,4]])out.drawImage(art.canvas,x,y);
  out.globalCompositeOperation='source-in';out.fillStyle=tier;out.fillRect(0,0,100,54);
  out.globalCompositeOperation='source-over';out.drawImage(art.canvas,2,2);
  return out.canvas
 })
}
