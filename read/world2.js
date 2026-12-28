/* 港城（副业）和星轨仪（开源趋势）。引擎在 world.js。 */
(function () {
  "use strict";
  var C = window.Core, X = window.Derive, W = window.Worlds, K = W.kit, $ = C.$, esc = C.esc, fmt = C.fmt, TAU = Math.PI * 2;
  var rgba = K.rgba, clamp = K.clamp, lerp = K.lerp, smooth = K.smooth, out3 = K.out3, rnd = K.rnd, hash = K.hash, glow = K.glow, sheet = K.sheet, plate = K.plate, chip = K.chip, still = K.still, GOLD = K.GOLD, NUM = K.NUM, TXT = K.TXT;

  /* ====================================================================
     港城：一座楼一个案例，楼高是自述金额，每高一格大十倍。
     原帖自己注明证据弱的，只有骨架，不亮窗。没写金额的是岸边的小屋。
     当天带金额的不到 14 笔时，用前几期的真实案例补成暗楼，点开会写明是哪一期。
     ==================================================================== */
  var PER = { "月": ["按月", "255,196,107"], "年": ["按年", "143,192,255"], "计": ["累计", "127,214,180"], "单": ["单笔", "190,182,255"] }, HUT = "232,176,150";
  var MARK = [[3, "1 千"], [4, "1 万"], [5, "10 万"], [6, "100 万"], [7, "1 千万"]];
  function level(v) { return clamp((Math.log10(Math.max(10, v)) - 1) / 6.3, .05, 1); }
  function box(b, x, y) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

  W.DEF.city = {
    intro: 2800, bloom: .3,
    model: function (m, d) {
      if (m.sig === d.sig && m.gig) { d.rows.forEach(function (o) { var g = m.gig.find(function (x) { return x.id === o.id; }); if (g) g.o = o; }); return; }
      m.sig = d.sig; m.geo = ""; var make = function (o) { var g = X.gig(o.title); g.o = o; g.id = o.id; g.c = g.inc ? PER[g.inc.per][1] : HUT; g.flow = !!g.inc && /GMV|流水|营业额|营收|销售额|订单|预售/.test(g.text); return g; }, all = d.rows.map(make); m.edge = all.filter(function (g) { return g.edge; }).length; m.gig = all.filter(function (g) { return !g.edge; });
      m.pay = m.gig.filter(function (g) { return g.inc; }).sort(function (a, b) { return b.inc.v - a.inc.v; }); m.hut = m.gig.filter(function (g) { return !g.inc; });
      m.past = (d.past || []).map(function (z) { var g = make(z.o); g.old = z.date; return g; }).filter(function (g) { return !g.edge && !m.gig.some(function (q) { return q.id === g.id; }); }).sort(function (a, b) { return b.inc.v - a.inc.v; });
    },
    find: function (m, id) { return m.gig.concat(m.past).find(function (g) { return g.id === id; }); },
    first: function (m) { var o = m.pay[0] || m.hut[0]; return o && o.id; },
    list: function (m) { return m.pay.concat(m.hut).filter(function (g) { return !m.ring || (g.inc ? g.inc.per : "hut") === m.ring; }); },
    chips: function (m) { return Object.keys(PER).map(function (k) { return chip(k, m.ring === k, PER[k][1], PER[k][0], m.pay.filter(function (g) { return g.inc.per === k; }).length); }).join("") + chip("hut", m.ring === "hut", HUT, "只讲做法", m.hut.length); },
    card: function (m, g, st) {
      var o = g.o, f = [["门槛", g.who.join("，")], ["露脸", g.face], ["用到", g.tool.join("、")]].filter(function (x) { return x[1]; }), warn = [g.doubt, g.flow ? "原文说的是流水或营收，不是到手的钱" : ""].filter(Boolean); C.REG[o.id] = o;
      return '<div class="pk">' + (g.inc ? '<p class="w-n" style="--t:rgb(' + g.c + ')"><b>' + esc(g.inc.text) + "</b><span>" + esc(g.inc.say) + "<br>" + (g.old ? C.md(g.old) + "那期" : "博主自述") + "</span></p>" : '<p class="meta"><span class="tg" style="color:rgb(' + HUT + ')">没写金额</span></p>') + "<h2>" + esc(g.text) + "</h2>" + (warn.length ? '<p class="w-w">' + esc(warn.join("。")) + "</p>" : "") + (f.length ? '<dl class="w-f">' + f.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl>" : "") + '<p class="m">' + esc(o.src) + '</p></div><div class="pk-a">' + (o.url ? '<a class="btn" data-read="' + esc(o.id) + '"' + C.out(o.url) + ">" + (/博主主页/.test(o.src) ? "去博主主页" : "看原帖") + "</a>" : "") + K.saveBtn(o.id) + (g.old ? "" : st()) + "</div>";
    },
    build: function (s) {
      var m = s.m, F = s.F, i, L = m.pay.concat(m.past), n = L.length, gy = s.gy = F.y + F.h * (s.mob ? .8 : .775), HM = gy - F.y - F.h * .09, X0 = F.x + F.w * (s.mob ? .1 : .085), XW = F.x + F.w * .985 - X0; s.top = gy - HM; s.HM = HM;
      /* 远景：天空、城市的光、只有轮廓的远山楼影 */
      s.bg = sheet(s); var x = s.bg.x, gr = x.createLinearGradient(0, 0, 0, gy); gr.addColorStop(0, "rgba(10,18,32,0)"); gr.addColorStop(.6, "rgba(38,58,98,.28)"); gr.addColorStop(1, "rgba(120,92,92,.42)"); x.fillStyle = gr; x.fillRect(0, 0, s.w, gy); K.sky(s, x, Math.round(s.w / 6), gy * .72);
      x.save(); x.globalCompositeOperation = "lighter"; x.translate(F.x + F.w * .52, gy); x.scale(1.5, .62); glow(x, 0, 0, F.w * .62, "255,170,96", .42); x.restore(); x.globalAlpha = 1;
      [[.2, "#13223c", 46, 7], [.125, "#0f1c33", 34, 8]].forEach(function (z, k) { for (var q = -10; q < s.w + 20;) { var w = 12 + rnd(q, k + 1) * z[2], mid = Math.exp(-Math.pow((q - F.x - F.w * .5) / (F.w * .75), 2)), h = HM * z[0] * (.3 + rnd(q, k + 4)) * (.42 + .75 * mid); x.fillStyle = z[1]; x.fillRect(q, gy - h, w + 1, h); x.fillStyle = "rgba(255,206,140,.2)"; for (var y = gy - h + 5; y < gy - 4; y += z[3]) for (var u = q + 3; u < q + w - 2; u += 6) if (rnd(u, y) > .8) x.fillRect(u, y, 1.4, 1.8); q += w; } });
      /* 近景：每座楼画暗、亮两份 */
      var A = s.A = sheet(s), B = s.B = sheet(s), slot = XW / Math.max(n, 7), bw = clamp(slot * .88, 14, 60), mid = (n - 1) / 2, order = [], half = Math.ceil(n / 2);
      var place = function (l, off) { return l.map(function (g, k) { return [g, (k % 2 ? -1 : 1) * Math.ceil(k / 2) + off]; }); }; order = place(L.slice(0, half), 0).concat(place(L.slice(half), .5)).sort(function (a, b) { return a[1] - b[1]; }).map(function (z) { return z[0]; });
      order.forEach(function (g, k) { var w = bw * (.86 + .26 * rnd(k, 3)), h = HM * level(g.inc.v); g.b = { x: X0 + XW / 2 + (k - mid) * slot - w / 2 - bw * .1, y: gy - h, w: w, h: h, k: k }; tower(A.x, g, false); tower(B.x, g, true); });
      var N = m.hut.length, hs = XW / Math.max(N, 1), hw = clamp(hs * .8, 6, 17); m.hut.slice().sort(function (a, b) { return hash(a.id) - hash(b.id); }).forEach(function (g, k) { var h = hw * (.62 + .4 * rnd(k, 5)); g.b = { x: X0 + (k + .5) * hs - hw / 2, y: gy - h, w: hw, h: h, k: k, hut: true }; hut(A.x, g, false); hut(B.x, g, true); });
      s.half = sheet(s, .5);
    },
    hit: function (s, x, y, lim) {
      var best = null, m = s.m, ok = this.list(m).concat(m.past.filter(function (g) { return !m.ring || g.inc.per === m.ring; })); ok.forEach(function (g) { if (!g.b) return; var b = g.b, p = b.hut ? lim * .35 : 3, q = { x: b.x - p, y: b.y - (b.hut ? 12 : 26), w: b.w * (b.hut ? 1 : 1.24) + p * 2, h: b.h + (b.hut ? 18 : 28) }; if (box(q, x, y) && (!best || b.hut || !best.b.hut && b.h < best.b.h)) best = g; });
      if (!best) return null; return { id: best.id, x: best.b.x + best.b.w / 2, y: best.b.y, r: best.b.hut ? 6 : 28, c: best.c, html: (best.inc ? "<b>" + (best.old ? C.md(best.old) + "，" : "") + esc(best.inc.say + " " + best.inc.text) + "</b>" : "") + esc(best.text.length > 50 ? best.text.slice(0, 50) + "…" : best.text) };
    },
    frame: function (s, g, dt, t) {
      var m = s.m, F = s.F, gy = s.gy, I = m.intro, sel = this.find(m, m.sel), i, f = this, d = s.d; g.drawImage(s.bg.c, 0, 0, s.w, s.h);
      MARK.forEach(function (z) { var y = gy - s.HM * level(Math.pow(10, z[0])); g.globalAlpha = I; g.strokeStyle = "rgba(170,200,245,.13)"; g.lineWidth = 1; g.setLineDash([2, 6]); g.beginPath(); g.moveTo(F.x + (s.mob ? 44 : 50), y); g.lineTo(F.x + F.w, y); g.stroke(); g.setLineDash([]); });
      /* 灯塔和探照灯 */
      var Lx = F.x + F.w * .035, Ly = gy - F.h * .075, want = -.62 + .5 * Math.sin(t * .26); if (s.over && s.py < gy) want = Math.atan2(s.py - Ly, s.px - Lx); s.ang = s.ang == null ? want : s.ang + (want - s.ang) * Math.min(1, dt / 260); var an = s.ang, far = s.w * 1.1;
      var cone = function (h) { g.beginPath(); g.moveTo(Lx, Ly); g.lineTo(Lx + Math.cos(an - h) * far, Ly + Math.sin(an - h) * far); g.lineTo(Lx + Math.cos(an + h) * far, Ly + Math.sin(an + h) * far); g.closePath(); };
      g.save(); g.beginPath(); g.rect(0, 0, s.w, gy); g.clip(); g.globalCompositeOperation = "lighter"; g.globalAlpha = I; g.translate(Lx, Ly); g.rotate(an - Math.PI / 2); var CL = F.w * 1.25, CW = CL * .62; g.globalAlpha = I * .46; g.drawImage(K.ray("255,208,136", .012, .4, 1.15), -CW / 2, 0, CW, CL); g.globalAlpha = I * .5; g.drawImage(K.ray("255,232,190", .012, .4, 1.6), -CW * .16, 0, CW * .32, CL); g.restore();
      if (sel && sel.b && I >= 1) { var b = sel.b, L = out3(m.link), cx = b.x + b.w * .5, hw = Math.max(9, b.w * .62), len = (b.y + 40) * L; g.save(); g.globalCompositeOperation = "lighter"; g.translate(cx, b.y); g.scale(1, -1); g.globalAlpha = .6; g.drawImage(K.ray(sel.c, .3, .42, 1.5), -hw * 2, 0, hw * 4, len); g.globalAlpha = .7; g.drawImage(K.ray("255,240,214", .3, .42, 2.4), -hw * .7, 0, hw * 1.4, len); g.restore(); }
      /* 楼从岸边长起来 */
      var all = m.past.concat(m.pay, m.hut), put = function (src, z, k, a) { var b = z.b, pad = b.hut ? 8 : 34, x0 = Math.max(0, b.x - 5), w = b.w * (b.hut ? 1 : 1.26) + 10, H = (b.h + pad) * k; g.globalAlpha = a; if (H > 1) g.drawImage(src.c, x0 * d, (b.y - pad) * d, w * d, H * d, x0, gy - H, w, H); };
      all.forEach(function (z) { if (!z.b) return; var b = z.b, off = m.ring && (z.inc ? z.inc.per : "hut") !== m.ring, k = smooth(I * 1.75 - (b.hut ? .1 : .12) - b.k / (b.hut ? m.hut.length : m.pay.length + m.past.length) * .5), me = z === sel, hot = s.hot && s.hot.id === z.id; if (k <= 0) return; g.globalCompositeOperation = "source-over"; put(s.A, z, k, off ? .2 : z.old ? .5 : 1); if ((me || hot) && !off) put(s.B, z, k, 1); b.off = off; b.up = k; });
      g.save(); cone(.12); g.clip(); g.globalCompositeOperation = "source-over"; all.forEach(function (z) { if (z.b && z.b.up && !z.b.off && Math.abs(Math.atan2(z.b.y + z.b.h * .5 - Ly, z.b.x - Lx) - an) < 1.2) put(s.B, z, z.b.up, z.old ? .4 : .86); }); g.restore();
      /* 天线灯 */
      g.globalCompositeOperation = "lighter"; m.pay.concat(m.past).forEach(function (z, n) { var b = z.b; if (!b || !(b.up >= .98) || b.h < s.HM * .5) return; glow(g, b.x + b.w * .5, b.y - 19, 9, "255,110,96", (b.off ? .2 : z.old ? .45 : 1) * (.35 + .65 * Math.pow(Math.max(0, Math.sin(t * 1.6 + n)), 3))); });
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = "#0a1424"; g.fillRect(0, gy, s.w, 2.4); g.fillStyle = "rgba(255,206,140,.55)"; for (i = 0; i < s.w; i += 17) g.fillRect(i + rnd(i, 9) * 6, gy - .4, 1.8, 1.8);
      /* 海面倒影：把岸上的画面倒过来，一条条错开 */
      var hf = s.half, sea = s.h - gy; hf.x.setTransform(1, 0, 0, 1, 0, 0); hf.x.globalCompositeOperation = "copy"; hf.x.drawImage(s.cv, 0, 0, hf.c.width, hf.c.height); var kx = hf.c.width / s.w, ky = hf.c.height / s.h, sw = 2.4, base = g.createLinearGradient(0, gy, 0, s.h); base.addColorStop(0, "#0d1c33"); base.addColorStop(1, "rgba(8,16,30,.5)"); g.fillStyle = base; g.fillRect(0, gy + 2, s.w, sea); g.globalCompositeOperation = "lighter";
      for (i = 0; i < sea - sw; i += sw) { var sy = gy - (i + sw) * 2.1; if (sy < 0) break; var wob = Math.sin(i * .42 + t * 1.9) * (.6 + i * .035) + Math.sin(i * .13 - t * 1.1) * (.4 + i * .03); g.globalAlpha = .62 * Math.pow(1 - i / sea, 1.2) * (.8 + .2 * Math.sin(i * .9 + t * 2.4)); g.drawImage(hf.c, 0, sy * ky, s.w * kx, sw * 2.1 * ky, wob, gy + 2 + i, s.w, sw + .5); }
      for (i = 0; i < 46; i++) { var yy = gy + 6 + Math.pow(rnd(i, 1), 1.4) * (sea - 14), xx = F.x + F.w * .52 + (rnd(i, 2) - .5) * F.w * (.35 + (yy - gy) / sea), ww = 8 + rnd(i, 3) * 26 * (1 + (yy - gy) / sea); g.globalAlpha = .28 * Math.max(0, Math.sin(t * (.6 + rnd(i, 4)) + i)); g.fillStyle = "#ffd79a"; g.fillRect(xx, yy, ww, 1.2); }
      light(g, Lx, Ly, F.h * .15, t);
      /* 金额 */
      s.post = function () { g.globalCompositeOperation = "source-over"; g.globalAlpha = I; g.font = "500 13px " + NUM; g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = "#9db0cd"; MARK.forEach(function (z) { g.fillText(z[1], F.x + 2, gy - s.HM * level(Math.pow(10, z[0]))); });
      if (I < 1) return; var used = []; m.pay.concat(m.past).sort(function (a, b) { return (b === sel) - (a === sel) || !!a.old - !!b.old || b.inc.v - a.inc.v; }).forEach(function (z) { var b = z.b; if (!b || b.off) return; var me = z === sel, fo = "600 " + (me ? 18 : z.old ? 13 : 14.5) + "px " + NUM; g.font = fo; var w = g.measureText(z.inc.text).width, x = clamp(b.x + b.w / 2 - w / 2, F.x + 48, F.x + F.w - w), y = b.y - (b.h >= s.HM * .5 ? 32 : 14), q = [x - 6, y - 10, x + w + 6, y + 10]; if (used.some(function (u) { return q[0] < u[2] && q[2] > u[0] && q[1] < u[3] && q[3] > u[1]; })) return; used.push(q); if (me) { g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = "rgb(" + z.c + ")"; g.beginPath(); g.roundRect(x - 9, y - 12, w + 18, 24, 12); g.fill(); g.fillStyle = "#141005"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(z.inc.text, x, y + .5); } else plate(g, z.inc.text, x, y, fo, z.old ? "#94a6c4" : "rgb(" + z.c + ")", z.old ? .85 : 1); });
      if (sel && sel.b && sel.b.hut) K.reticle(g, sel.b.x + sel.b.w / 2, sel.b.y + sel.b.h / 2, 15, t); };
    }
  };
  function tower(x, g, on) {
    var b = g.b, c = g.c, X = b.x, Y = b.y, w = b.w, h = b.h, sd = w * .22, up = sd * .42, seed = hash(g.id), i, j, tall = h > 150, sx = X + w; x.save();
    if (g.doubt) { /* 证据弱：只有脚手架 */
      x.strokeStyle = rgba(c, on ? .95 : .5); x.lineWidth = 1.1; x.strokeRect(X, Y, w, h); x.beginPath(); var st = Math.max(11, w * .62); for (i = Y; i < b.y + h - 2; i += st) { var e = Math.min(b.y + h, i + st); x.moveTo(X, i); x.lineTo(X + w, i); x.moveTo(X, i); x.lineTo(X + w, e); x.moveTo(X + w, i); x.lineTo(X, e); } x.globalAlpha = .65; x.stroke(); x.restore(); return;
    }
    var gr = x.createLinearGradient(0, Y, 0, Y + h); gr.addColorStop(0, on ? "#2c466f" : "#1a2d4d"); gr.addColorStop(1, on ? "#182a48" : "#0c182c"); x.fillStyle = gr; x.fillRect(X, Y, w, h);
    x.fillStyle = on ? "#16294a" : "#0b172b"; x.beginPath(); x.moveTo(sx, Y); x.lineTo(sx + sd, Y + up); x.lineTo(sx + sd, Y + h); x.lineTo(sx, Y + h); x.fill();
    if (seed > .62 && h > 60) { x.fillStyle = on ? "#2d4873" : "#1c3154"; x.fillRect(X + w * .22, Y - 7, w * .56, 7); } /* 退台 */
    var px = w > 30 ? 6.6 : 5.2, py = w > 30 ? 8.2 : 7, ww = px * .5, wh = py * .5, cols = Math.max(2, Math.floor((w - 4) / px)), ml = (w - cols * px + px - ww) / 2, den = .4 + seed * .26, row = 0;
    for (j = Y + 7; j < Y + h - 5; j += py, row++) for (i = 0; i < cols; i++) { var r = rnd(i * 7 + row * 13, seed * 90), lit = on ? r < .93 : r < den; x.fillStyle = lit ? rgba(r * 9 % 1 > .8 ? "255,250,236" : c, on ? 1 : .5 + .5 * rnd(i + row, seed * 40)) : "rgba(150,185,240,.09)"; x.fillRect(X + ml + i * px, j, ww, wh); }
    for (j = Y + up + 9, row = 0; j < Y + h - 5; j += py, row++) for (i = 0; i * px < sd - 4; i++) if (rnd(i + row * 3, seed * 70) < (on ? .7 : .3)) { x.fillStyle = rgba(c, on ? .6 : .32); x.fillRect(sx + 2.4 + i * px, j, ww * .7, wh); }
    x.strokeStyle = rgba(c, on ? 1 : .6); x.lineWidth = on ? 1.8 : 1.2; x.beginPath(); x.moveTo(X, Y + .5); x.lineTo(sx, Y + .5); x.lineTo(sx + sd, Y + up); x.stroke(); x.strokeStyle = "rgba(190,214,250," + (on ? .5 : .2) + ")"; x.lineWidth = 1; x.beginPath(); x.moveTo(X + .5, Y); x.lineTo(X + .5, Y + h); x.stroke();
    if (tall) { x.strokeStyle = "rgba(190,214,250,.6)"; x.beginPath(); x.moveTo(X + w * .5, Y); x.lineTo(X + w * .5, Y - 18); x.stroke(); } x.restore();
  }
  function hut(x, g, on) { var b = g.b, w = b.w, h = b.h; x.fillStyle = on ? "#4a4256" : "#1f2c45"; x.fillRect(b.x, b.y, w, h); x.fillStyle = on ? "#6b5560" : "#2b3a58"; x.beginPath(); x.moveTo(b.x - 1.4, b.y); x.lineTo(b.x + w / 2, b.y - w * .36); x.lineTo(b.x + w + 1.4, b.y); x.fill(); x.fillStyle = on ? "#fff1d6" : rgba(HUT, .95); var q = Math.max(2.4, w * .3); x.fillRect(b.x + w / 2 - q / 2, b.y + h * .28, q, q); }
  function light(g, x, y, h, t) { /* 灯塔，和首页空日报里那座一致 */
    var w = h * .17, b = y + h; g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = "#060c17"; g.beginPath(); g.ellipse(x, b + 3, w * 2.6, w * .8, 0, Math.PI, TAU); g.fill(); g.fillStyle = "#c9d5e8"; g.beginPath(); g.moveTo(x - w * .62, b); g.lineTo(x - w * .38, y + h * .1); g.lineTo(x + w * .38, y + h * .1); g.lineTo(x + w * .62, b); g.fill(); g.fillStyle = "#b95f50"; [[.3, .47], [.66, .82]].forEach(function (z) { var q = function (k) { return w * lerp(.38, .62, (k - .1) / .9); }; g.beginPath(); g.moveTo(x - q(z[0]), y + h * z[0]); g.lineTo(x + q(z[0]), y + h * z[0]); g.lineTo(x + q(z[1]), y + h * z[1]); g.lineTo(x - q(z[1]), y + h * z[1]); g.fill(); }); g.fillStyle = "#0d1728"; g.fillRect(x - w * .5, y + h * .06, w, h * .05); g.fillStyle = "#ffe2ad"; g.fillRect(x - w * .26, y - h * .05, w * .52, h * .11); g.fillStyle = "#b95f50"; g.beginPath(); g.moveTo(x - w * .42, y - h * .05); g.lineTo(x, y - h * .14); g.lineTo(x + w * .42, y - h * .05); g.fill(); g.globalCompositeOperation = "lighter"; glow(g, x, y, h * .42, GOLD, .85 + .15 * Math.sin(t * 1.7));
  }

  /* ====================================================================
     星轨仪：第几圈就是第几名，彗尾是它最近 14 天的真实名次，一颗亮点一天。
     从圈外飞进来的是新上榜的。可以拖时间轴回放。
     ==================================================================== */
  var TONE = { "new": "255,196,107", up: "127,224,186", down: "228,150,160", flat: "150,196,255", gone: "120,136,164" }, NAME = { "new": "新上榜", up: "上升", down: "下降", flat: "持平" }, STEP = .3, TILT = .64;
  W.DEF.orrery = {
    intro: 4600, bloom: .28,
    model: function (m, d) {
      var win = d.win, n = win.length, by = {}, old = {}; (m.star || []).forEach(function (b) { old[b.key] = b.th; }); m.dates = win.map(function (w) { return w.date; }); m.n = n; m.board = d.board; if (m.tau == null || m.sig !== d.sig) m.tau = n - 1; m.sig = d.sig;
      win.forEach(function (w, i) { ((w.boards[d.board] || {}).top || []).forEach(function (r) { var k = d.key(r.repo), b = by[k]; if (!b) { b = by[k] = { key: k, seq: [] }; for (var q = 0; q < n; q++) b.seq.push(null); } b.seq[i] = r.rank; b.last = r; }); });
      m.star = Object.keys(by).map(function (k) { var b = by[k]; b.row = d.rows.find(function (r) { return d.key(r.repo) === k; }) || null; b.id = b.row ? b.row.repo : b.last.repo; b.name = b.id.split("/")[1]; b.k = b.row ? b.row.k : "gone"; b.c = TONE[b.k]; b.cross = b.row ? b.row.cross : 0; b.total = b.last.total; b.seed = hash(k) * 50; b.th = old[k] != null ? old[k] : (b.row ? b.row.rank * 2.4 : hash(k) * 9); return b; }); this.dust(m);
    },
    dust: function (m) { var sum = 0; m.star.forEach(function (b) { if (b.row) sum += b.row.d1; }); m.unit = [1, 2, 5, 10, 20, 50, 100].find(function (u) { return sum / u < 1500; }) || 200; },
    find: function (m, id) { return m.star.find(function (b) { return b.id === id; }); },
    first: function (m) { var o = m.star.find(function (b) { return b.row && b.row.rank === 1; }); return o && o.id; },
    list: function (m) { return m.star.filter(function (b) { return b.row && (!m.ring || (m.ring === "both" ? b.cross : b.k === m.ring)); }).sort(function (a, b) { return a.row.rank - b.row.rank; }); },
    chips: function (m) { return Object.keys(NAME).map(function (k) { return chip(k, m.ring === k, TONE[k], NAME[k], m.star.filter(function (b) { return b.k === k; }).length); }).join("") + chip("both", m.ring === "both", "255,226,150", "双榜", m.star.filter(function (b) { return b.cross; }).length); },
    extra: function (m) { return '<div class="w-t"><button type="button" data-act="wplay">回放 ' + m.n + ' 天</button><input id="w-time" type="range" min="0" max="' + (m.n - 1) + '" step="0.02" value="' + m.tau + '" aria-label="拖动看过去的名次"><span>' + C.md(m.dates[Math.round(m.tau)]) + "</span></div>"; },
    card: function (m, b, st) {
      var r = b.row; if (!r) return '<div class="pk"><p class="meta"><span>已经掉出前十</span></p><h2>' + esc(b.name) + '</h2><p class="pk-n">' + esc(b.last.desc) + '</p></div><div class="pk-a"><a class="btn"' + C.out(b.last.url) + ">看仓库</a></div>";
      return '<div class="pk"><p class="meta"><span class="w-r" style="color:rgb(' + b.c + ')">第 ' + r.rank + " 名，" + r.lab + "</span><span>进前十 " + r.days + " 天</span>" + (r.cross ? '<span class="tg" style="color:#ffe296">双榜，' + (m.board === "gh" ? "Linux.do" : "GitHub") + " 第 " + r.cross + "</span>" : "") + "</p><h2>" + esc(b.name) + '</h2><p class="pk-n">' + esc(r.desc) + '</p><p class="w-s"><b>+' + fmt(r.d1) + "</b>今天 <b>" + C.wan(r.total).replace(" 万", "<small>万</small>") + "</b>总星数</p>" + (r.odd ? '<p class="w-w">' + esc(r.odd) + "</p>" : "") + '</div><div class="pk-a"><a class="btn"' + C.out(r.url) + '>看仓库</a><button type="button" class="act" data-act="wrow" data-id="' + esc(r.repo) + '">细看</button>' + st() + "</div>";
    },
    build: function (s) { s.bg = sheet(s); K.sky(s, s.bg.x, Math.round(s.w * s.h / 3600), s.h * 1.2); if (s.m.play == null) s.m.play = false; },
    geo: function (s) { var F = s.F; return { x: F.x + F.w * .5, y: F.y + F.h * .5, R: Math.min(F.w * (s.mob ? .47 : .5), F.h * .68), c: Math.cos(-.2), s: Math.sin(-.2) }; },
    orbit: function (rank) { return .28 + (rank - 1) / 9 * .72; },
    rad: function (b, tau) { /* 每一天正好落在当天的名次上，中间用平滑曲线连 */
      var i = Math.floor(tau), k = tau - i, n = b.seq.length, f = this, v = function (q) { return f.orbit(b.seq[clamp(q, 0, n - 1)] || 12); }, p0 = v(i - 1), p1 = v(i), p2 = v(i + 1), p3 = v(i + 2), r = .5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (3 * p1 - p0 - 3 * p2 + p3) * k * k * k);
      return [Math.max(.25, r), lerp(b.seq[clamp(i, 0, n - 1)] ? 1 : 0, b.seq[clamp(i + 1, 0, n - 1)] ? 1 : 0, smooth(k))];
    },
    pt: function (z, r, th) { var X = Math.cos(th) * r * z.R, Y = Math.sin(th) * r * z.R * TILT; return [z.x + X * z.c - Y * z.s, z.y + X * z.s + Y * z.c]; },
    hit: function (s, x, y, lim) { var best = null, m = s.m, ok = this.list(m); m.star.forEach(function (b) { if (!b.on || b.on < .5 || b.row && ok.indexOf(b) < 0) return; var d = Math.hypot(b.x - x, b.y - y) - b.r * .6; if (d < lim) { lim = d; best = b; } }); return best && { id: best.id, x: best.x, y: best.y, r: best.r + 8, c: best.c, html: "<b>" + esc(best.name) + "</b>" + (best.row ? "今天 +" + fmt(best.row.d1) + " 星" : "已经掉出前十") }; },
    frame: function (s, g, dt, t) {
      var m = s.m, f = this, z = this.geo(s), I = m.intro, end = m.n - 1, sel = this.find(m, m.sel), i;
      if (I < 1) m.tau = end * smooth((I - .12) / .8); else if (m.play) { m.tau = Math.min(end, m.tau + dt / 420); if (m.tau >= end) m.play = false; } if (I < 1 && still.matches) m.tau = end;
      var inp = $("#w-time"); if (inp && (I < 1 || m.play || m.was !== m.play)) inp.value = m.tau; var day = m.dates[Math.round(m.tau)]; if (day !== s.day || !s.day) { s.day = day; if (inp) inp.nextElementSibling.textContent = C.md(day); } m.was = m.play;
      g.drawImage(s.bg.c, 0, 0, s.w, s.h); g.globalCompositeOperation = "lighter"; glow(g, z.x, z.y, z.R * 1.5, "70,96,170", .4); g.save(); g.translate(z.x, z.y); g.rotate(-.2); g.scale(1, TILT); glow(g, 0, 0, z.R * 1.25, "120,120,200", .3); glow(g, 0, 0, z.R * .8, "255,176,96", .26); g.restore();
      /* 光束：扫到谁谁亮 */
      var want = null; if (s.over && I >= 1) { var dx = s.px - z.x, dy = s.py - z.y, a = dx * z.c + dy * z.s, b = (-dx * z.s + dy * z.c) / TILT; want = Math.atan2(b, a); } if (m.beam == null) m.beam = 0; if (want != null) m.beam += K.turn(want - m.beam) * Math.min(1, dt / 130); else if (!still.matches) m.beam += dt / 2900;
      g.save(); g.translate(z.x, z.y); g.rotate(-.2); g.scale(1, TILT); var cg = g.createConicGradient(m.beam, 0, 0); cg.addColorStop(0, "rgba(255,196,107,0)"); cg.addColorStop(.82, "rgba(255,196,107,0)"); cg.addColorStop(.93, "rgba(255,196,107,.07)"); cg.addColorStop(1, "rgba(255,206,130,.3)"); g.globalAlpha = 1; g.fillStyle = cg; g.beginPath(); g.arc(0, 0, z.R * 1.05, 0, TAU); g.fill(); var bg = g.createLinearGradient(0, 0, Math.cos(m.beam) * z.R, Math.sin(m.beam) * z.R); bg.addColorStop(0, "rgba(255,240,210,1)"); bg.addColorStop(1, "rgba(255,214,150,.4)"); g.globalAlpha = .9; g.strokeStyle = bg; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(m.beam) * z.R * 1.05, Math.sin(m.beam) * z.R * 1.05); g.stroke(); g.restore();
      /* 轨道 */
      for (i = 1; i <= 10; i++) { var r = f.orbit(i) * z.R, o = smooth(I * 9 - i * .5), hl = sel && sel.row && sel.row.rank === i && I >= 1; g.globalAlpha = o; g.lineWidth = hl ? 1.6 : 1; g.strokeStyle = hl ? "rgba(255,214,150,.6)" : "rgba(160,190,245," + (i % 5 && i > 1 ? .17 : .3) + ")"; g.beginPath(); g.ellipse(z.x, z.y, r, r * TILT, -.2, 0, TAU); g.stroke(); }
      m.star.forEach(function (b) { var q = f.rad(b, m.tau), sp = b.row ? .05 + .11 * (11 - b.row.rank) / 10 : .05; if (!still.matches) b.th += dt / 1000 * sp * (s.hot && s.hot.id === b.id ? .15 : 1); var p = f.pt(z, q[0], b.th); b.x = p[0]; b.y = p[1]; b.on = q[1]; b.front = Math.sin(b.th) > 0; b.r = (3.6 + Math.sqrt(b.total) / 34) * z.R / 300; b.off = m.ring && (!b.row || (m.ring === "both" ? !b.cross : b.k !== m.ring)); });
      /* 星尘环：一粒是今天新增的 unit 颗星，涨得越猛环越密 */
      g.globalCompositeOperation = "lighter"; m.star.forEach(function (b) { if (!b.row || b.on < .05) return; var n = Math.round(b.row.d1 / m.unit), q = f.rad(b, m.tau)[0], me = b === sel, a = b.on * (b.off ? .15 : 1); g.fillStyle = "rgb(" + b.c + ")"; for (var i = 0; i < n; i++) { var u = rnd(i, b.seed), w = rnd(i, b.seed + 3) + rnd(i, b.seed + 5) - 1, th = b.th * .8 + u * TAU, r = (q + w * .034) * z.R, X = Math.cos(th) * r, Y = Math.sin(th) * r * TILT, x = z.x + X * z.c - Y * z.s, y = z.y + X * z.s + Y * z.c, bk = ((m.beam - th) % TAU + TAU) % TAU, fl = Math.exp(-bk * 2.6), d = 1 + rnd(i, b.seed + 7) * .9 + fl * .7; g.globalAlpha = a * Math.min(1, .3 + .4 * rnd(i, b.seed + 9) + (me ? .2 : 0) + fl * .7); g.fillRect(x - d / 2, y - d / 2, d, d); if (i % 9 === 0) glow(g, x, y, 6 + 6 * fl, b.c, a * (.3 + .6 * fl)); } });
      m.star.forEach(function (b) { f.tail(s, g, z, b, m, sel); }); var sorted = m.star.slice().sort(function (a, b) { return a.y - b.y; }); sorted.forEach(function (b) { if (!b.front) f.body(g, z, b, m, t, b === sel); }); this.sun(g, z, day, t); sorted.forEach(function (b) { if (b.front) f.body(g, z, b, m, t, b === sel); });
      /* 名次刻度和名字 */
      s.post = function () { g.font = "600 12.5px " + NUM; g.textAlign = "center"; g.textBaseline = "middle"; var used = []; for (i = 1; i <= 10; i++) { var p = f.pt(z, f.orbit(i), 1.32); if (s.mob && i % 3 !== 1) continue; g.globalAlpha = smooth(I * 9 - i * .5); g.lineWidth = 4; g.strokeStyle = "rgba(9,17,31,.85)"; g.strokeText(i, p[0], p[1] + .5); g.fillStyle = "#a9bcdb"; g.fillText(i, p[0], p[1] + .5); }
      m.star.forEach(function (b) { if (b.on > .4) used.push([b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r, b]); }); used.push([z.x - z.R * .12, z.y - z.R * .12, z.x + z.R * .12, z.y + z.R * .12]);
      m.star.slice().sort(function (a, b) { return (b === sel) - (a === sel) || (a.row ? a.row.rank : 20) - (b.row ? b.row.rank : 20); }).forEach(function (b) {
        if (b.on < .35 || b.off || !b.row && I >= 1 && !m.play && m.tau > end - .5) return; var me = b === sel, fo = "600 " + (me ? 17 : 14.5) + "px " + NUM; g.font = fo; var w = g.measureText(b.name).width, G = b.r + (me ? b.cross ? 28 : 22 : 11), L = [[b.x + G, b.y], [b.x - G - w, b.y], [b.x - w / 2, b.y + G + 5], [b.x - w / 2, b.y - G - 5]], c = L.find(function (q) { var u = [q[0] - 6, q[1] - 10, q[0] + w + 6, q[1] + 10]; if (u[0] < 4 || u[2] > s.F.x + s.F.w + (s.mob ? 4 : 30) || used.some(function (v) { return v[4] !== b && u[0] < v[2] && u[2] > v[0] && u[1] < v[3] && u[3] > v[1]; })) return false; used.push(u); return true; }) || me && L[0]; if (c) plate(g, b.name, c[0], c[1], fo, me ? "#ffe2ad" : "rgb(" + b.c + ")", b.on * (me ? 1 : .92));
      }); g.globalAlpha = 1; if (sel && sel.on > .5 && I >= 1) K.reticle(g, sel.x, sel.y, sel.r + (sel.cross ? 15 : 9), t); };
    },
    tail: function (s, g, z, b, m, sel) {
      var me = b === sel, top = Math.min(m.tau, m.n - 1), a0 = (b.off ? .12 : me ? 1 : sel && m.user ? .5 : .8) * (b.row ? 1 : smooth((m.n - 1 - m.tau) / .8)), last = null, u, p, q; if (a0 < .01) return; g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgb(" + b.c + ")";
      for (u = 0; u <= top; u += .125) { q = this.rad(b, m.tau - u); p = this.pt(z, q[0], b.th - u * STEP); if (last) { var o = a0 * Math.pow(1 - u / m.n, 1.35) * Math.min(q[1], last[2]) * (b.row ? 1 : .5); if (o > .01) { g.globalAlpha = o * .16; g.lineWidth = lerp(Math.min(15, b.r * 1.5), 2, u / m.n); g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p[0], p[1]); g.stroke(); g.globalAlpha = o * .9; g.lineWidth = lerp(me ? 3.4 : 2.3, .7, u / m.n); g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p[0], p[1]); g.stroke(); } } last = [p[0], p[1], q[1]]; }
      for (var d = Math.floor(top); d >= 0; d--) { u = m.tau - d; if (b.seq[d] == null || u < .3) continue; p = this.pt(z, this.orbit(b.seq[d]), b.th - u * STEP); glow(g, p[0], p[1], me ? 9 : 6, b.c, a0 * (1 - u / m.n) * (b.row ? .95 : .4)); g.globalAlpha = a0 * (1 - u / m.n) * (b.row ? 1 : .4); g.fillStyle = "#fff"; g.beginPath(); g.arc(p[0], p[1], me ? 1.9 : 1.2, 0, TAU); g.fill(); }
    },
    body: function (g, z, b, m, t, me) {
      if (!b.row) b.on *= smooth((m.n - 1 - m.tau) / .8); if (b.on < .02) return; var back = ((m.beam - b.th) % TAU + TAU) % TAU, f = Math.exp(-back * 2.2), a = b.on * (b.off ? .2 : b.row ? 1 : .55), r = b.r, dx = z.x - b.x, dy = z.y - b.y, L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; g.globalCompositeOperation = "lighter"; glow(g, b.x, b.y, r * (3.4 + 2.2 * f) + (me ? 12 : 5), b.c, a * (.55 + .45 * f)); g.globalCompositeOperation = "source-over"; g.globalAlpha = a;
      if (b.cross) { g.save(); g.translate(b.x, b.y); g.rotate(-.42); g.lineWidth = Math.max(1.6, r * .16); g.strokeStyle = "rgba(255,226,150,.95)"; [1.85, 2.3].forEach(function (k, n) { g.globalAlpha = a * (n ? .5 : .95); g.beginPath(); g.ellipse(0, 0, r * k + 2, (r * k + 2) * .36, 0, Math.PI, TAU); g.stroke(); }); g.restore(); g.globalAlpha = a; }
      var q = g.createRadialGradient(b.x + dx * r * .5, b.y + dy * r * .5, 0, b.x, b.y, r); q.addColorStop(0, "#fffaf0"); q.addColorStop(.28, "rgb(" + b.c + ")"); q.addColorStop(.72, rgba(b.c, .62)); q.addColorStop(1, "rgba(16,28,52,1)"); g.fillStyle = "#101c34"; g.beginPath(); g.arc(b.x, b.y, r, 0, TAU); g.fill(); g.fillStyle = q; g.fill(); g.lineWidth = 1; g.strokeStyle = rgba(b.c, .75); g.stroke();
      if (b.cross) { g.save(); g.translate(b.x, b.y); g.rotate(-.42); g.lineWidth = Math.max(1.6, r * .16); g.strokeStyle = "rgba(255,226,150,1)"; [1.85, 2.3].forEach(function (k, n) { g.globalAlpha = a * (n ? .55 : 1); g.beginPath(); g.ellipse(0, 0, r * k + 2, (r * k + 2) * .36, 0, 0, Math.PI); g.stroke(); }); g.restore(); }
    },
    sun: function (g, z, day, t) { var r = z.R * .118, p = .5 + .5 * Math.sin(t / 1.5), q; g.globalCompositeOperation = "lighter"; glow(g, z.x, z.y, r * (2.9 + p * .3), GOLD, .75); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; q = g.createRadialGradient(z.x, z.y, 0, z.x, z.y, r); q.addColorStop(0, "#1a2e50"); q.addColorStop(1, "#0a1424"); g.fillStyle = q; g.beginPath(); g.arc(z.x, z.y, r, 0, TAU); g.fill(); g.lineWidth = 1.8; g.strokeStyle = "rgba(255,216,150,.95)"; g.stroke(); var d = day.split("-"); g.fillStyle = "#ffe7bd"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "600 " + (r * .62).toFixed(1) + "px " + NUM; g.fillText(+d[1] + "." + d[2], z.x, z.y + 1); }
  };
  document.addEventListener("input", function (ev) { if (ev.target.id !== "w-time") return; var s = W.state(); if (!s || s.name !== "orrery") return; s.m.intro = 1; s.m.play = false; s.m.was = false; s.m.tau = +ev.target.value; W.wake(); });
  W.acts.wplay = function () { var s = W.state(); s.m.intro = 1; if (still.matches) return; s.m.tau = 0; s.m.play = true; W.wake(); };
  W.acts.wrow = function (id) { var n = C.$$(".tr>li").find(function (q) { return q.dataset.card === id; }); if (!n) return; var d = $("details", n); if (d) d.open = true; n.scrollIntoView({ block: "center", behavior: still.matches ? "auto" : "smooth" }); n.classList.remove("flash"); void n.offsetWidth; n.classList.add("flash"); $("a.t", n).focus({ preventScroll: true }); };
})();
