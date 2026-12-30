// 网页版的替身后台：接口和本机服务同名，数据来自解密后的内容，你的记录存在这台设备的浏览器里。
import { TextIndex } from './srv/text.js';
import { DOMAINS } from './srv/config.js';
import * as ins from './srv/insight.js';

const KEY = 'mosWeb', BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', GAP = [1, 1, 3, 7, 16, 35];
const empty = () => ({ v: 1, state: {}, notes: [], links: [], learn: {}, decisions: {}, activity: [], kv: {}, seq: 1 });
const plus = (day, n) => new Date(new Date(day + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);

export function start(core, study, { image, lock }) {
  DOMAINS.splice(0, DOMAINS.length, ...core.domains); const t0 = performance.now(); const docs = core.docs, map = new Map(docs.map(d => [d.id, d])), index = new TextIndex(docs);
  const read = () => { try { const x = JSON.parse(localStorage[KEY]); return x?.v === 1 ? { ...empty(), ...x } : empty(); } catch { return empty(); } }; let R = read();
  // 同一浏览器开两个标签页时，每次改动前先读最新的，免得互相盖掉
  const edit = f => { R = read(); const r = f(R); if (R.activity.length > 4000) R.activity = R.activity.slice(-4000); try { localStorage[KEY] = JSON.stringify(R); } catch { throw new Error('浏览器存不下了，去设置里备份后清理'); } return r; };
  const touch = (id, f) => { const s = R.state[id] ||= { id, fav: 0, archive: 0, later: 0, read_at: null, opens: 0, last_open: null, fav_at: null }; return Object.assign(s, f); }, act = (kind, id) => { R.activity.push({ at: Date.now(), kind, id: id || '' }); };
  const store = { states: () => new Map(Object.entries(R.state)), links: () => R.links, all: () => Object.entries(R.decisions).map(([key, d]) => ({ key, ...d })), kv: (k, d) => R.kv[k] ?? d, setKv: (k, v) => edit(r => { for (const x of Object.keys(r.kv)) if (x.startsWith('daily:') && x !== k) delete r.kv[x]; r.kv[k] = v; }) };
  const need = id => { const d = map.get(id); if (!d) throw new Error('这篇不在库里了'); return d; };
  const lib = { all: docs, docs, map, index, full: index, edges: [] };
  const wire = () => { lib.edges = core.edges.map(e => ({ ...e })); for (const l of R.links) { if (!map.has(l.a) || !map.has(l.b)) continue; const e = lib.edges.find(x => (x.a === l.a && x.b === l.b) || (x.a === l.b && x.b === l.a)); if (e) { e.k = 'confirmed'; if (l.note) e.note = l.note; } else lib.edges.push({ a: l.a, b: l.b, w: +index.sim(l.a, l.b).toFixed(3), t: index.shared(l.a, l.b), k: 'confirmed', note: l.note }); } }; wire();
  const related = (id, n = 6) => { const c = lib.edges.filter(e => e.k !== 'text' && (e.a === id || e.b === id)).map(e => ({ id: e.a === id ? e.b : e.a, w: e.w, t: e.t, k: e.k })); const has = new Set(c.map(x => x.id)); for (const [o, s] of index.nearest(index.vec[index.pos.get(id)], n + 8, id)) if (!has.has(o) && s > .06 && c.length < n + 2) c.push({ id: o, w: +s.toFixed(3), t: index.shared(id, o), k: 'text' }); return c; };
  const learned = () => Object.entries(R.learn).map(([q, l]) => { const [id, kind, k] = q.split('|'); return { id, kind, k, ...l }; }); const item = l => { const d = study[l.id]?.data; return (l.kind === 'card' ? d?.cards : d?.quiz)?.find(x => x.k === l.k); };
  const due = () => { const t = ins.today(); return learned().filter(l => l.due <= t && map.has(l.id) && item(l)).sort((a, b) => a.ok - b.ok || a.due.localeCompare(b.due) || a.at - b.at).map(l => ({ id: l.id, kind: l.kind, box: l.box, item: item(l) })); };
  const meta = ({ md, sha, ...d }) => d; const idle = { active: [], waiting: 0, failed: [], done: 0 };

  const GET = {
    '/api/boot': () => { const n = {}; for (const x of R.notes) n[x.id] = (n[x.id] || 0) + 1; return { ver: core.at, vault: '', today: ins.today(), domains: core.domains, docs: docs.map(meta), edges: lib.edges, state: Object.values(R.state), notes: Object.entries(n).map(([id, k]) => ({ id, n: k })), daily: ins.daily(lib, store), layout: R.kv.home ?? null, prefs: R.kv.prefs ?? {}, index: { took, at: core.at, passages: index.pass.length, accuracy: { top1: 0, top3: 0 }, skipped: [] }, ai: { on: false, why: '在网页版里用不了' }, studies: Object.keys(study), dueCards: due().length, tasks: [], unread: 0, waiting: 0 }; },
    '/api/doc': q => { const d = need(q.get('id')); edit(() => { touch(d.id, { opens: (R.state[d.id]?.opens || 0) + 1, last_open: Date.now() }); act('open', d.id); }); return { ...meta(d), sha: d.sha, md: d.md, related: related(d.id), notes: R.notes.filter(n => n.id === d.id) }; },
    '/api/study': q => { const d = need(q.get('id')); edit(() => { touch(d.id, { last_open: Date.now() }); act('open', d.id); }); const s = study[d.id]; return { ...(s || { none: true }), learn: learned().filter(l => l.id === d.id), sum: d.summary, related: related(d.id, 4), run: idle }; },
    '/api/study/hub': () => { const rows = [], began = new Map(); let quotes = 0, dropped = 0, cards = 0, quiz = 0, n = 0; for (const [id, s] of Object.entries(study)) { if (!map.has(id)) continue; n++; quotes += s.quotes; dropped += s.lost; cards += s.data.cards.length; quiz += s.data.quiz.length; for (const t of s.data.table) rows.push({ id, ...t }); } const nx = {}, t = ins.today(); for (const l of learned()) { const s = study[l.id]; if (!s) continue; const b = began.get(l.id) || { id: l.id, n: 0, ok: 0, at: 0, of: s.data.cards.length + s.data.quiz.length }; b.n++; b.ok += l.ok; b.at = Math.max(b.at, l.at); began.set(l.id, b); if (l.due > t) nx[l.due] = (nx[l.due] || 0) + 1; } return { n, rows, quotes, dropped, cards, quiz, began: [...began.values()].sort((a, b) => b.at - a.at), due: due().length, next: Object.entries(nx).sort().slice(0, 7).map(([d, k]) => ({ due: d, n: k })), pending: 0, run: idle }; },
    '/api/study/review': () => due().slice(0, 30),
    '/api/search': q => { const s = q.get('q') || ''; return { terms: index.terms4(s), hits: index.search(s, { limit: Number(q.get('n')) || 24 }) }; },
    '/api/evolve': q => { const s = q.get('q') || ''; const hits = index.search(s, { limit: 60 }), top = hits[0]?.s || 1; return { terms: index.terms4(s), hits: hits.filter(h => h.text && h.s > top * .32 && map.get(h.id).published).sort((a, b) => map.get(a.id).published.localeCompare(map.get(b.id).published)).slice(0, 24) }; },
    '/api/pair': q => { const a = need(q.get('a')).id, b = need(q.get('b')).id, t = index.shared(a, b, 10); return { w: +index.sim(a, b).toFixed(3), terms: t, quotes: t.slice(0, 5).map(x => ({ t: x, a: ins.quote(lib, a, [x]), b: ins.quote(lib, b, [x]) })).filter(x => x.a && x.b) }; },
    '/api/topics': q => { const f = q.get('from'), t = q.get('to'), l = docs.filter(d => d.published && d.published >= f && d.published <= t); return { n: l.length, topics: index.topicOf(l.map(d => d.id), 10) }; },
    '/api/activity': () => { const m = new Map(); for (const a of R.activity) { const k = day(a.at) + '|' + a.kind; m.set(k, (m.get(k) || 0) + 1); } return { days: [...m].map(([k, n]) => ({ d: k.split('|')[0], kind: k.split('|')[1], n })), items: R.activity.slice(-400).reverse(), notes: R.notes.slice().sort((a, b) => b.at - a.at) }; },
    '/api/find': () => ins.discoveries(lib, store), '/api/events': () => [], '/api/chats': () => [], '/api/tx': () => [],
  };
  const POST = {
    '/api/state': b => { need(b.id); return edit(() => { const f = {}; for (const k of ['fav', 'archive', 'later']) if (k in b) { f[k] = b[k] ? 1 : 0; if (b[k] && k !== 'archive') f.fav_at = Date.now(); } if ('read' in b) { f.read_at = b.read ? Date.now() : null; if (b.read) { f.later = 0; act('read', b.id); } } return { ...touch(b.id, f) }; }); },
    '/api/state/bulk': b => edit(() => { for (const id of b.ids) if (map.has(id)) touch(id, { fav: b.fav ? 1 : 0, fav_at: Date.now() }); return Object.values(R.state); }),
    '/api/note': b => edit(() => { if (b.del) { R.notes = R.notes.filter(n => n.nid !== b.del); return {}; } if (!map.has(b.id) || !String(b.quote || '').trim()) throw new Error('没有选中文字'); act('note', b.id); const nid = R.seq++; R.notes.push({ nid, id: b.id, quote: String(b.quote).slice(0, 2000), note: String(b.note || '').slice(0, 5000), at: Date.now() }); return { nid }; }),
    '/api/link': b => { const p = [b.a, b.b].sort(); if (p[0] === p[1] || !p.every(x => map.has(x))) throw new Error('要选两篇不同的文章'); edit(() => { R.links = R.links.filter(l => l.a !== p[0] || l.b !== p[1]); if (!b.del) { R.links.push({ a: p[0], b: p[1], note: b.note || '', origin: b.origin || '手动', at: Date.now() }); act('link', p[0]); } }); wire(); return { ok: true }; },
    '/api/find': b => { const f = ins.discoveries(lib, store).find(x => x.key === b.key); if (!f) throw new Error('这条发现已经过期'); edit(() => { R.decisions[b.key] = { status: b.status, extra: null, at: Date.now() }; }); if (b.status === 'adopted' && f.docs.length === 2) POST['/api/link']({ a: f.docs[0], b: f.docs[1], note: f.why, origin: '采纳发现' }); return { ok: true }; },
    '/api/prefs': b => edit(() => { if (b.home !== undefined) R.kv.home = b.home; if (b.prefs) R.kv.prefs = { ...R.kv.prefs, ...b.prefs }; return { ok: true }; }),
    '/api/study/grade': b => { need(b.id); if (!item(b)) throw new Error('这一条已经更新，刷新页面再试'); const r = edit(() => { const q = [b.id, b.kind, b.k].join('|'), o = R.learn[q]; const same = o && day(o.at) === day(Date.now()); const box = !b.ok ? 0 : same && o.ok ? o.box : Math.min(5, (o?.box || 0) + 1); const d = plus(ins.today(), GAP[box]); R.learn[q] = { box, due: d, n: (o?.n || 0) + 1, ok: b.ok ? 1 : 0, at: Date.now() }; act('learn', b.id); return { box, next: d }; }); return { ...r, due: due().length }; },
  };
  const took = Math.round(performance.now() - t0);

  // —— 配图：滚到眼前才取、才解密 ——
  const urls = new Map(); const load = f => { if (!urls.has(f)) urls.set(f, image(f).then(b => URL.createObjectURL(new Blob([b], { type: 'image/webp' }))).catch(e => { urls.delete(f); throw e; })); return urls.get(f); };
  const eye = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { eye.unobserve(e.target); const f = e.target.src.split('#')[1]; if (f) load(f).then(u => { if (e.target.src.endsWith('#' + f)) e.target.src = u; }, () => { e.target.alt = '配图没取到，刷新再试'; }); } }, { rootMargin: '300px' });
  const scan = n => { if (n.nodeType !== 1) return; for (const i of n.tagName === 'IMG' ? [n] : n.querySelectorAll('img')) if (i.src.startsWith(BLANK + '#')) eye.observe(i); }; new MutationObserver(L => { for (const m of L) m.addedNodes.forEach(scan); }).observe(document.body, { childList: true, subtree: true });

  return {
    built: core.day, lock,
    asset: f => { const x = core.images[f.normalize('NFC')]; return x ? `${BLANK}#${x}` : BLANK; },
    api: async (url, body) => { const u = new URL(url, 'https://x'); const f = (body === undefined ? GET : POST)[u.pathname]; if (!f) throw new Error('这个功能只有电脑版有'); return structuredClone(await f(body === undefined ? u.searchParams : body)); },
    ask: (b, cb) => { let off = false; setTimeout(() => { if (off) return; const t = performance.now(), src = []; try { for (const id of (b.docs || []).slice(0, 2)) { let n = 0; for (const p of index.pass) if (p.doc === id && n < 9000) { src.push({ id, head: p.head, text: p.text }); n += p.text.length; } } if (!src.length) for (const x of index.search(b.q, { limit: 8, perDoc: 2 })) if (x.text) src.push({ id: x.id, head: x.head, text: x.text }); src.forEach((s, i) => { s.n = i + 1; }); cb.sources?.({ sources: src, ms: Math.round(performance.now() - t), passages: index.pass.length }); edit(() => act('ask', '')); cb.done?.(src.length ? { a: '', local: true, why: '在网页版里用不了' } : { a: '', none: true }); } catch (e) { cb.error?.(e.message); } cb.end?.(); }, 0); return () => { off = true; }; },
    backup: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'mind-os-web', at: new Date().toISOString(), data: read() })], { type: 'application/json' })); a.download = `mind-os-记录-${ins.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
    check: s => { let j; try { j = JSON.parse(s); } catch { throw new Error('这不是备份文件'); } const d = j?.data; if (j?.app !== 'mind-os-web' || d?.v !== 1 || !isObj(d.state) || !isObj(d.learn) || !isObj(d.decisions) || !isObj(d.kv) || ![d.notes, d.links, d.activity].every(Array.isArray)) throw new Error('这不是 MIND OS 网页版的备份'); return { at: String(j.at), data: d, read: Object.values(d.state).filter(x => x.read_at).length, notes: d.notes.length, learn: Object.keys(d.learn).length }; },
    restore: r => { localStorage[KEY] = JSON.stringify({ ...empty(), ...r.data }); },
  };
}
