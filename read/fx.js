/* 正文里的小组件：讨论热度波形、时限灯、耗时环、同话题叠放、副业案例卡。首屏的大画面在 dial.js 和 world.js。 */
(function () {
  "use strict";
  var C = window.Core, X = window.Derive, $ = C.$, $$ = C.$$, esc = C.esc, fmt = C.fmt, ui = C.ui;

  /* ---------- 小组件 ---------- */
  function beat(t) { /* 这件事一天里什么时候被讨论 */
    var l = C.byHour(t.sources.map(function (s) { return s.time; })), sum = l.reduce(function (a, b) { return a + b; }, 0), mx = Math.max.apply(null, l), at = l.indexOf(mx); if (sum < 8) return "";
    return '<span class="beat" role="img" aria-label="24 小时讨论分布，' + at + ' 点最多，' + mx + ' 条">' + l.map(function (n, i) { return '<i' + (i === at ? ' class="mx"' : "") + ' style="--v:' + (n / mx).toFixed(2) + '"></i>'; }).join("") + "</span><span>" + at + " 点最热</span>";
  }
  function due(iso) {
    var d = Date.parse(iso) - Date.now(), h = d / 36e5; if (!iso || isNaN(d)) return "";
    return '<span class="due" data-s="' + (d < 0 ? "past" : h < 24 ? "soon" : "live") + '">' + (d < 0 ? "时间已过" : "还剩 " + (h >= 48 ? Math.floor(h / 24) + " 天" : h >= 1 ? Math.floor(h) + " 小时" : Math.max(1, Math.round(d / 6e4)) + " 分钟")) + "</span>";
  }
  function dur(s) { /* 耗时环，一圈是一小时 */
    var m = /(\d+)\s*(分钟|小时)/.exec(s), n = m ? +m[1] * (m[2] === "小时" ? 60 : 1) : 0, big = !m ? "长期" : n >= 60 ? n / 60 : n, small = !m ? "" : n >= 60 ? "小时" : "分钟";
    return '<span class="dur' + (m ? "" : " long") + '" style="--p:' + Math.min(1, n / 60 || 1) + '" role="img" aria-label="' + esc(s) + '"><b>' + big + "</b>" + (small ? "<small>" + small + "</small>" : "") + "</span>";
  }

  function chip(t, act) { return '<p class="chip"><span>正在看：' + esc(t) + '</span><button type="button" data-act="' + act + '">看全部</button></p>'; }
  function focusChip(r) { var n = r.list.length, t = ui.hour != null ? ui.hour + " 点" + (ui.shelf === "all" ? "" : "的" + C.TAG[ui.shelf]) : r.only ? r.only.name : ""; return t ? chip(t + "，" + n + " 条", "clearcell") : ""; }
  function whoChip(d) { return ui.who ? chip(ui.who + " 的 " + d.rows.length + " 条", "who") : ""; }
  function deck(list, per, day) { /* 同话题叠成一摞 */
    if (!ui.pile || ui.only) return list.slice(0, per).map(C.row).join(""); var known = {}; if (ui.date && ui.date.slice(5) === day) C.topicsOf(ui.date).forEach(function (t) { t.sources.forEach(function (s) { known[s.url] = t.title; }); });
    return X.stack(list, known).slice(0, per).map(function (p) {
      var n = p.rows.length; if (n < 2) return C.row(p.rows[0]); var h = p.rows.map(function (r) { return +r.time.slice(0, 2); }), a = Math.min.apply(null, h), b = Math.max.apply(null, h);
      return '<div class="pile" data-n="' + (n > 4 ? 3 : 2) + '"><p class="pl-h"><b>' + n + "</b><span>" + esc(p.name || "标题相近") + "</span><em>" + (a === b ? a + " 点" : a + " 点到 " + b + " 点") + "</em></p>" + C.row(p.rows[0]) + "<details><summary>展开另外 " + (n - 1) + " 条</summary>" + p.rows.slice(1).map(C.row).join("") + "</details></div>";
    }).join("");
  }

  /* ---------- 副业：案例卡 ---------- */
  function side(d, lead) {
    var G = d.rows.map(function (o) { var g = X.gig(o.title); g.o = o; return g; }), pay = G.filter(function (g) { return g.inc; }).sort(function (a, b) { return g2(b) - g2(a); }), rest = G.filter(function (g) { return !g.inc && !g.edge; }), edge = G.filter(function (g) { return g.edge; });
    function g2(g) { return { "月": 4, "年": 3, "计": 2, "单": 1 }[g.inc.per] * 1e10 + g.inc.v; }
    pay.forEach(function (g, i) { g.id = "gig-" + i; }); var plain = function (l) { return l.map(function (g) { return C.row(Object.assign({}, g.o, { html: C.money(g.text) })); }).join(""); };
    return lead + (pay.length ? '<h2 class="sub">有数字的案例</h2><div class="gigs">' + pay.map(function (g) {
      var o = C.REG[g.o.id] = g.o, f = [["门槛", g.who.join("，")], ["露脸", g.face], ["用到", g.tool.join("、")]].filter(function (x) { return x[1]; });
      return '<article class="gig" id="' + g.id + '" data-p="' + g.inc.per + '" data-card="' + esc(o.id) + '" tabindex="-1"><p class="g-m"><span>' + esc(g.inc.say) + "</span><b>" + esc(g.inc.text) + "</b></p><h3>" + (o.url ? '<a class="t" data-read="' + esc(o.id) + '"' + C.out(o.url) + ">" + esc(g.text) + "</a>" : esc(g.text)) + "</h3>" + (f.length ? "<dl>" + f.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl>" : "") + (g.doubt ? '<p class="g-d">' + esc(g.doubt) + "</p>" : "") + '<p class="m">' + esc(o.src) + "</p></article>";
    }).join("") + "</div>" : "") + (rest.length ? '<h2 class="sub">做法和观点</h2><div class="wall">' + plain(rest) + "</div>" : "") + (edge.length ? '<details class="edge"><summary>还有 ' + edge.length + " 条跑题的，收起来了</summary><div class=\"wall\">" + plain(edge) + "</div></details>" : "");
  }

  /* 卡片边缘跟着鼠标泛光 */
  if (matchMedia("(hover:hover)").matches) document.addEventListener("pointermove", function (ev) { var n = ev.target.closest && ev.target.closest(".glow,.st,.ins,.gig,.rc,.wall>.row,.deck section,.lead"); if (!n) return; var b = n.getBoundingClientRect(); n.style.setProperty("--mx", ev.clientX - b.left + "px"); n.style.setProperty("--my", ev.clientY - b.top + "px"); }, { passive: true });

  window.Fx = { beat: beat, due: due, dur: dur, focusChip: focusChip, whoChip: whoChip, deck: deck, side: side };
})();
