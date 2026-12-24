// Do not reroute a desktop when its window is narrow or a laptop has touch.
// iPadOS can present a Mac user agent even with a trackpad connected.
export function mobileDevice(view){
 const {userAgent='',userAgentData,platform,maxTouchPoints=0}=view.navigator;
 return !!userAgentData?.mobile||/Android|iPhone|iPad|iPod|Mobile|Silk\//i.test(userAgent)||
  (platform==='MacIntel'&&maxTouchPoints>1)||
  (view.matchMedia('(pointer: coarse)').matches&&!view.matchMedia('(any-pointer: fine)').matches)
}

// Switching browser device emulation after startup can change the input
// capabilities without navigating. Restart only when the route changes.
export function previewMode(view){
 const preview=mobileDevice(view);
 let restarting=false;
 function check(){
  if(restarting||mobileDevice(view)===preview)return;
  restarting=true;
  view.location.reload()
 }
 view.addEventListener('resize',check);
 for(const query of ['(pointer: coarse)','(any-pointer: fine)']){
  view.matchMedia(query).addEventListener('change',check)
 }
 return preview
}

export async function toggleFullscreen(doc){
 const root=doc.documentElement;
 const request=root.requestFullscreen||root.webkitRequestFullscreen;
 const exit=doc.exitFullscreen||doc.webkitExitFullscreen;
 if(!request||!exit)return;
 try{
  if(doc.fullscreenElement||doc.webkitFullscreenElement)await exit.call(doc);
  else await request.call(root,{navigationUI:'hide'})
 }catch{
  // A denied fullscreen request leaves the match playable in the window.
 }
}
