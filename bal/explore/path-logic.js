// Career path explorer: pure logic over data/explore/careers.json (no DOM, no network).
// A node can lift its children into its parent's options ("flat"), or point to other nodes for its next step ("go").
import { norm } from './courses-logic.js';

export function indexTree(tree) {
  const byId = new Map(); const parent = new Map();
  const walk = (nodes, par) => nodes.forEach((n) => { byId.set(n.id, n); parent.set(n.id, par ? par.id : null); walk(n.c || [], n); });
  walk(tree, null);
  return { byId, parent };
}
const goList = (n) => (Array.isArray(n.go) ? n.go : n.go ? [n.go] : []);

// Options shown after choosing `node`. Follows "go" links; lifts "flat" children one level.
export function childrenOf(node, idx) {
  let kids = [];
  const targets = goList(node);
  if (targets.length) targets.forEach((id) => { const t = idx.byId.get(id); if (t) kids = kids.concat(t.c || []); });
  else kids = node.c || [];
  const out = [];
  for (const k of kids) { if (k.flat) out.push(...childrenOf(k, idx)); else out.push(k); }
  return out;
}
// A node is a "choice" (opens a next step) when it has options of its own; otherwise it is an end point (role, note).
export const hasOptions = (node, idx) => childrenOf(node, idx).length > 0;
export const isEndPoint = (node, idx) => !hasOptions(node, idx);

export function relatedCourses(node, idx, acc = new Set(), seen = new Set()) {
  if (seen.has(node.id)) return acc; seen.add(node.id);
  (node.cr || []).forEach((id) => acc.add(id));
  childrenOf(node, idx).forEach((k) => relatedCourses(k, idx, acc, seen));
  return acc;
}
export function starts(tree) { return tree.filter((n) => n.id && !n.id.includes('.')); }

// Search every node by words in its title / note / entry text. Returns up to `limit` hits with their breadcrumb.
export function searchNodes(tree, q, idx, limit = 12) {
  const toks = norm(q).split(' ').filter(Boolean);
  if (!toks.length) return [];
  const hits = [];
  const walk = (nodes) => nodes.forEach((n) => {
    const hay = norm([n.t, n.s, n.x].join(' '));
    if (toks.every((t) => hay.includes(t))) hits.push({ node: n, name: norm(n.t), crumbs: crumbsTo(n.id, idx) });
    walk(n.c || []);
  });
  walk(tree);
  hits.sort((a, b) => (toks.every((t) => a.name.includes(t)) ? 0 : 1) - (toks.every((t) => b.name.includes(t)) ? 0 : 1));
  return hits.slice(0, limit);
}
export function crumbsTo(id, idx) {
  const out = []; let cur = id;
  while (cur) { const n = idx.byId.get(cur); if (!n) break; out.unshift(n); cur = idx.parent.get(cur); }
  return out;
}
// Path of nodes to show for a node: ancestors, skipping "flat" containers.
export const pathFor = (id, idx) => crumbsTo(id, idx).filter((n) => !n.flat);
export function validPathTree(doc) {
  const ok = (n, d) => n && typeof n.t === 'string' && typeof n.id === 'string' && d <= 8
    && (n.c === undefined || (Array.isArray(n.c) && n.c.every((k) => ok(k, d + 1))));
  return !!doc && doc.schemaVersion === 1 && Array.isArray(doc.tree) && doc.tree.length > 0 && doc.tree.every((n) => ok(n, 1));
}
/* ---------- college lists (data/explore/colleges/<state>.json) ---------- */
export const stateSlug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function validColleges(doc) {
  return !!doc && doc.schemaVersion === 1 && typeof doc.state === 'string' && Array.isArray(doc.colleges)
    && doc.colleges.every((c) => c && typeof c.name === 'string' && typeof c.district === 'string' && typeof c.city === 'string');
}
export function districtsOf(doc) { return [...new Set(doc.colleges.map((c) => c.district))].sort((a, b) => a.localeCompare(b, 'en')); }
export function citiesOf(doc, district) { return [...new Set(doc.colleges.filter((c) => !district || c.district === district).map((c) => c.city))].sort((a, b) => a.localeCompare(b, 'en')); }
// A college matches the chosen courses when it lists none (general) or shares at least one course id.
export function filterColleges(doc, { district = '', city = '', courseIds = null } = {}) {
  return doc.colleges.filter((c) => (!district || c.district === district) && (!city || c.city === city)
    && (!courseIds || !courseIds.size || !Array.isArray(c.courses) || !c.courses.length || c.courses.some((id) => courseIds.has(id))));
}
export function safeCollegeUrl(u) {
  try { const x = new URL(String(u)); return x.protocol === 'https:' && !x.username && !x.password ? x.href : ''; } catch (e) { return ''; }
}
