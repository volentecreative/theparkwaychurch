/* Sticky [vci-nav="component"]: leaves with the page on scroll down, .is-hidden holds it out; returns on scroll up, top, focus, or pointer rest (desktop).
   Publishes --nav-shown on <html>: how many px of the header currently cover the top of the screen, so other sticky bars can sit below it. */
(function () {
  var nav = document.querySelector('[vci-nav="component"]');
  if (!nav) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) nav.style.transition = 'none';
  var last = 0, travel = 0, user = false;
  // Ignore scrolls before real user input (restored position, back/forward, #hash).
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) {
    addEventListener(t, function () { user = true; }, { once: true, passive: true });
  });
  // Scrolling down, out = px moved up so far (inline, no transition); once fully out, .is-hidden takes over.
  var out = 0;
  function shown() {
    var full = nav.offsetHeight + (parseFloat(getComputedStyle(nav).top) || 0);
    var px = nav.classList.contains('is-hidden') ? 0 : Math.max(full - out, 0);
    document.documentElement.style.setProperty('--nav-shown', px + 'px');
  }
  function push(px) {
    out = Math.min(Math.max(px, 0), nav.offsetHeight);
    if (out >= nav.offsetHeight) { hide(true); return; }
    nav.style.transition = 'none';
    nav.style.transform = 'translateY(' + -out + 'px)';
    shown();
  }
  function hide(on) {
    if (!on) {
      out = 0;
      nav.style.transform = '';
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) nav.style.transition = '';
    }
    if (on === nav.classList.contains('is-hidden')) { shown(); return; }
    if (on) { out = nav.offsetHeight; nav.style.transform = ''; }
    nav.classList.toggle('is-hidden', on);
    if (on && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nav.offsetWidth; // flush so the class applies with the glide off
      nav.style.transition = '';
    }
    shown();
    if (on) Array.prototype.forEach.call(nav.querySelectorAll('.w-dropdown-list.w--open'), function (l) {
      var dd = l.parentElement;
      if (!dd.contains(document.activeElement) && window.jQuery) jQuery(dd).triggerHandler('w-close');
    });
  }
  addEventListener('scroll', function () {
    var y = Math.min(Math.max(scrollY, 0), document.documentElement.scrollHeight - innerHeight);
    var d = y - last;
    last = y;
    if (!user || Math.abs(d) > innerHeight) { travel = 0; return; }
    travel = d * travel > 0 ? travel + d : d;
    if (d > 0) {
      // Above the stick point the page already carries it (e.g. announcement bar scrolling off).
      var stick = nav.parentElement.getBoundingClientRect().top + y - (parseFloat(getComputedStyle(nav).top) || 0);
      var past = y - Math.max(y - d, stick);
      if (past > 0 && !nav.classList.contains('is-hidden')) push(out + past);
    }
    else if (travel < -6 || y <= 0) hide(false);
  }, { passive: true });
  nav.addEventListener('focusin', function () { hide(false); });
  shown();
  addEventListener('resize', shown);

  // Desktop: scrolling moves the header from under a still pointer, so Webflow never sees the leave.
  // Close open dropdowns not hovered or focused; the wait avoids closing while crossing the tab/panel gap.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var STRAY_WAIT = 350, strayQueued = false;
    var closeStray = function () {
      strayQueued = false;
      if (!window.jQuery) return;
      Array.prototype.forEach.call(nav.querySelectorAll('.w-dropdown-list.w--open'), function (l) {
        var dd = l.parentElement;
        if (dd.matches(':hover') || dd.contains(document.activeElement)) return;
        jQuery(dd).triggerHandler('w-close');
      });
    };
    var queueStray = function () {
      if (strayQueued || !nav.querySelector('.w-dropdown-list.w--open')) return;
      strayQueued = true;
      setTimeout(closeStray, STRAY_WAIT);
    };
    addEventListener('scroll', queueStray, { passive: true });
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse' && !nav.contains(e.target)) queueStray();
    }, { passive: true });
  }

  // Desktop: a deliberate pointer rest where the hidden header sits brings it back.
  // Not mid-scroll, no button held, not over clickables, no modal; too-quick passes (to browser chrome) ignored.
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var DWELL = 200, QUIET = 350, MARGIN = 16, scrolled = 0, timer = 0, px = 0, py = 0;
  var CLICKABLE = 'a, button, input, select, textarea, label, summary, iframe, video, [role="button"], [tabindex]:not([tabindex="-1"])';
  addEventListener('scroll', function () { scrolled = performance.now(); cancel(); }, { passive: true });
  function cancel() { clearTimeout(timer); timer = 0; }
  function zone() { // header position when shown, plus margin
    var t = getComputedStyle(nav).transform, shift = t && t !== 'none' ? new DOMMatrix(t).m42 : 0;
    return nav.getBoundingClientRect().bottom - shift + MARGIN;
  }
  function ready(e) {
    if (!nav.classList.contains('is-hidden') || e.buttons || py > zone()) return false;
    if (performance.now() - scrolled < QUIET || document.body.style.overflow === 'hidden') return false;
    if (String(getSelection()).length) return false; // selecting text
    var under = document.elementFromPoint(px, py);
    return !(under && !nav.contains(under) && under.closest(CLICKABLE));
  }
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX; py = e.clientY;
    if (!ready(e)) { cancel(); return; }
    if (!timer) timer = setTimeout(function () { timer = 0; if (ready({ buttons: 0 })) hide(false); }, DWELL);
  }, { passive: true });
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) cancel(); }); // left the window
  addEventListener('pointerdown', cancel, { passive: true });
})();
