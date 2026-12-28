/* 四个栏目首屏的“世界”。共用一套引擎：画布、指针、选中、翻页、开场。
   夜航地球（实时动态）、水母群（X 推荐）在这里，港城（副业）和星轨仪（开源趋势）在 world2.js。
   画面里能点的东西都是真实条目。开了“减弱动态效果”就只画静态画面。 */
(function () {
  "use strict";
  var C = window.Core, X = window.Derive, $ = C.$, esc = C.esc, fmt = C.fmt, TAU = Math.PI * 2;
  var COL = { deal: "255,196,107", risk: "255,157,138", news: "143,192,255", tool: "127,214,180", host: "179,176,250", side: "230,176,220" }, GOLD = "255,196,107", ICE = "160,200,255", DUST = "214,190,150";
  var still = matchMedia("(prefers-reduced-motion:reduce)"), NUM = '"Barlow SC","PingFang SC",sans-serif', TXT = '"PingFang SC",system-ui,sans-serif';
  function rgba(c, o) { return "rgba(" + c + "," + (o < .001 ? 0 : +o.toFixed(3)) + ")"; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function out3(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function rnd(i, k) { var v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 9973) / 9973; }
  function turn(d) { return ((d + Math.PI) % TAU + TAU) % TAU - Math.PI; } /* 折到 ±半圈 */
  function short(s, n) { s = String(s).replace(/^(?:[【\[][^】\]]*[】\]]\s*)+/, ""); if (s.length <= n) return s; var c = s.split(/[，,。：:；;]/)[0]; if (c.length < 4) c = s; return c.length > n ? c.slice(0, n - 1) + "…" : c; }

  /* ---------- 光晕贴图 ---------- */
  var SP = {};
  function sprite(c) {
    if (SP[c]) return SP[c]; var q = document.createElement("canvas"), x, r; q.width = q.height = 128; x = q.getContext("2d"); r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [.1, .78], [.22, .4], [.42, .15], [.7, .035], [1, 0]].forEach(function (s) { r.addColorStop(s[0], rgba(c, s[1])); }); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return SP[c] = q;
  }
  function glow(g, x, y, r, c, a) { if (a < .004) return; g.globalAlpha = a > 1 ? 1 : a; g.drawImage(sprite(c), x - r, y - r, r * 2, r * 2); }
  /* 柔边光束贴图：k0、k1 是两头的半宽（占贴图宽的比例），横向按高斯衰减，加一点噪点免得出色带 */
  function ray(c, k0, k1, pw) {
    var id = "ray" + [c, k0, k1, pw]; if (SP[id]) return SP[id]; var w = 160, h = 320, q = document.createElement("canvas"), x, d, i, j, z = c.split(","); q.width = w; q.height = h; x = q.getContext("2d"); d = x.createImageData(w, h);
    for (j = 0; j < h; j++) { var v = j / h, half = lerp(k0, k1, v) * w, f = Math.pow(1 - v, pw || 1.3); for (i = 0; i < w; i++) { var u = (i + .5 - w / 2) / half, e = (i + .5) / w * 2 - 1, o = Math.exp(-u * u * 3) * f * (1 - Math.pow(e, 8)), n = (j * w + i) * 4; d.data[n] = +z[0]; d.data[n + 1] = +z[1]; d.data[n + 2] = +z[2]; d.data[n + 3] = Math.max(0, o * 255 + (rnd(i, j) - .5) * 5 * Math.min(1, o * 12)); } }
    x.putImageData(d, 0, 0); return SP[id] = q;
  }
  function sheet(s, k) { var c = document.createElement("canvas"); k = k || 1; c.width = Math.max(1, Math.round(s.w * s.d * k)); c.height = Math.max(1, Math.round(s.h * s.d * k)); var x = c.getContext("2d"); x.scale(s.d * k, s.d * k); return { c: c, x: x }; }
  function sky(s, x, n, h) { for (var i = 0; i < n; i++) { var y = rnd(i, 2) * h, z = rnd(i, 3); x.globalAlpha = (.12 + z * .5) * (1 - y / h * .7); x.fillStyle = i % 7 ? "#cfe0ff" : "#ffe2b0"; var q = z > .93 ? 1.8 : 1.1; x.fillRect(rnd(i, 1) * s.w, y, q, q); } x.globalAlpha = 1; }
  /* 准星，和首屏雷达用同一个 */
  function reticle(g, x, y, r, t, c) { g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.lineWidth = 2; g.strokeStyle = c || "#fff"; for (var n = 0; n < 4; n++) { g.beginPath(); g.arc(x, y, r, t * .4 + n * TAU / 4 + .3, t * .4 + (n + 1) * TAU / 4 - .3); g.stroke(); } }
  function plate(g, s, x, y, font, c, o) { /* 带暗底的小标签，返回占位 */
    g.font = font; var w = g.measureText(s).width, h = 20; g.globalCompositeOperation = "source-over"; g.globalAlpha = o == null ? 1 : o; g.fillStyle = "rgba(9,17,31,.72)"; g.beginPath(); g.roundRect(x - 6, y - h / 2, w + 12, h, 10); g.fill(); g.fillStyle = c; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(s, x, y + .5); g.globalAlpha = 1;
  }

  /* ---------- 引擎 ---------- */
  var DEF = {}, MEM = {}, S = null, raf = 0, last = 0;
  function mem(n) { return MEM[n] || (MEM[n] = { sel: null, user: false, key: null, ring: null, intro: 0, link: 0, t: 0 }); }
  function html(name, o) {
    var m = mem(name), def = DEF[name]; if (m.key !== o.key) { m.key = o.key; m.sel = null; m.user = false; m.intro = 0; m.link = 0; m.geo = ""; if (m.ring && !o.keep) m.ring = null; }
    def.model(m, o.data); if (!def.find(m, m.sel)) { m.sel = def.first(m); m.user = false; }
    return '<section class="hero world" data-w="' + name + '" aria-label="' + esc(o.label) + '"><div class="w-c"><canvas role="img" aria-label="' + esc(o.label) + '"></canvas><div class="tip" hidden></div></div><div class="w-gap"><div class="w-read"></div></div><div class="h-r"><div class="h-l"><p class="h-d">' + o.date + "</p><h1>" + o.title + '</h1><p class="h-s">' + o.sub + '</p></div><div class="scope"><div class="sc-h">' + o.bar + '</div><div class="tags w-k" role="group" aria-label="筛选">' + def.chips(m) + "</div>" + (def.extra ? def.extra(m) : "") + '<article class="w-card" aria-live="polite">' + card(name) + "</article></div></div></section>";
  }
  function chip(id, on, c, name, n) { return '<button type="button" data-act="wring" data-id="' + id + '" aria-pressed="' + on + '" style="--t:rgb(' + c + ')"' + (n ? "" : " disabled") + ">" + name + "<b>" + n + "</b></button>"; }
  function step(n, i) { return '<div class="pk-s"><button type="button" data-act="wstep" data-id="-1" aria-label="上一条">‹</button><span>' + (i + 1) + " / " + n + '</span><button type="button" data-act="wstep" data-id="1" aria-label="下一条">›</button></div>'; }
  function saveBtn(id) { var on = C.get("rr-saved", []).some(function (s) { return s.id === id; }); return '<button type="button" class="act" data-act="save" data-id="' + esc(id) + '" data-on="已收藏" data-off="收藏" aria-pressed="' + on + '">' + (on ? "已收藏" : "收藏") + "</button>"; }
  function card(name) { var def = DEF[name], m = MEM[name], l = def.list(m), o = def.find(m, m.sel); return o ? def.card(m, o, function () { return step(l.length, l.findIndex(function (x) { return x.id === o.id || o.home === x.id; })); }) : '<p class="hush">这一类今天没有内容，换一类看看。</p>'; }
  function paint() { $(".w-card", S.el).innerHTML = card(S.name); wake(); }
  function select(id) { var m = S.m; m.sel = id; m.user = true; m.link = 0; if (S.def.focus) S.def.focus(S); paint(); }
  function ring(id) { var m = S.m, l; m.ring = m.ring === id ? null : id; l = S.def.list(m); $(".w-k", S.el).innerHTML = S.def.chips(m); if (!l.some(function (o) { return o.id === m.sel; })) { m.sel = l[0] ? l[0].id : null; m.link = 0; if (S.def.focus && l[0]) S.def.focus(S); } paint(); var b = $('[data-act="wring"][data-id="' + id + '"]', S.el); if (b) b.focus({ preventScroll: true }); }
  function go(n) { var l = S.def.list(S.m), i = l.findIndex(function (o) { return o.id === S.m.sel; }); if (l.length) select(l[(i + n + l.length) % l.length].id); }

  function size() {
    if (!S) return; var b = S.cv.parentNode, w = b.clientWidth, h = b.clientHeight; if (!w || !h) return; var r = b.getBoundingClientRect(), f = $(".w-gap", S.el).getBoundingClientRect();
    S.w = w; S.h = h; S.d = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(5.2e6 / (w * h))); S.cv.width = Math.round(w * S.d); S.cv.height = Math.round(h * S.d); S.F = { x: f.left - r.left, y: f.top - r.top, w: f.width, h: f.height }; S.mob = S.F.w > w * .8;
    S.b1 = sheet(S, 1 / 5); S.b2 = sheet(S, 1 / 18); var geo = [S.m.key, w, h, Math.round(S.F.x)].join(); S.fresh = S.m.geo !== geo; S.m.geo = geo; S.def.build(S); draw(16);
  }
  function draw(dt) {
    if (!S || !S.w) return; var g = S.g; g.setTransform(S.d, 0, 0, S.d, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, S.w, S.h); S.post = null; S.def.frame(S, g, dt, S.m.t / 1000);
    /* 辉光：缩小再放大叠回去 */
    var a = S.b1, b = S.b2; [[a, S.cv], [b, a.c]].forEach(function (z) { z[0].x.setTransform(1, 0, 0, 1, 0, 0); z[0].x.globalCompositeOperation = "copy"; z[0].x.drawImage(z[1], 0, 0, z[0].c.width, z[0].c.height); });
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "lighter"; g.globalAlpha = S.def.bloom || .3; g.drawImage(a.c, 0, 0, S.cv.width, S.cv.height); g.drawImage(b.c, 0, 0, S.cv.width, S.cv.height); g.globalAlpha = 1; g.setTransform(S.d, 0, 0, S.d, 0, 0); g.globalCompositeOperation = "source-over"; if (S.post) S.post(); /* 文字最后写，不被辉光洗白 */
    if (S.def.read) { var t = S.def.read(S); if (t !== S.rt) { S.rt = t; $(".w-read", S.el).innerHTML = t; } }
  }
  function loop(t) { raf = 0; if (!S || !S.cv.isConnected) return; var dt = Math.min(48, t - last || 16), m = S.m; last = t; m.t += dt; if (m.intro < 1) m.intro = Math.min(1, m.intro + dt / S.def.intro); else if (m.link < 1) m.link = Math.min(1, m.link + dt / 1200); draw(dt); wake(); }
  function wake() { if (!S) return; if (still.matches) { S.m.intro = S.m.link = 1; requestAnimationFrame(function () { draw(4000); }); return; } /* 静态画面只画一帧，直接到位 */ if (!raf && S.seen && !document.hidden && !$("dialog[open]")) raf = requestAnimationFrame(loop); }
  function stop() { cancelAnimationFrame(raf); raf = 0; if (S) { S.io.disconnect(); S.ro.disconnect(); } S = null; }
  function tip(o) {
    var n = $(".tip", S.el); n.hidden = !o; S.cv.style.cursor = o ? "pointer" : S.def.drag ? "grab" : ""; if (!o) return; n.style.setProperty("--t", "rgb(" + o.c + ")"); n.innerHTML = o.html;
    n.style.left = clamp(o.x - n.offsetWidth / 2, 8, S.w - n.offsetWidth - 8) + "px"; n.style.top = (o.y - o.r - n.offsetHeight - 10 > 84 ? o.y - o.r - n.offsetHeight - 10 : o.y + o.r + 12) + "px";
  }
  function mount() {
    stop(); var el = $(".world"); if (!el) return; var cv = $("canvas", el), name = el.dataset.w; S = { name: name, def: DEF[name], m: MEM[name], el: el, cv: cv, g: cv.getContext("2d"), seen: true, px: 0, py: 0, over: false, hot: null, rt: null };
    var s = S; size(); s.io = new IntersectionObserver(function (e) { s.seen = e[e.length - 1].isIntersecting; wake(); }); s.io.observe(cv); s.ro = new ResizeObserver(function () { if (S === s && (cv.parentNode.clientWidth !== s.w || cv.parentNode.clientHeight !== s.h)) size(); }); s.ro.observe(cv.parentNode); if (s.def.drag) cv.style.cursor = "grab"; wake();
    var at = function (ev) { var b = cv.getBoundingClientRect(); s.px = ev.clientX - b.left; s.py = ev.clientY - b.top; }, down = null, moved = 0;
    cv.addEventListener("pointerdown", function (ev) { at(ev); down = { x: s.px, y: s.py, id: ev.pointerId }; moved = 0; });
    cv.addEventListener("pointermove", function (ev) {
      var ox = s.px, oy = s.py; at(ev); if (down) { moved += Math.abs(s.px - ox) + Math.abs(s.py - oy); if (s.def.drag && moved > 5) { try { cv.setPointerCapture(down.id); } catch (e) {} s.def.drag(s, s.px - ox); tip(null); cv.style.cursor = "grabbing"; wake(); return; } }
      if (ev.pointerType !== "mouse") return; s.over = true; s.hot = s.m.intro < 1 ? null : s.def.hit(s, s.px, s.py, 18); tip(s.hot); wake();
    });
    cv.addEventListener("pointerup", function (ev) { at(ev); if (down && moved < 8) { var o = ev.pointerType === "mouse" && s.hot || s.def.hit(s, s.px, s.py, ev.pointerType === "mouse" ? 22 : 34); if (o) select(o.id); } down = null; if (s.def.drag) cv.style.cursor = "grab"; });
    cv.addEventListener("pointercancel", function () { down = null; }); cv.addEventListener("pointerleave", function () { s.over = false; s.hot = null; if (S === s) tip(null); wake(); });
  }
  document.addEventListener("visibilitychange", wake); if (document.fonts) document.fonts.load("600 15px " + NUM).then(function () { if (S) { S.def.build(S); wake(); } });

  /* ====================================================================
     夜航地球：经度是一天 24 小时，纬度是分类，一个光点一条帖子。
     同一件事聚成一根光柱，柱子越高讨论越多，航线连到每一条帖子。
     ==================================================================== */
  var LAT = { deal: .86, risk: .44, news: .04, tool: -.36, host: -.78 }, KEYS = window.Radar.LOUD;
  var cr = 1, sr = 0, ct = Math.cos(.38), st = Math.sin(.38), cq = Math.cos(.21), sq = Math.sin(.21), ox = 0, oy = 0, RR = 1, px = 0, py = 0, pz = 0;
  function P(x, y, z) { var a = x * cr - z * sr, c = z * cr + x * sr, b = y * ct - c * st; pz = c * ct + y * st; px = ox + RR * (a * cq - b * sq); py = oy - RR * (a * sq + b * cq); }
  function spin(r) { cr = Math.cos(r); sr = Math.sin(r); }
  function vec(lon, lat) { return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]; }
  function dark() { return pz < 0 && (px - ox) * (px - ox) + (py - oy) * (py - oy) < RR * RR; }
  function hourOf(i) { var p = i.time.split(":"), n = +p[1] || 0; return +p[0] + (n ? n / 60 : .04 + hash(i.id || i.title) * .92); }
  function route(A, B, h, upto, vis, hid) { /* 从柱顶飞到帖子，抬升成弧 */
    var d = clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1), om = Math.acos(d), so = Math.sin(om), n = 5 + Math.ceil(om * 9), lift = .05 + .3 * om / Math.PI, on = 0;
    for (var k = 0; k <= n; k++) { var t = k / n * upto, a = so < .01 ? 1 - t : Math.sin((1 - t) * om) / so, b = so < .01 ? t : Math.sin(t * om) / so, r = 1 + h * (1 - t) + lift * Math.sin(Math.PI * t); P((A[0] * a + B[0] * b) * r, (A[1] * a + B[1] * b) * r, (A[2] * a + B[2] * b) * r); var w = dark() ? 2 : 1, p = w === 2 ? hid : vis; if (on === w) p.lineTo(px, py); else { p.moveTo(px, py); on = w; } }
  }
  function along(A, B, h, t) { var d = clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1), om = Math.acos(d), so = Math.sin(om), a = so < .01 ? 1 - t : Math.sin((1 - t) * om) / so, b = so < .01 ? t : Math.sin(t * om) / so, r = 1 + h * (1 - t) + (.05 + .3 * om / Math.PI) * Math.sin(Math.PI * t); P((A[0] * a + B[0] * b) * r, (A[1] * a + B[1] * b) * r, (A[2] * a + B[2] * b) * r); }

  DEF.globe = {
    intro: 2800, bloom: .26,
    model: function (m, d) {
      var by = {}; m.day = d.day; m.end = d.end; m.known = d.known; m.vol = []; m.hours = []; for (var i = 0; i < 96; i++) m.vol.push(0); for (i = 0; i < 24; i++) m.hours.push(0);
      m.pts = d.items.map(function (o, n) { var h = hourOf(o), loud = KEYS.indexOf(o.shelf) >= 0, z = hash(o.id + "y"), lat = loud ? LAT[o.shelf] + (z - .5) * .32 : Math.asin(z * 1.9 - .95), p = { id: o.id, o: o, s: o.shelf, loud: loud, h: h, lon: h / 24 * TAU, v: vec(h / 24 * TAU, lat), tw: rnd(n, 5) }; m.vol[Math.min(95, h * 4 | 0)]++; m.hours[Math.min(23, h | 0)]++; by[o.id] = p; return p; });
      m.by = by; m.max = Math.max.apply(null, m.vol) || 1;
      m.topics = X.stack(d.items.filter(function (o) { return KEYS.indexOf(o.shelf) >= 0; }), d.known).filter(function (t) { return t.rows.length > 2; }).map(function (t) {
        var c = {}, l = t.rows.map(function (r) { c[r.shelf] = (c[r.shelf] || 0) + 1; return by[r.id]; }).sort(function (a, b) { return a.h - b.h; }), sh = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0], mid = l[l.length >> 1];
        var o = { id: "T:" + t.rows[0].id, topic: true, name: t.name || t.rows[0].title, s: sh, l: l, n: l.length, lon: mid.lon, v: vec(mid.lon, LAT[sh]) }; l.forEach(function (p) { p.home = o.id; }); return o;
      }).sort(function (a, b) { return b.n - a.n; }).slice(0, 36);
      var top = m.topics[0] ? m.topics[0].n : 1; m.topics.forEach(function (t) { t.hgt = .1 + .44 * Math.sqrt(t.n / top); });
      m.pts.sort(function (a, b) { return a.loud - b.loud || KEYS.indexOf(a.s) - KEYS.indexOf(b.s); });
      m.cnt = {}; m.topics.forEach(function (t) { m.cnt[t.s] = (m.cnt[t.s] || 0) + 1; });
    },
    find: function (m, id) { return m.topics.find(function (t) { return t.id === id; }) || m.by[id]; },
    first: function (m) { return m.topics[0] ? m.topics[0].id : null; },
    list: function (m) { return m.topics.filter(function (t) { return !m.ring || t.s === m.ring; }); },
    chips: function (m) { return KEYS.map(function (k) { return chip(k, m.ring === k, COL[k], C.TAG[k], m.cnt[k] || 0); }).join(""); },
    card: function (m, o, st) {
      if (o.topic) {
        var a = Math.floor(o.l[0].h), b = Math.floor(o.l[o.n - 1].h), rep = C.topicsOf(C.ui.date).find(function (t) { return t.title === o.name; });
        return '<div class="pk"><p class="meta">' + C.tagName(o.s) + "<span>" + o.n + " 条帖子在说</span><span>" + (a === b ? a + " 点" : a + " 点到 " + b + " 点") + "</span></p><h2>" + esc(o.name) + '</h2><ul class="w-l">' + o.l.slice().sort(function (x, y) { return y.o.pick - x.o.pick || y.h - x.h; }).filter(function (p, i, l) { return l.findIndex(function (q) { return q.o.title === p.o.title; }) === i; }).slice(0, 3).map(function (p) { return '<li><a data-read="' + esc(p.id) + '"' + C.out(p.o.url) + ">" + esc(p.o.title) + "</a><span>" + p.o.time + "</span></li>"; }).join("") + '</ul></div><div class="pk-a">' + (rep ? '<button type="button" class="btn" data-act="open" data-id="' + rep.id + '">读精编</button>' : "") + '<button type="button" class="btn" data-act="wtopic">看全部 ' + o.n + " 条</button>" + st() + "</div>";
      }
      var i = o.o, t = m.topics.find(function (x) { return x.id === o.home; }); C.REG[i.id] = { id: i.id, title: i.title, note: i.note, url: i.url, src: i.src, shelf: i.shelf, tag: i.shelf, time: i.time };
      return '<div class="pk"><p class="meta">' + C.tagName(i.shelf) + "<span>" + esc(i.src) + "</span><span>" + i.time + "</span></p><h2>" + esc(i.title) + "</h2>" + (i.note ? '<p class="pk-n">' + esc(i.note) + "</p>" : "") + (t ? '<button type="button" class="pk-t" data-act="wsel" data-id="' + esc(t.id) + '"><span>还有 ' + (t.n - 1) + " 条在说这件事</span>" + esc(t.name) + "</button>" : "") + '</div><div class="pk-a">' + (i.url ? '<a class="btn" data-read="' + esc(i.id) + '"' + C.out(i.url) + ">看原帖</a>" : "") + saveBtn(i.id) + "</div>";
    },
    build: function (s) { s.bg = sheet(s); sky(s, s.bg.x, Math.round(s.w * s.h / 5200), s.h); if (s.m.rot == null) s.m.rot = 0; if (s.m.lm == null) s.m.lm = .5; if (s.m.vel == null) s.m.vel = 0; if (s.m.intro === 0) { var t = this.find(s.m, s.m.sel); s.m.home = t ? t.lon - .1 : 1; s.m.goal = s.m.home; } },
    focus: function (s) { var o = this.find(s.m, s.m.sel); s.m.goal = o.lon - .1; s.m.vel = 0; },
    drag: function (s, dx) { var m = s.m; m.goal = null; m.vel = -dx / (Math.min(s.F.w, s.F.h) * .4); m.rot += m.vel; m.held = m.t; },
    read: function (s) { var h = ((Math.floor((s.m.rot + s.m.lm) / TAU * 24) % 24) + 24) % 24; return h > s.m.end ? "<b>" + h + " 点</b>还没到" : "<b>" + h + " 点</b>收到 " + fmt(s.m.hours[h]) + ' 条<button type="button" data-act="whour" data-id="' + h + '">只看这个小时</button>'; },
    hit: function (s, x, y, lim) {
      var m = s.m, best = null, d; this.frameAt(s); m.topics.forEach(function (t) { if (m.ring && t.s !== m.ring) return; var r = 1 + t.hgt; P(t.v[0] * r, t.v[1] * r, t.v[2] * r); if (dark()) return; d = Math.hypot(px - x, py - y) * .7; if (d < lim) { lim = d; best = { id: t.id, x: px, y: py, r: 10, c: COL[t.s], html: "<b>" + t.n + " 条</b>" + esc(short(t.name, 30)) }; } });
      if (!best) m.pts.forEach(function (p) { if (!p.loud || m.ring && p.s !== m.ring) return; P(p.v[0], p.v[1], p.v[2]); if (pz < .12) return; d = Math.hypot(px - x, py - y); if (d < Math.min(lim, 13)) { lim = d; best = { id: p.id, x: px, y: py, r: 8, c: COL[p.s], html: "<b>" + p.o.time + "</b>" + esc(p.o.title.length > 54 ? p.o.title.slice(0, 54) + "…" : p.o.title) }; } });
      return best;
    },
    frameAt: function (s) { ox = s.F.x + s.F.w * .5; oy = s.F.y + s.F.h * .5; RR = Math.min(s.F.w, s.F.h) * (s.mob ? .36 : .385); spin(s.m.rot); },
    frame: function (s, g, dt, t) {
      var m = s.m, i, k, q, sel = this.find(m, m.sel), I = out3(m.intro), W = s.w;
      if (m.intro < 1) m.rot = m.home - 4.4 * (1 - I); else if (m.goal != null) m.rot += turn(m.goal + (still.matches ? 0 : .3 * Math.sin(t * .22)) - m.rot) * Math.min(1, dt / 520); else if (!still.matches && !(m.held && m.t - m.held < 60)) { m.vel *= Math.pow(.955, dt / 16); m.rot += m.vel + (s.over ? .25 : 1) * dt * TAU / 95000; }
      this.frameAt(s); RR *= .72 + .28 * I;
      var want = .5; if (s.over && m.intro >= 1) { var ax = (s.px - ox) / RR, ay = -(s.py - oy) / RR, a = ax * cq + ay * sq, b = -ax * sq + ay * cq, rr = a * a + b * b; if (rr < 1) { var c = Math.sqrt(1 - rr); want = Math.atan2(a, c * ct - b * st); } } m.lm += clamp(want - m.lm, -9, 9) * Math.min(1, dt / 130);
      g.drawImage(s.bg.c, 0, 0, s.w, s.h); g.globalCompositeOperation = "lighter"; glow(g, ox, oy, RR * 2.3, "40,84,150", .5 * I); glow(g, ox + RR * .55, oy - RR * .6, RR * 1.3, "86,150,235", .22 * I);
      var front = m.rot + m.lm; /* 金色经线此刻压着的经度 */
      this.belt(s, g, false, front, I);
      g.globalAlpha = 1; var body = g.createRadialGradient(ox + RR * .42, oy - RR * .5, RR * .05, ox, oy, RR); body.addColorStop(0, "#16304f"); body.addColorStop(.4, "#0c1c34"); body.addColorStop(.85, "#060f1f"); body.addColorStop(1, "#071325"); g.globalCompositeOperation = "source-over"; g.fillStyle = body; g.beginPath(); g.arc(ox, oy, RR, 0, TAU); g.fill();
      g.globalCompositeOperation = "lighter"; g.save(); g.beginPath(); g.arc(ox, oy, RR, 0, TAU); g.clip();
      for (i = 0; i < m.pts.length; i++) { q = m.pts[i]; P(q.v[0], q.v[1], q.v[2]); if (pz > 0) continue; g.globalAlpha = (q.loud ? .2 : .07) * I; g.fillStyle = "rgb(" + (q.loud ? COL[q.s] : DUST) + ")"; g.fillRect(px - .7, py - .7, 1.4, 1.4); }
      g.globalAlpha = 1; KEYS.forEach(function (z) { var off = m.ring && m.ring !== z, on = false; g.beginPath(); for (k = 0; k <= 72; k++) { var v = vec(k / 72 * TAU, LAT[z]); P(v[0], v[1], v[2]); if (pz < 0) { on = false; continue; } g[on ? "lineTo" : "moveTo"](px, py); on = true; } [.33, .2, .08].forEach(function (w) { g.lineWidth = RR * w; g.strokeStyle = rgba(COL[z], off ? .004 : m.ring === z ? .05 : .016); g.stroke(); }); });
      g.lineWidth = 1; for (k = 0; k < 24; k++) { var on = false; g.beginPath(); for (i = -16; i <= 16; i++) { var v = vec(k / 24 * TAU, i / 16 * 1.45); P(v[0], v[1], v[2]); if (pz < 0) { on = false; continue; } g[on ? "lineTo" : "moveTo"](px, py); on = true; } g.strokeStyle = "rgba(150,190,250," + (k % 3 ? .05 : .12) + ")"; g.stroke(); }
      /* 经线扫过的余光 */
      for (k = 0; k < 34; k++) { var l0 = front - k * .03, l1 = front - (k + 1) * .03, bad = false; g.beginPath(); for (i = -12; i <= 12; i++) { var v = vec(l0, i / 12 * 1.56); P(v[0], v[1], v[2]); if (pz < -.12) bad = true; g[i === -12 ? "moveTo" : "lineTo"](px, py); } for (i = 12; i >= -12; i--) { var v = vec(l1, i / 12 * 1.56); P(v[0], v[1], v[2]); g.lineTo(px, py); } if (!bad) { g.fillStyle = rgba(GOLD, .13 * Math.pow(1 - k / 34, 2.4) * I); g.fill(); } }
      g.restore();
      /* 帖子 */
      for (i = 0; i < m.pts.length; i++) {
        q = m.pts[i]; P(q.v[0], q.v[1], q.v[2]); if (pz < .02) continue; var edge = Math.min(1, pz * 3), off = m.ring && q.s !== m.ring, back = ((front - q.lon) % TAU + TAU) % TAU, f = Math.exp(-back * 3.2), tw = .78 + .22 * Math.sin(t * 1.4 + q.tw * 40);
        if (!q.loud) { g.globalAlpha = edge * (off ? .16 : .34 + .2 * tw + f * .5) * I; g.fillStyle = f > .4 ? "#ffe9c4" : "rgb(" + DUST + ")"; g.fillRect(px - .8, py - .8, 1.6, 1.6); continue; }
        var c = COL[q.s], big = q.o.pick ? 1.45 : 1; if (off) { g.globalAlpha = edge * .16; g.fillStyle = "rgb(" + c + ")"; g.fillRect(px - .8, py - .8, 1.6, 1.6); continue; }
        glow(g, px, py, (9.5 * big + 10 * f) * RR / 260, c, edge * (.62 * tw + .5 * f) * I); g.globalAlpha = edge * I; g.fillStyle = f > .5 ? "#fff4de" : "rgb(" + c + ")"; var r = (1.35 * big + f * .8) * RR / 260; g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill();
      }
      /* 金色经线 */
      g.globalAlpha = 1; [[5, .16], [1.6, .95]].forEach(function (z) { var on = false; g.beginPath(); for (i = -30; i <= 30; i++) { var v = vec(front, i / 30 * 1.56); P(v[0] * 1.004, v[1] * 1.004, v[2] * 1.004); if (pz < -.02) { on = false; continue; } g[on ? "lineTo" : "moveTo"](px, py); on = true; } g.lineWidth = z[0]; g.strokeStyle = "rgba(255,220,160," + z[1] * I + ")"; g.stroke(); });
      /* 大气边缘 */
      var rim = g.createRadialGradient(ox, oy, RR * .8, ox, oy, RR * 1.09); rim.addColorStop(0, "rgba(110,170,255,0)"); rim.addColorStop(.68, "rgba(120,180,255,.2)"); rim.addColorStop(.72, "rgba(170,212,255,.44)"); rim.addColorStop(.78, "rgba(110,170,255,.15)"); rim.addColorStop(1, "rgba(110,170,255,0)"); g.globalAlpha = I; g.fillStyle = rim; g.beginPath(); g.arc(ox, oy, RR * 1.09, 0, TAU); g.fill();
      /* 航线 */
      var grow = smooth((m.intro - .55) / .45), act = sel && sel.topic ? sel : null, vis, hid;
      m.topics.slice(0, 9).forEach(function (z, n) { if (z === act || m.ring && z.s !== m.ring) return; vis = new Path2D(); hid = new Path2D(); z.l.slice(0, 14).forEach(function (p) { route(z.v, p.v, z.hgt, grow, vis, hid); }); g.lineWidth = 1; g.globalAlpha = 1; g.strokeStyle = rgba(COL[z.s], .2); g.stroke(vis); g.strokeStyle = rgba(COL[z.s], .035); g.stroke(hid); });
      if (act) {
        vis = new Path2D(); hid = new Path2D(); var L = m.intro < 1 ? 0 : out3(m.link); act.l.forEach(function (p) { route(act.v, p.v, act.hgt, L, vis, hid); }); g.globalAlpha = 1; g.lineWidth = act.n > 24 ? 1.1 : 1.6; g.strokeStyle = "rgba(255,216,150," + (act.n > 24 ? .5 : .75) + ")"; g.stroke(vis); g.strokeStyle = "rgba(255,216,150,.09)"; g.stroke(hid);
        if (L > .9) act.l.forEach(function (p, n) { var u = (t * .22 + rnd(n, 8)) % 1; along(act.v, p.v, act.hgt, u); if (!dark()) { glow(g, px, py, 7, "255,232,190", .8); g.globalAlpha = 1; g.fillStyle = "#fff"; g.fillRect(px - 1, py - 1, 2, 2); } P(p.v[0], p.v[1], p.v[2]); if (pz > 0) { g.globalAlpha = .95; g.fillStyle = "#fff0d2"; g.beginPath(); g.arc(px, py, 2.1, 0, TAU); g.fill(); } });
      }
      /* 光柱 */
      var tags = []; m.topics.slice().reverse().forEach(function (z) {
        var me = z === act, off = m.ring && z.s !== m.ring, h = 1 + z.hgt * (me ? 1 : grow), c = me ? GOLD : COL[z.s]; P(z.v[0], z.v[1], z.v[2]); var x0 = px, y0 = py; P(z.v[0] * h, z.v[1] * h, z.v[2] * h); var hide = dark(), x1 = px, y1 = py, o = (hide ? .08 : off ? .14 : 1) * I, gr = g.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, rgba(c, .15 * o)); gr.addColorStop(1, rgba(c, o)); g.globalAlpha = 1; g.strokeStyle = gr; g.lineCap = "round"; [[me ? 9 : 5, .16], [me ? 2.6 : 1.7, 1]].forEach(function (w) { g.globalAlpha = w[1]; g.lineWidth = w[0]; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }); g.lineCap = "butt";
        glow(g, x1, y1, (me ? 26 : 9 + 10 * z.hgt) * (1 + .12 * Math.sin(t * 2 + z.n)), c, o * .95); if (!hide) { g.globalAlpha = o; g.fillStyle = "#fff"; g.beginPath(); g.arc(x1, y1, me ? 3.6 : 1.8, 0, TAU); g.fill(); } z.sx = x1; z.sy = y1; if (!hide && !off && pz > -.35) tags.push(z);
      });
      this.belt(s, g, true, front, I);
      /* 标签：先写选中的，再按热度，互相压住的不写 */
      s.post = function () { if (m.intro >= .9) {
        var used = [], o = smooth((m.intro - .9) / .1), mx = s.mob ? 4 : 7; tags.sort(function (a, b) { return (b === act) - (a === act) || b.n - a.n; }).slice(0, 14).forEach(function (z) {
          if (used.length >= mx) return; var nm = short(z.name, s.mob ? 9 : 13), f = "500 13px " + TXT, n = z.n + "", gap = z === act ? 28 : 14; g.font = f; var w1 = g.measureText(nm).width, tw = w1 + 12 + n.length * 8, left = z.sx > ox + RR * .3 && z.sx + gap + tw > s.F.x + s.F.w + (s.mob ? 0 : 20), x = left ? z.sx - gap - tw : z.sx + gap, y = z.sy, b = [x - 8, y - 12, x + tw + 8, y + 12]; if (b[0] < 2 || used.some(function (u) { return b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]; })) return; used.push(b);
          g.globalCompositeOperation = "source-over"; g.globalAlpha = o; g.fillStyle = z === act ? "rgba(255,196,107,.96)" : "rgba(9,17,31,.7)"; g.beginPath(); g.roundRect(x - 8, y - 11, tw + 14, 22, 11); g.fill(); g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = z === act ? "#1b1404" : "#e6edf8"; g.fillText(nm, x, y + .5); g.font = "600 14px " + NUM; g.fillStyle = z === act ? "#1b1404" : "rgb(" + COL[z.s] + ")"; g.fillText(n, x + w1 + 6, y + .5);
        });
      }
      if (sel && m.intro >= 1) { if (act) reticle(g, act.sx, act.sy, 15, t); else { P(sel.v[0], sel.v[1], sel.v[2]); if (pz > 0) { g.globalCompositeOperation = "source-over"; g.fillStyle = "#fff"; g.beginPath(); g.arc(px, py, 4, 0, TAU); g.fill(); reticle(g, px, py, 13, t); } } } };
    },
    belt: function (s, g, near, front, I) { /* 环绕地球的时刻圈，外面的光条是每 15 分钟的收帖量 */
      var m = s.m, k, on = false, R0 = 1.15, now = (m.end + 1) / 24; g.globalCompositeOperation = "lighter"; g.globalAlpha = I;
      [[R0, .5], [R0 + .017, .18]].forEach(function (z) { on = false; g.beginPath(); for (k = 0; k <= 180; k++) { var a = k / 180 * TAU; P(Math.sin(a) * z[0], 0, Math.cos(a) * z[0]); if (pz > 0 !== near) { on = false; continue; } g[on ? "lineTo" : "moveTo"](px, py); on = true; } g.lineWidth = 1; g.strokeStyle = "rgba(170,205,255," + z[1] * (near ? 1 : .45) + ")"; g.stroke(); });
      for (k = 0; k < 96; k++) { var a = (k + .5) / 96 * TAU, n = m.vol[k]; if (!n) continue; P(Math.sin(a) * (R0 + .03), 0, Math.cos(a) * (R0 + .03)); if (pz > 0 !== near) continue; var x = px, y = py, r = R0 + .045 + .17 * Math.sqrt(n / m.max); P(Math.sin(a) * r, 0, Math.cos(a) * r); var back = ((front - a) % TAU + TAU) % TAU, f = Math.exp(-back * 3.4); g.lineWidth = 2.6 * RR / 260; g.strokeStyle = f > .12 ? "rgba(255,214,150," + (near ? .35 + .65 * f : .3) + ")" : "rgba(150,190,250," + (near ? .5 : .2) + ")"; g.beginPath(); g.moveTo(x, y); g.lineTo(px, py); g.stroke(); }
      g.globalCompositeOperation = "source-over"; g.font = "600 " + (s.mob ? 12 : 14) + "px " + NUM; g.textAlign = "center"; g.textBaseline = "middle";
      for (k = 0; k < 24; k++) { var a = k / 24 * TAU, big = k % 3 === 0; P(Math.sin(a) * R0, 0, Math.cos(a) * R0); if (pz > 0 !== near) continue; var x = px, y = py; P(Math.sin(a) * (R0 - (big ? .035 : .018)), 0, Math.cos(a) * (R0 - (big ? .035 : .018))); g.globalAlpha = I * (near ? .9 : .3); g.lineWidth = big ? 1.5 : 1; g.strokeStyle = "#bcd4f8"; g.beginPath(); g.moveTo(x, y); g.lineTo(px, py); g.stroke(); if (big) { P(Math.sin(a) * (R0 - .085), 0, Math.cos(a) * (R0 - .085)); if (near || !dark()) { g.globalAlpha = I * (near ? 1 : .4); g.lineWidth = 3; g.strokeStyle = "rgba(9,17,31,.8)"; g.strokeText(k, px, py); g.fillStyle = "#d9e6fb"; g.fillText(k, px, py); } } }
      g.globalAlpha = 1;
    }
  };

  /* ====================================================================
     水母群：一只水母是一位博主，一根发光触手是一条推荐，末端颜色是分类。
     写明了免费额度的，末端直接标数字。
     ==================================================================== */
  var SEG = 13;
  function chain(x, y, len, ph, k) { var n = []; for (var i = 0; i < SEG; i++) n.push({ x: x, y: y + i * len / SEG, ox: x, oy: y + i * len / SEG }); return { n: n, seg: len / SEG, ph: ph, k: k }; }
  function swim(c, x, y, t, s) { /* 跟着伞盖走的软绳 */
    var n = c.n, i, p, q, vx, vy, d, dx, dy; n[0].x = x; n[0].y = y;
    for (i = 1; i < SEG; i++) {
      p = n[i]; q = n[i - 1]; vx = (p.x - p.ox) * .93; vy = (p.y - p.oy) * .93; p.ox = p.x; p.oy = p.y; p.x += vx + Math.sin(t * .85 - i * .42 + c.ph) * .03 * (1 + i * .1); p.y += vy + .1;
      if (s && s.over) { dx = p.x - s.px; dy = p.y - s.py; d = dx * dx + dy * dy; if (d < 8100 && d > 1) { d = Math.sqrt(d); vx = (1 - d / 90) * .16; p.x += dx / d * vx; p.y += dy / d * vx; } }
      dx = p.x - q.x; dy = p.y - q.y; d = Math.sqrt(dx * dx + dy * dy) || 1; p.x = q.x + dx / d * c.seg; p.y = q.y + dy / d * c.seg;
    }
  }
  function rope(g, c) { var n = c.n; g.beginPath(); g.moveTo(n[0].x, n[0].y); for (var i = 1; i < SEG - 1; i++) g.quadraticCurveTo(n[i].x, n[i].y, (n[i].x + n[i + 1].x) / 2, (n[i].y + n[i + 1].y) / 2); g.lineTo(n[SEG - 1].x, n[SEG - 1].y); }
  function onRope(c, u) { var f = u * (SEG - 1), i = Math.min(SEG - 2, f | 0), k = f - i, a = c.n[i], b = c.n[i + 1]; return [lerp(a.x, b.x, k), lerp(a.y, b.y, k)]; }

  DEF.jelly = {
    intro: 2400, bloom: .3,
    model: function (m, d) {
      m.head = d.head; if (m.sig === d.sig && m.jelly) { d.rows.forEach(function (o) { var p = m.posts.find(function (x) { return x.id === o.id; }); if (p) p.o = o; }); return; } /* 同一期只换数据，不打断游动 */
      var by = {}, l = []; m.sig = d.sig; m.posts = d.rows.map(function (o) { var p = { id: o.id, o: o, s: COL[o.shelf] ? o.shelf : "news", of: X.offer(o.title, d.date) }, j = by[o.who]; if (!j) { j = by[o.who] = { who: o.who, l: [], seed: hash(o.who + "s") }; l.push(j); } j.l.push(p); p.j = j; return p; });
      l.sort(function (a, b) { return b.l.length - a.l.length; }); l.forEach(function (j) { var c = {}; j.l.forEach(function (p) { c[p.s] = (c[p.s] || 0) + 1; }); j.c = COL[Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0]]; }); m.jelly = l;
    },
    find: function (m, id) { return m.posts.find(function (p) { return p.id === id; }); },
    first: function (m) { var o = m.posts.find(function (p) { return m.head && p.o.url === m.head; }) || m.posts.find(function (p) { return p.of; }) || m.posts[0]; return o && o.id; },
    ok: function (m, p) { return !m.ring || (m.ring === "of" ? !!p.of : p.s === m.ring); },
    list: function (m) { var f = this; return m.posts.filter(function (p) { return f.ok(m, p); }); },
    chips: function (m) { var c = {}, f = 0; m.posts.forEach(function (p) { c[p.s] = (c[p.s] || 0) + 1; if (p.of) f++; }); return KEYS.filter(function (k) { return c[k]; }).map(function (k) { return chip(k, m.ring === k, COL[k], C.TAG[k], c[k]); }).join("") + (f ? chip("of", m.ring === "of", "255,240,205", "写明额度", f) : ""); },
    card: function (m, p, st) {
      var o = p.o, f = p.of, n = p.j.l.length; C.REG[o.id] = o; return '<div class="pk"><p class="meta">' + C.tagName(p.s) + "<span>" + esc(o.src) + "</span>" + (o.time ? "<span>" + esc(o.time) + "</span>" : "") + "</p>" + (f ? '<p class="w-n"><b>' + esc(f.big.replace(/ (?=[万亿])/, "")) + "</b><span>" + (f.per ? f.per + " " : "") + esc(f.unit) + "<br>" + (f.card === "no" ? "不用绑卡" : f.card === "yes" ? "要绑卡" : "没写要不要绑卡") + "</span>" + (f.due ? window.Fx.due(f.due) : "") + "</p>" : "") + "<h2>" + esc(o.title) + '</h2></div><div class="pk-a">' + (o.url ? '<a class="btn" data-read="' + esc(o.id) + '"' + C.out(o.url) + ">看原帖</a>" : "") + saveBtn(o.id) + (n > 1 ? '<button type="button" class="act" data-act="wwho" data-id="' + esc(p.j.who) + '">Ta 的 ' + n + " 条</button>" : "") + st() + "</div>";
    },
    build: function (s) {
      var m = s.m, F = s.F, L = m.jelly, i, k; s.bg = sheet(s); var x = s.bg.x, gr = x.createLinearGradient(0, 0, 0, s.h); gr.addColorStop(0, "rgba(24,78,118,.5)"); gr.addColorStop(.4, "rgba(10,42,74,.46)"); gr.addColorStop(1, "rgba(5,14,30,.2)"); x.fillStyle = gr; x.fillRect(0, 0, s.w, s.h);
      s.dust = []; for (i = 0; i < Math.min(190, s.w * s.h / 7000); i++) s.dust.push({ x: rnd(i, 1) * s.w, y: rnd(i, 2) * s.h, z: .3 + rnd(i, 3) * .7, p: rnd(i, 4) * TAU }); if (!s.fresh && L[0] && L[0].r) return;
      var X0 = F.x + F.w * .02, X1 = F.x + F.w * .99, Y0 = F.y + F.h * .04, Y1 = F.y + F.h * .98, need = 0; L.forEach(function (j) { need += .55 + .45 * j.l.length; }); var u = Math.sqrt((X1 - X0) * (Y1 - Y0) / Math.max(7, need)) * .27;
      L.forEach(function (j, n) { j.r = clamp(u * Math.sqrt(.55 + .45 * j.l.length), 12, F.w * .125); j.len = j.r * 3.9; var a = n * 2.4 + 1.1, q = Math.sqrt((n + .35) / L.length); j.hx = lerp(X0, X1, .5 + .46 * q * Math.cos(a)); j.hy = lerp(Y0, Y1, .4 + .42 * q * Math.sin(a)); });
      for (k = 0; k < 320; k++) L.forEach(function (a, n) { for (i = n + 1; i < L.length; i++) { var b = L[i], rx = (a.r + b.r) * 1.45, dx = b.hx - a.hx, dy = b.hy - a.hy, ry = dy > 0 ? a.r * 3.9 + b.r * 1.1 : b.r * 3.9 + a.r * 1.1, d = Math.sqrt(dx * dx / rx / rx + dy * dy / ry / ry) || .01; if (d < 1) { var f = (1 - d) * .22; if (Math.abs(dx) < 1) dx = n % 2 ? 1 : -1; a.hx -= dx / d * f * .5; b.hx += dx / d * f * .5; a.hy -= dy / d * f * .5; b.hy += dy / d * f * .5; } } a.hx = clamp(a.hx, X0 + a.r * 1.15, X1 - a.r * 1.15); a.hy = clamp(a.hy, Y0 + a.r * 1.1, Y1 - a.r * (s.mob ? 4.9 : 3.8)); });
      L.forEach(function (j) { j.x = j.hx; j.y = j.hy; j.tilt = 0; j.fil = []; var n = j.l.length; j.l.forEach(function (p, q) { p.at = n < 2 ? (j.seed - .5) * .3 : (q / (n - 1) - .5) * 1.3; p.rope = chain(j.x + p.at * j.r, j.y, j.len * (.78 + .34 * rnd(q, j.seed * 9)), j.seed * 20 + q, 1); }); for (k = 0; k < 7; k++) j.fil.push({ at: (k / 6 - .5) * 1.75, rope: chain(j.x, j.y, j.len * (.5 + .5 * rnd(k, j.seed * 5 + 3)), j.seed * 33 + k * 1.7, 0) }); });
      for (k = 0; k < 160; k++) this.move(s, k * .016 - 3, 16);
    },
    move: function (s, t, dt) { var n = Math.max(1, Math.round(dt / 16)); s.m.jelly.forEach(function (j) {
      var T = 3.4 + j.seed * 1.8 + j.r * .012, p = ((t / T + j.seed) % 1 + 1) % 1; j.pul = p < .26 ? smooth(p / .26) : 1 - smooth((p - .26) / .74); var wx = j.hx + Math.sin(t * .17 + j.seed * 30) * j.r * .34, wy = j.hy + Math.sin((p - .12) * TAU) * j.r * .2 + Math.sin(t * .11 + j.seed * 50) * j.r * .24, ang = Math.sin(t * .23 + j.seed * 12) * .15;
      if (s.over) { var dx = j.x - s.px, dy = j.y - s.py, d = Math.hypot(dx, dy) || 1, q = Math.max(0, 1 - d / 190); wx += dx / d * q * 20; wy += dy / d * q * 12; ang += dx / d * q * .2; } j.x += (wx - j.x) * Math.min(1, dt / 300); j.y += (wy - j.y) * Math.min(1, dt / 300); j.tilt += (ang - j.tilt) * Math.min(1, dt / 400);
      var c = Math.cos(j.tilt), q2 = Math.sin(j.tilt), w = j.r * (1.06 - .2 * j.pul); var put = function (e) { var ax = e.at * w, ay = j.r * .06; e.ax = j.x + ax * c - ay * q2; e.ay = j.y + ax * q2 + ay * c; for (var k = 0; k < n; k++) swim(e.rope, e.ax, e.ay, t, s); }; j.fil.forEach(put); j.l.forEach(put);
    }); },
    hit: function (s, x, y, lim) { var m = s.m, best = null, f = this, d; m.posts.forEach(function (p) { if (!p.rope || !f.ok(m, p)) return; var e = p.rope.n[SEG - 1]; d = Math.hypot(e.x - x, e.y - y) * .8; for (var u = 3; u < SEG; u += 2) d = Math.min(d, Math.hypot(p.rope.n[u].x - x, p.rope.n[u].y - y) + 7); if (d < lim) { lim = d; best = p; } }); if (!best) m.jelly.forEach(function (j) { if (Math.hypot(j.x - x, j.y - j.r * .3 - y) < j.r) best = j.l.find(function (p) { return f.ok(m, p); }); }); if (!best) return null; var e = best.rope.n[SEG - 1]; return { id: best.id, x: e.x, y: e.y, r: 12, c: COL[best.s], html: "<b>" + esc(best.j.who) + "</b>" + esc(best.o.title.length > 50 ? best.o.title.slice(0, 50) + "…" : best.o.title) }; },
    bell: function (g, j, a, t) { /* 伞盖 */
      var w = j.r * (1.1 - .22 * j.pul), h = j.r * (.98 + .2 * j.pul), c = j.c, i, gr; g.save(); g.translate(j.x, j.y); g.rotate(j.tilt); g.globalCompositeOperation = "lighter"; glow(g, 0, -h * .35, j.r * 2.6, c, .3 * a);
      var dome = function (k, dy) { g.beginPath(); g.moveTo(-w * k, dy); g.bezierCurveTo(-w * 1.04 * k, -h * 1.34 * k + dy, w * 1.04 * k, -h * 1.34 * k + dy, w * k, dy); }; dome(1, 0); for (i = 7; i > 0; i--) { var x1 = w * (i / 7 * 2 - 1), x0 = w * ((i - 1) / 7 * 2 - 1); g.quadraticCurveTo((x0 + x1) / 2, h * (.17 + .05 * Math.sin(t * 2 + i + j.seed * 9)), x0, 0); } g.closePath();
      gr = g.createRadialGradient(0, -h * .12, 0, 0, -h * .4, w * 1.12); gr.addColorStop(0, rgba(c, .1)); gr.addColorStop(.55, rgba(c, .2)); gr.addColorStop(.86, rgba(c, .5)); gr.addColorStop(1, rgba(c, .85)); g.globalAlpha = a; g.fillStyle = gr; g.fill(); g.lineWidth = Math.max(1, j.r * .035); g.strokeStyle = "rgba(255,255,255,.42)"; g.stroke();
      g.lineWidth = 1; for (i = -3; i <= 3; i++) { g.strokeStyle = rgba(c, .34); g.beginPath(); g.moveTo(i * w * .05, -h * .95); g.quadraticCurveTo(i * w * .32, -h * .72, i * w * .285, h * .02); g.stroke(); }
      dome(.62, -h * .08); gr = g.createLinearGradient(0, -h * .9, 0, 0); gr.addColorStop(0, "rgba(255,255,255,.2)"); gr.addColorStop(1, rgba(c, .03)); g.fillStyle = gr; g.fill(); for (i = 0; i < 4; i++) glow(g, (i - 1.5) * w * .24, -h * .36 - (i % 3 ? h * .1 : 0), j.r * (.17 + .04 * j.pul), "255,244,224", a * (.42 + .2 * j.pul));
      g.globalAlpha = a * .8; g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = Math.max(1, j.r * .05); g.lineCap = "round"; g.beginPath(); g.moveTo(-w * .62, -h * .55); g.quadraticCurveTo(-w * .42, -h * .88, -w * .08, -h * .95); g.stroke(); g.lineCap = "butt"; g.restore();
    },
    frame: function (s, g, dt, t) {
      var m = s.m, f = this, sel = this.find(m, m.sel), I = m.intro, i, F = s.F; if (!still.matches) this.move(s, t, dt); g.drawImage(s.bg.c, 0, 0, s.w, s.h); g.globalCompositeOperation = "lighter";
      /* 从海面打下来的光 */
      var lx = s.over ? s.px : F.x + F.w * (.5 + .34 * Math.sin(t * .12)); s.lx = s.lx == null ? lx : s.lx + (lx - s.lx) * Math.min(1, dt / 500);
      for (i = 0; i < 7; i++) { var gold = i === 6, bx = gold ? s.lx + (s.w * .3 - s.lx) * .25 : s.w * (i * .17 - .02) + Math.sin(t * .13 + i * 2) * 46, ex = gold ? s.lx : bx - s.h * .16, w0 = gold ? 26 : 20 + rnd(i, 1) * 30, W1 = (gold ? 150 : w0 * 3.6) * 2.3; g.save(); g.transform(1, 0, (ex - bx) / s.h, 1, bx, 0); g.globalAlpha = gold ? .5 : .2 + .07 * Math.sin(t * .4 + i * 1.7); g.drawImage(ray(gold ? "255,214,150" : "120,196,240", .1, .42, 1.25), -W1 / 2, -8, W1, s.h); g.restore(); }
      s.dust.forEach(function (d) { if (!still.matches) { d.y += d.z * dt * .007; d.x += Math.sin(t * .4 + d.p) * d.z * .1; if (d.y > s.h) d.y = 0; } var n = Math.exp(-Math.pow((d.x - s.lx) / 110, 2)); g.globalAlpha = d.z * (.2 + .7 * n); g.fillStyle = n > .4 ? "#ffe4b8" : "#a9cdee"; g.fillRect(d.x, d.y, d.z * 1.9, d.z * 1.9); });
      m.jelly.slice().reverse().forEach(function (j, n) {
        var has = j.l.some(function (p) { return f.ok(m, p); }), me = sel && sel.j === j, k = m.jelly.length - 1 - n, p0 = smooth((I * 1.7 - k / m.jelly.length * .7)), a = p0 * (!has ? .16 : sel && !me && m.user ? .62 : 1); if (a < .01) return;
        g.globalCompositeOperation = "lighter"; g.lineWidth = Math.max(.7, j.r * .022); g.strokeStyle = rgba(j.c, .3); g.globalAlpha = a; j.fil.forEach(function (e) { rope(g, e.rope); g.stroke(); });
        j.l.forEach(function (p, q) {
          var on = f.ok(m, p), c = COL[p.s], e = p.rope.n[SEG - 1], b = p.rope.n[0], hot = p === sel || s.hot && s.hot.id === p.id, o = a * (on ? 1 : .2), gr = g.createLinearGradient(b.x, b.y, e.x, e.y); gr.addColorStop(0, rgba(c, .16)); gr.addColorStop(1, rgba(c, hot ? 1 : .8)); rope(g, p.rope); g.globalAlpha = o * .24; g.strokeStyle = gr; g.lineWidth = Math.max(4, j.r * .17); g.stroke(); g.globalAlpha = o; g.lineWidth = Math.max(1.2, j.r * .045) * (hot ? 1.8 : 1); g.stroke();
          if (!still.matches) for (i = 0; i < 2; i++) { var u = onRope(p.rope, (t * .2 + rnd(q, 6) + i * .5) % 1); glow(g, u[0], u[1], 6, "255,250,238", o * .75); }
          var R = clamp(j.r * .11, 2.6, 5) * (hot ? 1.25 : 1); glow(g, e.x, e.y, R * (p.of ? 7 : 5) * (1 + .1 * Math.sin(t * 2.2 + q * 2)), c, o); g.globalAlpha = o; g.beginPath(); g.arc(e.x, e.y, R, 0, TAU); if (C.isRead(p.id)) { g.globalCompositeOperation = "source-over"; g.fillStyle = "#0d1a2e"; g.fill(); g.lineWidth = 1.6; g.strokeStyle = "rgb(" + c + ")"; g.stroke(); g.globalCompositeOperation = "lighter"; } else { g.fillStyle = hot ? "#fff" : "rgb(" + c + ")"; g.fill(); }
        });
        f.bell(g, j, a, t);
      });
      if (I < 1) return; s.post = function () { var used = []; var free = function (b) { if (b[0] < 2 || b[2] > F.x + F.w + (s.mob ? 0 : 26) || used.some(function (u) { return b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]; })) return false; used.push(b); return true; };
      m.posts.slice().sort(function (a, b) { return (b === sel) - (a === sel); }).forEach(function (p) { if (!p.of || !p.rope || !f.ok(m, p)) return; var e = p.rope.n[SEG - 1], z = p.of.big.replace(/ (?=[万亿])/, ""), fo = "600 " + (p === sel ? 19 : 16) + "px " + NUM; g.font = fo; var w = g.measureText(z).width; var G = p === sel ? 26 : 16; if (free([e.x + G - 6, e.y - 11, e.x + G + w + 10, e.y + 11])) plate(g, z, e.x + G, e.y, fo, "#ffd79a"); });
      m.jelly.forEach(function (j) { var me = sel && sel.j === j, nm = j.who.length > 13 ? j.who.slice(0, 12) + "…" : j.who; if (!me && j.l.length < 2 || !j.l.some(function (p) { return f.ok(m, p); })) return; g.font = "500 13px " + TXT; var w = g.measureText(nm).width, y = j.y - j.r * 1.28; if (free([j.x - w / 2 - 7, y - 10, j.x + w / 2 + 7, y + 10]) || me) plate(g, nm, j.x - w / 2, y, "500 13px " + TXT, me ? "#ffd79a" : "#dbe8f8", me ? 1 : .85); });
      if (sel && sel.rope) { var e = sel.rope.n[SEG - 1]; reticle(g, e.x, e.y, 14, t); } };
    }
  };

  window.Worlds = { html: html, mount: mount, stop: stop, wake: wake, step: go, DEF: DEF, kit: { rgba: rgba, clamp: clamp, lerp: lerp, smooth: smooth, out3: out3, rnd: rnd, hash: hash, turn: turn, short: short, glow: glow, ray: ray, sheet: sheet, sky: sky, reticle: reticle, plate: plate, chip: chip, saveBtn: saveBtn, still: still, COL: COL, GOLD: GOLD, ICE: ICE, NUM: NUM, TXT: TXT },
    state: function () { return S; }, on: function () { return !!S; }, repaint: paint,
    acts: { wring: ring, wstep: function (id) { go(+id); var b = $('[data-act="wstep"][data-id="' + id + '"]', S.el); if (b) b.focus({ preventScroll: true }); }, wsel: select,
      whour: function (id) { C.ui.only = null; C.ui.hour = +id; C.ui.shelf = "all"; C.ui.n = 40; C.render(true); down(); }, wtopic: function () { var t = S.def.find(S.m, S.m.sel), ids = {}; t.l.forEach(function (p) { ids[p.id] = 1; }); C.ui.hour = null; C.ui.shelf = "all"; C.ui.only = { name: t.name, ids: ids }; C.ui.n = 80; C.render(true); down(); }, wwho: function (id) { C.ui.who = id; C.render(true); down(); } } };
  function down() { var n = $("#w-list"); if (n) n.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "start" }); }
})();
