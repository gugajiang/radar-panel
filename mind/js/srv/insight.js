// 主动发现、今日洞察：全部由本地规则算出，每条都带出处和理由。
import { DOMAINS } from './config.js';
const dn = id => DOMAINS.find(d => d.id === id)?.name || id;
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

export function discoveries(lib, store) {
  const dec = new Map(store.all('SELECT * FROM decisions').map(d => [d.key, d])); const st = store.states(); const out = []; const M = lib.map;
  const push = o => { const d = dec.get(o.key); out.push({ ...o, status: d?.status || 'new', extra: d?.extra ? JSON.parse(d.extra) : null }); };
  const linked = new Set(store.links().map(l => l.a + l.b)); const E = lib.edges.filter(e => e.k === 'text').sort((a, b) => b.w - a.w); let nRep = 0, nLink = 0, nConf = 0;
  for (const e of E) {
    const A = M.get(e.a), B = M.get(e.b); const key = [e.a, e.b].sort().join('-'); if (linked.has([e.a, e.b].sort().join(''))) continue;
    if (e.w >= .6 && nRep < 10) { nRep++; const same = A.author === B.author; push({ key: 'dup:' + key, type: 'repeat', title: same ? `《${A.title}》和《${B.title}》内容几乎一样` : `《${A.title}》和《${B.title}》讲的是同一件事`, why: `正文相似度 ${(e.w * 100).toFixed(0)}%，${same ? '可以考虑只留一篇' : `一篇是${A.author === '思维狮' ? '思维狮原文' : A.author}，一篇是${B.author === '思维狮' ? '思维狮原文' : B.author}，适合连起来`}`, docs: [e.a, e.b], w: e.w, same }); continue; }
    if (A.domain === B.domain && e.w >= .23 && nRep < 14 && A.author === B.author) { nRep++; push({ key: 'rep:' + key, type: 'repeat', title: `${dn(A.domain)}里反复在讲「${e.t[0]}」`, why: `两篇都围绕 ${e.t.join('、')}，相似度 ${(e.w * 100).toFixed(0)}%`, docs: [e.a, e.b], w: e.w }); continue; }
    if (A.domain !== B.domain && e.w >= .17 && nLink < 24) { nLink++; push({ key: 'link:' + key, type: 'link', title: `「${dn(A.domain)}」和「${dn(B.domain)}」在「${e.t[0]}」上接得上`, why: `跨领域，共同谈到 ${e.t.join('、')}，相似度 ${(e.w * 100).toFixed(0)}%`, docs: [e.a, e.b], w: e.w }); }
    if (A.published && B.published && nConf < 8 && e.w >= .15) { const gap = Math.abs(new Date(A.published) - new Date(B.published)) / 864e5; if (gap >= 120) { nConf++; const [o, n] = A.published < B.published ? [A, B] : [B, A]; push({ key: 'conf:' + key, type: 'conflict', title: `隔了 ${Math.round(gap)} 天，作者又写了一次「${e.t[0]}」`, why: `${o.published} 和 ${n.published} 各写过一篇。说法有没有变，要让 AI 比对或自己对照着读`, docs: [o.id, n.id], w: e.w }); } }
  }
  for (const D of DOMAINS) { const l = lib.docs.filter(d => d.domain === D.id); if (l.length && l.length < 10) push({ key: `gap:${D.id}:${l.length}`, type: 'gap', title: `「${D.name}」只有 ${l.length} 篇`, why: `现有内容集中在 ${lib.index.topicOf(l.map(d => d.id), 4).map(x => x.t).join('、') || '零散话题'}`, docs: l.slice(0, 4).map(d => d.id) }); }
  const now = Date.now();
  for (const [id, s] of st) { const d = M.get(id); if (!d) continue; if ((s.fav || s.later) && !s.read_at && s.fav_at && now - s.fav_at > 7 * 864e5) push({ key: `forgot:${id}:${s.fav_at}`, type: 'forgot', title: `《${d.title}》收藏后还没读`, why: `${Math.floor((now - s.fav_at) / 864e5)} 天前收藏`, docs: [id] }); }
  return out;
}

/** 同一天打开多少次都是同一组，第二天换新；优先没读过的，三篇来自三个领域。 */
export function daily(lib, store, day = today()) {
  const st = store.states(); const pool = lib.docs.filter(d => d.author !== '剪藏' && d.len > 600 && !/^(更新必看|🎉)/.test(d.title)); const rank = d => hash(day + d.id) / 2 ** 32 + (st.get(d.id)?.read_at ? 1 : 0);
  const key = 'daily:' + day; let picks = store.kv(key, null)?.filter(id => lib.map.has(id));
  if (!picks || picks.length < 3) { const used = new Set(); picks = []; for (const d of pool.sort((a, b) => rank(a) - rank(b))) { if (used.has(d.domain)) continue; used.add(d.domain); picks.push(d.id); if (picks.length === 3) break; } store.setKv(key, picks); }
  const pairs = lib.edges.filter(e => lib.map.get(e.a).domain !== lib.map.get(e.b).domain && e.w > .15 && e.w < .6 && e.t.length >= 3); const e = pairs[hash(day + 'pair') % (pairs.length || 1)];
  const insight = e && { docs: [e.a, e.b], terms: e.t, w: e.w, quotes: [e.a, e.b].map(id => ({ id, text: quote(lib, id, e.t) })), ai: store.kv('insight:' + day, null) };
  return { day, picks, insight };
}
export function quote(lib, id, terms) {
  let best = '', bs = -1; for (const p of lib.index.pass) if (p.doc === id) for (const s of p.text.match(/[^。！？!?]+[。！？!?]?/g) || []) { if (s.length < 18 || s.length > 120) continue; let n = 0; for (const t of terms) if (s.includes(t)) n += 2; if (n) n += 1 - Math.abs(s.length - 50) / 100; if (n > bs) { bs = n; best = s.trim(); } }
  return best;
}
