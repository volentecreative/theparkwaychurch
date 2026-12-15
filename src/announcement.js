/* Announcement bar [vci-announcement="bar"]: sets --announcement-height (nav's sticky offset); removed with 0 when empty. */
(function () {
  var bar = document.querySelector('[vci-announcement="bar"]');
  var root = document.documentElement.style;
  var item = bar && bar.querySelector('.w-dyn-item');
  if (!item || !item.textContent.trim()) {
    if (bar) bar.remove();
    root.setProperty('--announcement-height', '0px');
    return;
  }
  // Real href gets .is-linked (hover style); empty or "#" drops the href.
  var link = item.querySelector('[vci-announcement="link"]');
  if (link) {
    var href = (link.getAttribute('href') || '').trim();
    if (!href || href === '#') link.removeAttribute('href');
    else link.classList.add('is-linked');
  }
  function measure() { root.setProperty('--announcement-height', bar.offsetHeight + 'px'); }
  measure();
  addEventListener('resize', measure);
})();
