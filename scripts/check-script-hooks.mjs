// Fails if a script finds page elements by a Webflow class name instead of a vci- attribute.
// Rule (CLAUDE.md): classes are for styling and get renamed; scripts hook onto [vci-*] attributes.
// Allowed in selectors: Webflow's own runtime classes (w-*), state classes (is-*), and classes a
// script creates itself (listed in OWNED). Usage: node scripts/check-script-hooks.mjs
import { readFileSync, readdirSync } from 'node:fs';

const OWNED = new Set(['checklist_list', 'checklist_item', 'checklist_icon', 'checklist_text', 'button_shine']);
const allowed = (cls) => /^(w-|w--|is-)/.test(cls) || OWNED.has(cls);

const dir = new URL('../src/', import.meta.url);
const problems = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith('.js'))) {
  const lines = readFileSync(new URL(file, dir), 'utf8').split('\n');
  lines.forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, '');
    // selector strings passed to querySelector(All) / closest / matches
    for (const m of code.matchAll(/(?:querySelectorAll|querySelector|closest|matches)\(\s*(['"`])((?:(?!\1).)*)\1/g)) {
      for (const [, cls] of m[2].matchAll(/\.([a-zA-Z][\w-]*)/g)) {
        if (!allowed(cls)) problems.push(`${file}:${i + 1}  selector uses .${cls}`);
      }
      if (/\[class[*^$~|]?=/.test(m[2])) problems.push(`${file}:${i + 1}  selector matches on class text`);
    }
    for (const [, cls] of code.matchAll(/classList\.contains\(\s*['"]([^'"]+)['"]/g)) {
      if (!allowed(cls)) problems.push(`${file}:${i + 1}  classList.contains('${cls}')`);
    }
    if (/className\)?\.match\(/.test(code)) problems.push(`${file}:${i + 1}  reads meaning from className`);
  });
}

if (problems.length) {
  console.error('Scripts must find elements by vci- attributes, not class names:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('Script hooks OK: no class-name selectors.');
