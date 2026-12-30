// 公共层：建节点、取数、状态、提示、弹窗、Markdown。所有页面都从这里拿东西。
export const S = { docs: [], map: new Map(), dom: new Map(), state: new Map(), edges: [], notes: new Map() };
/** 网页版的替身后台（web-static/runtime.js）。本机版是 undefined，走真正的服务。 */
export const web = globalThis.MOS;
export const asset = f => web ? web.asset(f) : '/asset/' + encodeURIComponent(f);
const bus = new EventTarget();
export const on = (t, f) => { const g = e => f(e.detail); bus.addEventListener(t, g); return () => bus.removeEventListener(t, g); };
export const emit = (t, d) => bus.dispatchEvent(new CustomEvent(t, { detail: d }));

// 条件节点常写成 cond && node；浏览器自带的插入方法会把 false 当文字显示出来，这里统一滤掉。
for (const k of ['append', 'prepend', 'replaceChildren']) { const f = Element.prototype[k]; Element.prototype[k] = function (...a) { return f.apply(this, a.filter(x => x != null && x !== false)); }; }

export function h(tag, attrs, ...kids) {
  const [, name, rest] = tag.match(/^([\w-]*)(.*)$/); const el = document.createElement(name || 'div');
  for (const m of rest.matchAll(/([.#])([\w-]+)/g)) m[1] === '.' ? el.classList.add(m[2]) : (el.id = m[2]);
  if (attrs != null && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') { for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x); }
    else if (k === 'html') el.innerHTML = v; else if (k === 'class') el.className += (el.className ? ' ' : '') + v; else if (k in el && typeof v !== 'string' && k !== 'list') el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(4).filter(x => x != null && x !== false).map(x => x.nodeType ? x : document.createTextNode(String(x)))); return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

const I = {
  command: '<circle cx="12" cy="12" r="4.2"/><ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(-25 12 12)"/>', knowledge: '<path d="M4 4v16M8 6v14M12 3v17M15.5 6.2l4 13.4"/><path d="M2.5 20.5h19"/>', universe: '<circle cx="5" cy="17" r="2"/><circle cx="12" cy="6" r="2.4"/><circle cx="19" cy="14" r="2"/><path d="M6 15.3 10.8 8M13.8 7.6 17.6 12.6M7 16.8l10-2.4"/>', intelligence: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5M5.3 5.3l2.4 2.4M16.3 16.3l2.4 2.4M5.3 18.7l2.4-2.4M16.3 7.7l2.4-2.4"/>', timeline: '<path d="M2.5 15h19"/><path d="M6 15V9M10 15v-3M14 15V5M18 15v-5"/><path d="M14 18.5v3"/>', workspace: '<rect x="3" y="4" width="5" height="16" rx="1.4"/><rect x="9.6" y="4" width="5" height="10" rx="1.4"/><rect x="16.2" y="4" width="5" height="13" rx="1.4"/>', settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  study: '<path d="M12 6.500C9.500 4.700 6.500 4.300 3 4.800v13c3.500-.5 6.500-.1 9 1.700 2.500-1.800 5.500-2.200 9-1.700v-13c-3.500-.5-6.500-.1-9 1.700ZM12 6.500v13"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.8 2H4.2L6 16Z"/><path d="M10 20.5h4"/>', plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', star: '<path d="m12 3.5 2.6 5.5 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.8L12 3.500Z"/>', later: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.300l3.400 2"/>', box: '<path d="M4 8h16v11.500H4zM3 4h18v4H3zM10 12h4"/>', link: '<path d="M9.500 14.500 14.500 9.500"/><path d="m11 6.500 1.800-1.800a4.500 4.500 0 0 1 6.400 6.400L17.500 13M13 17.500l-1.800 1.800a4.500 4.500 0 0 1-6.400-6.400L6.500 11"/>', edit: '<path d="M4 20h4L19.500 8.500l-4-4L4 16v4Z"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>', check: '<path d="m4.500 12.500 5 5 10-11"/>', next: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', focus: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', split: '<rect x="3" y="4.500" width="18" height="15" rx="2"/><path d="M12 4.500v15"/>', play: '<path d="M8 5v14l11-7L8 5Z"/>', pause: '<path d="M8 5v14M16 5v14"/>', undo: '<path d="M4 9h10a5.500 5.500 0 0 1 0 11H8"/><path d="M8 5 4 9l4 4"/>', drag: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', down: '<path d="M12 4v12M6 11l6 6 6-6M5 20.500h14"/>', eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.600"/>', card: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', flow: '<rect x="4" y="4" width="7" height="10" rx="1.500"/><rect x="4" y="16" width="7" height="4" rx="1.500"/><rect x="13" y="4" width="7" height="5" rx="1.500"/><rect x="13" y="11" width="7" height="9" rx="1.500"/>', lamp: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900V16h7v-2.100A6 6 0 0 0 12 3Z"/>', path: '<circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h6a3 3 0 0 1 0 6h-2a3 3 0 0 0 0 6h6"/>',
};
export const icon = (n, s = 18) => h('span.ic', { html: `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>` });
export const btn = (label, ic, onclick, cls = '', attrs = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...attrs }, ic && icon(ic, 16), label);
export const ibtn = (label, ic, onclick, cls = '', attrs = {}) => h('button', { type: 'button', class: 'ibtn ' + cls, 'aria-label': label, 'data-tip': label, onclick, ...attrs }, icon(ic));

// —— 取数 ——
export async function api(url, body) {
  if (web) return web.api(url, body);
  let r; try { r = await fetch(url, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json', 'x-mindos': '1' }, body: JSON.stringify(body) }); } catch { throw new Error('连不上 MIND OS 服务，确认启动窗口还开着'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `服务返回 ${r.status}`); return j;
}
export async function load() {
  const b = await api('/api/boot'); Object.assign(S, b); S.map = new Map(b.docs.map(d => [d.id, d])); S.dom = new Map([...b.domains, { id: 'inbox', name: 'Inbox 待归档', short: '待归档', color: '#8FA6BE' }, { id: 'output', name: '输出与回顾', short: '回顾', color: '#8FA6BE' }].map(d => [d.id, d]));
  S.lib = b.docs.filter(d => d.kind === 'doc'); S.state = new Map(b.state.map(s => [s.id, s])); S.notes = new Map(b.notes.map(n => [n.id, n.n])); S.near = new Map(); S.studies = new Set(b.studies);
  for (const e of b.edges) { for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) { if (!S.near.has(x)) S.near.set(x, []); S.near.get(x).push({ id: y, e }); } } return S;
}
export const st = id => S.state.get(id) || {};
export const isRead = id => !!st(id).read_at;
export const color = id => S.dom.get(S.map.get(id)?.domain)?.color || '#8FA6BE';
export const dname = id => S.dom.get(id)?.name || id;
export async function mark(id, patch, quiet) { const r = await api('/api/state', { id, ...patch }); S.state.set(id, r); emit('state', { id, patch }); if (!quiet && 'fav' in patch) toast(patch.fav ? '已收藏' : '已取消收藏'); if (!quiet && 'later' in patch) toast(patch.later ? '放进稍后读了' : '已移出稍后读'); if (!quiet && 'archive' in patch) toast(patch.archive ? '已存入记忆档案馆' : '已移出档案馆'); return r; }

/** 任何会写知识库的动作都走这里：成功后给撤销按钮。 */
export async function write(url, body, msg) {
  try { const r = await api(url, body); await load(); emit('library'); toast(msg || r.label || '已保存', r.tid && { label: '撤销', run: () => undo(r.tid) }); return r; } catch (e) { toast(e.message, null, 'bad'); return null; }
}
export async function undo(tid) { try { const r = await api('/api/undo', { tid }); await load(); emit('library'); toast(`已撤销：${r.label}`); return true; } catch (e) { toast(e.message, null, 'bad'); return false; } }

// —— 提示与弹窗 ——
let tray; export function toast(msg, act, kind = '') {
  if (!tray) { tray = h('div.toasts', { role: 'status', 'aria-live': 'polite' }); document.body.append(tray); }
  const t = h('div.toast', { class: kind }, h('span', msg), act && h('button', { type: 'button', onclick: () => { act.run(); kill(); } }, act.label)); const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 200); };
  tray.append(t); while (tray.children.length > 4) tray.firstChild.remove(); setTimeout(kill, act ? 9000 : kind ? 7000 : 3200);
}
export function modal(title, content, { wide, onclose, cls = '' } = {}) {
  const prev = document.activeElement; const box = h('dialog.modal', { class: (wide ? 'wide ' : '') + cls, 'aria-label': title }, h('header', h('h2', title), ibtn('关闭', 'close', () => box.close())), h('div.mbody', content));
  box.addEventListener('close', () => { box.remove(); onclose?.(); prev?.focus?.(); }); box.addEventListener('pointerdown', e => { if (e.target === box) box.close(); }); document.body.append(box); box.showModal(); return box;
}
export function confirmBox(title, lines, okLabel = '确认', danger) {
  return new Promise(ok => { let v = false; const m = modal(title, [h('div.cbody', [lines].flat().map(l => typeof l === 'string' ? h('p', l) : l)), h('footer', btn('取消', null, () => m.close(), 'ghost'), btn(okLabel, null, () => { v = true; m.close(); }, danger ? 'danger' : 'main', { autofocus: true }))], { onclose: () => ok(v) }); });
}

// —— 路由 ——
export const go = p => { location.hash = '#/' + p; };
/** 打开一篇：整理过的进学习书桌；上次选了看原文，就一直给原文。 */
export const at = id => (S.studies.has(id) && localStorage.mosOpen !== 'read' ? 'study/' : 'read/') + id;
export const open = id => { const d = S.map.get(id); if (!d) return toast('这篇不在库里了', null, 'bad'); go(at(id)); };

// —— 时间与数字 ——
export const fmt = n => Number(n || 0).toLocaleString('en-US');
export const mdDate = d => d ? `${+d.slice(5, 7)}月${+d.slice(8, 10)}日` : ''; export const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? '刚刚' : s < 3600 ? `${Math.floor(s / 60)} 分钟前` : s < 86400 ? `${Math.floor(s / 3600)} 小时前` : s < 86400 * 30 ? `${Math.floor(s / 86400)} 天前` : ymd(t); };
export const mins = len => Math.max(1, Math.round(len / 450));
export const dateOf = d => d.published ? d.published : d.created ? `${d.created} 入库` : '无日期';
export const still = () => { const m = S.prefs?.motion || 'auto'; return m === 'reduce' || (m === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches); };
export function hl(text, terms) { const t = (terms || []).filter(x => x && x.length > 1).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length); const f = document.createDocumentFragment(); if (!t.length) { f.append(text); return f; } let i = 0; for (const m of text.matchAll(new RegExp(t.join('|'), 'gi'))) { f.append(text.slice(i, m.index), h('mark', m[0])); i = m.index + m[0].length; } f.append(text.slice(i)); return f; }
export const snip = (text, terms, n = 120) => { let i = -1; for (const t of terms || []) { const k = text.toLowerCase().indexOf(t.toLowerCase()); if (k >= 0 && (i < 0 || k < i)) i = k; } const a = Math.max(0, i - 28); return (a ? '…' : '') + text.slice(a, a + n) + (text.length > a + n ? '…' : ''); };

/** 领域色点 + 名字，全站统一 */
export const dtag = (id, short = true) => { const d = S.dom.get(id); return h('span.dtag', { style: { '--c': d?.color } }, short ? d?.short : d?.name); };
export function docRow(id, extra, opts = {}) { const d = S.map.get(id); if (!d) return null; return h('button.drow', { type: 'button', style: { '--c': color(id) }, class: isRead(id) ? 'read' : '', onclick: () => open(id), 'data-doc': id, ...opts }, h('i.spinebar'), h('span.dt', d.title), h('span.dm', extra ?? `${S.dom.get(d.domain)?.short} · ${dateOf(d)}`)); }

/** AI 流式问答 */
export function ask(body, cb) {
  if (web) return web.ask(body, cb);
  const ac = new AbortController(); const run = (async () => {
    const r = await fetch('/api/ask', { method: 'POST', signal: ac.signal, headers: { 'content-type': 'application/json', 'x-mindos': '1' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error((await r.json()).error); const dec = new TextDecoder(), rd = r.body.getReader(); let buf = '';
    for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const j = JSON.parse(buf.slice(6, i)); buf = buf.slice(i + 2); if (j.type === 'error') throw new Error(j.message); cb[j.type]?.(j); } }
  })(); run.catch(e => cb.error?.(e.name === 'AbortError' ? '已停止' : e.message)).finally(() => cb.end?.()); return () => ac.abort();
}

// —— Markdown ——（正文是外来内容，先转义再加标记，不放行任何原始 HTML）
const okUrl = u => /^(https?:|obsidian:|#)/i.test(u);
export function inline(s, cite) {
  const keep = []; const K = x => `\u0001${keep.push(x) - 1}\u0002`;
  s = s.replace(/`([^`]+)`/g, (_, c) => K(`<code>${esc(c)}</code>`)).replace(/\\([\\`*_{}[\]()#+\-.!|~])/g, (_, c) => K(esc(c)))
    .replace(/!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, (_, f) => K(`<button type="button" class="pic" data-img="${asset(f.trim())}"><img loading="lazy" alt="文章配图" src="${asset(f.trim())}"></button>`)).replace(/!\[([^\]]*)\]\([^)]*\)/g, (_, a) => K(`<span class="muted">[外链图片${a ? '：' + esc(a) : ''}]</span>`))
    .replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_, t, a) => { const d = S.docs.find(x => x.title === t.trim()); return K(d ? `<a href="#/read/${d.id}" class="wl">${esc(a || t)}</a>` : `<span class="wl gone">${esc(a || t)}</span>`); })
    .replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()]*\))+)\)/g, (_, t, u) => K(okUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noreferrer noopener">${esc(t)}</a>` : esc(t))).replace(/<br\s*\/?>/gi, () => K('<br>'));
  if (cite) s = s.replace(/\[(\d+(?:\s*[,，、]\s*\d+)*)\]/g, (_, l) => l.split(/[,，、]/).map(n => K(`<button type="button" class="cite${cite.has(+n) ? '' : ' bad'}" data-n="${+n}">${+n}</button>`)).join(''));
  s = esc(s).replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>').replace(/~~([^~]+)~~/g, '<del>$1</del>').replace(/(^|[\s（(：])(https?:\/\/[^\s<）)]+)/g, '$1<a href="$2" target="_blank" rel="noreferrer noopener">$2</a>');
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]).replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]);
}
export function md(src, { split = false, cite } = {}) {
  const L = src.replace(/^---\n[\s\S]*?\n---\n/, '').split('\n'); let i = 0, hid = 0; const out = [], toc = [];
  const LI = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/; const isBlock = l => /^\s*$/.test(l) || /^#{1,6}\s/.test(l) || /^```/.test(l) || /^>/.test(l) || LI.test(l) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l) || /^\s*\|/.test(l);
  const para = t => { if (!split || t.length < 240) return `<p>${inline(t, cite)}</p>`; let b = '', r = ''; for (const s of t.match(/[^。！？!?]*[。！？!?]+[”’」"）)]*|[^。！？!?]+$/g) || [t]) { b += s; if (b.length > 110) { r += `<p>${inline(b.trim(), cite)}</p>`; b = ''; } } return `<div class="split">${r}${b.trim() ? `<p>${inline(b.trim(), cite)}</p>` : ''}</div>`; };
  function list(ind) { // 按缩进递归
    const first = L[i].match(LI), ord = /\d/.test(first[2]); let s = ord ? `<ol start="${parseInt(first[2])}">` : '<ul>';
    while (i < L.length) { const m = L[i].match(LI); if (!m || m[1].length < ind) { if (/^\s*$/.test(L[i] || '') && LI.test(L[i + 1] || '') && L[i + 1].match(LI)[1].length >= ind) { i++; continue; } break; } if (m[1].length > ind + 1) { s += list(m[1].length); continue; } if (/\d/.test(m[2]) !== ord) break; i++; let t = m[3]; const task = t.match(/^\[([ xX/])\]\s+(.*)/); if (task) t = `${task[1] === ' ' ? '☐' : task[1] === '/' ? '◐' : '☑'} ${task[2]}`; while (i < L.length && !isBlock(L[i])) t += ' ' + L[i++].trim(); let sub = ''; while (i < L.length) { let j = i; while (/^\s*$/.test(L[j] || 'x')) j++; const n = (L[j] || '').match(LI); if (n && n[1].length > ind + 1) { i = j; sub += list(n[1].length); } else break; } s += `<li>${inline(t, cite)}${sub}</li>`; } return s + (ord ? '</ol>' : '</ul>');
  }
  while (i < L.length) {
    const l = L[i]; let m;
    if (/^\s*$/.test(l)) { i++; continue; }
    if ((m = l.match(/^```(\w*)/))) { let c = ''; i++; while (i < L.length && !/^```/.test(L[i])) c += L[i++] + '\n'; i++; out.push(`<pre><code>${esc(c)}</code></pre>`); continue; }
    if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*$/))) { i++; if (!m[2]) continue; const n = Math.min(6, m[1].length), id = 'h' + hid++; const plain = m[2].replace(/[*`]|!?\[\[|\]\]/g, ''); toc.push({ id, n, t: plain }); out.push(`<h${n} id="${id}">${inline(m[2])}</h${n}>`); continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { i++; out.push('<hr>'); continue; }
    if (/^>/.test(l)) { const q = []; while (i < L.length && /^>/.test(L[i])) q.push(L[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${md(q.join('\n'), { cite }).html}</blockquote>`); continue; }
    if (LI.test(l)) { out.push(list(l.match(LI)[1].length)); continue; }
    if (/^\s*\|/.test(l) && /^\s*\|?[\s:|-]+\|?\s*$/.test(L[i + 1] || '')) { const row = x => x.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim()); const hd = row(l); i += 2; let b = ''; while (i < L.length && /^\s*\|/.test(L[i])) b += `<tr>${row(L[i++]).map(c => `<td>${inline(c, cite)}</td>`).join('')}</tr>`; out.push(`<div class="tw" tabindex="0"><table><thead><tr>${hd.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${b}</tbody></table></div>`); continue; }
    let t = l.trim(); i++; while (i < L.length && !isBlock(L[i])) t += (/[\u4e00-\u9fff，。]$/.test(t) ? '' : ' ') + L[i++].trim(); out.push(/^!\[\[[^\]]+\]\]$/.test(t) ? `<figure>${inline(t)}</figure>` : para(t));
  }
  return { html: out.join('\n'), toc };
}
