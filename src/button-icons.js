/* Button icons: sets Material Symbols names on [vci-icon] spans, loads only those icons as one font; [vci-icon-side="right"] replaces the left span. */
(function () {
  var spans = Array.prototype.slice.call(document.querySelectorAll('[vci-icon]'));
  var names = {};
  spans.forEach(function (el) {
    var name = (el.getAttribute('vci-icon') || '').trim().toLowerCase().replace(/\s+/g, '_');
    var right = el.parentElement && el.parentElement.querySelector('[vci-icon-side="right"]');
    if (!/^[a-z0-9_]+$/.test(name) || (right && right !== el)) { el.remove(); return; }
    el.textContent = name;
    names[name] = true;
  });
  var list = Object.keys(names).sort(); // Google requires alphabetical icon_names
  if (!list.length) return;
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0' +
    '&icon_names=' + list.join(',') + '&display=block';
  document.head.appendChild(link);
  spans.forEach(function (el) { if (el.isConnected) el.classList.add('material-symbols-rounded', 'is-loaded'); });
})();
