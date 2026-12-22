// Both body atlases face right. Mirror seven views and project the four
// half turns between the five painted columns.
const columns=[0,0,1,1,2,3,3,4,4];
export const actorFacings=Array.from({length:16},(_,turn)=>{
 const view=Math.min(turn,16-turn),column=columns[view];
 return {turn,view,column,yaw:view-2*column,flip:turn>0&&turn<8}
});
export function actorFacing(theta){return actorFacings[Math.round(theta*8/Math.PI)&15]}
export function strideFrame(phase){return Math.floor(phase*2)&7}
// Held drawings on the original 30 Hz clock. Shorter exposures carry
// the impact and weapon bounce. A late render skips straight to its cel.
export const fallTicks=[0,3,6,9,11,13,15,18,21];
export function fallFrame(age){
 const tick=Math.max(0,age*30+1e-8);
 return fallTicks.findLastIndex(start=>tick>=start)
}
