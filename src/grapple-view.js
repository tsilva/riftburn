// Project the grapple against the same lens as the map. The two cable passes
// share a path, so the moving specular bands stay on the cable under pitch.
export function drawCable(g,w,h,point,c,glow,palette){
 if(!point||!c)return;
 const s=h/310,travel=Math.min(1,c.age/c.cast),taut=Math.min(1,Math.max(0,c.age-c.cast)*9);
 const x=w*.29,y=h*.88+Math.sin(travel*Math.PI)*6*s;
 const dx=point.X-x,dy=point.Y-y;
 // A tall wall can put the rim well above the view. Spend the whole
 // launch on the visible part and let the tip disappear past the edge.
 const fraction=Math.min(1,dx?((dx<0?-14:w+14)-x)/dx:1,dy?((dy<0?-14:h+14)-y)/dy:1);
 const sag=(14+18*(1-travel))*(1-taut)*s;
 const u=x+dx*travel*fraction,v=y+dy*travel*fraction;
 g.save();
 g.lineCap='round';
 g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+u)/2,(y+v)/2+sag,u,v);
 for(const [color,width] of [['#130e14',6],['#a7522a',4],['#ffb84c',2]]){
  g.strokeStyle=color;g.lineWidth=width*s;g.stroke()
 }
 g.setLineDash([2*s,9*s]);g.lineDashOffset=(c.age-c.cast)*125*s;
 g.strokeStyle='#fff9ce';g.stroke();g.setLineDash([]);
 glow(u,v,s*(10+14*(1-taut)),'#ffb534af');
 g.save();g.translate(u,v);g.rotate(Math.atan2(dy,dx));g.scale(s,s);
 g.fillStyle='#160f17';g.fillRect(-9,-4,12,8);
 g.fillStyle='#eb722a';g.fillRect(-8,-3,10,6);
 g.fillStyle='#fff5ab';g.fillRect(-6,-2,10,2);
 for(const side of [-1,1]){
  g.fillStyle='#1c1020';g.fillRect(-5,side*5-2,9,4);
  g.fillStyle='#a4f6ff';g.fillRect(-5,side*5-1,8,2)
 }
 g.restore();
 // Wrist-mounted spool on the left. The unoccupied right hand can fire.
 g.translate(x,y);g.rotate(Math.atan2(dy,dx)+Math.PI/2);g.scale(s,s);
 for(const [left,top,width,height,color] of [
  [-17,3,34,170,'#140f19'],[-14,6,28,165,palette[0]],[-10,9,19,154,'#302838'],
  [-14,1,28,32,'#100d17'],[-11,3,22,25,'#635461'],[-9,7,18,16,'#211926'],
  [-8,-3,16,8,'#211926'],[-6,-2,12,3,'#ffcf68'],[-8,25,16,2,palette[1]]
 ]){g.fillStyle=color;g.fillRect(left,top,width,height)}
 for(let i=0;i<3;i++){
  g.fillStyle=i/3<travel?'#ffb438':'#684836';g.fillRect(-7,9+i*5,14,3)
 }
 g.restore()
}

// First-person gauntlets. The fingertips stay at the projected lip while
// alternate hands reach along the wall. Forearms extend down off screen.
export function drawGrip(g,w,h,rim,phase,climb,palette){
 const s=h/310,up=Math.max(0,climb);
 for(const side of [-1,1]){
  const swing=side*Math.sin(phase),lift=Math.max(0,swing);
  const x=w/2+side*(94+12*swing+32*up)*s;
  const y=rim-(lift*7-22*up)*s;
  g.save();g.translate(Math.round(x),Math.round(y));g.scale(-side*s,s);
  g.rotate(-.07+.08*swing-.26*up);
  const ink='#110e17',shade='#302735',steel='#887783',edge='#dfcbb5';
  const box=(a,b,c,d,color)=>{g.fillStyle=color;g.fillRect(a,b,c,d)};
  box(-25,30,45,190,ink);box(-21,32,37,190,shade);
  box(-19,55,31,86,palette[0]);box(-18,55,6,77,palette[1]);
  box(-8,58,15,66,shade);box(-6,59,9,62,ink);
  for(let i=0;i<3;i++)box(-6,63+i*7,9,3,'#ffa035');
  box(-27,37,50,16,ink);box(-24,39,44,9,steel);box(-22,39,40,3,edge);
  box(-25,0,49,39,ink);box(-22,3,43,32,shade);
  box(17,9,13,22,ink);box(20,11,8,15,steel);box(21,12,6,4,edge);
  box(-19,13,35,18,palette[0]);box(-17,13,30,4,palette[1]);
  box(-15,21,24,7,ink);box(-12,23,17,2,steel);
  for(let finger=0;finger<4;finger++){
   const a=-25+finger*12,b=[-5,-10,-12,-8][finger]-Math.round(lift*3);
   box(a,b,13,12-b,ink);box(a+2,b+2,9,8-b,shade);
   box(a+2,b+2,9,6,steel);box(a+3,b+2,7,2,edge);
   box(a+2,1,9,7,palette[0]);box(a+3,1,7,2,palette[1])
  }
  g.restore()
 }
}
