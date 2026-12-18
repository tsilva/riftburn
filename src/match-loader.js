// Hover, keyboard selection and play share one preparation. A failed transfer
// can be retried. Cancelling a pending start never starts a match later.
export function matchLoader(prepare,dialog){
 const status=dialog.querySelector('p');
 let pending,ready=false,assets,request=0;
 function warm(){
  return pending??=prepare().then(result=>{
   assets=result;
   ready=true;
   return true
  }).catch(()=>{
   pending=null;
   return false
  })
 }
 dialog.querySelector('button').onclick=()=>dialog.close();
 async function start(play){
  if(ready)return play(assets);
  const id=++request;
  status.textContent='Loading match…';
  dialog.showModal();
  const ok=await warm();
  if(!dialog.open||request!==id)return;
  if(!ok){
   status.textContent='Could not load the match. Go back and try again.';
   return
  }
  dialog.close();
  play(assets)
 }
 return {warm,start}
}
