/* Directions: the footer component holds one Webflow-built narthex drawer, [vci-modal="drawer"][vci-modal-key="directions"]
   (Google Maps / Apple Maps buttons). Any button whose "Open Modal" prop is "directions" is its trigger
   ([vci-modal="open"][vci-modal-key="directions"]).
   Phones (767px and down): narthex modal runs it as a real bottom sheet (scrim, swipe down to dismiss, focus trap,
   scroll lock); this file stays out of the way.
   768px and up: the drawer's vci-modal-inline makes narthex leave it alone, and this file shows it as a small menu
   centred right below the button (above it if there's no room), following it while the page scrolls. .is-open shows
   it there (style panel); click outside, Esc, or the button again closes it.
   No script: the button's own Google Maps link still works. */
(function () {
  var host = document.querySelector('[vci-modal="drawer"][vci-modal-key="directions"]');
  if (!host) return;
  var desk = matchMedia('(min-width: 768px)');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var panel = host.querySelector('[vci-modal="part"]') || host;
  var TRIGGER = '[vci-modal="open"][vci-modal-key="directions"]';
  var GAP = 8, EDGE = 12;
  var anchor = null;

  function place() {
    if (!anchor) return;
    var r = anchor.getBoundingClientRect(), w = host.offsetWidth, h = host.offsetHeight;
    var left = Math.min(Math.max(r.left + r.width / 2 - w / 2, EDGE), innerWidth - w - EDGE); // centred under the button
    var top = r.bottom + GAP;
    if (top + h > innerHeight - EDGE && r.top - GAP - h >= EDGE) top = r.top - GAP - h;
    host.style.left = left + 'px';
    host.style.top = top + 'px';
  }

  function open(t, keyboard) {
    if (anchor) close(false);
    anchor = t;
    host.classList.add('is-open');
    place();
    t.setAttribute('aria-expanded', 'true');
    if (!reduce.matches && panel.animate) {
      panel.animate([{ transform: 'translateY(-0.25rem)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 160, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
    if (keyboard) { var first = host.querySelector('a[href]'); if (first) first.focus({ preventScroll: true }); }
  }

  function close(refocus) {
    if (!anchor) return;
    var t = anchor;
    anchor = null;
    host.classList.remove('is-open');
    host.style.left = host.style.top = '';
    t.setAttribute('aria-expanded', 'false');
    if (refocus && host.contains(document.activeElement)) t.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (e) {
    if (!desk.matches) return; // phones: narthex
    var t = e.target.closest && e.target.closest(TRIGGER);
    if (t) {
      e.preventDefault();
      if (anchor === t) close(false); else open(t, e.detail === 0);
      return;
    }
    if (anchor && !host.contains(e.target)) close(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && anchor) close(true); });
  addEventListener('scroll', function () { place(); }, { passive: true });
  addEventListener('resize', function () { if (!desk.matches) close(false); else place(); });
})();
