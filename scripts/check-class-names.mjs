// Flags page-named Webflow classes used on another page.
// Rule (CLAUDE.md): a class used on more than one page is named for what it
// does (page-nav_, lead-statement_), never for the page it was first built on.
// Usage: node scripts/check-class-names.mjs [base-url]
const base = (process.argv[2] || 'https://theparkwaychurch.webflow.io').replace(/\/$/, '');
// Folders named for a CMS collection describe their content, not a page: allowed anywhere.
const collections = new Set(['media', 'events', 'articles', 'authors', 'tags', 'faqs', 'series', 'documents', 'history']);

const get = async (path) => {
  const r = await fetch(base + path, { redirect: 'follow' });
  return r.ok ? r.text() : '';
};

// Every internal page linked from the home page (nav, footer, buttons).
const home = await get('/');
const paths = new Set(['/']);
for (const [, href] of home.matchAll(/href="(\/[a-z0-9\-\/]*)"/g)) paths.add(href.replace(/\/$/, '') || '/');

// Words that name each page: slug words, slug initials ("cg"), "home" for /.
const pageWords = (path) => {
  if (path === '/') return ['home'];
  return path.split('/').filter(Boolean).flatMap((seg) => {
    const words = seg.split('-');
    return [...words, words.map((w) => w[0]).join('')];
  });
};

const usedOn = {};
for (const path of paths) {
  const html = path === '/' ? home : await get(path);
  for (const [, list] of html.matchAll(/class="([^"]*)"/g)) {
    for (const c of list.split(/\s+/)) {
      if (c.includes('_')) (usedOn[c] ||= new Set()).add(path);
    }
  }
}

const owners = {};
for (const path of paths) for (const w of pageWords(path)) if (w.length > 1) (owners[w] ||= new Set()).add(path);

let bad = 0;
for (const [cls, where] of Object.entries(usedOn).sort()) {
  const folder = cls.split('_')[0];
  if (collections.has(folder)) continue;
  const own = owners[folder.split('-')[0]];
  if (!own) continue;
  const elsewhere = [...where].filter((p) => !own.has(p));
  if (elsewhere.length) {
    bad++;
    console.log(`${cls}: named for ${[...own].join(', ')} but used on ${elsewhere.join(', ')}`);
  }
}
console.log(bad ? `\n${bad} page-named class(es) used elsewhere. Rename to what they do.` : `OK: ${paths.size} pages, no page-named classes shared.`);
process.exitCode = bad ? 1 : 0;
