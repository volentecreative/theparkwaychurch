/* Light GA4 usage data: how far people scroll, which sections they see, and what they click.
   Property G-YDK1C8Y5BF (the old Squarespace site's, so history carries over). Loads only on
   theparkwaychurch.com and never when the browser sends Global Privacy Control or Do Not Track.
   Do not also turn on GA in Webflow Site settings → Integrations: page views would count twice.
   Test anywhere with ?ga_debug: events print to the console and nothing is sent.

   Events (mark * as key events in GA4 Admin → Events):
     page_view          automatic, with content_group = home | article | sermon | <first path segment>
     scroll_depth       { percent: 25 | 50 | 75 | 100 }
     section_view       { section }  a section mostly on screen for a second, once per page
     link_click         { link_text, link_url, link_type, location }
                        link_type: internal | jump | external | directions | give | connect | email | phone
     get_directions *   { location }
     give_click *       { location }
     connect_click *    { location }
     faq_open           { question }
     media_play         { media_title, mode: listen | watch }
     form_success *     { form }
   Register section, percent, link_type, location, question and form as custom dimensions. */
(function () {
  'use strict';
  var ID = 'G-YDK1C8Y5BF';
  var w = window, d = document, nav = navigator;
  var debug = /[?&]ga_debug\b/.test(location.search);
  if (!debug && !/(^|\.)theparkwaychurch\.com$/.test(location.hostname)) return;
  if (!debug && (nav.globalPrivacyControl === true || nav.doNotTrack === '1' || w.doNotTrack === '1')) return;
  if (w.parkwayAnalytics) return;
  w.parkwayAnalytics = true;

  var path = location.pathname;
  var group = path === '/' ? 'home' : /^\/articles\//.test(path) ? 'article' : /^\/media\//.test(path) ? 'sermon' : path.split('/')[1];

  var send;
  if (debug) {
    send = function (name, params) { console.log('[ga]', name, params || {}); };
    send('page_view', { content_group: group });
  } else {
    w.dataLayer = w.dataLayer || [];
    w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
    w.gtag('js', new Date());
    w.gtag('config', ID, { content_group: group, allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = d.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    d.head.appendChild(s);
    send = function (name, params) { w.gtag('event', name, params || {}); };
  }

  function clean(t, n) { return (t || '').replace(/\s+/g, ' ').trim().slice(0, n || 80); }

  // Where on the page something is: nav, footer, or the section's id / class name / heading.
  function where(el) {
    if (el.closest('.nav_component')) return 'nav';
    if (el.closest('footer, .footer_component')) return 'footer';
    var sec = el.closest('section, [class*="section_"]');
    return sec ? sectionName(sec) : 'page';
  }
  function sectionName(sec) {
    if (sec.id) return sec.id;
    var m = String(sec.className).match(/section_([a-z0-9-]+)/);
    if (m) return m[1];
    var h = sec.querySelector('h1, h2, h3');
    return h ? clean(h.textContent, 60) : 'section';
  }

  // Clicks
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a) {
      var href = a.getAttribute('href'), url;
      try { url = new URL(href, location.href); } catch (err) { return; }
      var type =
        a.matches('[vci-modal-key="directions"]') || /google\.[a-z.]+\/maps|maps\.apple\.com/.test(url.href) ? 'directions' :
        /subsplash\.com\/.*give|\/give\b/.test(url.href) ? 'give' :
        url.protocol === 'mailto:' ? 'email' :
        url.protocol === 'tel:' ? 'phone' :
        url.host !== location.host ? 'external' :
        url.pathname === path && url.hash ? 'jump' :
        /^\/connect\b/.test(url.pathname) ? 'connect' : 'internal';
      var loc = where(a);
      send('link_click', {
        link_text: clean(a.innerText || a.textContent) || clean(a.getAttribute('aria-label')),
        link_url: type === 'email' || type === 'phone' ? url.protocol : (url.host === location.host ? url.pathname + url.hash : url.host + url.pathname).slice(0, 100),
        link_type: type,
        location: loc
      });
      if (type === 'directions') send('get_directions', { location: loc });
      if (type === 'give') send('give_click', { location: loc });
      if (type === 'connect') send('connect_click', { location: loc });
    }
    var toggle = e.target.closest && e.target.closest('.accordion_toggle');
    if (toggle) {
      setTimeout(function () {
        if (toggle.getAttribute('aria-expanded') !== 'false') send('faq_open', { question: clean(toggle.innerText || toggle.textContent, 100) });
      }, 0);
    }
  }, true);

  // Scroll depth
  var marks = [25, 50, 75, 100], hit = {};
  function depth() {
    var max = d.documentElement.scrollHeight - innerHeight;
    var pct = max > 0 ? (scrollY / max) * 100 : 100;
    marks.forEach(function (m) {
      if (!hit[m] && pct >= m - 1) { hit[m] = true; send('scroll_depth', { percent: m }); }
    });
  }
  var ticking = false;
  addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; depth(); });
  }, { passive: true });

  // Sections seen: half the section, or half the screen, visible for a second.
  if ('IntersectionObserver' in w) {
    var timers = new Map();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var sec = en.target;
        var seen = en.intersectionRatio >= 0.5 || en.intersectionRect.height >= innerHeight * 0.5;
        if (seen && !timers.has(sec)) {
          timers.set(sec, setTimeout(function () {
            send('section_view', { section: sectionName(sec) });
            io.unobserve(sec);
          }, 1000));
        } else if (!seen && timers.has(sec)) {
          clearTimeout(timers.get(sec));
          timers.delete(sec);
        }
      });
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    Array.prototype.forEach.call(d.querySelectorAll('main section, main [class*="section_"]'), function (sec) {
      if (!sec.parentElement.closest('section, [class*="section_"]')) io.observe(sec);
    });
  }

  // Sermon audio / video plays (first play of each)
  var played = new WeakSet();
  d.addEventListener('play', function (e) {
    var m = e.target;
    if (played.has(m)) return;
    played.add(m);
    var h1 = d.querySelector('h1');
    send('media_play', { media_title: clean(h1 && h1.textContent, 100), mode: m.tagName === 'VIDEO' ? 'watch' : 'listen' });
  }, true);

  // Webflow form success
  Array.prototype.forEach.call(d.querySelectorAll('.w-form-done'), function (done) {
    var form = done.parentElement && done.parentElement.querySelector('form');
    var name = form && (form.getAttribute('data-name') || form.getAttribute('name')) || 'form';
    var sent = false;
    new MutationObserver(function () {
      if (!sent && getComputedStyle(done).display !== 'none') { sent = true; send('form_success', { form: name }); }
    }).observe(done, { attributes: true, attributeFilter: ['style'] });
  });
})();
