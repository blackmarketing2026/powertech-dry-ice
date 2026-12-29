(function () {
  'use strict';
  const menu = document.querySelector('.menu-toggle');
  const nav = document.getElementById('main-nav');
  if (menu && nav) menu.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  });

  // Preserve the existing consent key and consent-gated GTM installation.
  const key = 'ppc-cookie-consent';
  let consent = null;
  try { consent = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  let loadedGtm = false;
  function applyConsent(record) {
    window.ppConsent = record;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('consent', 'update', {
      analytics_storage: record.analytics ? 'granted' : 'denied',
      ad_storage: record.marketing ? 'granted' : 'denied',
      ad_user_data: record.marketing ? 'granted' : 'denied',
      ad_personalization: record.marketing ? 'granted' : 'denied'
    });
    document.dispatchEvent(new CustomEvent('pp-consent-update', { detail: record }));
    if (!loadedGtm && (record.analytics || record.marketing)) {
      loadedGtm = true;
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-KL7S6F4C';
      document.head.appendChild(script);
    }
  }

  const banner = document.getElementById('cookie-banner');
  const overlay = document.getElementById('cookie-overlay');
  const settings = document.getElementById('cookie-settings');
  const categories = document.getElementById('cookie-categories');
  const analytics = document.getElementById('cat-analytics');
  const marketing = document.getElementById('cat-marketing');
  let previousFocus;
  function openBanner(showSettings = false) {
    previousFocus = document.activeElement;
    overlay.hidden = banner.hidden = false;
    categories.hidden = !showSettings;
    settings.setAttribute('aria-expanded', String(showSettings));
    analytics.checked = !!consent?.analytics;
    marketing.checked = !!consent?.marketing;
    document.getElementById('cookie-reject').focus();
  }
  function saveConsent(analyticsAllowed, marketingAllowed) {
    consent = { necessary: true, analytics: analyticsAllowed, marketing: marketingAllowed, ts: Date.now() };
    try { localStorage.setItem(key, JSON.stringify(consent)); } catch {}
    applyConsent(consent);
    overlay.hidden = banner.hidden = true;
    if (previousFocus && previousFocus !== document.body) previousFocus.focus();
  }
  if (banner) {
    settings.addEventListener('click', () => {
      categories.hidden = !categories.hidden;
      settings.setAttribute('aria-expanded', String(!categories.hidden));
    });
    document.getElementById('cookie-reject').addEventListener('click', () => saveConsent(false, false));
    document.getElementById('cookie-accept').addEventListener('click', () => saveConsent(true, true));
    document.getElementById('cookie-save').addEventListener('click', () => saveConsent(analytics.checked, marketing.checked));
    document.querySelectorAll('.cookie-settings-link').forEach(button => button.addEventListener('click', () => openBanner(true)));
    banner.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const focusable = [...banner.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])')].filter(el => el.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    if (consent && typeof consent.analytics === 'boolean' && typeof consent.marketing === 'boolean') applyConsent(consent);
    else openBanner();
  }

  const form = document.getElementById('contact-form');
  if (form) {
    const service = form.elements.service;
    const requested = new URLSearchParams(location.search).get('leistung');
    if (requested && [...service.options].some(option => option.value === requested)) service.value = requested;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      const status = form.querySelector('.form-status');
      const data = Object.fromEntries(new FormData(form).entries());
      // The existing mail endpoint accepts name, company, email, phone, mode and message.
      // Include the service in the message to preserve the established server contract.
      data.message = 'Leistung: ' + service.selectedOptions[0].textContent + '\n\n' + data.message;
      delete data.service;
      button.disabled = true;
      button.textContent = 'Wird gesendet …';
      status.textContent = '';
      status.className = 'form-status';
      try {
        const response = await fetch('/api/contact', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) throw new Error(result.error || 'Anfrage konnte nicht gesendet werden.');
        const selected = service.value;
        form.reset();
        service.value = selected;
        status.textContent = 'Vielen Dank! Deine Anfrage wurde versendet.';
        status.classList.add('success');
      } catch (error) {
        status.textContent = error.message === 'Failed to fetch' ? 'Verbindungsfehler. Bitte versuche es erneut oder ruf uns an.' : error.message;
        status.classList.add('error');
      } finally {
        button.disabled = false;
        button.textContent = 'Unverbindliche Anfrage senden';
      }
    });
  }
})();
