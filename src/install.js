// Only offer installation when the browser supplies a native prompt.
export function setupInstall(view,button){
 if(view.top!==view||view.matchMedia('(display-mode: standalone)').matches)return;
 let pending;
 function clear(){
  pending=null;
  button.hidden=true
 }
 view.addEventListener('beforeinstallprompt',event=>{
  if(typeof event.prompt!=='function')return;
  event.preventDefault();
  pending=event;
  button.hidden=false
 });
 view.addEventListener('appinstalled',clear);
 button.addEventListener('click',async()=>{
  if(!pending)return;
  // A prompt is single-use, even when dismissed. Wait for a fresh offer.
  const offer=pending;
  clear();
  try{
   await offer.prompt()
  }catch{
   // The browser may have withdrawn the offer. Keep the menu playable.
  }
 })
}
