#!/usr/bin/env node
// The simple way to update Explore news: paste headlines and links, run one command.
//   npm run news                          (asks you to paste lines, then asks before publishing)
//   npm run news -- --clear-placeholders  (removes the sample "Placeholder" items)
// Each line:   Headline text | https://official-site/link
// Only sites listed in data/explore/sources.json (type "curated") are accepted. Nothing is fetched from the internet.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { idFor, stripHtml, validateItem, parseHttps, hostAllowed, classify, stableJson } from './lib.mjs';
import { runFetch } from './fetch-feeds.mjs';
import { validateAll } from './validate.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

export async function addNews({ dataDir = path.join(ROOT, 'data', 'explore'), rulesDir = HERE, lines, lang = 'en', states = ['all'], date, now = new Date(), log = console.log }) {
  const today = now.toISOString().slice(0, 10);
  const sources = JSON.parse(await readFile(path.join(dataDir, 'sources.json'), 'utf8')).sources.filter((s) => s.type === 'curated' && s.enabled);
  const rules = JSON.parse(await readFile(path.join(rulesDir, 'keywords.json'), 'utf8'));
  const curFile = path.join(dataDir, 'curated.json');
  const cur = JSON.parse(await readFile(curFile, 'utf8'));
  const added = []; const rejected = [];
  for (const raw of lines.map((l) => l.trim()).filter(Boolean)) {
    const cut = raw.lastIndexOf('|');
    if (cut < 1) { rejected.push(`${raw.slice(0, 50)}: use  Headline | link`); continue; }
    const title = stripHtml(raw.slice(0, cut)).slice(0, 200); const url = raw.slice(cut + 1).trim();
    const u = parseHttps(url);
    if (!u) { rejected.push(`${title.slice(0, 40)}: link must start with https://`); continue; }
    const src = sources.find((s) => hostAllowed(u.hostname, s.domains));
    if (!src) { rejected.push(`${title.slice(0, 40)}: site ${u.hostname} is not allowed yet. Add it as a curated source in data/explore/sources.json first`); continue; }
    const cls = classify(title, rules);
    const item = { id: idFor(url), title, date: date || today, checkedOn: today, source: src.name, sourceId: src.id, url, lang, states, levels: ['any'], topics: cls.topics, kind: cls.kind, summary: '' };
    const errs = validateItem(item, src, { curated: true });
    if (errs.length) { rejected.push(`${title.slice(0, 40)}: ${errs.join('; ')}`); continue; }
    cur.items = cur.items.filter((x) => x.id !== item.id); cur.items.push(item); added.push(item);
  }
  await writeFile(curFile, stableJson(cur));
  await runFetch({ dataDir, rulesDir, noNetwork: true, summaryFile: null, log: () => {} });
  const problems = await validateAll(dataDir);
  rejected.forEach((r) => log('NOT ADDED: ' + r));
  return { added, rejected, problems };
}
export async function clearPlaceholders({ dataDir = path.join(ROOT, 'data', 'explore'), rulesDir = HERE } = {}) {
  const f = path.join(dataDir, 'curated.json'); const cur = JSON.parse(await readFile(f, 'utf8'));
  const n = cur.items.length; cur.items = cur.items.filter((x) => x.placeholder !== true);
  await writeFile(f, stableJson(cur));
  await runFetch({ dataDir, rulesDir, noNetwork: true, summaryFile: null, log: () => {} });
  return n - cur.items.length;
}

async function ask(rl, q) { return new Promise((r) => rl.question(q, r)); }
async function main() {
  if (process.argv.includes('--clear-placeholders')) { console.log(`Removed ${await clearPlaceholders()} placeholder item(s).`); return; }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('Paste one line per news item:   Headline | https://official-link   (press Enter on an empty line when done)');
  const lines = []; for (;;) { const l = await ask(rl, '> '); if (!l.trim()) break; lines.push(l); }
  if (!lines.length) { console.log('Nothing pasted.'); rl.close(); return; }
  const lang = (await ask(rl, 'Language of these headlines [en]: ')).trim() || 'en';
  const st = (await ask(rl, 'State(s), comma separated, or Enter for all India: ')).trim();
  const states = st ? st.split(',').map((x) => x.trim()).filter(Boolean) : ['all'];
  const r = await addNews({ lines, lang, states });
  console.log(`\nAdded ${r.added.length} item(s).`); r.added.forEach((i) => console.log(`  [${i.kind}] ${i.title}`));
  if (r.problems.length) { console.log('\nDATA PROBLEM (not publishing):'); r.problems.slice(0, 5).forEach((p) => console.log('  ' + p)); rl.close(); process.exit(1); }
  if (!r.added.length) { rl.close(); return; }
  const go = (await ask(rl, '\nPublish to the website now? (y/n): ')).trim().toLowerCase();
  rl.close();
  if (go !== 'y') { console.log('Not published. Later run:  git add -A && git commit -m "news" && git push'); return; }
  const git = (a) => spawnSync('git', a, { cwd: ROOT, stdio: 'inherit' });
  git(['add', 'data/explore']); git(['commit', '-m', `news: ${new Date().toISOString().slice(0, 10)}`]);
  const push = git(['push']);
  console.log(push.status === 0 ? '\nDone. The site updates in about a minute. Reload twice.' : '\nPush failed. Open GitHub Desktop and click Push origin.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
