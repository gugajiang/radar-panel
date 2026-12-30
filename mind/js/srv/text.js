// 本地文本引擎：分词、短语、TF-IDF 相似度、BM25 段落检索、近邻分类。不联网，不用模型。
const seg = new Intl.Segmenter('zh', { granularity: 'word' });
const STOP = new Set(`一个 一种 一些 一下 一样 一直 一定 一次 一切 一点 什么 怎么 怎样 如何 为什么 这个 那个 这种 那种 这些 那些 这样 那样 这里 那里 这么 那么 我们 你们 他们 它们 自己 别人 他人 大家 有人 有些 每个 很多 许多 更多 没有 不是 就是 只是 还是 而是 但是 可是 因为 所以 如果 虽然 然后 而且 并且 或者 以及 甚至 不过 于是 因此 其实 只有 只要 无论 不管 即使 哪怕 当你 可以 可能 能够 应该 需要 必须 不会 不能 不要 不用 无法 已经 正在 曾经 现在 时候 之后 之前 以后 以前 开始 最后 最终 真正 非常 特别 十分 完全 根本 往往 通常 总是 一般 觉得 认为 知道 发现 看到 告诉 成为 变成 进行 通过 对于 关于 根据 按照 包括 比如 例如 所谓 地方 东西 事情 问题 方面 方式 情况 部分 内容 核心 关键 本质 重要 主要 具体 简单 直接 出来 起来 下来 下去 过来 过去 上去 进去 不同 相同 同时 其中 其他 任何 所有 整个 各种 多数 大多数 大部分 之间 当中 而不是 还有 并不 并非 不再 越来越 的人 你的 我的 他的 她的 它的 自己的 别人的 他们的 我们的 你们的 这是 那是 都是 也是 才是 不仅 不仅仅 也就是 就会 就能 才能 都会 也会 会让 会把 让你 让人 对你 给你 是否 是因为 之所以 时间 人们 原文 总结 归纳 分点 拓展 案例 视频 思维导图 解析 清晰 整理 保留 完整 信息 删减 前提 分段 呈现 逻辑 可读性 第一 第二 第三 第一个 第二个 等等 与其 不如 以为 似乎 尤其 反而 只会 永远 有没有 是不是 会不会 能不能 出现 产生 存在 属于 作为 得到 做到 带来 来说 而言 一旦 随着 或是 不得不 不一定 有时 有时候 当时 今天 明天 昨天 每天 一天 一年 两个 三个 几个 一句 句话 做的 说的 有的 目前 选择 影响 结果 状态 过程 行为 表现 想要 不想 面对 处理 避免 导致 拥有 做好 不好 很好 很难 更好 飞书 飞书文档 登录 mp4 docx png br http https com www feishu cn the and of to in is a for with that 适用 场景 适用场景 定义 特征 方法 步骤 建议 注意 原因 目的 作用 意义 价值 角度 层面 程度 部分 学会 懂得 明白 意识 意识到 当你 对方 普通 普通人 身边 生活 人生 社会 能力 思维 分点 书文 导图 文档 件事 力差 好型 两种 几种 两样 几样 任何人 越低 越好 以其 当众 一边 那句 本文 出去 文章 越高 越多 两类 对应 维度`.split(/\s+/));

export function words(s) {
  const out = [];
  for (const x of seg.segment(s.toLowerCase())) if (x.isWordLike) out.push(x.segment);
  return out;
}
const good = w => w.length >= 2 && !STOP.has(w) && !/^[\d.%]+$/.test(w) && !/^[\d一二三四五六七八九十两几]+[个年月日天次条种点元万亿分小时岁句步]*$/.test(w)
  && !/^(不|很|太|更|最|也|都|就|才|还|再|又|只|会|能|要|想|把|被|让|给|对|向|从|在|是|有|没|去|来|这|那|你|我|他|她|它|每|各|某).$/.test(w) && !/.(的|了|着|过|地|得|是|在|和|与|也|都|就|会|吗|呢|吧)$/.test(w);

/** 去掉 Markdown 记号，只留能读的字。 */
export function plain(md) {
  return md.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/```[\s\S]*?```/g, ' ').replace(/!\[\[[^\]]*\]\]/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<br\s*\/?>/g, ' ')
    .replace(/^#{1,6}\s+/gm, '').replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '').replace(/^>\s?/gm, '').replace(/^\|?[\s:|-]+\|?$/gm, '').replace(/[*_`~\\|]/g, '').replace(/\n{2,}/g, '\n').trim();
}

