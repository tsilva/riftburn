// The offline game and local builds never initialize external services.
export function offerMonitoring(ready) {
  const analytics = import.meta.env.VITE_GA_MEASUREMENT_ID;
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (location.origin !== 'https://riftburn.tsilva.eu' || !analytics || !dsn ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  // Capture the launch context once, before a room invite can replace the fragment.
  const platform = window === window.top ? 'website' :
    location.hash === '#platform=itch' ? 'itch' : 'embedded';
  const panel = document.createElement('aside');
  panel.setAttribute('aria-label','Optional diagnostics');
  panel.innerHTML = '<span>Allow Google Analytics for play and next-day returns, and Sentry error reports this session?</span>' +
    '<button type="button">No thanks</button><button type="button">Allow</button>';
  document.body.append(panel);
  const [decline, accept] = panel.querySelectorAll('button');
  const dismiss = () => {
    panel.remove();
    document.removeEventListener('keydown', onPlay);
    document.getElementById('stage').removeEventListener('pointerdown', dismiss);
  };
  const onPlay = event => {
    if (!panel.contains(event.target) && ['Enter','Space','Escape'].includes(event.code)) dismiss();
  };
  panel.addEventListener('keydown', event => event.stopPropagation());
  document.addEventListener('keydown', onPlay);
  document.getElementById('stage').addEventListener('pointerdown', dismiss);
  decline.onclick = dismiss;
  accept.onclick = () => {
    dismiss();
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(analytics);
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', analytics, {allow_google_signals:false,allow_ad_personalization_signals:false,
      page_location:location.origin + '/',cookie_expires:0,platform});
    const send = gameEvents(gtag,platform);
    send('game_open',{kind:platform === 'website' ? 'direct' : platform});
    ready(send);
    document.head.append(tag);
    import('@sentry/browser').then(({init}) => init({
      dsn, environment:'production', release:document.documentElement.dataset.dplId,
      initialScope:{tags:{platform}},
      sendDefaultPii:false, maxBreadcrumbs:0, tracesSampleRate:0,
      beforeSend(event) {
        delete event.user;
        delete event.request;
        return event;
      }
    })).catch(() => {});
  };
}

// Only the opt-in handler wires this to the analytics queue. Never forward
// arbitrary properties from a game object, URL or share payload.
export function gameEvents(gtag,platform,now=Date.now){
  let started=false;
  return (event,{mode,kind}={})=>{
    const params=mode?{mode,platform}:{kind,platform};
    gtag('event',event,params);
    if(event!=='match_start'||started)return;
    started=true;
    gtag('event','first_match',params);
    try{
      const key='riftburn.consentDay';
      const day=Math.floor(now()/86400000);
      const previous=Number(localStorage.getItem(key));
      if(day-previous===1)gtag('event','next_day_return',{platform});
      if(day!==previous)gtag('event','player_day',{platform});
      localStorage.setItem(key,String(day))
    }catch{ /* Storage can be disabled. */ }
  }
}
