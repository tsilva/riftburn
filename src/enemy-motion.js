// Fixed exposures in degrees. Each drawing moves as one piece, including
// the weapon, eye lights and weak point. No mesh or neighboring tile.
const steps=[0,3,0,-2,0,-3,0,2];
const banks=[0,6,0,3,0,-6,0,-3];
const actions={
 8:[2,0],9:[4],10:[2,0,-3,-5,-6],11:[0,5,3,1,-2],12:[-7,-4,-1],13:[0],
 14:[-3,-6],15:[0,8],16:[0,5],17:[0,-3],18:[0]
};

export function poseEnemy(img,id,pixels,scratch){
 const {width:w,height:h,tier,yaw,frame,motion=0}=img;
 const flying=frame<14&&(tier===4||id===1&&tier===3);
 const degrees=frame<8?(flying?banks:steps)[frame]:actions[frame][motion];
 if(!degrees&&!yaw)return (x,y)=>[x,y];

 // A half-facing has constant foreshortening across the entire drawing.
 // Apply it once before the rigid roll, without bending individual strips.
 const angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const widthScale=(yaw?Math.cos(Math.PI/8):1);
 const cx=(w-1)/2,cy=(h-1)/2;
 const out=new Uint32Array(pixels.buffer),src=scratch.source;
 src.set(out);
 let x0=cx+yaw*5,y0=cy;
 if(degrees){
  // Roll on the lowest opaque pixel. Airborne sprites bank about their
  // center instead. Keep horns, wings and long barrels inside the tile.
  let left=w,right=-w,top=h,bottom=-h,base=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if((src[y*w+x]>>>24)<128)continue;
   const u=(x-cx)*widthScale,v=y-cy,a=u*c-v*s,b=u*s+v*c;
   left=Math.min(left,a);right=Math.max(right,a);
   top=Math.min(top,b);bottom=Math.max(bottom,b);base=y
  }
  if(base>=0){
   if(!flying){
    x0+=s*(base-cy);
    y0=base-bottom
   }
   x0=Math.max(-left,Math.min(w-1-right,x0));
   y0=Math.max(-top,Math.min(h-1-bottom,y0))
  }
 }
 // Inverse mapping gives each output pixel exactly one nearest texel.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=Math.round(cx+((x-x0)*c+(y-y0)*s)/widthScale);
  const v=Math.round(cy+(y-y0)*c-(x-x0)*s);
  out[y*w+x]=u>=0&&u<w&&v>=0&&v<h?src[v*w+u]:0
 }
 return (x,y)=>[x0+(x-cx)*widthScale*c-(y-cy)*s,y0+(x-cx)*widthScale*s+(y-cy)*c]
}
