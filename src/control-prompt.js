// Match the 15px keycaps to the game's bitmap font and the touch controls.
function drawInputIcon(rect,icon,x,y,ink,accent){
 if(icon==='jump'){
  for(let i=0;i<5;i++){
   rect(x-i-1,y+2+i,2,2,ink);rect(x+i,y+2+i,2,2,ink)
  }
  rect(x-1,y+3,2,7,ink);rect(x-5,y+11,10,2,ink)
 }else if(icon==='pause'){
  rect(x-4,y+3,3,9,ink);rect(x+1,y+3,3,9,ink)
 }else if(icon==='swap'){
  for(const side of [-1,1]){
   const row=y+7-side*3;
   rect(x-6,row,12,2,ink);
   for(let i=0;i<3;i++)rect(x+side*(5-i)-1,row-side*i,2,2,ink)
  }
 }else if(icon==='middle'){
  rect(x-3,y+1,6,13,ink);rect(x-5,y+2,10,11,ink);rect(x-6,y+4,12,7,ink);
  rect(x-3,y+2,6,10,accent);rect(x-4,y+3,8,8,accent);rect(x-3,y+11,6,2,accent);
  rect(x-5,y+7,10,1,ink);rect(x-2,y+1,4,6,ink);rect(x-1,y+2,2,4,'#ffb549')
 }
}

const capWidth=input=>input.icon?20:input.key.length*7+10;
const gap=24,holdWidth=34;
export function drawControlPrompt({rect,txt},x,top,[inputs,action,timer,title],remaining){
 const accent=timer?'#ffda5c':'#7efaff',ink='#160d13';
 const controls=inputs.reduce((w,input)=>w+capWidth(input)+(input.hold?holdWidth:0),gap*(inputs.length-1));
 const width=controls+action.length*7+(timer?38:14);
 const left=Math.round(x-width/2);
 if(title){
  const span=Math.max(width,title.length*7+14);
  rect(Math.round(x-span/2),top-16,span,16,'#37100af2');
  txt(title,x,top-12,1,accent,'center',1);
  rect(left,top+19,Math.ceil(width*remaining),2,'#ff7625')
 }
 rect(left,top,width,19,'#10050cf2');
 let cursor=left+2;
 for(let i=0;i<inputs.length;i++){
  const input=inputs[i];
  if(i){
   txt('OR',cursor+gap/2,top+6,1,'#fff4de','center');
   cursor+=gap
  }
  if(input.hold){
   txt('HOLD',cursor+holdWidth/2,top+6,1,accent,'center',1);
   cursor+=holdWidth
  }
  const cap=capWidth(input),center=cursor+cap/2;
  rect(cursor,top+2,cap,15,accent);
  if(input.icon)drawInputIcon(rect,input.icon,center,top+2,ink,accent);
  else txt(input.key,center,top+6,1,ink,'center',1);
  cursor+=cap
 }
 txt(action,cursor+6,top+6,1,'#fff4de','left',1);
 if(timer)txt(timer,left+width-6,top+6,1,accent,'right',1)
}
