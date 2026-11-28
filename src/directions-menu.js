/* Directions menu: any button whose "Open Modal" prop is "directions" ([data-modal-open="directions"]) opens the
   Webflow-built popover [vci-directions="menu"] (in the footer component, so it's on every page). Desktop: a small
   menu centred right below the button (above it if there's no room), following it while the page scrolls. Phones (767px and
   down): the popover's own small-breakpoint styles make it a bottom sheet, so it's left where the style panel puts it.
   Closing (click outside, Esc) is the browser's popover light dismiss. No popover support or no script: the button's
   own Google Maps link still works. */
(function () {
  var menu = document.querySelector('[vci-directions="menu"]');
  if (!menu || typeof menu.showPopover !== 'function') return;
  if (!menu.hasAttribute('popover')) menu.setAttribute('popover', 'auto');
  var sheet = matchMedia('(max-width: 767px)');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var GAP = 8, EDGE = 12;
  var anchor = null, wasOpen = false;

  function isOpen() { try { return menu.matches(':popover-open'); } catch (e) { return false; } }

  function place() {
    if (!anchor || sheet.matches) { menu.style.top = menu.style.left = ''; return; }
    var r = anchor.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
    var left = Math.min(Math.max(r.left + r.width / 2 - w / 2, EDGE), innerWidth - w - EDGE); // centred under the button
    var top = r.bottom + GAP;
    if (top + h > innerHeight - EDGE && r.top - GAP - h >= EDGE) top = r.top - GAP - h;
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }

  function open(trigger, keyboard) {
    anchor = trigger;
    menu.showPopover();
    place();
    trigger.setAttribute('aria-expanded', 'true');
    if (!reduce.matches && menu.animate) {
      menu.animate(sheet.matches
        ? [{ transform: 'translateY(1.5rem)', opacity: 0 }, { transform: 'none', opacity: 1 }]
        : [{ transform: 'translateY(-0.25rem)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: sheet.matches ? 260 : 160, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
    if (keyboard) { var first = menu.querySelector('a[href]'); if (first) first.focus({ preventScroll: true }); }
  }

  menu.addEventListener('toggle', function (e) {
    if (e.newState !== 'closed') return;
    if (anchor) anchor.setAttribute('aria-expanded', 'false');
    anchor = null;
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-modal-open="directions"]'), function (t) {
    t.setAttribute('aria-haspopup', 'dialog');
    t.setAttribute('aria-expanded', 'false');
    // Light dismiss closes the menu on pointerdown, before this click; remember it was open so the click doesn't reopen it.
    t.addEventListener('pointerdown', function () { wasOpen = isOpen() && anchor === t; });
    t.addEventListener('click', function (e) {
      e.preventDefault();
      if (wasOpen || (isOpen() && anchor === t)) { wasOpen = false; if (isOpen()) menu.hidePopover(); return; }
      if (isOpen()) menu.hidePopover();
      open(t, e.detail === 0);
    });
  });

  addEventListener('scroll', function () { if (anchor) place(); }, { passive: true });
  addEventListener('resize', function () { if (anchor) place(); });
})();
