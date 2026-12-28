/* 数据层：直接读取线上四个页面里内嵌的数据，不改动原站 */
(function () {
  "use strict";
  var BASE = "https://radar.blueberrylane.cv/";
  var PAGES = { radar: "", daily: "daily/", trends: "trends/", brief: "radar-daily/" };

  /* ---------- 安全的 JS 字面量解析器（不使用 eval） ---------- */
  function parseLiteral(s, i) {
    function ws() {
      for (;;) {
        while (i < s.length && /\s/.test(s[i])) i++;
        if (s[i] === "/" && s[i + 1] === "*") { i = s.indexOf("*/", i) + 2; continue; }
        if (s[i] === "/" && s[i + 1] === "/") { i = s.indexOf("\n", i) + 1; continue; }
        return;
      }
    }
    function str() {
      var q = s[i++], out = "", from = i;
      while (s[i] !== q) {
        if (i >= s.length) throw new Error("字符串未结束");
        if (s[i] === "\\") {
          out += s.slice(from, i);
          var c = s[i + 1];
          if (c === "u") { out += String.fromCharCode(parseInt(s.substr(i + 2, 4), 16)); i += 6; }
          else if (c === "x") { out += String.fromCharCode(parseInt(s.substr(i + 2, 2), 16)); i += 4; }
          else { out += { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", "\n": "" }[c] !== undefined ? { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", "\n": "" }[c] : c; i += 2; }
          from = i;
        } else i++;
      }
      out += s.slice(from, i); i++;
      return out;
    }
    function list(end) {
      var a = []; i++; ws();
      while (s[i] !== end) {
        a.push(val()); ws();
        if (s[i] === ",") { i++; ws(); } else if (s[i] !== end) throw new Error("列表格式不对，位置 " + i);
      }
      i++; return a;
    }
    function ident() { var m = /^[A-Za-z_$][\w$]*/.exec(s.substr(i, 80)); if (!m) throw new Error("无法识别，位置 " + i); i += m[0].length; return m[0]; }
    function val() {
      ws();
      var c = s[i];
      if (c === '"' || c === "'") return str();
      if (c === "[") return list("]");
      if (c === "{") {
        var o = {}; i++; ws();
        while (s[i] !== "}") {
          var k = s[i] === '"' || s[i] === "'" ? str() : ident();
          ws(); if (s[i] !== ":") throw new Error("缺少冒号，位置 " + i); i++;
          Object.defineProperty(o, k, { value: val(), enumerable: true, writable: true, configurable: true });
          ws();
          if (s[i] === ",") { i++; ws(); } else if (s[i] !== "}") throw new Error("对象格式不对，位置 " + i);
        }
        i++; return o;
      }
      var n = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(s.substr(i, 40));
      if (n) { i += n[0].length; return +n[0]; }
      var id = ident();
      if (id === "true") return true;
      if (id === "false") return false;
      if (id === "null" || id === "undefined") return null;
      ws();
      if (s[i] === "(") { /* R(时间, 昵称, 账号, 内容, 日期, 链接) */
        var a = list(")");
        return { t: a[0] || "", n: a[1] || "", h: a[2] || "", x: a[3] || "", d: a[4] || "", u: a[5] || "" };
      }
      throw new Error("未知标识 " + id);
    }
    return val();
  }
  function pick(html, marker) {
    var i = html.indexOf(marker);
    if (i < 0) throw new Error("页面结构变了，找不到 " + marker);
    return parseLiteral(html, html.indexOf("=", i) + 1);
  }

  /* ---------- 文本清洗 ---------- */
  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/[（(]([^（）()]*?)[，,、；;]?\s*(?:均|皆)?未核实\s*[）)]/g, function (_, k) { return k.trim() ? "（" + k.trim() + "）" : ""; })
      .replace(/(^|[，,；;。、])\s*(?:均|皆)?未核实(?=[，,；;。、]|$)/g, "")
      .replace(/^[，,；;。、\s]+/, "").replace(/([，；。])[，；。]+/g, "$1").trim();
  }
  function cleanTitle(s) {
    var t = clean(s).replace(/^(?:#\S+\s+)+/, "").replace(/\s+/g, " ");
    if (t.length > 92) {
      var cut = t.slice(0, 92), p = Math.max(cut.lastIndexOf("。"), cut.lastIndexOf("！"), cut.lastIndexOf("？"));
      t = p > 24 ? cut.slice(0, p + 1) : cut + "…";
    }
    return t || String(s || "");
  }
  function norm(s) { return s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""); }
  function redundant(note, title) { /* 备注只是把标题重说一遍就不显示 */
    var a = norm(note), b = norm(title);
    if (!a || b.indexOf(a) >= 0) return true;
    var hit = 0, n = a.length - 1;
    if (n < 1) return true;
    for (var i = 0; i < n; i++) if (b.indexOf(a.substr(i, 2)) >= 0) hit++;
    return hit / n > 0.74;
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u || "") ? u : ""; }

  /* ---------- 重新归类：按“这条对我有什么用” ---------- */
  var SHELVES = {
    deal:  { name: "羊毛福利", short: "羊毛", tip: "免费额度、赠送、重置、折扣" },
    risk:  { name: "避坑提醒", short: "避坑", tip: "封号、清退、跑路、漏洞" },
    news:  { name: "模型动态", short: "动态", tip: "新模型、产品和行业消息" },
    tool:  { name: "工具教程", short: "工具", tip: "开源项目、脚本、经验" },
    host:  { name: "服务器",   short: "机器", tip: "VPS 上新、测评、线路" },
    trade: { name: "二手交易", short: "交易", tip: "出、收、拼车、求码", quiet: true },
    chat:  { name: "闲聊提问", short: "闲聊", tip: "求助、吐槽、一句话帖", quiet: true }
  };
  var LOUD = ["deal", "risk", "news", "tool", "host"];
  var RE = {
    trade: /^[\s【\[（(]*(?:出|收|求收|代出|急出|低价出|自用出|诚收|高价收|出租|招租|转让|车找人|人找车|求码|求购|拼车|合租)(?!现|海|来|了|错|到|费|问|于|门|去|入|国|口|炉|手|事|片|图|结|紧|录|藏|集|购|起)|(?:总价|溢价|原价|平价|骨折|亏本|半价|元|刀|\d)\s*(?:出|收)(?!现|来|了|错|到|费|问|口|入)|车找人|人找车|空\s?\d\s?位|求.{0,12}(?:邀请码|兑换码)|求车|上车|交易帖/i,
    risk: /封号|被封|封禁|封了|秒封|清退|吊销|跑路|诈骗|骗子|被骗|漏洞|泄露|泄漏|入侵|后门|投毒|木马|风控|掉认证|认证失效|掉订阅|被识别|被盗|避雷|避坑|踩坑|别信|别乱|慎用|慎入|当心|小心|警惕|预警|停止服务|删改文件|误删|被砍|被杀|被取消|被关停|被踢|降智/,
    ask: /[？?]\s*$|[？?]|吗\b|吗$|求助|请教|求问|求推荐|求教|求一|求个|想问|问一下|问下|不懂就问|有没有|有无|有啥|怎么办|咋办|咋|怎么样|为啥|为什么|如何|哪个|哪家|哪里|是不是|能不能|该不该|值不值|【问】|^问|大家觉得/,
    deal: /免费|白嫖|羊毛|薅|赠送|送\s?\d|送出|限免|0\s?元|0\s?刀|零元|优惠|折扣|promo|\d\s?折|返现|立减|领取|福利|抽奖|重置|额度翻|双倍|两倍|试用|兑换|额度.{0,6}(?:到账|增加|上调)|黑五|促销/,
    tool: /开源|github|插件|脚本|油猴|工具|教程|指南|实测|部署|自荐|客户端|扩展|\bmcp\b|\bskills?\b|\bcli\b|workflow|工作流|提示词|prompt|docker|自建|经验|心得|分享|攻略|方法|配置|制作|做了(?:一)?个|写了(?:一)?个|搓/i,
    host: /vps|服务器|\bnq\b|\btq\b|\byabs\b|家宽|机房|线路|\bisp\b|cn2|gia|9929|cmin2|直连|回程|丢包|补货|独服|杜甫|小鸡|容器|vmiss|bwg|搬瓦工|netcup|racknerd|dmit|oracle|甲骨文|ipv6|\d+c\d+g|鸡\b|域名|cdn|节点|nat\b|狗妈|留档/i,
    news: /发布|上线|推出|宣布|开放|灰测|灰度|更新|降价|涨价|调价|下线|快讯|慢讯|曝|融资|收购|称将|即将|下周|跑分|榜|模型|gpt|claude|gemini|codex|grok|deepseek|qwen|千问|豆包|openai|anthropic|谷歌|google/i,
    newsHost: /ithome|tmtpost|cctv|wallstreetcn|news\.google|aimodeldb|solidot|zaihuapd|36kr/
  };
  var BY_CAT = { "福利/额度": "deal", "账号风控": "risk", "GPT/Claude/模型动态": "news", "Gemini/Ultra/反重力": "news", "AI额度/工具": "tool", "开源/工具": "tool", "VPS/云服务器": "host" };
  function classify(title, note, cat, url, picked) {
    var both = title + " " + (note || ""), r = "";
    if (RE.trade.test(title)) r = "trade";
    else if (RE.risk.test(both)) r = "risk";
    else if (RE.ask.test(title)) r = "chat";
    else if (cat === "VPS/云服务器" && RE.host.test(title)) r = "host";
    else if (RE.deal.test(title)) r = "deal";
    else if (RE.newsHost.test(url || "")) r = "news";
    else if (RE.tool.test(title)) r = "tool";
    else if (RE.host.test(title)) r = "host";
    else if (title.length < 14) r = "chat";
    else if (RE.news.test(title)) r = "news";
    else if (RE.deal.test(both)) r = "deal";
    else r = "chat";
    if (picked && SHELVES[r].quiet) { /* 人工精选的不进静音区 */
      r = RE.deal.test(both) ? "deal" : BY_CAT[cat] || (RE.host.test(both) ? "host" : RE.tool.test(both) ? "tool" : "news");
    }
    return r;
  }
  var BRANDS = [
    ["claude", "Claude", /claude|anthropic|opus|sonnet|haiku|克劳德/i],
    ["gpt", "GPT / Codex", /gpt|codex|openai|tibo|奥特曼|奥尔特曼/i],
    ["gemini", "Gemini / 反重力", /gemini|gemni|antigravity|反重力|\bagy\b|哈基米|ultra|谷歌|google/i],
    ["muse", "Muse", /muse/i],
    ["grok", "Grok", /grok|马斯克/i],
    ["cn", "国产模型", /deepseek|\bdsh\b|qwen|千问|豆包|seedance|kimi|\bglm\b|minimax|字节|混元/i]
  ];
  function brands(t) { return BRANDS.filter(function (b) { return b[2].test(t); }).map(function (b) { return b[0]; }); }
  function sourceName(u) {
    var h = ""; try { h = new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
    if (h === "t.me") { var m = /t\.me\/(?:s\/)?([^/]+)/.exec(u); return { nodeseekc: "NodeSeek", zaihuapd: "在花频道", tossichannel: "Tossi 频道" }[m && m[1]] || "Telegram"; }
    return { "linux.do": "Linux.do", "nodeseek.com": "NodeSeek", "nodeloc.com": "NodeLoc", "post.smzdm.com": "什么值得买", "ithome.com": "IT之家", "meta.appinn.net": "小众软件", "tmtpost.com": "钛媒体", "news.cctv.com": "央视新闻", "x.com": "X" }[h] || h;
  }

  /* ---------- 各页面转成统一结构 ---------- */
  var ADAPT = {
    radar: function (html) {
      var d = pick(html, "var DATA");
      var items = d.items.map(function (r, i) {
        var title = cleanTitle(r.title), note = clean(r.note).replace(/^(?:帖称|帖问|资讯称)\s*/, "");
        var p = String(r.round).split(" "), url = safeUrl(r.url);
        return {
          id: url || "r" + i, title: title, note: redundant(note, title) ? "" : note, url: url,
          day: p[0], time: p[1] || "00:00", pick: !!r.spotlight, why: clean(r.spotlight_reason),
          shelf: classify(title, note, r.category, url, r.spotlight), cat: r.category,
          ok: r.unverified === false, brands: brands(r.title + " " + r.note), src: sourceName(url)
        };
      });
      return { items: items, updated: d.updated_round, rounds: d.rounds };
    },
    daily: function (html) {
      var c = pick(html, "var CHANNELS"), out = {};
      ["x", "side"].forEach(function (k) {
        out[k] = c[k].issues.map(function (it) {
          var head = it.head || {}, ht = clean(head.t || it.list), hs = clean(head.s).replace(/[；;，,。]?\s*条目未核实[，,]\s*以原帖为准。?/, "");
          if (hs.indexOf(ht) >= 0) hs = hs.slice(hs.indexOf(ht) + ht.length).replace(/^[；;，,。\s]+/, "");
          hs = hs.replace(/^.{0,40}?@\w+\s*(?:帖称|称)?\s*/, "").replace(/^[：:；;，,。\s]+/, "");
          hs = hs.split("；").filter(function (c) { return !redundant(c, ht); }).join("；");
          return {
            no: it.no, date: it.date, read: it.read || "", stats: it.stats || [],
            head: { t: ht, s: redundant(hs, ht) ? "" : hs, url: safeUrl(head.url) },
            points: (it.points || []).map(function (p) { return { t: clean(p.t), d: clean(p.d), by: p.by || "", url: safeUrl(p.url) }; }),
            groups: (it.sections || []).map(function (s) {
              return { name: s.name || "", handle: s.handle || "", rows: (s.rows || []).map(function (r) {
                var x = clean(r.x), sh = classify(x, "", "", "", false);
                return { t: r.t, d: r.d, n: r.n, h: r.h, x: x, url: safeUrl(r.u), shelf: SHELVES[sh].quiet ? "news" : sh };
              }) };
            })
          };
        });
      });
      return out;
    },
    trends: function (html) {
      var d = pick(html, "var DATA");
      function row(r) {
        var z = String(r.use_zh || ""), nt = /（(?:此前核对|核对) README(?: 后写)?[；;]([^（）]*)）/.exec(z), lic = /(MIT|Apache[- ]?2\.0|[AL]?GPL-?[\d.]+|BSD[-\w]*|MPL-?[\d.]+)/i.exec(z);
        return { rank: r.rank, repo: r.repo, url: safeUrl(r.github_url), d1: r.stars_24h, d7: r.stars_7d, d30: r.stars_30d, total: r.stars_total, warn: nt ? nt[1].replace(/^\s*(?:MIT|Apache[- ]?2\.0|[AL]?GPL-?[\d.]+(?:-or-later)?|BSD[-\w]*|MPL-?[\d.]+)(?:[，,\s]+|$)/i, "").trim() : "",
          lic: lic ? lic[1] : "", desc: z.replace(/（(?:变化|此前核对|核对)[\s\S]*$/, "").trim() };
      }
      var stay = {};
      d.snapshots.forEach(function (s) {
        Object.keys(s.sources).forEach(function (k) {
          var b = /linux/i.test(k) ? "ld" : "gh";
          (s.sources[k].top10 || []).forEach(function (r) { var o = stay[b + r.repo] = stay[b + r.repo] || { repo: r.repo, board: b, days: 0 }; o.days++; });
        });
      });
      return {
        days: d.snapshots.map(function (s) {
          var b = {}, fit = {}, old = {}, ren = {};
          JSON.stringify(s).replace(/([\w.-]+) \d+ 次（原 [\w.-]+\/([\w.-]+)，[\d-]+ ?改名/g, function (_, now, was) { ren[now] = was; return _; });
          String(s.digest || "").split("\n").forEach(function (l) { /* 从每日小结里取“适合谁” */
            var m = /^·\s*([\w.-]+\/[\w.-]+)[^：]*：([\s\S]*)$/.exec(l), f = m && /适合[^，。；]*/.exec(m[2]);
            if (f) fit[m[1]] = f[0];
          });
          Object.keys(s.sources).forEach(function (k) { b[/linux/i.test(k) ? "ld" : "gh"] = { top: (s.sources[k].top10 || []).map(row), sum: s.sources[k].summary || {} }; });
          Object.keys(s.sources).forEach(function (k) { /* 来源列表的生成日期，用来发现过期快照 */
            var m = (String(s.sources[k].data_updated_at || "").match(/北京时间 ?20\d\d[\/-]\d\d[\/-]\d\d/g) || []).map(function (x) { return x.slice(-10).replace(/\//g, "-"); }).sort().pop();
            if (m && m < s.date) old[/linux/i.test(k) ? "ld" : "gh"] = m;
          });
          return { date: s.date, fit: fit, boards: b, old: old, ren: ren };
        }),
        stay: Object.keys(stay).map(function (k) { return stay[k]; })
      };
    },
    brief: function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var t = function (n) { return n ? n.textContent.trim() : ""; };
      var topics = [].map.call(doc.querySelectorAll("#summary .topic"), function (a) { return { h: t(a.querySelector("h3")), p: t(a.querySelector("p")) }; });
      if (!topics.length) throw new Error("页面结构变了，找不到当日总结");
      var ops = function (x) { return /满轮|轮次|\d+\s*轮/.test(x.h) ? 1 : 0; }; /* 运行统计放到最后 */
      topics.sort(function (a, b) { return ops(a) - ops(b); });
      return { title: t(doc.querySelector("h1")), topics: topics };
    }
  };

  /* ---------- 本地缓存：先出上次的内容，再刷新 ---------- */
  var VER = 5;
  function db() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open("radar-reader", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("kv"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function cache(key, value) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var st = d.transaction("kv", value ? "readwrite" : "readonly").objectStore("kv");
        var q = value ? st.put({ v: VER, at: Date.now(), data: value }, key) : st.get(key);
        q.onsuccess = function () { ok(q.result && q.result.v === VER ? q.result : null); }; q.onerror = function () { no(q.error); };
      });
    }).catch(function () { return null; });
  }
  function load(key, onData, onError) {
    var fresh = false;
    cache(key).then(function (c) { if (c && !fresh) onData(c.data, { cached: true, at: c.at }); });
    return fetch(BASE + PAGES[key], { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("服务器返回 " + r.status);
      return r.text();
    }).then(function (html) {
      var d = ADAPT[key](html); fresh = true; cache(key, d); onData(d, { cached: false, at: Date.now() });
    }).catch(function (e) { onError(e); });
  }

  window.Radar = { load: load, adapt: ADAPT, SHELVES: SHELVES, LOUD: LOUD, BRANDS: BRANDS, BASE: BASE, parseLiteral: parseLiteral };
})();
