import {arcadeHeading} from './recap-view.js';
import {drawControlPrompt} from './control-prompt.js';

// Square illustrations put the central relic at different heights.
const focusY={mint:.055,orchard:.19,meridian:.065};
const ivory=['#fff7d9','#ffe6aa'],gold='#ffbf59';
export function createConnectionView({art,logo,recapArt,rect,poly,glow,gradient,heavy,txt,portrait,loadPortal}){
 let portal,pending;
 function diamond(x,y,r){
  poly(gold,x-r,y,x,y-r,x+r,y,x,y+r)
 }
 return function draw(g,w,h,room,destination,suit,touch,time){
  const center=w/2,margin=Math.round(w*.07),pulse=.5+.5*Math.sin(time*4);
  const retry=room.status==='RECONNECTING';
  const gate=destination&&recapArt.peek(destination.sheet);
  // Warm the portal alongside map-specific art, after the shared match
  // download. An initial handshake failure can also need it before a map.
  if((destination||retry)&&!pending){
   pending=loadPortal().then(image=>{portal=image}).catch(()=>{})
  }
  const image=gate||(retry&&portal);
  const detail=g.canvas.width/w;
  function title(text,x,y,height,width,colors=ivory,centered=false){
   return arcadeHeading({rect,gradient},g,text,x,y,height,width,colors,detail,centered)
  }
  function menu(x,y){
   if(touch)return;
   g.save();g.translate(x,y);g.scale(1.34,1.34);
   drawControlPrompt({rect,txt},0,-9,[[{key:'ESC'}],'MENU'],true);
   g.restore()
  }
  if(image){
   // Keep the relic in view when cropping square chamber art to landscape.
   const width=Math.max(w,h*image.width/image.height),height=width*image.height/image.width;
   g.save();
   g.imageSmoothingEnabled=true;
   const focus=gate?(focusY[destination.sheet]??.31):.46;
   g.drawImage(image,(w-width)/2,(h-height)*focus,width,height);
   g.restore();
  }else art();
  const hint=touch?'Tap pause for menu.':'Escape for menu.';
  // Keep the cover intact while decoding. Never pair a map title with
  // another arena, even for the frame between an assignment and its art.
  if(gate){
   const line=Math.round(h*.75);
   rect(0,line-56,w,h-line+56,gradient(line-56,h-line+56,'#07081600','#080919af','#070613d6'));
   rect(margin,line,w-2*margin,1,gold);
   glow(center,line,10+4*pulse,'#ff9d40');diamond(center,line,4);
   heavy('JOINING ARENA',margin,line+12,1.6,gold,'left',2);
   for(let i=0;i<3;i++)heavy('>',margin+166+i*11,line+11,1.8,i===Math.floor(time*5)%3?'#fffad6':gold);
   title(destination.name,margin,line+46,29,w-2*margin-(touch?0:112));
   menu(w-margin-47,line+46);
   return 'Joining arena. '+destination.name+'. '+hint
  }
  if(retry){
   if(portal)glow(center,h*.46,13+pulse*19,'#fff8a7ad');
   const y=h*.75;
   rect(0,y-52,w,h-y+52,gradient(y-52,h-y+52,'#18052100','#180521a6','#19051b54'));
   title(room.status,center,y,30,w*.8,['#fff6d4','#ffde99','#ff8747'],true);
   const count='ATTEMPT '+room.attempt+' OF '+room.attemptLimit;
   heavy(count,center,y+24,1.8,gold,'center',2);
   for(const side of [-1,1]){
    diamond(center+side*116,y+30,4);
    rect(center+side*145-21,y+30,42,1,gold)
   }
   menu(center,h-26);
   return 'Reconnecting. '+count+'. '+hint
  }
  const arena=room.code?'PRIVATE ARENA':'PUBLIC ARENA',full=room.status==='ALL ARENAS FULL';
  const y=Math.round(h/2);
  g.drawImage(logo,margin-5,y-101,202,60);
  diamond(margin+5,y-31,5);
  heavy(arena,margin+16,y-36,1.6,gold,'left',2);
  rect(margin+177,y-31,51,1,gold);
  const status=room.status||'CONNECTING';
  const width=title(status,margin,y+2,29,Math.min(w*.46,full?304:220));
  for(let i=0;i<3;i++)rect(margin+width+9+i*14,y+6,8,8,i===Math.floor(time*4)%3?gold:'#ad511d');
  if(full)heavy('AUTO RETRY',margin,y+44,2,gold);
  else{
   const face=portrait(suit,room.color);
   if(face){
    rect(margin,y+31,46,42,gold);
    g.drawImage(face,0,0,face.height*1.1,face.height,margin+1,y+32,44,40)
   }
   heavy(room.nickname,margin+(face?56:0),y+45,2.3,'#fff4d2')
  }
  menu(margin+44,h-34);
  return arena+'. '+status+'. '+(full?'Auto retry':room.nickname)+'. '+hint
 }
}
