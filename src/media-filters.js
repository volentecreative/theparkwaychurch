/* Finsweet filter bar: [vci-filters="count"] shows the checked count per dropdown (toggle gets .is-active); closed dropdowns reopen at the top after a filter change.
   Also inline [vci-filters="search"] and holding empty facets until every item has loaded. */
(function () {
  var form = document.querySelector('[fs-list-element="filters"]');
  if (!form || !form.querySelector('[vci-filters="count"]')) return;
  var dds = Array.prototype.slice.call(form.querySelectorAll('.w-dropdown'));
  var stale = [];
  var last = null;

  function isOpen(dd) { return !!dd.querySelector('.w-dropdown-toggle.w--open'); }

  function update() {
    var now = Array.prototype.map.call(form.querySelectorAll('input:checked'), function (i) {
      return i.name + '=' + (i.getAttribute('fs-list-value') || i.value);
    }).join('|');
    if (last !== null && now !== last) dds.forEach(function (dd, i) { if (!isOpen(dd)) stale[i] = true; });
    last = now;
    dds.forEach(function (dd) {
      var count = dd.querySelector('[vci-filters="count"]');
      if (!count) return;
      var n = dd.querySelectorAll('input:checked').length;
      if (count.textContent !== String(n)) count.textContent = n;
      count.classList.toggle('is-empty', !n);
      dd.querySelector('.w-dropdown-toggle').classList.toggle('is-active', !!n);
    });
  }

  dds.forEach(function (dd, i) {
    var toggle = dd.querySelector('.w-dropdown-toggle');
    var area = dd.querySelector('[vci-scroll="area"]');
    if (!toggle || !area) return;
    new MutationObserver(function () {
      if (stale[i] && isOpen(dd)) { area.scrollTop = 0; stale[i] = false; }
    }).observe(toggle, { attributes: true, attributeFilter: ['class'] });
  });

  // Inline search for dropdowns with more than SEARCH_MIN options; Enter checks the first match.
  var SEARCH_MIN = 8;
  dds.forEach(function (dd) {
    var input = dd.querySelector('[vci-filters="search"]');
    var area = dd.querySelector('[vci-scroll="area"]');
    var toggle = dd.querySelector('.w-dropdown-toggle');
    if (!input || !area || !toggle) return;
    var options = Array.prototype.slice.call(area.querySelectorAll('label'));
    if (options.length <= SEARCH_MIN) return;
    var none = dd.querySelector('[vci-filters="search-empty"]');
    var wrap = input.closest('[vci-filters="search"]') || input.parentElement;
    wrap.classList.add('is-active');
    var row = function (label) { return label.closest('.w-dyn-item') || label; };
    var name = function (label) {
      var s = label.querySelector('span:not([fs-list-element])');
      return (s || label).textContent.trim().toLowerCase();
    };
    var usable = function (label) {
      if (row(label).style.display === 'none') return false;
      if (form.classList.contains('is-loading')) return true; // facets not final yet
      return !row(label).classList.contains('is-list-emptyfacet') && !label.classList.contains('is-list-emptyfacet');
    };
    function apply() {
      var q = input.value.trim().toLowerCase(), shown = 0;
      options.forEach(function (label) {
        var hit = !q || name(label).indexOf(q) > -1;
        row(label).style.display = hit ? '' : 'none';
        if (hit) shown++;
      });
      if (none) none.classList.toggle('is-active', !shown);
      area.scrollTop = 0;
      area.dispatchEvent(new Event('scroll')); // the custom scrollbar re-measures
    }
    input.addEventListener('input', apply);
    input.addEventListener('search', apply); // Escape/clear button fire no input event
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault(); // don't submit the form
      var first = options.filter(usable)[0];
      if (first) { first.click(); input.focus({ preventScroll: true }); }
    });
    var fine = matchMedia('(pointer: fine)'); // no keyboard pop-up on touch
    var wasOpen = false;
    new MutationObserver(function () {
      var open = isOpen(dd);
      if (open === wasOpen) return; // other class changes too; act only on open/close
      wasOpen = open;
      if (open) { if (fine.matches) requestAnimationFrame(function () { input.focus({ preventScroll: true }); }); }
      else { input.value = ''; apply(); }
    }).observe(toggle, { attributes: true, attributeFilter: ['class'] });
  });

  // Hold empty-facet styling (form.is-loading) until all pages have loaded and facet counts are quiet for QUIET ms,
  // otherwise options gray and jump one by one while loading.
  var QUIET = 150; // ms
  function settle(l) {
    var loaded = false, timer;
    var done = function () { observer.disconnect(); clearTimeout(timer); form.classList.remove('is-loading'); };
    var wait = function () { clearTimeout(timer); timer = setTimeout(done, QUIET); };
    var observer = new MutationObserver(function (records) {
      if (!loaded) return;
      for (var i = 0; i < records.length; i++) {
        var el = records[i].target.nodeType === 3 ? records[i].target.parentElement : records[i].target;
        if (el && el.closest && el.closest('[fs-list-element="facet-count"]')) return wait();
      }
    });
    observer.observe(form, { subtree: true, childList: true, characterData: true });
    if (!l.loadingPaginatedItems) return done();
    l.loadingPaginatedItems.then(function () { loaded = true; wait(); });
  }

  window.FinsweetAttributes = window.FinsweetAttributes || [];
  window.FinsweetAttributes.push(['list', function (lists) {
    // Runs after every filter pass, including tag removal and Clear all.
    (lists || []).forEach(function (l) { if (l.addHook) l.addHook('filter', function (items) { setTimeout(update); return items; }); });
    if (lists && lists[0]) settle(lists[0]); else form.classList.remove('is-loading');
    form.addEventListener('change', update);
    update();
  }]);
})();
