// Orthographic, articulated armour. Bake only the angle and pose currently needed.
const cache = new Map();
export function model(suit, theta, step, air, firing, palette) {
  const turn = Math.round(theta * 8 / Math.PI) & 15;
  const phase = air ? 4 : Math.floor(step) & 3;
  const key = [suit,palette[0],turn,phase,+firing].join('/');
  if (cache.has(key)) return cache.get(key);
  const c=document.createElement('canvas');
  c.width=104; c.height=104;
  const g=c.getContext('2d'), faces=[];
  const a=turn*Math.PI/8, cs=Math.cos(a), sn=Math.sin(a);
  const [armor,light,dark,visor]=palette;
  const black='#110e17', metal='#514b56', edge='#908892', sole='#24202b';
  function block(x,y,z,w,h,d,color,tilt=0) {
    const points=[];
    for (let i=0;i<8;i++) {
      const u=x+(i&1?w:-w)/2, v=(i&2?h:-h)/2, t=(i&4?d:-d)/2;
      const b=z+t*Math.cos(tilt)-v*Math.sin(tilt);
      const depth=u*sn+b*cs;
      points.push([52+u*cs-b*sn, y+v*Math.cos(tilt)+t*Math.sin(tilt)+depth*.105, depth]);
    }
    for (const [ids,tone] of [[[0,1,5,4],1.3], [cs>0?[4,5,7,6]:[1,0,2,3],.65+.37*Math.abs(cs)], [sn>0?[1,3,7,5]:[0,4,6,2],.54+.33*Math.abs(sn)]]) {
      const pts=ids.map(i=>points[i]);
      const fill='#'+color.slice(1).match(/../g).map(s=>Math.min(255,Math.round(parseInt(s,16)*tone)).toString(16).padStart(2,'0')).join('');
      faces.push({pts,fill,depth:pts.reduce((v,p)=>v+p[2],0)/4});
    }
  }
  const stride=[0,1,0,-1,.86][phase], bob=air?-3:-Math.abs(stride)*2;
  for (const side of [-1,1]) {
    const run=stride*side, foot=run*11;
    block(side*9,67+bob,foot*.42,13,19,14,metal,run*.53);
    block(side*10,74+bob,foot+5,12,10,7,armor);
    block(side*10,83+bob,foot,13,17,14,dark,-run*.23);
    block(side*10,84+bob,foot+7,10,12,3,armor);
    block(side*10,92+bob,foot+3,15,8,21,sole);
    block(side*10,91+bob,foot+12,14,4,4,edge);
  }
  const body=(x,y,z,...args)=>block(x,y+bob,z,...args);
  body(0,47,0,26,28,18,sole);
  body(0,39,0,33,19,21,dark);
  body(0,38,10,29,12,6,armor);
  body(0,38,14,6,7,2,light);
  body(0,57,0,30,6,21,black);
  body(0,57,11,8,5,3,edge);
  body(0,40,-13,22,25,11,metal);
  for (const s of [-1,1]){
    body(s*6,39,-19,4,16,2,visor);
    body(s*21,40,2,11,19,13,metal);
    body(s*21,33,0,suit===1?20:16,suit===3?10:14,21,armor);
    body(s*21,29,0,16,3,20,light);
    body(s*18,48,11,11,11,20,dark);
    body(s*14,47,20,9,10,9,sole);
    if (suit===1) body(s*24,23,-2,5,13,6,edge);
    if (suit===2) body(s*14,37,-12,7,32,8,armor);
    if (suit===3) body(s*11,14,-3,4,21,6,armor);
  }
  body(0,18,1,22,19,20,dark);
  body(0,14,1,23,11,21,armor);
  body(0,18,12,20,7,3,black);
  body(0,18,14,17,3,1,visor);
  body(0,25,11,12,8,6,metal);
  for (let i=-1;i<=1;i++) body(i*3,25,15,1.5,6,1,black);
  if(suit===0) body(0,10,0,6,11,23,light);
  if(suit===1){
    body(0,12,12,26,6,4,armor);
    for(const s of [-1,1])body(s*10,12,15,3,3,2,edge);
  }
  if(suit===2){
    for(const s of [-1,1])body(s*13,14,0,4,19,7,light);
    body(6,18,15,8,6,3,visor)
  }
  if(suit===3)body(0,13,12,5,8,4,armor);
  body(0,45,21,28,9,10,metal);
  body(5,44,28,11,11,21,sole);
  body(5,41,28,9,3,21,edge);
  body(5,44,39,7,7,3,black);
  body(5,44,41,4,4,1,visor);
  if(firing){body(5,44,44,11,12,6,'#ff7014');body(5,44,47,6,7,4,'#ffffb6')}
  for(const {pts,fill} of faces.sort((l,r)=>l.depth-r.depth)){
    g.beginPath();
    for(const [x,y] of pts)g.lineTo(Math.round(x),Math.round(y));
    g.closePath();g.strokeStyle='#15101a';g.lineWidth=1.5;g.stroke();g.fillStyle=fill;g.fill();
  }
  if(cache.size>=160)cache.delete(cache.keys().next().value);
  cache.set(key,c);
  return c;
}
