/* 取数、精编报告、收藏和反馈状态、公共组件。版面在 app.js，首屏雷达在 dial.js。 */
(function () {
  "use strict";
  var R = window.Radar, X = window.Derive, S = R.SHELVES, LOUD = R.LOUD, ROOT = "";
  var LV = { S: "必看", A: "重要", B: "了解", C: "传闻" };
  var KIND = { fact: "已证实", view: "社区说法", rumor: "待核实", ai: "AI 推断" };
  var TAG = { news: "AI 模型", deal: "免费额度", risk: "安全风控", tool: "开源工具", side: "副业变现", host: "云服务" };
  var D = {}, ERR = {}, REP = {}, ARC = {}, IDX = [], REG = {};
  var ui = { date: null, empty: false, tag: null, day: null, shelf: "all", q: "", n: 40, picks: true, board: "gh", tday: null, x: 0, side: 0, lib: "main", arc: null, arcN: 20, cur: null, hour: null, only: null, pile: true, who: null };
  var V = null, main = null;
  var $ = function (q, el) { return (el || document).querySelector(q); }, $$ = function (q, el) { return [].slice.call((el || document).querySelectorAll(q)); };

  /* ---------- 小工具 ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function url(u) { return /^https?:\/\//i.test(u || "") ? u : ""; }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function wan(n) { return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, "") + " 万" : fmt(n); }
  function md(d) { var p = d.split("-").slice(-2).map(Number); return p[0] + " 月 " + p[1] + " 日"; }
  function week(d) { return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][new Date(d + "T12:00:00").getDay()]; }
  function out(u) { return ' href="' + esc(url(u)) + '" target="_blank" rel="noopener noreferrer"'; }
  function get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast("浏览器存储已满，这次没有保存"); } }
  function reg(o) { REG[o.id] = o; return o; }

  /* ---------- 收藏、待研究、已读（收藏和已读与现版共用） ---------- */
  var saved = get("rr-saved", []), queue = get("ie-queue", []), read = get("rr-read", []), votes = get("ie-votes", {}), pref = get("ie-pref", { w: {}, log: [] });
  function has(l, id) { return l.some(function (o) { return o.id === id; }); }
  function flip(l, id) { var on = has(l, id); if (on) return l.filter(function (o) { return o.id !== id; }); return REG[id] ? [Object.assign({ at: Date.now() }, REG[id])].concat(l) : l; }
  function isRead(id) { return read.indexOf(id) >= 0; }
  function setRead(id, on) { read = read.filter(function (x) { return x !== id; }); if (on) read.push(id); if (read.length > 3000) read = read.slice(-2000); put("rr-read", read); }
  function weight(t) { return pref.w[t] || 0; }
  function bump(t, d) { pref.w[t] = Math.max(-3, Math.min(3, weight(t) + d)); if (!pref.w[t]) delete pref.w[t]; }
  function vote(id, d) {
    var o = REG[id]; if (!o) return; var t = o.tag, old = votes[id] || 0, before = weight(t);
    if (old) bump(t, -old); if (old === d) delete votes[id]; else { votes[id] = d; bump(t, d); }
    pref.log.unshift({ at: Date.now(), t: t, from: before, to: weight(t), title: o.title }); pref.log = pref.log.slice(0, 20);
    put("ie-votes", votes); put("ie-pref", pref);
    var now = weight(t);
    toast(now === before ? "“" + TAG[t] + "”已经调到上限" : "“" + TAG[t] + "”" + (now > before ? "以后往前排" : "以后往后排"), function () { if (votes[id]) bump(t, -votes[id]); if (old) { votes[id] = old; bump(t, old); } else delete votes[id]; pref.log.shift(); put("ie-votes", votes); put("ie-pref", pref); render(true); });
  }
  function byPref(l) { return l.slice().sort(function (a, b) { return (b.score + weight(b.tags[0]) * 6) - (a.score + weight(a.tags[0]) * 6); }); }

  var tt; function toast(msg, undo) {
    var t = $("#toast"); t.innerHTML = "<span>" + esc(msg) + "</span>" + (undo ? '<button type="button">撤销</button>' : ""); t.hidden = false;
    if (undo) $("button", t).onclick = function () { t.hidden = true; undo(); };
    clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, undo ? 6000 : 3200);
  }

  /* ---------- 公共组件 ---------- */
  function lv(l) { return '<span class="lv" data-l="' + l + '"><b>' + l + "</b>" + LV[l] + "</span>"; }
  function kind(k) { return '<span class="kind" data-k="' + k + '">' + KIND[k] + "</span>"; }
  function tagName(t) { return '<span class="tg" data-t="' + t + '">' + TAG[t] + "</span>"; }
  function regTopic(t, rep) { return reg({ id: "rep:" + rep.date + ":" + t.id, title: t.title, note: t.verdict || t.why || t.note || "", url: url((t.sources[0] || {}).url), src: "精编 " + rep.date.slice(5), shelf: S[t.tags[0]] ? t.tags[0] : null, tag: t.tags[0] }); }
  function btn(act, id, on, a, b, cls) { return '<button type="button" class="' + (cls || "act") + '" data-act="' + act + '" data-id="' + esc(id) + '" aria-pressed="' + !!on + '" data-on="' + b + '" data-off="' + a + '">' + (on ? b : a) + "</button>"; }
  function acts(o, noRead) {
    return '<span class="votes" role="group" aria-label="这条对你有用吗">' + '<button type="button" class="act" data-act="up" data-id="' + esc(o.id) + '" aria-pressed="' + (votes[o.id] === 1) + '">有用</button><button type="button" class="act" data-act="down" data-id="' + esc(o.id) + '" aria-pressed="' + (votes[o.id] === -1) + '">没用</button></span>' +
      btn("save", o.id, has(saved, o.id), "收藏", "已收藏") + btn("queue", o.id, has(queue, o.id), "加入研究", "在研究清单") + (noRead ? "" : btn("read", o.id, isRead(o.id), "标为已读", "已读"));
  }
  function srcLine(s) { return '<li><a data-read="' + esc(s.url) + '"' + out(s.url) + ">" + esc(s.title) + '</a><span class="m">' + esc(s.src) + (s.time ? "，" + esc(s.time) : "") + (s.home ? "，没有原帖链接，只能到博主主页找" : "") + (s.read ? '<em>编辑时读过正文</em>' : "") + "</span></li>"; }
  function srcList(l) { return '<ol class="srcs">' + l.slice(0, 6).map(srcLine).join("") + "</ol>" + (l.length > 6 ? '<details class="srcmore"><summary>再看 ' + (l.length - 6) + ' 条合并进来的帖子</summary><ol class="srcs" start="7">' + l.slice(6).map(srcLine).join("") + "</ol></details>" : ""); }
  function detail(t) {
    return '<section class="d-facts"><h4>事实和说法</h4><ul>' + t.facts.map(function (f) { return "<li>" + kind(f.k) + "<p>" + esc(f.t) + f.s.map(function (i) { return '<a class="ref"' + out(t.sources[i].url) + ' title="' + esc(t.sources[i].src + "：" + t.sources[i].title) + '" aria-label="来源 ' + (i + 1) + '">' + (i + 1) + "</a>"; }).join("") + "</p></li>"; }).join("") + "</ul></section>" +
      '<section class="d-bg"><h4>背景</h4><p>' + esc(t.background) + "</p></section>" +
      '<section class="d-an"><h4>分析' + kind("ai") + "</h4><dl>" + t.analysis.map(function (a) { return "<dt>" + esc(a[0]) + "</dt><dd>" + esc(a[1]) + "</dd>"; }).join("") + "</dl></section>" +
      '<section class="d-judge"><h4>AI 的判断，不是事实</h4><p>' + esc(t.judgement) + "</p></section>" +
      '<section class="d-views"><h4>各方怎么说</h4><dl>' + t.views.map(function (v) { return "<dt>" + esc(v[0]) + "</dt><dd>" + esc(v[1]) + "</dd>"; }).join("") + "</dl></section>" +
      '<section class="d-src"><h4>原文，共 ' + t.sources.length + " 条</h4><p class=\"m\">" + esc(t.indepNote) + "</p>" + srcList(t.sources) + '<button type="button" class="link" data-act="follow" data-id="' + esc(t.kw) + '">到实时动态看“' + esc(t.kw) + "”的后续</button></section>";
  }
  function expired(t) { return t.expires && Date.now() > Date.parse(t.expires); }
  function unsure(t) { return t.facts.some(function (f) { return f.k === "rumor"; }) ? "部分待核实" : !t.facts.some(function (f) { return f.k === "fact"; }) ? "都是个人说法" : ""; }
  function row(o) {
    reg(o);
    return '<div class="row' + (isRead(o.id) ? " read" : "") + '" data-card="' + esc(o.id) + '" tabindex="-1"><div class="row-b">' + (url(o.url) ? '<a class="t" data-read="' + esc(o.id) + '"' + out(o.url) + ">" + (o.html || esc(o.title)) + "</a>" : '<span class="t">' + (o.html || esc(o.title)) + "</span>") + (o.note ? '<p class="n">' + esc(o.note) + "</p>" : "") +
      '<p class="m">' + (o.pick ? "<b>精选</b>" : "") + (o.showTag && o.tag ? tagName(o.tag) : "") + "<span>" + esc(o.src) + "</span>" + (o.time ? "<span>" + esc(o.time) + "</span>" : "") + "</p></div>" + (o.inQueue ? btn("queue", o.id, true, "加入研究", "移出清单", "act mini") : btn("save", o.id, has(saved, o.id), "收藏", "已收藏", "act mini")) + "</div>";
  }
  function money(s) { return esc(s).replace(/((?:约|超|近)?\s?[$¥￥]?\d[\d,.]*(?:\s?[-–~至]\s?\d[\d,.]*)?\s?(?:多|余)?(?:万|亿|千|百)?多?(?:美元|美金|日元|欧元|人民币|元|刀|块)|[$¥￥]\s?\d[\d,.]*(?:\s?[万亿KkMm])?\+?)/g, '<b class="money">$1</b>'); }
  function wait(key, what) { return '<div class="wait"><p>' + (ERR[key] ? "没读到" + what + "。" + esc(ERR[key]) : "正在读取" + what + "…") + "</p>" + (ERR[key] ? '<button type="button" class="btn" data-act="refresh">重新读取</button>' : "") + "</div>"; }
  function seg(name, act, list, cur) { return '<div class="seg" role="group" aria-label="' + name + '">' + list.map(function (x) { return '<button type="button" data-act="' + act + '" data-id="' + esc(x[0]) + '" aria-pressed="' + (x[0] === cur) + '">' + x[1] + "</button>"; }).join("") + "</div>"; }

  /* ---------- 首页数据 ---------- */
  function radarDays() { var o = []; ((D.radar || {}).items || []).forEach(function (i) { if (o.indexOf(i.day) < 0) o.push(i.day); }); return o.sort(function (a, b) { return key(b, o) - key(a, o); }); }
  /* 雷达日期没有年份。跨年那两天，1 月要排在 12 月后面 */
  function key(d, l) { var p = d.split("-").map(Number); return (p[0] === 1 && l.some(function (x) { return x.slice(0, 2) === "12"; }) ? 13 : p[0]) * 100 + p[1]; }
  function full(d) { var y = +year(), last = (D.trends && D.trends.days.length ? D.trends.days[D.trends.days.length - 1].date : IDX[0]) || ""; return (d.slice(0, 2) === "12" && last.slice(5, 7) === "01" ? y - 1 : d.slice(0, 2) === "01" && last.slice(5, 7) === "12" ? y + 1 : y) + "-" + d; }
  function year() { return ((D.trends && D.trends.days.length ? D.trends.days[D.trends.days.length - 1].date : IDX[0]) || String(new Date().getFullYear())).slice(0, 4); }
  function dates() { var l = IDX.slice(); radarDays().forEach(function (d) { var f = full(d); if (l.indexOf(f) < 0) l.push(f); }); return l.sort().reverse(); }
  function home() {
    if (!ui.date) ui.date = IDX[0]; var rep = REP[ui.date];
    if (!rep) return { mode: IDX.length && IDX.indexOf(ui.date) < 0 ? "none" : "wait", date: ui.date };
    rep.topics.concat(rep.briefs, rep.research).forEach(function (t) { t._o = regTopic(t, rep); });
    var f = function (l) { return ui.tag ? l.filter(function (t) { return t.tags.indexOf(ui.tag) >= 0; }) : l; };
    return { mode: ui.empty || !rep.topics.length ? "empty" : "report", demo: ui.empty, date: rep.date, rep: rep, topics: byPref(f(rep.topics)), briefs: byPref(f(rep.briefs)), research: byPref(f(rep.research)), arc: ARC[rep.date], minutes: minutes(rep), stats: rep.stats };
  }
  function minutes(rep) {
    var n = 0; (function walk(v, k) { if (k === "sources" || k === "url" || k === "stats") return; if (typeof v === "string") n += v.length; else if (v && typeof v === "object") Object.keys(v).forEach(function (q) { if (q[0] !== "_") walk(v[q], q); }); })({ a: rep.topics, b: rep.briefs, c: rep.research, d: rep.insights }, "");
    return Math.max(1, Math.round(n / 450));
  }
  function tags() { return '<div class="tags" role="group" aria-label="只看一个主题"><button type="button" data-act="tag" data-id="" aria-pressed="' + !ui.tag + '">全部主题</button>' + Object.keys(TAG).map(function (t) { return '<button type="button" data-act="tag" data-id="' + t + '" aria-pressed="' + (ui.tag === t) + '">' + TAG[t] + "</button>"; }).join("") + "</div>"; }
  function byHour(l) { var o = []; for (var i = 0; i < 24; i++) o.push(0); l.forEach(function (t) { var m = /(\d\d):\d\d/.exec(t || ""); if (m && +m[1] < 24) o[+m[1]]++; }); return o; }
  function archive(h) {
    if (!h.arc) return "<p class=\"m\">" + (ERR.arc ? "归档没有读到，刷新后再试。" : "正在读取归档…") + "</p>";
    var hs = h.arc.groups.map(function (g) { return byHour(g.items.map(function (x) { return x[3]; })); }), mx = Math.max.apply(null, [].concat.apply([1], hs));
    return '<div class="mix">' + h.arc.groups.map(function (g, i) {
      var on = ui.arc === g.id;
      return '<button type="button" data-act="arc" data-id="' + g.id + '" aria-expanded="' + on + '" style="--g:' + g.items.length + '"><span class="wv" aria-hidden="true">' + hs[i].map(function (n) { return '<i style="--v:' + (n / mx).toFixed(3) + '"></i>'; }).join("") + '</span><span class="ag-n">' + g.name + "</span><b>" + fmt(g.items.length) + "</b></button>";
    }).join("") + "</div>" + h.arc.groups.map(function (g) {
      return ui.arc !== g.id ? "" : '<div class="ag"><p class="ag-w"><b>' + g.name + "</b>" + g.why + "</p>" +
        ("<ul>" + g.items.slice(0, ui.arcN).map(function (x) { var o = reg({ id: x[1] || g.id + x[0], title: x[0], note: "", url: x[1], src: x[2], shelf: x[4], time: x[3], tag: TAG[x[4]] ? x[4] : null }); return "<li><a" + out(x[1]) + ">" + esc(x[0]) + '</a><span class="m">' + esc(x[2]) + "，" + x[3] + "</span>" + (has(queue, o.id) ? '<span class="m">已捞回</span>' : '<button type="button" class="act mini" data-act="rescue" data-id="' + esc(o.id) + '">误杀，捞回来</button>') + "</li>"; }).join("") + (g.items.length > ui.arcN ? '<li><button type="button" class="link" data-act="arcmore">再看 20 条，还剩 ' + (g.items.length - ui.arcN) + " 条</button></li>" : "") + "</ul>") + "</div>";
    }).join("");
  }
  function library(h) {
    var l = ui.lib, rows = "", rep = h.rep;
    if (l === "main") rows = rep.topics.map(function (t) { return '<div class="lib-g"><h4>' + lv(t.level) + esc(t.title) + "</h4>" + '<ol class="srcs">' + t.sources.slice(0, 3).map(srcLine).join("") + "</ol></div>"; }).join("");
    else {
      var list = l === "saved" ? saved : l === "queue" ? queue : rep.topics.concat(rep.research, rep.briefs).map(function (t) { return t._o; }).filter(function (o) { return isRead(o.id); });
      rows = list.length ? list.map(function (o) { return row(Object.assign({}, o, { html: "", inQueue: l === "queue" })); }).join("") : '<p class="hush">' + { saved: "还没有收藏。点任意一条的“收藏”，会留在这里。", queue: "研究清单是空的。点“加入研究”，会留在这里。", read: "这一期还没有标为已读的内容。" }[l] + "</p>";
    }
    return seg("筛选", "lib", [["main", "重点原文"], ["saved", "收藏 " + saved.length], ["queue", "待研究 " + queue.length], ["read", "本期已读"]], l) + '<div class="lib">' + rows + "</div>";
  }

  /* ---------- 三个频道的数据 ---------- */
  function radar() {
    var ds = radarDays(); if (ds.indexOf(ui.day) < 0) ui.day = ds[0];
    var all = D.radar.items.filter(function (i) { return i.day === ui.day; }), cnt = {}, q = ui.q.trim().toLowerCase();
    var only = ui.only, free = ui.hour == null && !only;
    var ok = function (i) { return (ui.hour == null || +i.time.slice(0, 2) === ui.hour) && (!only || only.ids[i.id]) && (!q || (i.title + " " + i.note + " " + i.src).toLowerCase().indexOf(q) >= 0); };
    var base = all.filter(function (i) { return LOUD.indexOf(i.shelf) >= 0 && ok(i) && (!ui.picks || i.pick || q || !free); });
    base.forEach(function (i) { cnt[i.shelf] = (cnt[i.shelf] || 0) + 1; });
    var order = LOUD.slice().sort(function (a, b) { return weight(b) - weight(a) || LOUD.indexOf(a) - LOUD.indexOf(b); });
    var list = base.filter(function (i) { return ui.shelf === "all" || i.shelf === ui.shelf; }).sort(function (a, b) { return weight(b.shelf) - weight(a.shelf) || b.pick - a.pick || b.time.localeCompare(a.time); })
      .map(function (i) { return { id: i.id, title: i.title, note: i.note, url: i.url, src: i.src, time: i.time, shelf: i.shelf, tag: i.shelf, pick: i.pick && !ui.picks }; });
    return { days: ds, list: list, cnt: cnt, order: order, only: only, day: ui.day, items: all, end: String(D.radar.updated).slice(0, 5) === ui.day ? +String(D.radar.updated).slice(6, 8) : 23, total: all.length, quiet: all.length - all.filter(function (i) { return LOUD.indexOf(i.shelf) >= 0; }).length, shown: base.length };
  }
  function radarTools(r) {
    return '<div class="tools">' + seg("范围", "picks", [["1", "人工精选"], ["0", "全部"]], ui.picks ? "1" : "0") + seg("排法", "pile", [["1", "同话题叠起来"], ["0", "逐条看"]], ui.pile ? "1" : "0") + '<input id="rq" type="search" placeholder="筛选标题、来源" aria-label="筛选标题或来源" value="' + esc(ui.q) + '"></div>' +
      '<div class="tags" role="group" aria-label="分类">' + [["all", "全部分类", r.shown]].concat(r.order.map(function (k) { return [k, TAG[k], r.cnt[k] || 0]; })).map(function (x) { return '<button type="button" data-act="shelf" data-id="' + x[0] + '" data-t="' + x[0] + '" aria-pressed="' + (ui.shelf === x[0]) + '">' + x[1] + "<b>" + x[2] + "</b></button>"; }).join("") + "</div>";
  }
  function daily(kindName) {
    var L = D.daily[kindName], ix = Math.max(0, Math.min(ui[kindName], L.length - 1)), is = L[ix], rows = [];
    is.groups.forEach(function (g) { g.rows.forEach(function (r, i) { var h = r.h || g.handle; rows.push({ id: r.url || kindName + is.date + h + i + r.x.slice(0, 12), title: r.x, html: kindName === "side" ? money(r.x) : "", url: r.url || (h ? "https://x.com/" + encodeURIComponent(h) : ""), src: (r.n || g.name || h || "") + (r.url ? "" : "，博主主页"), time: (r.d ? r.d + " " : "") + (r.t || ""), shelf: kindName === "x" ? r.shelf : null, tag: kindName === "x" ? r.shelf : "side", who: (kindName === "x" ? r.n || r.h : g.name || g.handle) || "其他" }); }); });
    var every = rows, who = rows.filter(function (o, i) { return rows.findIndex(function (x) { return x.who === o.who; }) === i; }).length;
    if (ui.who && rows.some(function (o) { return o.who === ui.who; })) rows = rows.filter(function (o) { return o.who === ui.who; }); else ui.who = null;
    return { is: is, ix: ix, len: L.length, rows: rows, all: every, who: who, pager: '<div class="pager"><button type="button" data-act="issue" data-id="1"' + (ix >= L.length - 1 ? " disabled" : "") + ' aria-label="前一天">‹</button><span>' + md(is.date) + "，第 " + is.no + ' 期</span><button type="button" data-act="issue" data-id="-1"' + (ix <= 0 ? " disabled" : "") + ' aria-label="后一天">›</button></div>' };
  }
  function trend() {
    var A = D.trends.days, ds = A.map(function (d) { return d.date; }).reverse(); if (ds.indexOf(ui.tday) < 0) ui.tday = ds[0];
    var at = A.length - 1 - ds.indexOf(ui.tday), bd = A[at].boards[ui.board] || { top: [] };
    var win = A.slice(Math.max(0, at - 13), at + 1), nick = {}, nm = function (r) { return r.split("/")[1]; }; A.forEach(function (d) { Object.keys(d.ren || {}).forEach(function (k) { nick[k] = d.ren[k]; }); });
    var hit = function (d, repo, bn) { var b = d.boards[bn || ui.board]; return b && b.top.find(function (r) { return r.repo === repo || nick[nm(repo)] && nm(r.repo) === nick[nm(repo)]; }) || null; }, rk = function (d, repo) { var f = hit(d, repo); return f ? f.rank : null; };
    var rows = bd.top.map(function (r) {
      var seq = win.map(function (d) { return rk(d, r.repo); }), n = 0; A.slice(0, at + 1).forEach(function (d) { if (rk(d, r.repo)) n++; });
      var prev = seq[seq.length - 2], k = prev == null ? "new" : prev > r.rank ? "up" : prev < r.rank ? "down" : "flat";
      return Object.assign({ seq: seq, days: n, k: k, lab: prev == null ? (n > 1 ? "重回榜" : "新上榜") : k === "flat" ? "持平" : (k === "up" ? "升 " : "降 ") + Math.abs(prev - r.rank), type: n >= 14 ? "常青" : n <= 2 ? "新面孔" : "在榜 " + n + " 天", was: nick[nm(r.repo)] || "", cross: (hit(A[at], r.repo, ui.board === "gh" ? "ld" : "gh") || {}).rank || 0, odd: X.odd(r, { old: (A[at].old || {})[ui.board] }), fit: (A[at].fit || {})[r.repo] || "", tech: X.tech(r.desc) }, r);
    });
    return { rows: rows, key: function (r) { return nick[nm(r)] || nm(r); }, dates: ds, win: win, total: at + 1, pager: '<div class="pager"><button type="button" data-act="tday" data-id="1"' + (ds.indexOf(ui.tday) >= ds.length - 1 ? " disabled" : "") + ' aria-label="前一天">‹</button><span>' + md(ui.tday) + '</span><button type="button" data-act="tday" data-id="-1"' + (ds.indexOf(ui.tday) <= 0 ? " disabled" : "") + ' aria-label="后一天">›</button></div>' };
  }
  function spark(seq, w, h, odd) { /* 名次走势，断开的日子表示没进前十；数据对不上时末端画成琥珀虚线 */
    var n = seq.length, d = "", dots = "", tail = "", last = "", p = false; seq.forEach(function (v, i) { if (v == null) { p = false; return; } var x = (n < 2 ? w - 4 : 4 + i / (n - 1) * (w - 8)).toFixed(1), y = (4 + (v - 1) / 9 * (h - 8)).toFixed(1); if (odd && i === n - 1) { tail = '<path class="odd" d="' + (p ? "M" + last + "L" + x + " " + y : "M" + (x - 26) + " " + y + "L" + x + " " + y) + '"/>'; } else d += (p ? "L" : "M") + x + " " + y; last = x + " " + y; p = true; if (i === n - 1) dots += '<circle cx="' + x + '" cy="' + y + '" r="3.2"/>'; else if (seq[i - 1] == null && seq[i + 1] == null) dots += '<circle cx="' + x + '" cy="' + y + '" r="1.8"/>'; });
    return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="最近 ' + n + ' 期名次走势"' + (odd ? ' data-odd=""' : "") + '><path d="' + d + '"/>' + tail + dots + "</svg>";
  }

  /* ---------- 偏好面板 ---------- */
  function prefs() {
    var d = $("#prefs");
    d.innerHTML = '<div class="dlg-h"><h2>排序偏好</h2><button type="button" class="act" data-act="closeprefs">关闭</button></div><p class="m">点“有用”或“没用”会调整这里，范围是 −3 到 3。只影响排序，不会改重要程度。只保存在这台设备的浏览器里。</p><ul class="pf">' + Object.keys(TAG).map(function (t) { return "<li><span>" + TAG[t] + '</span><button type="button" data-act="pf" data-id="' + t + ':-1" aria-label="' + TAG[t] + '往后排">−</button><b>' + (weight(t) > 0 ? "+" : "") + weight(t) + '</b><button type="button" data-act="pf" data-id="' + t + ':1" aria-label="' + TAG[t] + '往前排">+</button></li>'; }).join("") + "</ul>" +
      (pref.log.length ? "<h3>最近的调整</h3><ul class=\"pl\">" + pref.log.slice(0, 6).map(function (l) { return "<li>" + TAG[l.t] + " " + l.from + " → " + l.to + "<span>" + esc(l.title) + "</span></li>"; }).join("") + '</ul><button type="button" class="link" data-act="pfreset">全部恢复默认</button>' : "");
    if (!d.open) d.showModal();
  }

  /* ---------- 渲染 ---------- */
  var VIEWS = ["home", "radar", "x", "side", "trends"], NEED = { radar: "radar", x: "daily", side: "daily", trends: "trends" };
  function view() { var v = location.hash.slice(1); return VIEWS.indexOf(v) >= 0 ? v : "home"; }
  function render(keep) {
    var v = view(), y = window.scrollY; document.body.dataset.view = v;
    if (NEED[v] && !D[NEED[v]]) main.innerHTML = '<div class="page">' + wait(NEED[v], { radar: "实时动态", daily: "X 推荐和副业", trends: "开源趋势" }[NEED[v]]) + "</div>";
    else main.innerHTML = V[v === "side" ? "x" : v](v === "home" ? home() : v);
    $$("[data-tab]").forEach(function (a) { var on = a.dataset.tab === v || (a.dataset.tab === "x" && v === "side"); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    var sel = $("#date"); if (sel) { sel.innerHTML = dates().map(function (d) { return '<option value="' + d + '"' + (d === ui.date ? " selected" : "") + ">" + md(d) + (IDX.indexOf(d) < 0 ? "（精编未出）" : "") + "</option>"; }).join(""); }
    var em = $("#empty"); if (em) em.setAttribute("aria-pressed", ui.empty);
    ring(); if (keep) window.scrollTo(0, y); if (V.after) V.after(v);
  }
  function live(silent) {
    var left = 3, bad = 0; ERR = {};
    ["radar", "daily", "trends"].forEach(function (k) {
      var done = function (fail) { left--; if (fail) bad++; if (!left && !silent) toast(bad ? "有 " + bad + " 个栏目没连上，先显示上次的内容" : "已更新，雷达到 " + D.radar.updated); };
      R.load(k, function (d, m) { var first = !D[k]; D[k] = d; if (first || (NEED[view()] === k && window.scrollY < 80 && document.activeElement.id !== "rq")) { if (first || !m.cached) render(true); } if (!first && V.data) V.data(k); if (!m.cached) done(); }, function () { ERR[k] = "检查一下网络。"; if (!D[k]) render(true); done(true); });
    });
  }
  function json(p) { return fetch(ROOT + "reports/" + p, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function loadReport(d) {
    if (REP[d] || IDX.indexOf(d) < 0) return Promise.resolve(render());
    json(d + ".archive.json").then(function (a) { ARC[d] = a; render(true); }).catch(function () { ERR.arc = 1; render(true); });
    return json(d + ".json").then(function (r) { REP[d] = r; render(); }).catch(function () { main.innerHTML = '<div class="page"><div class="wait"><p>这一期的文件没有读到。</p><button type="button" class="btn" data-act="reload">重新读取</button></div></div>'; });
  }
  function todo() { var r = REP[ui.date]; return r ? r.topics.map(function (t) { return { id: t.id, done: isRead("rep:" + r.date + ":" + t.id) }; }) : []; }
  function ring() {
    var b = $("#done"); if (!b) return; var l = todo(), n = l.filter(function (t) { return t.done; }).length, c = 2 * Math.PI * 13; b.hidden = !l.length || ui.empty; if (!l.length) return;
    var full = n === l.length, gap = l.length > 1 ? 4 : 0, seg = c / l.length; b.dataset.full = full; b.setAttribute("aria-label", "今日必看，读完 " + n + " 件，共 " + l.length + " 件。" + (full ? "" : "打开下一件")); b.title = full ? "今天的必看都读完了" : "读下一件";
    b.innerHTML = '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">' + l.map(function (t, i) { return '<circle cx="16" cy="16" r="13" class="' + (i < n ? "on" : "") + '" stroke-dasharray="' + (seg - gap).toFixed(2) + " " + (c - seg + gap).toFixed(2) + '" transform="rotate(' + (i * 360 / l.length - 90 + 360 * gap / c / 2).toFixed(1) + ' 16 16)"/>'; }).join("") + "</svg><b>" + n + "<i>/" + l.length + "</i></b>";
  }
  function syncBtns(id) { ring(); $$("[data-act][data-id]").forEach(function (b) { if (b.dataset.id !== id) return; var a = b.dataset.act, on = a === "save" ? has(saved, id) : a === "queue" ? has(queue, id) : a === "read" ? isRead(id) : a === "up" ? votes[id] === 1 : a === "down" ? votes[id] === -1 : null; if (on === null) return; b.setAttribute("aria-pressed", on); if (b.dataset.on) b.textContent = on ? b.dataset.on : b.dataset.off; }); $$("[data-card]").forEach(function (c) { if (c.dataset.card === id) c.classList.toggle("read", isRead(id)); }); if (ui.lib !== "main" && $("#lib")) $("#lib").innerHTML = library(home()); }

  /* ---------- 交互 ---------- */
  var ACT = {
    save: function (id) { saved = flip(saved, id); put("rr-saved", saved); syncBtns(id); }, queue: function (id) { queue = flip(queue, id); put("ie-queue", queue); syncBtns(id); },
    read: function (id) { setRead(id, !isRead(id)); syncBtns(id); }, up: function (id) { vote(id, 1); syncBtns(id); }, down: function (id) { vote(id, -1); syncBtns(id); },
    tag: function (id) { ui.tag = id || null; render(true); }, lib: function (id) { ui.lib = id; $("#lib").innerHTML = library(home()); focusAct("lib", id); },
    arc: function (id) { ui.arc = ui.arc === id ? null : id; ui.arcN = 20; $("#arc").innerHTML = archive(home()); focusAct("arc", id); }, arcmore: function () { ui.arcN += 20; $("#arc").innerHTML = archive(home()); },
    rescue: function (id) { var o = REG[id]; if (!has(queue, id)) { queue = flip(queue, id); put("ie-queue", queue); } if (o && o.tag) { if (votes[id] !== 1) vote(id, 1); } else toast(""); $("#arc").innerHTML = archive(home()); if ($("#lib")) $("#lib").innerHTML = library(home()); if (o) $("#toast span").textContent = "已放进待研究" + (o.tag ? "，“" + TAG[o.tag] + "”以后往前排" : ""); },
    empty: function () { ui.empty = !ui.empty; if (view() !== "home") location.hash = "home"; else render(); window.scrollTo(0, 0); }, refresh: function () { toast("正在更新…"); live(); }, reload: function () { location.reload(); }, latest: function () { ui.date = IDX[0]; loadReport(ui.date); },
    goradar: function (id) { ui.hour = ui.only = null; ui.day = id; ui.picks = true; ui.q = ""; ui.shelf = "all"; location.hash = "radar"; }, follow: function (id) { ui.hour = ui.only = null; ui.q = id; ui.shelf = "all"; ui.day = radarDays().find(function (d) { return D.radar.items.some(function (i) { return i.day === d && LOUD.indexOf(i.shelf) >= 0 && (i.title + " " + i.note + " " + i.src).toLowerCase().indexOf(id.toLowerCase()) >= 0; }); }) || null; ui.n = 40; $$("dialog[open]").forEach(function (d) { d.close(); }); location.hash = "radar"; },
    day: function (id) { ui.day = id; ui.hour = ui.only = null; ui.n = 40; render(true); focusAct("day", id); }, picks: function (id) { ui.picks = id === "1"; ui.hour = ui.only = null; ui.n = 40; render(true); focusAct("picks", id); }, 
    clearcell: function () { ui.hour = ui.only = null; ui.shelf = "all"; render(true); }, pile: function (id) { ui.pile = id === "1"; render(true); focusAct("pile", id); }, who: function (id) { ui.who = id && ui.who !== id ? id : null; render(true); focusAct("who", id); },
    copy: function (id, b) { var ok = function () { b.textContent = "已复制"; setTimeout(function () { b.textContent = "复制"; }, 1800); }; if (navigator.clipboard) navigator.clipboard.writeText(id).then(ok, function () { toast("浏览器不让复制，请手动选中命令"); }); else toast("浏览器不让复制，请手动选中命令"); },
    shelf: function (id) { ui.shelf = id; ui.only = null; if (id === "all") ui.hour = null; ui.n = 40; render(true); focusAct("shelf", id); }, more: function () { ui.n += 40; render(true); },
    issue: function (id) { ui.who = null; ui[view()] += +id; render(true); focusAct("issue", id); }, kind: function (id) { location.hash = id; }, board: function (id) { ui.board = id; render(true); focusAct("board", id); },
    tday: function (id) { var ds = trend().dates; ui.tday = ds[ds.indexOf(ui.tday) + +id]; render(true); focusAct("tday", id); },
    prefs: prefs, closeprefs: function () { $("#prefs").close(); }, pf: function (id) { var p = id.split(":"), a = weight(p[0]); bump(p[0], +p[1]); if (a !== weight(p[0])) pref.log.unshift({ at: Date.now(), t: p[0], from: a, to: weight(p[0]), title: "手动调整" }); put("ie-pref", pref); prefs(); render(true); focusAct("pf", id); }, pfreset: function () { pref = { w: {}, log: [] }; votes = {}; put("ie-pref", pref); put("ie-votes", votes); prefs(); render(true); },
    goto: function (id) { var n = document.getElementById(id); if (n) { n.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "start" }); n.classList.remove("flash"); void n.offsetWidth; n.classList.add("flash"); } }
  };
  function focusAct(a, id) { var n = $$('[data-act="' + a + '"]').find(function (b) { return b.dataset.id === id; }); if (n) n.focus({ preventScroll: true }); }
  document.addEventListener("click", function (ev) {
    var r = ev.target.closest("[data-read]"); if (r) { setRead(r.dataset.read, true); var c = r.closest(".row"); if (c) c.classList.add("read"); }
    var t = ev.target.closest("[data-act]"); if (!t) return; var f = (V.acts || {})[t.dataset.act] || ACT[t.dataset.act]; if (f) f(t.dataset.id, t);
  });
  document.addEventListener("change", function (ev) { if (ev.target.id === "date") { ui.date = ev.target.value; ui.empty = false; if (view() !== "home") location.hash = "home"; loadReport(ui.date); window.scrollTo(0, 0); } });
  var ti; document.addEventListener("input", function (ev) { if (ev.target.id !== "rq" || ev.isComposing) return; ui.q = ev.target.value; clearTimeout(ti); ti = setTimeout(function () { ui.n = 40; render(true); var q = $("#rq"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 180); });
  document.addEventListener("compositionend", function (ev) { if (ev.target.id === "rq") ev.target.dispatchEvent(new Event("input", { bubbles: true })); });
  document.addEventListener("keydown", function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
    var dlg = $("dialog[open]"), k = ev.key.toLowerCase(); if (dlg) { if (V.dialogKey) V.dialogKey(k, ev); return; }
    if (/^[1-4]$/.test(k)) { location.hash = ["home", "radar", "x", "trends"][k - 1]; return; }
    var l = $$("[data-card]"); if (!l.length) return; var i = l.findIndex(function (c) { return c.dataset.card === ui.cur; });
    if (k === "j" || k === "k") { ev.preventDefault(); i = i < 0 ? 0 : Math.max(0, Math.min(l.length - 1, i + (k === "j" ? 1 : -1))); ui.cur = l[i].dataset.card; l.forEach(function (c, n) { c.classList.toggle("cur", n === i); }); l[i].focus({ preventScroll: true }); l[i].scrollIntoView({ block: l[i].offsetHeight > innerHeight * .7 ? "start" : "center" }); return; }
    if (i < 0) return;
    if (k === "s") ACT.save(ui.cur); else if (k === " " && !/^(BUTTON|A|SUMMARY)$/.test(ev.target.tagName)) { ev.preventDefault(); if (V.open && l[i].dataset.topic) V.open(l[i].dataset.topic); else { var a = $("a.t", l[i]); if (a) a.click(); } }
  });
  window.addEventListener("hashchange", function () { ui.cur = ui.who = null; render(); window.scrollTo(0, 0); });

  window.Core = { S: S, LV: LV, KIND: KIND, TAG: TAG, ui: ui, $: $, $$: $$, esc: esc, fmt: fmt, wan: wan, md: md, week: week, out: out, get: get, put: put, lv: lv, kind: kind, tagName: tagName, acts: acts, detail: detail, srcList: srcList, unsure: unsure, expired: expired, row: row, money: money, seg: seg, tags: tags, archive: archive, library: library, home: home, radar: radar, radarTools: radarTools, daily: daily, trend: trend, spark: spark, byHour: byHour, todo: todo, view: view, isRead: isRead, setRead: function (id) { setRead(id, true); syncBtns(id); }, toast: toast, topicsOf: function (d) { return (REP[d] || {}).topics || []; }, render: render, REG: REG, radarDays: radarDays, raw: function () { return D; }, failed: function (k) { return !!ERR[k]; },
    start: function (ver) { V = ver; main = $("#main"); json("index.json").then(function (x) { IDX = x.reports.slice().sort().reverse(); ui.date = IDX[0]; return loadReport(ui.date); }).catch(function () { main.innerHTML = '<div class="page"><div class="wait"><p>精编目录没有读到。请用“打开雷达.command”打开，不要直接双击网页文件。</p></div></div>'; }); live(true); } };
})();
