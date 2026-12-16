// The offline game and local builds never initialize external services.
export function offerMonitoring() {
  const analytics = import.meta.env.VITE_GA_MEASUREMENT_ID;
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (location.origin !== 'https://riftburn.tsilva.eu' || !analytics || !dsn ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const panel = document.createElement('aside');
  panel.setAttribute('aria-label','Optional diagnostics');
  panel.innerHTML = '<span>Allow Google Analytics visit statistics and Sentry error reports for this session?</span>' +
    '<button type="button">No thanks</button><button type="button">Allow</button>';
  document.body.append(panel);
  const [decline, accept] = panel.querySelectorAll('button');
  const dismiss = () => {
    panel.remove();
    document.removeEventListener('keydown', onPlay);
    document.querySelector('canvas').removeEventListener('pointerdown', dismiss);
  };
  const onPlay = event => {
    if (!panel.contains(event.target) && ['Enter','Space','Escape'].includes(event.code)) dismiss();
  };
  panel.addEventListener('keydown', event => event.stopPropagation());
  document.addEventListener('keydown', onPlay);
  document.querySelector('canvas').addEventListener('pointerdown', dismiss);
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
      page_location:location.origin + '/',cookie_expires:0});
    document.head.append(tag);
    import('@sentry/browser').then(({init}) => init({
      dsn, environment:'production', release:document.documentElement.dataset.dplId,
      sendDefaultPii:false, maxBreadcrumbs:0, tracesSampleRate:0,
      beforeSend(event) {
        delete event.user;
        delete event.request;
        return event;
      }
    })).catch(() => {});
  };
}
