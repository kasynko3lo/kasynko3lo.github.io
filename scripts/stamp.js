// Wpisuje numer wersji do version.json oraz do adresów skryptów/stylów w public/*.html (?v=...).
// Dzięki temu telefon zawsze pobiera nowe pliki po aktualizacji, a pwa.js wie, kiedy odświeżyć stronę.
const fs = require('fs'), path = require('path');
const v = String(process.env.GITHUB_SHA || process.env.COMMIT_REF || Date.now()).slice(0, 10);
const dir = 'public';
fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({ v }) + '\n');
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.html'))) {
  const p = path.join(dir, f);
  const s = fs.readFileSync(p, 'utf8').replace(/((?:src|href)="(?!https?:|\/\/)[A-Za-z0-9_-]+\.(?:js|css))"/g, (m, a) => a + '?v=' + v + '"');
  fs.writeFileSync(p, s);
}
console.log('Wersja: ' + v);
