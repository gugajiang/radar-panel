/* 夜航编辑部：灯塔雷达在上（dial.js），头条分大小，点开进入沉浸阅读 */
(function () {
  "use strict";
  var C = window.Core, $ = C.$, esc = C.esc, fmt = C.fmt, Dial = window.Dial, Fx = window.Fx, Worlds = window.Worlds, cur = null;
  var CN = ["零", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十"];

  function hero(h) {
    var head = '<p class="h-d">' + C.md(h.date) + "，" + C.week(h.date) + "</p>", s = h.stats;
    if (h.mode === "empty") return '<section class="hero calm"><div class="h-l">' + head + "<h1>今天海面平静，<br>没有要紧的事。</h1>" + '<p class="h-s">检查了 ' + fmt(s.board) + ' 条，没有一条达到 A 级。今天可以不看。</p><div class="h-b">' + (h.demo ? '<button type="button" class="btn main" data-act="empty">回到真实日报</button>' : "") + '<button type="button" class="btn" data-act="goradar" data-id="' + h.date.slice(5) + '">随便翻翻精选</button></div></div>' + lighthouse() + "</section>";
    Dial.setup(h.rep, h.date.slice(5)); var imp = h.rep ? h.rep.topics.length : 0;
    return '<section class="hero">' + Dial.dial() + '<div class="h-r"><div class="h-l">' + head +
      (h.rep ? "<h1>" + fmt(s.raw) + " 条里，<br>有" + (CN[imp] || imp) + '件事值得停下来。</h1><p class="h-s">' + esc(h.rep.headline) + '。</p><div class="h-b"><button type="button" class="btn main" data-act="open" data-id="' + h.rep.topics[0].id + '">开始读，约 ' + h.minutes + " 分钟</button></div>"
        : '<h1>这天的精编<br>还没有出。</h1><p class="h-s">雷达照常在收，可以先看精选。</p><div class="h-b"><button type="button" class="btn main" data-act="latest">回到最近一期</button></div>') + "</div>" + Dial.panel() + "</div></section>" +
      (h.rep ? '<dl class="nums">' + [["收到原帖", fmt(s.raw)], ["去重后留下", fmt(s.board)], ["值得关注", imp], ["值得学习", h.rep.research.length], ["自动归档", fmt(s.archived)], ["过滤比例", (s.archived / s.board * 100).toFixed(1) + "<small>%</small>"]].map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + x[1] + "</dd></div>"; }).join("") + "</dl>" : "");
  }
  function lighthouse() {
    return '<svg class="light" viewBox="0 0 640 440" role="img" aria-label="平静的海面和一座亮着灯的灯塔"><defs><linearGradient id="bm" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffc46b" stop-opacity=".62"/><stop offset="1" stop-color="#ffc46b" stop-opacity="0"/></linearGradient><radialGradient id="gl"><stop offset="0" stop-color="#ffe2ad"/><stop offset=".25" stop-color="#ffc46b" stop-opacity=".5"/><stop offset="1" stop-color="#ffc46b" stop-opacity="0"/></radialGradient><linearGradient id="se" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b3150"/><stop offset="1" stop-color="#0a1220" stop-opacity="0"/></linearGradient></defs>' +
      '<rect y="300" width="640" height="140" fill="url(#se)"/><path d="M0 300h640" stroke="#33507a" stroke-width="1"/><g class="bm"><path d="M492 128 0 52v130z" fill="url(#bm)"/></g><circle cx="494" cy="128" r="74" fill="url(#gl)"/>' +
      '<path d="M400 302c26-20 54-27 88-27 42 0 74 9 104 27z" fill="#060c17"/><path d="M479 276l7-132h18l7 132z" fill="#dfe7f3"/><path d="M482.500 218h25l1.400 26h-27.800zM485 168h20l1.200 24h-22.400z" fill="#b95f50"/><path d="M481 144h28v-5h-28zM486 139h18v-20h-18z" fill="#0d1728"/><path d="M489 137h12v-16h-12z" fill="#ffd792"/><path d="M483 119l12-13 12 13z" fill="#b95f50"/>' +
      '<g stroke="#ffc46b" stroke-linecap="round" stroke-width="2"><path d="M474 318h44" opacity=".7"/><path d="M482 332h30" opacity=".5"/><path d="M470 348h40" opacity=".34"/><path d="M486 366h22" opacity=".24"/></g><g stroke="#4b6b98" stroke-linecap="round" opacity=".5"><path d="M60 330h70M190 352h46M300 326h34M110 384h56M560 340h40"/></g></svg>';
  }
  function meta(t) { var u = C.unsure(t); return '<p class="meta">' + C.lv(t.level) + t.tags.map(C.tagName).join("") + "<span>合并 " + t.sources.length + " 条</span>" + Fx.beat(t) + (u ? '<span class="warn">' + u + "</span>" : "") + Fx.due(t.expires) + "</p>"; }
  function story(t, i) {
    var o = t._o;
    return '<article class="st' + (i ? "" : " first") + (C.isRead(o.id) ? " read" : "") + '" data-l="' + t.level + '" data-card="' + esc(o.id) + '" data-topic="' + t.id + '" id="' + t.id + '" tabindex="-1">' + meta(t) + '<h3><button type="button" data-act="open" data-id="' + t.id + '">' + esc(t.title) + '</button></h3><p class="verdict">' + esc(t.verdict) + "</p>" +
      (i ? '<p class="imp">' + esc(t.impact) + "</p>" : '<dl class="three"><div><dt>发生了什么</dt><dd>' + esc(t.happened) + "</dd></div><div><dt>为什么重要</dt><dd>" + esc(t.why) + "</dd></div><div><dt>对你的影响</dt><dd>" + esc(t.impact) + "</dd></div></dl>") +
      '<div class="acts">' + C.acts(o) + "</div></article>";
  }
  function sec(id, title, sub, body) { return '<section class="sec" id="' + id + '"><header><h2>' + title + "</h2><p>" + sub + "</p></header>" + body + "</section>"; }
  function ins(i) {
    var b = "";
    if (i.type === "confirm") b = '<ul class="i-c">' + i.points.map(function (p) { return "<li><b>" + esc(p[0]) + "</b><span>" + esc(p[1]) + "</span></li>"; }).join("") + "</ul>";
    if (i.type === "oppose") b = '<div class="i-o"><blockquote><p>' + esc(i.left[1]) + "</p><cite>" + esc(i.left[0]) + "</cite></blockquote><blockquote><p>" + esc(i.right[1]) + "</p><cite>" + esc(i.right[0]) + "</cite></blockquote></div>";
    if (i.type === "revise") b = '<div class="i-r"><p>' + esc(i.before) + '</p><svg viewBox="0 0 24 24" width="24" height="24" aria-label="改为"><path d="M4 12h15M13 6l6 6-6 6"/></svg><p>' + esc(i.after) + "</p></div>";
    if (i.type === "trend") b = '<ul class="i-t">' + i.bars.map(function (p) { return "<li><i style=\"--w:" + (p[1] / i.total * 100).toFixed(1) + '%"></i><b>' + p[1] + "<small>天</small></b><a" + C.out("https://github.com/" + p[0]) + ">" + esc(p[0].split("/")[1]) + "</a></li>"; }).join("") + "</ul>";
    return '<article class="ins" data-i="' + i.type + '"><div class="i-h"><p class="it">' + { confirm: "互相印证", oppose: "说法相反", revise: "认知修正", trend: "长期趋势" }[i.type] + "</p><h3>" + esc(i.title) + '</h3><p class="take">' + esc(i.take) + "</p>" + (i.ref ? '<button type="button" class="link" data-act="open" data-id="' + i.ref + '">读这件事</button>' : i.sources ? '<a class="link"' + C.out(i.sources[0].url) + ">看原文</a>" : "") + "</div>" + b + "</article>";
  }
  function home(h) {
    if (h.mode === "wait") return '<div class="page"><div class="wait"><p>正在读取精编…</p></div></div>';
    if (h.mode === "none") return '<div class="page">' + hero(h) + "</div>";
    if (h.mode === "empty" && (h.demo || !(h.rep.briefs.length + h.rep.research.length + h.rep.insights.length))) return '<div class="page">' + hero(h) + (h.demo ? '<p class="demo">这是演示状态，用来检查没有大事的日子会显示什么。</p>' : "") + "</div>";
    var s = h.stats, T = h.topics;
    return '<div class="page">' + hero(h) + C.tags() +
      sec("s-top", "今日最重要", "点标题进入阅读页", (T.length ? '<div class="stories">' + T.map(story).join("") + "</div>" : '<p class="hush">' + (h.mode === "empty" ? "今天没有达到 A 级的事。" : "这个主题今天没有重要的事。") + "</p>") +
        (h.briefs.length ? '<ul class="briefs">' + h.briefs.map(function (t) { return '<li data-card="' + esc(t._o.id) + '" tabindex="-1">' + C.lv(t.level) + "<a class=\"t\"" + C.out(t.sources[0].url) + ">" + esc(t.title) + "</a><p>" + esc(t.note) + "</p></li>"; }).join("") + "</ul>" : "")) +
      sec("s-res", "值得深入研究", "先看值不值，再决定要不要花时间", h.research.length ? '<div class="res">' + h.research.map(function (t) {
        return '<article class="rc' + (C.isRead(t._o.id) ? " read" : "") + '" data-card="' + esc(t._o.id) + '" data-t="' + t.tags[0] + '" tabindex="-1">' + Fx.dur(t.time) + '<div class="rc-h"><p class="meta"><span class="tg">' + esc(t.kind) + "</span></p><h3><a class=\"t\"" + C.out(t.sources[0].url) + ">" + esc(t.title) + '</a></h3></div><dl><dt>为什么值得</dt><dd>' + C.money(t.why) + "</dd><dt>能得到什么</dt><dd>" + esc(t.gain) + "</dd></dl>" + (t.sources.length > 1 ? "<details><summary>" + t.sources.length + " 条来源</summary>" + C.srcList(t.sources) + "</details>" : "") + '<div class="acts">' + C.acts(t._o, true) + "</div></article>";
      }).join("") + "</div>" : '<p class="hush">这个主题今天没有研究项。</p>') +
      (h.rep.insights.length ? sec("s-ins", "观点与认知", "把分散的消息放在一起看，由 AI 整理", '<div class="insg">' + h.rep.insights.map(ins).join("") + "</div>") : "") +
      sec("s-arc", "可以忽略", fmt(s.archived) + " 条都替你看过了。每段波形是那类帖子一天里的起伏，点开可以抽查", '<div id="arc">' + C.archive(h) + "</div>") +
      sec("s-src", "原文与延伸阅读", "重点来源和你自己的清单", '<div id="lib">' + C.library(h) + "</div>") + "</div>";
  }

  /* 沉浸阅读 */
  function open(id) {
    var h = C.home(), T = h.rep.topics, i = T.findIndex(function (t) { return t.id === id; }); if (i < 0) return; cur = i; var t = T[i], d = $("#reader");
    d.innerHTML = '<div class="r-bar"><button type="button" class="act" data-act="close">返回日报</button><div class="r-dots" aria-label="第 ' + (i + 1) + " 件，共 " + T.length + ' 件">' + T.map(function (x, n) { return '<button type="button" data-act="open" data-id="' + x.id + '" data-l="' + x.level + '" aria-label="' + esc(x.title) + '"' + (n === i ? ' aria-current="true"' : "") + "></button>"; }).join("") + '</div><div><button type="button" class="act" data-act="prev"' + (i ? "" : " disabled") + '>上一件</button><button type="button" class="act" data-act="next"' + (i < T.length - 1 ? "" : " disabled") + '>下一件</button></div></div><div class="r-body" tabindex="-1"><header data-l="' + t.level + '">' + meta(t) + '<h2 id="r-title">' + esc(t.title) + '</h2><p class="verdict">' + esc(t.verdict) + '</p></header><div class="r-lead"><p>' + esc(t.happened) + "</p><p>" + esc(t.why) + '</p><p class="r-imp"><b>对你的影响</b>' + esc(t.impact) + '</p></div><div class="detail">' + C.detail(t) + '</div><footer><button type="button" class="btn main" data-act="finish">' + (C.todo().filter(function (x) { return !x.done && x.id !== t.id; }).length ? "读完了，下一件" : "读完了") + '</button><div class="acts">' + C.acts(t._o) + "</div></footer></div>";
    if (!d.open) { d.showModal(); document.documentElement.classList.add("lock"); } $(".r-body").scrollTop = 0; $(".r-body").focus({ preventScroll: true });
  }
  function finish() { /* 标成已读，接着打开下一件没读的 */
    var T = C.home().rep.topics, l; C.setRead(T[cur]._o.id); l = C.todo(); var n = l.slice(cur + 1).concat(l.slice(0, cur)).find(function (t) { return !t.done; });
    if (n) open(n.id); else { $("#reader").close(); C.toast("今天的必看都读完了"); }
  }
  function nextread() { var n = C.todo().find(function (t) { return !t.done; }); if (!n) return C.toast("今天的必看都读完了"); if (C.view() === "home") return open(n.id); location.hash = "home"; setTimeout(function () { open(n.id); }, 60); }
  function go(n) { var T = C.home().rep.topics; if (T[cur + n]) open(T[cur + n].id); }
  $("#reader").addEventListener("close", function () { document.documentElement.classList.remove("lock"); Dial.wake(); Worlds.wake(); var h = C.home(); if (h.rep && h.rep.topics[cur]) { var n = $("#" + h.rep.topics[cur].id + " h3 button"); if (n) n.focus({ preventScroll: true }); } });

  function radar() {
    var r = C.radar(), g = {}, keys; r.list.forEach(function (o) { (g[o.shelf] = g[o.shelf] || []).push(o); }); keys = r.order.filter(function (k) { return g[k]; });
    var per = C.ui.shelf === "all" ? Math.max(6, Math.round(C.ui.n / 5)) : C.ui.n, left = keys.some(function (k) { return g[k].length > per; });
    var known = {}, day = C.ui.date && C.ui.date.slice(5) === r.day ? C.ui.date : ""; if (day) C.topicsOf(day).forEach(function (t) { t.sources.forEach(function (x) { known[x.url] = t.title; }); });
    var w = Worlds.html("globe", { key: r.day, data: { day: r.day, end: r.end, items: r.items, known: known }, date: C.md(r.day), label: C.md(r.day) + "的夜航地球：转一圈是 24 小时，光柱是话题。可以左右拖动，也可以用左右方向键换话题。", title: fmt(r.total) + " 条帖子，<br>都亮在这颗星球上。", sub: "转一圈是一天，光柱越高聊的人越多。来自论坛和频道，未经核实。", bar: '<h2 class="sc-t">今天在聊什么</h2>' + C.seg("日期", "day", r.days.map(function (d) { return [d, C.md(d)]; }), r.day) });
    return '<div class="page">' + w + '<h2 class="sub" id="w-list">' + (r.only || C.ui.hour != null ? "筛出来的帖子" : "全部帖子") + '</h2><p class="m">已收起 ' + fmt(r.quiet) + " 条交易和闲聊。</p>" + C.radarTools(r) + Fx.focusChip(r) + (keys.length ? '<div class="deck' + (keys.length === 1 ? " one" : "") + '">' + keys.map(function (k) { return '<section data-t="' + k + '"><h2>' + C.TAG[k] + "<b>" + g[k].length + "</b></h2>" + Fx.deck(g[k], per, C.ui.day) + "</section>"; }).join("") + "</div>" : '<p class="hush">没有符合条件的内容，换个词、换个日期，或者切到“全部”。</p>') + (left ? '<button type="button" class="btn wide-b" data-act="more">每类再多看几条</button>' : "") + "</div>";
  }
  function earlier(d, pay) { /* 当天带金额的太少，往前翻最多 14 期补到 14 笔，画成暗楼 */
    var keep = C.ui.side, who = C.ui.who, l = [], i; for (i = d.ix + 1; i < d.len && i <= d.ix + 14 && pay + l.length < 14; i++) { C.ui.side = i; var q = C.daily("side"); q.all.forEach(function (o) { if (pay + l.length < 14 && window.Derive.gig(o.title).inc) l.push({ o: o, date: q.is.date }); }); }
    C.ui.side = keep; C.ui.who = who; return l;
  }
  function x(kind) {
    var d = C.daily(kind), on = C.ui.who, m = kind === "side" ? C.money : esc;
    var lead = on ? "" : '<section class="lead"><h2>' + m(d.is.head.t) + "</h2>" + (d.is.head.s ? "<p>" + m(d.is.head.s) + "</p>" : "") + (d.is.head.url ? '<a class="btn main"' + C.out(d.is.head.url) + ">看原帖</a>" : "") + "</section>";
    var pay = kind === "side" ? d.all.filter(function (o) { return window.Derive.gig(o.title).inc; }).length : 0, n = d.all.length, past = kind === "side" ? earlier(d, pay) : [];
    var w = Worlds.html(kind === "x" ? "jelly" : "city", { key: kind + d.is.date, data: { sig: kind + d.is.date, date: d.is.date, rows: d.all, past: past, head: d.is.head.url }, date: C.md(d.is.date) + "，第 " + d.is.no + " 期",
      label: kind === "x" ? "水母群：一只水母是一位博主，一根触手是一条推荐。可以用左右方向键逐条看。" : "港城：一座楼是一个案例，楼高是自述的金额。可以用左右方向键逐个看。",
      title: kind === "x" ? n + " 条推荐，<br>来自 " + d.who + " 位博主。" : pay > 7 ? pay + " 笔自称的收入，<br>盖成了一座城。" : pay ? "这座城，<br>今天又添 " + pay + " 座楼。" : "今天没人报收入，<br>只有做法。", sub: kind === "x" ? "一只水母是一位博主，一根触手是一条推荐。都是自述，未经核实。" : past.length ? (pay ? "亮的楼是今天的，暗的是前几期的。" : "暗的楼是前几期的。") + "每高一格，自称的收入大十倍，都没核实过。" : "楼越高，自称赚得越多，每高一格大十倍。收入都没核实过。", bar: C.seg("频道", "kind", [["x", "X 推荐"], ["side", "副业"]], kind) + d.pager });
    return '<div class="page">' + w + (kind === "x" ? lead + '<h2 class="sub" id="w-list">' + (C.ui.who ? "这位博主的推荐" : "全部推荐") + '</h2>' + Fx.whoChip(d) + '<div class="wall">' + d.rows.map(function (o) { var cut = /[（，]?尾部未读完）?/.test(o.title); o.showTag = true; if (cut) { o.html = esc(o.title.replace(/（尾部未读完）|，尾部未读完(?=）)/, "")); o.src = o.src.replace(/，原帖没读全$/, "") + "，原帖没读全"; } return C.row(o); }).join("") + "</div>" : Fx.side(d, lead)) + "</div>";
  }
  function trends() {
    var t = C.trend();
    var gh = C.ui.board === "gh", w = Worlds.html("orrery", { key: C.ui.board + C.ui.tday, keep: true, data: { sig: C.ui.board + C.ui.tday, win: t.win, rows: t.rows, key: t.key, board: C.ui.board }, date: C.md(C.ui.tday) + "，" + (gh ? "GitHub 榜" : "Linux.do 榜"), label: "星轨仪：第几圈是第几名，彗尾是最近 " + t.win.length + " 天的名次。可以用左右方向键逐个看。",
      title: "十个项目，<br>和它们走过的路。", sub: "越靠里名次越高，环越密今天涨得越猛。彗尾是它最近 " + t.win.length + " 天的路。", bar: C.seg("榜单", "board", [["gh", "GitHub"], ["ld", "Linux.do"]], C.ui.board) + t.pager });
    return '<div class="page">' + w + '<h2 class="sub" id="w-list">前十榜单</h2><p class="m">按 24 小时新增星数排名。走势是最近 ' + t.win.length + ' 期的名次，断开表示没进前十。</p><ol class="tr">' + t.rows.map(function (r) {
      var n = r.repo.split("/"), cmd = "git clone https://github.com/" + r.repo + ".git", ex = [["适合谁", r.fit.replace(/^适合/, "")], ["留意", r.warn || ""], ["原名", r.was]].filter(function (x) { return x[1]; });
      return '<li data-k="' + r.k + '" data-card="' + esc(r.repo) + '" tabindex="-1"><span class="no">' + r.rank + '</span><div class="tb"><a class="t"' + C.out(r.url) + ">" + esc(n[1]) + "</a><span class=\"m\">" + esc(n[0]) + "</span>" + (r.cross ? '<span class="xb">双榜，' + (C.ui.board === "gh" ? "Linux.do" : "GitHub") + " 第 " + r.cross + "</span>" : "") + '<p class="n">' + esc(r.desc) + '</p><p class="tk">' + r.tech.map(function (x) { return '<span style="--tk:' + x[1] + '">' + esc(x[0]) + "</span>"; }).join("") + '</p><details><summary>细看</summary><div class="mo"><dl>' + ex.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "<div><dt>星数</dt><dd>7 天 +" + fmt(r.d7) + (r.d30 ? "，30 天 +" + fmt(r.d30) : "") + "</dd></div><div><dt>许可证</dt><dd>" + esc(r.lic || "日报没写，用之前到仓库里看一眼") + '</dd></div></dl><p class="cmd"><code>' + esc(cmd) + '</code><button type="button" data-act="copy" data-id="' + esc(cmd) + '">复制</button></p></div></details></div><div class="ts">' + C.spark(r.seq, 220, 54, r.odd) + '<p><b>' + r.lab + "</b><span>" + r.type + "，进前十 " + r.days + ' 天</span><span class="g">+' + fmt(r.d1) + " 星，共 " + C.wan(r.total) + "</span></p>" + (r.odd ? '<p class="oddt">' + esc(r.odd) + "</p>" : "") + "</div></li>";
    }).join("") + "</ol></div>";
  }
  document.addEventListener("keydown", function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName) || $("dialog[open]") || !($("#dial") || Worlds.on()) || scrollY > innerHeight * .8) return;
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { ev.preventDefault(); (Worlds.on() ? Worlds : Dial).step(ev.key === "ArrowRight" ? 1 : -1); }
  });
  C.start({ home: home, radar: radar, x: x, trends: trends, open: open, after: function (v) { if (v === "home" && document.getElementById("dial")) Dial.mount(); else Dial.stop(); Worlds.mount(); }, data: function (k) { if (k === "radar") Dial.live(); },
    dialogKey: function (k, ev) { if (!$("#reader").open) return; if (k === "j" || k === "arrowright") { ev.preventDefault(); go(1); } if (k === "k" || k === "arrowleft") { ev.preventDefault(); go(-1); } },
    acts: Object.assign({ open: open, close: function () { $("#reader").close(); }, prev: function () { go(-1); }, next: function () { go(1); }, finish: finish, nextread: nextread }, Dial.acts, Worlds.acts) });
})();
