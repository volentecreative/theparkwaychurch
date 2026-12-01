/* Parallax: [vci-parallax="true"] (bound to a component's Parallax prop) (Webflow writes "True"/"False", so the match ignores case) holds a photo that drifts down
   slower than the page as its section scrolls away. The room for the drift is built in Webflow: the
   image is taller than its frame and starts shifted up (home-hero_image: height 115%, top -15%), so
   RATE must stay at or under that 15%. vci-parallax-rate overrides it (0–1). Off under reduced motion, and
   on phones (767px and down), where scroll-linked transforms judder; there the image's small-breakpoint
   styles drop the extra room (top 0, height 100%), so nothing is cropped for a drift that never happens. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var RATE = 0.15;
  // Looked up on every frame: depth-parallax.js may swap the <img> for <img-auto-parallax> after load.
  var MEDIA = 'img-auto-parallax, img, picture, video';
  function media(it) { return it.el.querySelector(MEDIA); }
  var items = Array.prototype.map.call(document.querySelectorAll('[vci-parallax="true" i]'), function (el) {
    var rate = parseFloat(el.getAttribute('vci-parallax-rate'));
    return el.querySelector(MEDIA) && { el: el, rate: isNaN(rate) ? RATE : Math.min(Math.max(rate, 0), 1) };
  }).filter(Boolean);
  if (!items.length) return;

  var phone = matchMedia('(max-width: 767px)');
  var queued = false;
  function update() {
    queued = false;
    if (phone.matches) return;
    var vh = innerHeight;
    items.forEach(function (it) {
      var r = it.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return; // off screen: leave it where it is
      var y = Math.min(Math.max(-r.top, 0), r.height) * it.rate;
      var m = media(it); if (m) m.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
    });
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  function arm() {
    items.forEach(function (it) {
      var m = media(it); if (!m) return;
      m.style.willChange = phone.matches ? '' : 'transform';
      if (phone.matches) m.style.transform = '';
    });
    queue();
  }
  if (phone.addEventListener) phone.addEventListener('change', arm);
  arm();
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
})();
