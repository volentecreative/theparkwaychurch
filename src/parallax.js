/* Parallax drift for media in [vci-parallax="true"] (case-insensitive); [vci-parallax-rate] overrides RATE. Off for reduced motion and phones. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var RATE = 0.15; // must stay <= the 15% of extra image height built in Webflow
  // looked up per frame: depth-parallax.js may swap <img> for <img-auto-parallax>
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
      if (r.bottom < 0 || r.top > vh) return; // off screen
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
