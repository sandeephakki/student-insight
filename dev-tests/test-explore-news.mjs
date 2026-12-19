// `npm run news` logic: paste lines -> curated.json -> month files. Temp folder only.
import { readFileSync, mkdtempSync, cpSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addNews, clearPlaceholders } from '../scripts/explore/news.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.error('FAIL', m); } };
const d = mkdtempSync(path.join(tmpdir(), 'news-')); cpSync(path.join(ROOT, 'data/explore'), d, { recursive: true });
const feedItems = () => readdirSync(path.join(d, 'feed')).flatMap((f) => JSON.parse(readFileSync(path.join(d, 'feed', f), 'utf8')).items);
const now = new Date('2026-11-27T05:00:00Z');
const r = await addNews({ dataDir: d, now, log: () => {}, lines: [
  'Scholarship portal opens for school students | https://pib.gov.in/PressReleasePage.aspx?PRID=111',
  'NEET exam last date extended | https://www.ugc.gov.in/notice/1',
  'No pipe here',
  'Fake news | https://news.example.com/x',
  'Insecure | http://pib.gov.in/a',
  'Hindi item | https://pib.gov.in/PressReleasePage.aspx?PRID=112'] , lang: 'en', states: ['all'] });
ok(r.added.length === 3, 'three good lines added (got ' + r.added.length + ')');
ok(r.rejected.length === 3, 'three bad lines rejected with a reason');
ok(r.rejected.some((x) => x.includes('not allowed yet')) && r.rejected.some((x) => x.includes('https')) && r.rejected.some((x) => x.includes('Headline | link')), 'reasons are clear');
ok(r.problems.length === 0, 'data stays valid: ' + r.problems.join(';'));
const got = feedItems();
ok(got.some((i) => i.title.startsWith('Scholarship portal') && i.date === '2026-11-27' && i.sourceId === 'pib-manual' && i.topics.includes('scholarship')), 'item in the month file with today\'s date, source and auto topic');
ok(got.some((i) => i.title.startsWith('NEET exam') && i.kind === 'deadline'), 'auto kind from the headline (last date -> deadline)');
const before = feedItems().length;
await addNews({ dataDir: d, now, log: () => {}, lines: ['Scholarship portal opens for school students | https://pib.gov.in/PressReleasePage.aspx?PRID=111'] });
ok(feedItems().length === before, 'same link twice = still one item');
const n = await clearPlaceholders({ dataDir: d });
ok(n === 10 && !feedItems().some((i) => i.placeholder), 'placeholders cleared (10) and gone from the feed');
console.log(`explore news tests: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
