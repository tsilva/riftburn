// Both body atlases face right. Mirror seven views and project the four
// half turns between the five painted columns.
const columns=[0,0,1,1,2,3,3,4,4];
export const actorFacings=Array.from({length:16},(_,turn)=>{
 const view=Math.min(turn,16-turn),column=columns[view];
 return {turn,view,column,yaw:view-2*column,flip:turn>0&&turn<8}
});
export function actorFacing(theta){return actorFacings[Math.round(theta*8/Math.PI)&15]}
export function strideFrame(phase){return Math.floor(phase*2)&7}
export function fallFrame(age){return age<.2?0:age<.35?1:age<.5?2:age<.7?3:4}
