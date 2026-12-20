// Mark the actual destination, keeping the center clear for shooting.
export function drawHookMarker(g,w,h,point,fixed){
 if(!point)return;
 const x=Math.round(point.X),y=Math.round(point.Y)-(fixed?3:12);
 if(x<10||x>w-10||y<13||y>h-10||
    (Math.abs(x-w/2)<25&&y>h*.51-18&&y<h*.51+42))return;
 g.save();g.translate(x,y);
 for(const [color,width] of [['#091321',6],['#7efaff',3]]){
  g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';
  g.beginPath();g.moveTo(-7,-6);g.lineTo(0,0);g.lineTo(7,-6);g.stroke()
 }
 g.restore()
}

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
