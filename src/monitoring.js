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
  // Temporary release check. Only arm while the opt-in panel has focus.
  const expires = Date.parse('2026-12-28T21:15:00Z');
  let probe = false, pageId = false;
  panel.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.isTrusted && event.shiftKey && ['Digit8','Digit9'].includes(event.code) &&
        Date.now() < expires && platform === 'itch') {
      probe = true;
      pageId = event.code === 'Digit8';
      panel.querySelector('span').textContent =
        'Test '+platform+' launch with one GA4 test event using '+(pageId ? 'a random per-page ID?' : 'the default ID?');
      accept.textContent = 'Send test';
    }
  });
  document.addEventListener('keydown', onPlay);
  document.getElementById('stage').addEventListener('pointerdown', dismiss);
  decline.onclick = dismiss;
  accept.onclick = () => {
    dismiss();
    if (probe && Date.now() >= expires) return;
    const report = document.createElement('output');
    let ga = 'waiting', client = 'pending', runtime = 'pending';
    const show = () => { report.textContent = platform+' / GA4 '+ga+' / client '+client+' / tag '+runtime+' / '+document.visibilityState; };
    if (probe) {
      panel.replaceChildren(report);
      document.body.append(panel);
      show();
    }
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(analytics);
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', analytics, {allow_google_signals:false,allow_ad_personalization_signals:false,
      page_location:location.origin + '/',cookie_expires:0,platform,
      ...(probe ? {send_page_view:false} : {}),
      ...(pageId ? {client_id:crypto.randomUUID()} : {})});
    const send = gameEvents(gtag,platform);
    if (probe) {
      tag.onerror = () => { ga = 'script blocked'; show(); };
      tag.onload = () => { if (ga === 'waiting') ga = 'script loaded'; show(); };
      send('telemetry_test',{kind:'launch_check'});
      gtag('get',analytics,'client_id',value=>{ client = value ? 'ready' : 'absent'; show(); });
      setTimeout(() => {
        runtime = window.dataLayer.push === Array.prototype.push ? 'queue only' : 'active';
        show();
      }, 3500);
      const observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          const url = new URL(entry.name);
          if (!url.hostname.endsWith('.google-analytics.com') && !url.hostname.endsWith('.analytics.google.com')) continue;
          if (url.searchParams.get('tid') !== analytics || url.searchParams.get('en') !== 'telemetry_test') {
            ga = 'collection request without matching event in URL';
            show();
            continue;
          }
          ga = 'request platform='+(url.searchParams.get('ep.platform') === platform ? platform : 'missing or unexpected');
          if (entry.responseStatus) ga += ' HTTP '+entry.responseStatus;
          show();
          observer.disconnect();
        }
      });
      observer.observe({type:'resource',buffered:true});
      setTimeout(() => observer.disconnect(),30000);
    } else {
      send('game_open',{kind:platform === 'website' ? 'direct' : platform});
      ready(send);
    }
    document.head.append(tag);
    if (probe) return;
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