/** 切成带小标题的段落，检索和引用都以段落为单位。 */
export function passages(md) {
  const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
  const out = []; let head = '', buf = '';
  const flush = () => { const t = plain(buf).replace(/\n/g, ' ').trim(); buf = ''; if (t.length >= 24 && !/^🎬/.test(t)) out.push({ head, text: t }); };
  for (const line of body.split('\n')) {
    const m = line.match(/^#{1,6}\s+(.*)/);
    if (m) { flush(); head = plain(m[1]); continue; }
    if (/^!\[/.test(line) || /^🎬/.test(line)) continue;
    // 原文常是一整段上千字：按句号切成 220 字上下
    for (const s of (line + '\n').match(/[^。！？!?\n]*[。！？!?\n]+[”’」"]?/g) || []) {
      buf += s;
      if (buf.length > 220) flush();
    }
  }
  flush();
  return out;
}

const FUNC = new Set('的了着过地得是在和与也都就会吗呢吧不很太更最才还再又只能要想把被让给对向从有没去来这那你我他她它每各某一二三四五六七八九十个上下中里外前后大小多少人为以于之其所而且或及到说看做用被比等该些么呀啊哦嘛');
const single = w => w.length === 1 && /[\u4e00-\u9fff]/.test(w) && !FUNC.has(w);
const pairable = (a, b) => (good(a) && good(b)) || (single(a) && single(b));
// 文章没变就复用上次的分词结果，改一篇只重算一篇
const CACHE = new Map();
function prep(d) {
  const k = d.sha + d.title; if (CACHE.has(k)) return CACHE.get(k);
  const v = { title: words(d.title), body: plain(d.md).split(/[，。！？；：、,.!?;:\n（）()“”"《》\s]+/).map(words), pass: passages(d.md).map(p => ({ ...p, w: words(p.head + ' ' + p.text) })) };
  CACHE.set(k, v); if (CACHE.size > 3000) CACHE.delete(CACHE.keys().next().value); return v;
}

export class TextIndex {
  constructor(docs) { this.dom = docs.map(d => d.domain); this.build(docs); }

  build(docs) {
    // 1. 高频搭配合成短语：课题|分离 → 课题分离
    const uni = new Map(), bi = new Map(), biDocs = new Map(); let total = 0;
    const raw = docs.map(prep);
    raw.forEach((r, di) => { for (const s of r.body) for (let i = 0; i < s.length; i++) {
      total++; uni.set(s[i], (uni.get(s[i]) || 0) + 1);
      if (i && pairable(s[i - 1], s[i])) { const k = s[i - 1] + s[i]; bi.set(k, [(bi.get(k)?.[0] || 0) + 1, s[i - 1], s[i]]); if (!biDocs.has(k)) biDocs.set(k, new Set()); biDocs.get(k).add(di); }
    } });
    this.phrases = new Set();
    for (const [k, [n, a, b]] of bi) if (n >= 6 && biDocs.get(k).size >= 3 && k.length <= 8 && !STOP.has(k) && Math.log2(n * total / (uni.get(a) * uni.get(b))) > 5) this.phrases.add(k);

    // 2. 词频与向量
    this.ids = docs.map(d => d.id); this.pos = new Map(this.ids.map((x, i) => [x, i]));
    const df = new Map();
    this.tf = raw.map(r => {
      const m = new Map(); const add = (arr, w) => { for (const t of this.terms(arr)) m.set(t, (m.get(t) || 0) + w); };
      add(r.title, 4); for (const s of r.body) add(s, 1);
      for (const t of m.keys()) df.set(t, (df.get(t) || 0) + 1);
      return m;
    });
    this.N = docs.length; this.df = df;
    this.vec = this.tf.map(m => this.weigh(m));

    // 3. 段落倒排
    this.pass = []; this.inv = new Map(); let len = 0;
    docs.forEach(d => prep(d).pass.forEach((p, i) => {
      const toks = this.searchTokens(p.w); const m = new Map(); toks.forEach(t => m.set(t, (m.get(t) || 0) + 1));
      const pi = this.pass.length; this.pass.push({ doc: d.id, i, head: p.head, text: p.text, len: toks.length }); len += toks.length;
      for (const [t, n] of m) { if (!this.inv.has(t)) this.inv.set(t, []); this.inv.get(t).push([pi, n]); }
    }));
    this.avg = len / (this.pass.length || 1);
    this.titles = new Map(docs.map(d => [d.id, d.title.toLowerCase()]));
  }

  terms(arr) {
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      if (i + 1 < arr.length && this.phrases?.has(arr[i] + arr[i + 1])) { out.push(arr[i] + arr[i + 1]); i++; continue; }
      if (good(arr[i])) out.push(arr[i]);
    }
    return out;
  }
  searchTokens(s) { const w = Array.isArray(s) ? s : words(s); return [...w.filter(x => x.length > 1 || /[a-z0-9]/.test(x)), ...this.terms(w).filter(t => this.phrases.has(t))]; }

  weigh(m) {
    const v = new Map(); let n = 0;
    for (const [t, f] of m) { const d = this.df.get(t) || 0; if (d < 2 || d > this.N * .4) continue; const w = (1 + Math.log(f)) * Math.log(this.N / d); v.set(t, w); n += w * w; }
    n = Math.sqrt(n) || 1; for (const [t, w] of v) v.set(t, w / n);
    return v;
  }
  cos(a, b) { let s = 0; if (a.size > b.size) [a, b] = [b, a]; for (const [t, w] of a) { const u = b.get(t); if (u) s += w * u; } return s; }
  sim(a, b) { return this.cos(this.vec[this.pos.get(a)], this.vec[this.pos.get(b)]); }
  shared(a, b, n = 4) {
    const A = this.vec[this.pos.get(a)], B = this.vec[this.pos.get(b)]; const r = [];
    for (const [t, w] of A) { const u = B.get(t); if (u) r.push([t, w * u]); }
    return r.sort((x, y) => y[1] - x[1]).slice(0, n).map(x => x[0]);
  }
  keywords(id, n = 6) { return [...this.vec[this.pos.get(id)]].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]); }
  /** 一组文章相对全库的突出词 */
  topicOf(ids, n = 8) {
    const m = new Map(), c = new Map();
    for (const id of ids) { const v = this.vec[this.pos.get(id)]; if (!v) continue; for (const [t, w] of v) { m.set(t, (m.get(t) || 0) + w); c.set(t, (c.get(t) || 0) + 1); } }
    return [...m].filter(([t]) => c.get(t) >= Math.min(2, ids.length)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([t]) => ({ t, n: c.get(t) }));
  }

  edges(k = 5, min = .13) {
    const N = this.ids.length, near = this.ids.map(() => []); const post = new Map();
    this.vec.forEach((v, i) => { for (const [t, w] of v) { if (!post.has(t)) post.set(t, []); post.get(t).push(i, w); } });
    this.vec.forEach((v, i) => { const acc = new Float64Array(N); for (const [t, w] of v) { const L = post.get(t); for (let k2 = 0; k2 < L.length; k2 += 2) acc[L[k2]] += w * L[k2 + 1]; } for (let j = 0; j < N; j++) if (j !== i && acc[j] >= min) near[i].push([j, acc[j]]); });
    const E = new Map();
    near.forEach((l, i) => l.sort((a, b) => b[1] - a[1]).slice(0, k).forEach(([j, s]) => { const key = i < j ? `${i}-${j}` : `${j}-${i}`; E.set(key, [Math.min(i, j), Math.max(i, j), s]); }));
    // 每篇至少留一条最近的线，免得成孤岛；这类弱关联单独标记
    const deg = new Set([...E.values()].flatMap(e => [e[0], e[1]]));
    for (let i = 0; i < N; i++) if (!deg.has(i)) { let bj = -1, bs = 0; for (let j = 0; j < N; j++) if (j !== i) { const s = this.cos(this.vec[i], this.vec[j]); if (s > bs) { bs = s; bj = j; } } if (bj >= 0) E.set(`${Math.min(i, bj)}-${Math.max(i, bj)}`, [Math.min(i, bj), Math.max(i, bj), bs]); }
    return [...E.values()].map(([i, j, s]) => ({ a: this.ids[i], b: this.ids[j], w: +s.toFixed(3), t: this.shared(this.ids[i], this.ids[j]) }));
  }

  vectorOf(text) { const m = new Map(); for (const s of plain(text).split(/[，。！？；：、,.!?;:\n]+/)) for (const t of this.terms(words(s))) m.set(t, (m.get(t) || 0) + 1); return this.weigh(m); }
  nearest(v, k = 8, skip) { return this.ids.map((id, i) => [id, id === skip ? -1 : this.cos(v, this.vec[i])]).sort((a, b) => b[1] - a[1]).slice(0, k); }
  /** 分类用类中心，证据用最近的几篇。skip 用于自测时把自己挖掉。 */
  classify(v, k = 4, skip) {
    if (!this.cent) { this.cent = new Map(); this.ids.forEach((id, i) => { const d = this.dom[i]; const c = this.cent.get(d) || { v: new Map(), n: 0 }; for (const [t, w] of this.vec[i]) c.v.set(t, (c.v.get(t) || 0) + w); this.cent.set(d, c); }); for (const c of this.cent.values()) { for (const w of c.v.values()) c.n += w * w; } }
    const own = skip === undefined ? null : this.dom[this.pos.get(skip)]; const rank = [];
    for (const [d, c] of this.cent) { let dot = 0; for (const [t, w] of v) dot += w * (c.v.get(t) || 0); let n = c.n; if (d === own) { n = n - 2 * dot + 1; dot -= 1; } if (n > .01 && dot > 0) rank.push({ domain: d, s: dot / Math.sqrt(n) }); }
    rank.sort((a, b) => b.s - a.s); const top = rank.slice(0, 3), z = top.reduce((s, r) => s + Math.exp(r.s * 14), 0) || 1;
    return { rank: top.map(r => ({ domain: r.domain, s: +r.s.toFixed(3), p: +(Math.exp(r.s * 14) / z).toFixed(3) })), near: this.nearest(v, k, skip).filter(x => x[1] > .03).map(([id, s]) => ({ id, s: +s.toFixed(3) })) };
  }

  /** 段落级 BM25；perDoc 控制同一篇最多出几段。 */
  search(q, { limit = 20, perDoc = 1, only } = {}) {
    const ql = q.trim().toLowerCase(); if (!ql) return [];
    const toks = this.queryTokens(ql);
    const score = new Map(), P = this.pass.length;
    for (const t of toks) { const L = this.inv.get(t); if (!L) continue; const idf = Math.log(1 + (P - L.length + .5) / (L.length + .5));
      for (const [pi, n] of L) score.set(pi, (score.get(pi) || 0) + idf * n * 2.2 / (n + 1.2 * (.25 + .75 * this.pass[pi].len / this.avg))); }
    // 分词边界不一致时（低谷 / 低谷期）用子串兜底；整句原样命中、标题命中额外加分
    for (const t of toks) if (t.length > 1) {
      const have = new Set((this.inv.get(t) || []).map(x => x[0])), hit = []; this.lower ||= this.pass.map(p => p.text.toLowerCase());
      this.lower.forEach((x, pi) => { if (!have.has(pi) && x.includes(t)) hit.push(pi); });
      if (hit.length) { const w = Math.log(1 + P / (hit.length + have.size)) * .8; for (const pi of hit) score.set(pi, (score.get(pi) || 0) + w); }
    }
    this.pass.forEach((p, pi) => { if (p.text.toLowerCase().includes(ql)) score.set(pi, (score.get(pi) || 0) + 6); });
    for (const [pi, s] of score) { const t = this.titles.get(this.pass[pi].doc); let b = t.includes(ql) ? 8 : 0; for (const k of toks) if (k.length > 1 && t.includes(k)) b += 1.6; score.set(pi, s + b); }
    const hitTitle = this.ids.filter(id => this.titles.get(id).includes(ql));
    const seen = new Map(), out = [];
    for (const [pi, s] of [...score].sort((a, b) => b[1] - a[1])) {
      const p = this.pass[pi]; if (only && !only.has(p.doc)) continue; const c = seen.get(p.doc) || 0; if (c >= perDoc) continue;
      seen.set(p.doc, c + 1); out.push({ id: p.doc, head: p.head, text: p.text, s: +s.toFixed(2) }); if (out.length >= limit) break;
    }
    for (const id of hitTitle) if (!seen.has(id) && out.length < limit && (!only || only.has(id))) out.push({ id, head: '', text: '', s: 8 });
    return out;
  }
  /** 被切成单字的词（低|谷|期）重新拼成两字片段，配合子串兜底就不会漏。 */
  queryTokens(q) {
    const w = words(q), out = new Set(this.searchTokens(w)); const S = x => single(x) || x === '好' || x === '期';
    for (let i = 1; i < w.length; i++) if (S(w[i - 1]) && S(w[i]) && q.includes(w[i - 1] + w[i])) out.add(w[i - 1] + w[i]);
    const r = [...out].filter(t => !STOP.has(t) || t === q); return r.length ? r : [...out];
  }
  terms4(q) { return this.queryTokens(q.toLowerCase()); }
}

/** 抽取式摘要：优先用文章自带的「总结」，没有就取开头两三句。 */
export function digest(md, max = 130) {
  const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
  const m = [...body.matchAll(/^#{2,6}\s*[^\n]*总结[^\n]*\n+([\s\S]*?)(?=^#{1,6}\s|$(?![\s\S]))/gm)].map(x => plain(x[1].replace(/^\|.*$/gm, ''))).filter(t => t.length > 40).pop();
  const cut = t => { let s = ''; for (const x of t.replace(/\n/g, ' ').match(/[^。！？!?]*[。！？!?]?/g)) { if (s && (s + x).length > max) break; s += x; } return s.length > max * 1.6 ? s.slice(0, max) + '…' : s.trim(); };
  if (m) return { text: cut(m), from: '文内总结' };
  const first = plain(body.replace(/^#\s.*$/m, '')).split('\n').find(l => l.length > 30 && !/^(🎬|一、原文|来源)/.test(l)) || plain(body);
  return { text: cut(first), from: '开头摘录' };
}
