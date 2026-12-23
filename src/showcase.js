import poster from './solo-poster.jpg?inline';
import styles from './showcase.css?inline';

// Set only after the six approved videos have a public playlist.
const playlistId='';
const gameURL='https://riftburn.tsilva.eu/';

export function show(logo,art,loadVideo){
 const sheet=document.createElement('style');
 sheet.textContent=styles;
 document.head.append(sheet);
 document.body.className='showcase';
 document.body.innerHTML=`
 <main>
  <header>
   <h1 aria-label="Riftburn"></h1>
   <p>Two minutes. One arena.</p>
  </header>
  <div class="feature">
   <div class="intro">
    <h2>The Crucible</h2>
    <span>Solo playthrough</span>
   </div>
   <div class="film">
    <button class="watch" type="button" aria-label="Watch The Crucible solo playthrough, 40 seconds">
     <img alt="" width="800" height="450">
     <svg aria-hidden="true" viewBox="0 0 64 64"><path d="M24 17v30l24-15z"/></svg>
     <span>0:40</span>
    </button>
    <video playsinline controls preload="none" aria-label="The Crucible solo playthrough" hidden></video>
   </div>
   <p class="notice" role="status"></p>
   <div class="desktop">
    <svg aria-hidden="true" viewBox="0 0 36 32"><path d="M2 3h32v21H2zM13 29h10M18 24v5M3 19h30"/></svg>
    <div><h2>Play on desktop</h2><p>Grab a keyboard and mouse. No install or account needed.</p></div>
   </div>
   <button class="copy" type="button">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 8h11v13H9zM15 5V3H4v13h2"/></svg>
    <span aria-live="polite">Copy game link</span>
   </button>
   <input class="address" type="url" aria-label="Game link" readonly hidden>
  </div>
 </main>`;
 const el=selector=>document.querySelector(selector);
 el('header').prepend(art);
 logo.setAttribute('aria-hidden','true');
 el('h1').append(logo);
 const watch=el('.watch'),video=el('video'),notice=el('.notice'),address=el('.address');
 el('.watch img').src=poster;
 video.poster=poster;
 address.value=gameURL;
 address.onclick=()=>address.select();
 if(playlistId){
  const link=document.createElement('a');
  link.href='https://www.youtube.com/playlist?list='+encodeURIComponent(playlistId);
  link.textContent='Watch all six arenas on YouTube ↗';
  link.rel='noreferrer';
  notice.after(link)
 }
 function failed(){
  video.hidden=true;watch.hidden=false;watch.disabled=false;
  notice.textContent='Couldn’t load the video. Check your connection and try again.'
 }
 video.onerror=failed;
 video.onplaying=()=>{notice.textContent=''};
 watch.onclick=async()=>{
  watch.disabled=true;notice.textContent='Loading playthrough…';
  try{
   video.src=(await loadVideo()).default;
  }catch{
   // A failed module request can stay cached until the page reloads.
   watch.disabled=false;
   watch.setAttribute('aria-label','Reload preview');
   watch.onclick=()=>location.reload();
   notice.textContent='Download failed. Tap play to reload the preview.';
   return
  }
  video.hidden=false;watch.hidden=true;
  video.focus({preventScroll:true});
  try{await video.play()}catch(error){
   // The user gesture can expire while the movie downloads.
   if(error.name==='NotAllowedError')notice.textContent='Tap play on the video to start.';
   else if(error.name==='AbortError')notice.textContent='';
   else failed()
  }
 };
 let reset;
 el('.copy').onclick=async()=>{
  const label=el('.copy span');
  clearTimeout(reset);
  try{
   await navigator.clipboard.writeText(gameURL);
   address.hidden=true;
   label.textContent='Link copied';
   reset=setTimeout(()=>{label.textContent='Copy game link'},2600)
  }catch{
   address.hidden=false;
   address.focus();address.select();
   label.textContent='Press and hold the link to copy'
  }
 }
}
