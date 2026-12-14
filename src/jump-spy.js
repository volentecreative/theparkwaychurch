/* Jump nav active state: inside [vci-jump="list"], the link whose #target was last passed (top within 10rem of the top of the screen, so short sections are not skipped) gets .is-current and aria-current; on the phone bar it is also scrolled into view sideways, and in a desktop list that scrolls (short screens) up or down.
   Glide: when the list has a hover glide ([vci-highlight="glide"]), a copy of it (vci-jump="marker") draws the current fill and slides between links as the page scrolls; links get .is-pill so their own current fill steps aside (without JS they keep it).
   Phone menu: when the nav also holds [vci-jump="toggle"], its [vci-jump="num"] and [vci-jump="label"] mirror the current link (first child, last child), and the list sits in a narthex drawer (vci-modal="drawer") that closes when a link is tapped. */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll('[vci-jump="list"]'), function (list) {
    var items = [];
    Array.prototype.forEach.call(list.querySelectorAll('a[href^="#"]'), function (a) {
      var t = document.getElementById(a.getAttribute('href').slice(1));
      if (t) items.push({ a: a, t: t });
    });
    if (!items.length) return;
    var cur = null, queued = false;
    var nav = list.closest('nav') || list.parentNode;
    var toggle = nav.querySelector('[vci-jump="toggle"]');
    var num = toggle && toggle.querySelector('[vci-jump="num"]');
    var label = toggle && toggle.querySelector('[vci-jump="label"]');
    var drawer = list.closest('[vci-modal="drawer"]');
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
    var glide = list.querySelector('[vci-highlight="glide"]'), marker = null;
    if (glide) {
      marker = glide.cloneNode(false);
      marker.removeAttribute('vci-highlight');
      marker.removeAttribute('style');
      marker.classList.remove('is-active', 'is-instant');
      marker.setAttribute('vci-jump', 'marker');
      list.insertBefore(marker, glide);
      items.forEach(function (it) { it.a.classList.add('is-pill'); });
    }
    function mark(instant) {
      if (!marker) return;
      if (!cur || !cur.a.offsetWidth) { marker.classList.remove('is-active'); return; }
      var r = cur.a.getBoundingClientRect(), f = list.getBoundingClientRect();
      var shown = marker.classList.contains('is-active');
      marker.classList.toggle('is-instant', !!instant || !shown || !!(reduce && reduce.matches));
      marker.style.width = r.width + 'px';
      marker.style.height = r.height + 'px';
      marker.style.transform = 'translate(' + (r.left - f.left + list.scrollLeft) + 'px,' + (r.top - f.top + list.scrollTop) + 'px)';
      marker.classList.add('is-active');
    }

    function mirror(it) {
      if (!toggle) return;
      var kids = it.a.children;
      if (num && kids.length > 1) num.textContent = kids[0].textContent.trim();
      if (label) label.textContent = (kids.length ? kids[kids.length - 1] : it.a).textContent.trim();
    }
    function inDrawer() { return drawer && drawer.getAttribute('vci-modal-state') === 'open'; }
    if (drawer) {
      list.addEventListener('click', function (e) {
        if (e.target.closest('a[href^="#"]') && inDrawer() && window.vci && vci.modal) vci.modal.close(drawer, false);
      });
      drawer.addEventListener('vci:modal:close', function () { queue(); });
      drawer.addEventListener('vci:modal:open', function () {
        requestAnimationFrame(function () {
          if (!cur) return;
          var r = cur.a.getBoundingClientRect(), f = list.getBoundingClientRect();
          list.scrollTop += r.top - f.top - (f.height - r.height) / 2;
          mark(true);
        });
      });
    }

    function update() {
      queued = false;
      // the open drawer locks page scroll, which would read as "nothing passed"
      if (inDrawer()) return;
      var line = 10 * parseFloat(getComputedStyle(document.documentElement).fontSize), next = null;
      items.forEach(function (it) { if (it.t.getBoundingClientRect().top <= line) next = it; });
      // past the end of the last gathering: nothing is current
      if (next === items[items.length - 1]) {
        var host = list.closest('section');
        if (host && host.getBoundingClientRect().bottom < line) next = null;
      }
      if (next === cur) return;
      if (cur) { cur.a.classList.remove('is-current'); cur.a.removeAttribute('aria-current'); }
      cur = next;
      mirror(cur || items[0]);
      mark(false);
      if (!cur) return;
      cur.a.classList.add('is-current');
      cur.a.setAttribute('aria-current', 'location');
      var r = cur.a.getBoundingClientRect(), f = list.getBoundingClientRect();
      if (!drawer && list.scrollWidth > list.clientWidth) {
        list.scrollTo({ left: list.scrollLeft + r.left - f.left - (f.width - r.width) / 2, behavior: 'smooth' });
      } else if (list.scrollHeight > list.clientHeight && (r.top < f.top || r.bottom > f.bottom)) {
        // desktop list taller than a short screen scrolls inside itself: keep the current link in it
        list.scrollTo({ top: list.scrollTop + r.top - f.top - (f.height - r.height) / 2, behavior: 'smooth' });
      }
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', function () { queue(); mark(true); });
    if (document.fonts) document.fonts.ready.then(function () { mark(true); });
    update();
  });
})();
