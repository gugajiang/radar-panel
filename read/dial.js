/* 首屏的灯塔雷达。角度是时间，圈层是分类；每根细刻度是一条真实帖子，亮灯是人工精选。
   原帖只写了整点的，按编号固定散开在那一小时里，不代表真实分钟。 */
(function () {
  "use strict";
  var C = window.Core, $ = C.$, esc = C.esc, fmt = C.fmt, S = C.S, LOUD = window.Radar.LOUD;
  var COL = { deal: "255,196,107", risk: "255,157,138", news: "143,192,255", tool: "127,214,180", host: "179,176,250" };
  var RING = { deal: .735, risk: .645, news: .555, tool: .465, host: .375 }, BAND = .068, HUB = .285, RIM = .795, GAP = 36, TAU = Math.PI * 2;
  var still = matchMedia("(prefers-reduced-motion:reduce)");
  var st = { want: null, day: null, ring: null, cur: null, rep: null, played: null };
  var M = null, cv = null, g = null, base, lit, tmp, W = 0, dpr = 1, a = 18, aim = null, hot = null, intro = 1, link = 1, raf = 0, last = 0, clock = 0, seen = true, io, ro;

  function rgba(c, o) { return "rgba(" + c + "," + o + ")"; }
  function deg(h) { return GAP / 2 + h / 24 * (360 - GAP); }
  function rad(d) { return (d - 90) * Math.PI / 180; }
  function at(r, d) { return [W / 2 + r * W / 2 * Math.cos(rad(d)), W / 2 + r * W / 2 * Math.sin(rad(d))]; }
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 997) / 997; }
  function hour(i) { var p = i.time.split(":"), m = +p[1] || 0; return +p[0] + (m ? m / 60 : .04 + hash(i.id || i.title) * .92); }

  /* ---------- 数据 ---------- */
  var days = C.radarDays;
  function model() {
    var d = C.raw().radar, ds = days(); if (!d) { M = null; return; }
    if (ds.indexOf(st.day) < 0) st.day = ds.indexOf(st.want) >= 0 ? st.want : ds[0];
    var all = d.items.filter(function (i) { return i.day === st.day; }), by = {}, vol = [], hours = [], n;
    for (n = 0; n < 96; n++) vol.push(0); for (n = 0; n < 24; n++) hours.push({ n: 0, p: 0 });
    var marks = all.map(function (i) { var h = hour(i), m = { i: i, id: i.id, s: i.shelf, h: h, d: deg(h), r: RING[i.shelf] || RIM, loud: !!RING[i.shelf], pick: i.pick && !!RING[i.shelf], read: C.isRead(i.id) }; if (i.url) by[i.url] = m; vol[Math.min(95, h * 4 | 0)]++; var H = hours[Math.min(23, h | 0)]; H.n++; if (m.pick) H.p++; return m; });
    var picks = marks.filter(function (m) { return m.pick; }).sort(function (x, y) { return x.h - y.h; }), prev = {};
    picks.forEach(function (m) { var p = prev[m.s]; m.k = p && m.d - p.d < 3.4 ? (p.k + 1) % 3 : 0; m.r += [0, -.021, .021][m.k]; prev[m.s] = m; });
    var up = String(d.updated || "").split(" "), t = (up[1] || "").split(":");
    M = { all: all, marks: marks, picks: picks, vol: vol, max: Math.max.apply(null, vol) || 1, hours: hours, end: up[0] === st.day && t[0] ? +t[0] + (+t[1] || 0) / 60 : 24 };
    if (st.rep) st.rep.topics.forEach(function (tp) { var l = tp.sources.map(function (s) { return by[s.url]; }).filter(Boolean); l.forEach(function (m) { m.topic = tp; m.kin = l; }); });
    if (!cur()) { /* 默认停在当天被讨论最多的那件事上，没有精编就停在最新一条 */
      var best = null; list().forEach(function (m) { if (!best || (m.kin || []).length > (best.kin || []).length || !m.kin && !best.kin) best = m; }); st.cur = best && best.id;
    }
  }
  function list() { return M ? M.picks.filter(function (m) { return !st.ring || m.s === st.ring; }) : []; }
  function cur() { return list().find(function (m) { return m.id === st.cur; }); }

  /* ---------- 静态层：暗的一份，点亮的一份 ---------- */
  function sheet() { var c = document.createElement("canvas"); c.width = c.height = W * dpr; var x = c.getContext("2d"); x.scale(dpr, dpr); return [c, x]; }
  function ray(x, d, r0, r1) { var p = at(r0, d), q = at(r1, d); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); }
  function build() {
    if (!W) return; var b = sheet(), l = sheet(), x = b[1], y = l[1], c = W / 2, u = Math.max(.62, W / 720), end = M ? M.end : 24, gr;
    gr = x.createRadialGradient(c, c, c * .1, c, c, c * .93); gr.addColorStop(0, "rgba(38,70,112,.75)"); gr.addColorStop(.55, "rgba(18,36,62,.72)"); gr.addColorStop(1, "rgba(9,18,33,.5)");
    x.fillStyle = gr; x.beginPath(); x.arc(c, c, c * .915, 0, TAU); x.fill();
    x.lineWidth = 1; x.strokeStyle = "rgba(170,200,245,.3)"; x.beginPath(); x.arc(c, c, c * .915, 0, TAU); x.stroke();
    LOUD.forEach(function (k) {
      var off = st.ring && st.ring !== k, r = RING[k];
      [[0, end, 1], [end, 24, .4]].forEach(function (z) { if (z[1] - z[0] < .02) return; x.lineWidth = BAND * c; x.strokeStyle = rgba(COL[k], (off ? .025 : .075) * z[2]); x.beginPath(); x.arc(c, c, r * c, rad(deg(z[0])), rad(deg(z[1]))); x.stroke(); });
      x.fillStyle = rgba(COL[k], off ? .3 : 1); x.font = "500 " + Math.max(10, 13 * u).toFixed(1) + 'px "PingFang SC",system-ui,sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(W < 520 ? S[k].short : C.TAG[k], c, c - r * c);
    });
    if (M) {
      M.marks.forEach(function (m) {
        if (!m.loud) return; var off = st.ring && st.ring !== m.s;
        [[x, off ? .07 : .36], [y, off ? .12 : .95]].forEach(function (z) { z[0].lineWidth = 1.25 * u; z[0].strokeStyle = rgba(COL[m.s], z[1]); z[0].beginPath(); ray(z[0], m.d, RING[m.s] - BAND * .4, RING[m.s] + BAND * .4); z[0].stroke(); });
      });
      M.vol.forEach(function (n, i) { if (!n) return; var h = .008 + .088 * Math.sqrt(n / M.max), d = deg((i + .5) / 4);
        [[x, "rgba(150,185,240,.34)"], [y, "rgba(255,214,150,.95)"]].forEach(function (z) { z[0].lineWidth = 3.6 * u; z[0].strokeStyle = z[1]; z[0].beginPath(); ray(z[0], d, RIM, RIM + h); z[0].stroke(); }); });
    }
    for (var q = 0; q <= 144; q++) { var hr = q % 6 === 0, big = q % 18 === 0; x.lineWidth = big ? 1.6 : 1; x.strokeStyle = "rgba(190,212,245," + (big ? .85 : hr ? .5 : .2) + ")"; x.beginPath(); ray(x, deg(q / 6), .915, big ? .938 : hr ? .93 : .924); x.stroke(); }
    x.font = "500 " + Math.max(11, 15 * u).toFixed(1) + 'px "Barlow SC","PingFang SC",sans-serif'; x.fillStyle = "#a9b8d0"; x.textAlign = "center"; x.textBaseline = "middle";
    for (q = 0; q <= 24; q += 3) { var p = at(.968, deg(q)); x.fillText(q, p[0], p[1]); }
    if (end < 24) { x.setLineDash([3, 4]); x.lineWidth = 1; x.strokeStyle = "rgba(234,240,249,.5)"; x.beginPath(); ray(x, deg(end), HUB + .03, .915); x.stroke(); }
    base = b[0]; lit = l[0]; tmp = sheet();
  }

  /* ---------- 每一帧 ---------- */
  function glow(x, y, r, c, o) { var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(c, o)); q.addColorStop(.35, rgba(c, o * .32)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function cone(x, width, stops) { var q = x.createConicGradient(rad(a), W / 2, W / 2); q.addColorStop(0, stops[0][1]); q.addColorStop(1 - width / 360, stops[0][1]); stops.slice(1).forEach(function (s) { q.addColorStop(1 - width / 360 * (1 - s[0]), s[1]); }); return q; }
  function draw() {
    if (!g || !base || !W) return; var c = W / 2, u = Math.max(.62, W / 720), me = cur(), show = intro < 1 ? a : 361;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, W); g.globalCompositeOperation = "source-over";
    if (intro < 1) { g.globalAlpha = .28; g.drawImage(base, 0, 0, W, W); g.globalAlpha = 1; g.save(); g.beginPath(); g.moveTo(c, c); g.arc(c, c, c, rad(-17), rad(a)); g.closePath(); g.clip(); g.drawImage(base, 0, 0, W, W); g.restore(); } else g.drawImage(base, 0, 0, W, W);
    var x = tmp[1]; x.globalCompositeOperation = "copy"; x.fillStyle = cone(x, 120, [[0, "rgba(255,255,255,0)"], [.6, "rgba(255,255,255,.3)"], [1, "rgba(255,255,255,1)"]]); x.fillRect(0, 0, W, W); x.globalCompositeOperation = "source-in"; x.drawImage(lit, 0, 0, W, W);
    g.globalCompositeOperation = "lighter"; g.drawImage(tmp[0], 0, 0, W, W);
    g.fillStyle = cone(g, 54, [[0, "rgba(255,196,107,0)"], [.55, "rgba(255,196,107,.07)"], [.9, "rgba(255,196,107,.2)"], [1, "rgba(255,206,130,.33)"]]); g.beginPath(); g.arc(c, c, c * .915, 0, TAU); g.fill();
    var e = at(.915, a), s0 = at(HUB, a), lg = g.createLinearGradient(s0[0], s0[1], e[0], e[1]); lg.addColorStop(0, "rgba(255,240,210,1)"); lg.addColorStop(1, "rgba(255,214,150,.55)"); g.lineWidth = 1.6; g.strokeStyle = lg; g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(e[0], e[1]); g.stroke(); glow(e[0], e[1], 20 * u, COL.deal, .8);

    if (me && me.kin && me.kin.length > 1 && intro >= 1) { /* 同一件事的帖子连成一片 */
      var o = at(me.r, me.d), many = me.kin.length, ease = 1 - Math.pow(1 - link, 3);
      me.kin.forEach(function (m) {
        if (m === me) return; var p = at(m.r, m.d), mx = c + ((o[0] + p[0]) / 2 - c) * .5, my = c + ((o[1] + p[1]) / 2 - c) * .5, L = Math.hypot(p[0] - o[0], p[1] - o[1]) * 1.6 + 1;
        g.setLineDash([L * ease, L * 2]); g.lineWidth = many > 20 ? 1 : 1.5; g.strokeStyle = "rgba(255,212,145," + (many > 20 ? .3 : .6) + ")"; g.beginPath(); g.moveTo(o[0], o[1]); g.quadraticCurveTo(mx, my, p[0], p[1]); g.stroke();
        if (ease > .6) { g.fillStyle = "rgba(255,236,204," + ((ease - .6) * 2.3).toFixed(2) + ")"; g.beginPath(); g.arc(p[0], p[1], 2.1 * u, 0, TAU); g.fill(); }
      }); g.setLineDash([]);
    }
    if (M) M.picks.forEach(function (m) {
      if (m.d > show) return; var off = st.ring && m.s !== st.ring, p = at(m.r, m.d), back = (a - m.d + 360) % 360, f = Math.exp(-back / 48), h = hot === m;
      if (off) { g.globalCompositeOperation = "source-over"; g.fillStyle = rgba(COL[m.s], .16); g.beginPath(); g.arc(p[0], p[1], 3 * u, 0, TAU); g.fill(); return; }
      g.globalCompositeOperation = "lighter"; glow(p[0], p[1], (13 + 15 * f + (h ? 12 : 0)) * u, COL[m.s], .42 + .34 * f);
      if (back < 42 && !still.matches) { g.lineWidth = 1.2; g.strokeStyle = rgba(COL[m.s], (1 - back / 42) * .8); g.beginPath(); g.arc(p[0], p[1], (5 + back * .5) * u, 0, TAU); g.stroke(); }
      g.globalCompositeOperation = "source-over"; g.beginPath(); g.arc(p[0], p[1], (h ? 6 : 4.3) * u, 0, TAU);
      if (m.read) { g.fillStyle = "#0d1a2e"; g.fill(); g.lineWidth = 1.6 * u; g.strokeStyle = rgba(COL[m.s], 1); g.stroke(); } else { g.fillStyle = f > .5 || h ? "#fff6e4" : rgba(COL[m.s], 1); g.fill(); }
    });
    g.globalCompositeOperation = "source-over";
    if (me && intro >= 1) { /* 当前这条：准星加外圈时刻 */
      var z = at(me.r, me.d), sp = still.matches ? 0 : clock / 2600, rr = 15 * u;
      g.fillStyle = "#fff"; g.beginPath(); g.arc(z[0], z[1], 5.6 * u, 0, TAU); g.fill(); g.lineWidth = 2; g.strokeStyle = "#fff";
      for (var n = 0; n < 4; n++) { g.beginPath(); g.arc(z[0], z[1], rr, sp + n * TAU / 4 + .3, sp + (n + 1) * TAU / 4 - .3); g.stroke(); }
      var w = at(.968, me.d), fs = Math.max(11, 14 * u), pw = fs * 3, ph = fs * 1.55, wx = Math.max(pw / 2, Math.min(W - pw / 2, w[0])), wy = Math.max(ph / 2, Math.min(W - ph / 2, w[1])); g.lineWidth = 1.4; g.strokeStyle = "rgba(255,196,107,.95)"; g.beginPath(); ray(g, me.d, .885, .94); g.stroke();
      g.fillStyle = "#ffc46b"; g.beginPath(); g.roundRect(wx - pw / 2, wy - ph / 2, pw, ph, ph / 2); g.fill(); g.fillStyle = "#1b1404"; g.font = "600 " + fs.toFixed(1) + 'px "Barlow SC","PingFang SC",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(me.i.time, wx, wy + .5);
    }
    var pulse = still.matches ? .5 : .5 + .5 * Math.sin(clock / 1500), hb = g.createRadialGradient(c, c, 0, c, c, HUB * c); hb.addColorStop(0, "#16294a"); hb.addColorStop(.72, "#0c182b"); hb.addColorStop(1, "#0a1424");
    g.save(); g.shadowColor = "rgba(255,196,107," + (.5 + pulse * .35).toFixed(2) + ")"; g.shadowBlur = (26 + pulse * 16) * u * dpr; g.fillStyle = hb; g.beginPath(); g.arc(c, c, HUB * c, 0, TAU); g.fill(); g.restore(); g.lineWidth = 1.6; g.strokeStyle = "rgba(255,206,130,.85)"; g.beginPath(); g.arc(c, c, HUB * c, 0, TAU); g.stroke();
  }
  function loop(t) {
    raf = 0; if (!cv || !cv.isConnected) return; var dt = Math.min(50, t - last || 16); last = t; clock += dt;
    if (intro < 1) { intro = Math.min(1, intro + dt / 1900); a = 18 + 324 * (1 - Math.pow(1 - intro, 2.4)); }
    else if (aim != null) a = (a + (((aim - a + 540) % 360) - 180) * Math.min(1, dt / 110) + 360) % 360;
    else a = (a + dt * 360 / 18000) % 360;
    if (link < 1 && intro >= 1) link = Math.min(1, link + dt / 1100);
    draw(); wake();
  }
  function wake() { if (still.matches) { intro = link = 1; var m = cur(); if (aim != null) a = aim; else if (m) a = m.d; requestAnimationFrame(draw); return; } if (!raf && seen && !document.hidden && !$("dialog[open]")) raf = requestAnimationFrame(loop); }

  /* ---------- 文字部分 ---------- */
  function hub(d) {
    var n = $("#hub"); if (!n) return;
    if (d != null && M) { var h = Math.max(0, Math.min(23, Math.floor((d - 18) / 324 * 24))), H = M.hours[h]; n.innerHTML = "<b>" + h + "<small>点</small></b><span>" + (h >= M.end ? "还没到" : "收到 " + fmt(H.n) + " 条<br>精选 " + H.p + " 条") + "</span>"; }
    else n.innerHTML = M ? "<b>" + list().length + "</b><span>" + (st.ring ? C.TAG[st.ring] : "条精选") + "</span>" : "<span>" + (C.failed("radar") ? "没连上" : "正在读取") + "</span>";
  }
  function legend() { return LOUD.map(function (k) { return '<button type="button" data-t="' + k + '" data-act="ring" data-id="' + k + '" aria-pressed="' + (st.ring === k) + '" title="' + S[k].tip + '">' + C.TAG[k] + "<b>" + (M ? M.picks.filter(function (m) { return m.s === k; }).length : "") + "</b></button>"; }).join(""); }
  function card() {
    var l = list(), m = cur(); if (!M) return '<p class="hush">' + (C.failed("radar") ? '雷达没连上，检查一下网络。<button type="button" class="link" data-act="refresh">重新读取</button>' : "正在读取雷达…") + "</p>";
    if (!m) return '<p class="hush">这一天的这个分类没有精选，换一类看看。</p>';
    var i = m.i, o = C.REG[i.id] = { id: i.id, title: i.title, note: i.note, url: i.url, src: i.src, shelf: i.shelf, tag: i.shelf, time: i.time }, sv = C.get("rr-saved", []).some(function (s) { return s.id === o.id; });
    return '<div class="pk"><p class="meta">' + C.tagName(i.shelf) + "<span>" + esc(i.src) + "</span><span>" + i.time + '</span></p><h2>' + esc(i.title) + "</h2>" + (i.note ? '<p class="pk-n">' + esc(i.note) + "</p>" : "") +
      (m.topic ? '<button type="button" class="pk-t" data-act="open" data-id="' + m.topic.id + '"><span>' + (m.kin.length > 1 ? "连线的 " + m.kin.length + " 条说的是同一件事" : "已写进精编") + "</span>" + esc(m.topic.title) + "</button>" : "") + '</div><div class="pk-a">' +
      (i.url ? '<a class="btn" data-read="' + esc(i.id) + '"' + C.out(i.url) + ">看原帖</a>" : "") + '<button type="button" class="act" data-act="save" data-id="' + esc(i.id) + '" data-on="已收藏" data-off="收藏" aria-pressed="' + sv + '">' + (sv ? "已收藏" : "收藏") + '</button><div class="pk-s"><button type="button" data-act="step" data-id="-1" aria-label="上一条">‹</button><span>' + (l.indexOf(m) + 1) + " / " + l.length + '</span><button type="button" data-act="step" data-id="1" aria-label="下一条">›</button></div></div>';
  }
  function dayseg() { var ds = days(); return ds.length ? C.seg("雷达日期", "dday", ds.map(function (d) { return [d, C.md(d)]; }), st.day) : ""; }
  function label() { return M ? C.md(st.day) + "的雷达：角度是时间，圈层是分类，共 " + M.picks.length + " 条精选。可以用左右方向键逐条看。" : "雷达"; }

  function setup(rep, want) { if (st.want !== want) { st.want = want; st.day = null; st.cur = null; } st.rep = rep || null; model(); }
  function dialHtml() { return '<div class="dial" id="dial"><canvas role="img" aria-label="' + label() + '"></canvas><div class="hub" id="hub"></div><div class="tip" id="tip" hidden></div></div>'; }
  function panelHtml() { return '<div class="scope"><div class="sc-h"><h2 class="sc-t">雷达精选</h2><div id="dseg">' + dayseg() + '</div></div><div class="tags" id="rings" role="group" aria-label="按分类看精选">' + legend() + '</div><article id="pick" aria-live="polite">' + card() + "</article></div>"; }
  function size() { if (!cv || !cv.parentNode) return; var w = cv.parentNode.clientWidth; if (!w) return; dpr = Math.min(2, window.devicePixelRatio || 1); W = w; cv.width = cv.height = w * dpr; build(); draw(); }
  function mount() {
    cancelAnimationFrame(raf); raf = 0; if (io) io.disconnect(); if (ro) ro.disconnect(); cv = $("#dial canvas"); if (!cv) return; g = cv.getContext("2d"); aim = null; hot = null; hub();
    if (M && st.played !== st.day) { st.played = st.day; intro = 0; link = 0; }
    size(); seen = true; io = new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; wake(); }); io.observe(cv); ro = new ResizeObserver(function () { if (cv && cv.parentNode && cv.parentNode.clientWidth !== W) size(); }); ro.observe(cv.parentNode); wake();
    cv.addEventListener("pointermove", move); cv.addEventListener("pointerleave", function () { aim = null; hot = null; hub(); $("#tip").hidden = true; wake(); }); cv.addEventListener("click", function (ev) { var n = near(ev, 26); if (n) select(n.id); });
  }
  function near(ev, lim) { var b = cv.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top, best = null; list().forEach(function (m) { var p = at(m.r, m.d), q = Math.hypot(p[0] - x, p[1] - y); if (q < lim) { lim = q; best = m; } }); return best; }
  function move(ev) {
    if (ev.pointerType !== "mouse" || intro < 1) return; var b = cv.getBoundingClientRect(), x = ev.clientX - b.left - W / 2, y = ev.clientY - b.top - W / 2, r = Math.hypot(x, y) / (W / 2), tip = $("#tip");
    if (r < HUB || r > 1) { aim = null; hot = null; hub(); tip.hidden = true; cv.style.cursor = ""; return wake(); }
    aim = (Math.atan2(y, x) * 180 / Math.PI + 450) % 360; hot = near(ev, 18); cv.style.cursor = hot ? "pointer" : ""; hub(aim < 18 || aim > 342 ? null : aim); wake();
    tip.hidden = !hot; if (!hot) return; tip.dataset.t = hot.s; tip.innerHTML = "<b>" + hot.i.time + "</b>" + esc(hot.i.title.length > 54 ? hot.i.title.slice(0, 54) + "…" : hot.i.title);
    var p = at(hot.r, hot.d); tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, p[0] - tip.offsetWidth / 2)) + "px"; tip.style.top = (p[1] + 26 + tip.offsetHeight > W ? p[1] - tip.offsetHeight - 22 : p[1] + 22) + "px";
  }
  function paint() { $("#pick").innerHTML = card(); hub(aim == null || aim < 18 || aim > 342 ? null : aim); wake(); }
  function select(id) { st.cur = id; link = 0; paint(); }
  function step(n) { var l = list(); if (l.length) select(l[(l.indexOf(cur()) + n + l.length) % l.length].id); }
  function refresh() { /* 分类或日期变了：重画，不重建页面 */
    model(); link = 0; $("#rings").innerHTML = legend(); $("#dseg").innerHTML = dayseg(); if (cv) cv.setAttribute("aria-label", label()); if (M && st.played !== st.day) { st.played = st.day; intro = 0; } build(); paint();
  }
  function focus(q) { var n = $(q); if (n) n.focus({ preventScroll: true }); }

  document.addEventListener("visibilitychange", function () { if (!document.hidden) wake(); });
  document.addEventListener("click", function (ev) { if (M && ev.target.closest("[data-read]")) { M.marks.forEach(function (m) { m.read = C.isRead(m.id); }); wake(); } });
  if (document.fonts) document.fonts.load('600 15px "Barlow SC"').then(function () { return document.fonts.load('500 15px "Barlow SC"'); }).then(function () { build(); draw(); });
  window.Dial = { setup: setup, dial: dialHtml, panel: panelHtml, mount: mount, wake: wake, step: step, live: function () { if ($("#dial")) refresh(); }, stop: function () { cancelAnimationFrame(raf); raf = 0; cv = null; if (io) io.disconnect(); if (ro) ro.disconnect(); },
    acts: { ring: function (id) { st.ring = st.ring === id ? null : id; refresh(); focus('[data-act="ring"][data-id="' + id + '"]'); }, dday: function (id) { st.day = id; st.cur = null; refresh(); focus('[data-act="dday"][data-id="' + id + '"]'); }, step: function (id) { step(+id); focus('[data-act="step"][data-id="' + id + '"]'); } } };
})();
