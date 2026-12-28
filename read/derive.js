/* 从标题里抽取仪表要用的信息：同事件合并、免费额度、副业案例、项目标签。
   只抽原文写了的，没写就留空，不猜。全部是纯函数，不碰页面。 */
(function (root) {
  "use strict";
  function norm(s) { return String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""); }

  /* ---------- 同一件事叠成一摞 ---------- */
  var EVENT = [["重置", /重置/, 1], ["学生优惠", /学生|教育订阅/], ["封号", /封号|被封|秒封|封了|解封/], ["降智", /降智/], ["风控", /风控|防封/], ["额度", /额度/], ["跑分和发布", /跑分|基准|灰测|发布/]];
  var BRAND = [["Claude", /claude|opus|anthropic/i], ["Codex 和 GPT", /gpt|codex|openai|tibo/i], ["谷歌", /gemini|谷歌|google|反重力|antigravity/i], ["Grok", /grok/i], ["Muse", /muse/i], ["DeepSeek", /deepseek|\bdsh?\b/i]];
  function grams(s) { var n = norm(s), o = {}, c = 0; for (var i = 0; i < n.length - 1; i++) { var g = n.substr(i, 2); if (!o[g]) { o[g] = 1; c++; } } return { o: o, c: c }; }
  function alike(a, b) { if (a.c < 5 || b.c < 5) return 0; var h = 0; for (var g in a.o) if (b.o[g]) h++; return 2 * h / (a.c + b.c); }
  function stack(rows, known) { /* known：精编里已经认定是同一件事的，网址 → 标题 */
    var out = [], by = {}, reset = "";
    if (known) Object.keys(known).forEach(function (u) { if (/重置/.test(known[u])) reset = known[u]; }); /* 精编写过重置，就都归到那件事里 */
    rows.forEach(function (r) {
      var key = "", name = "", k = known && known[r.url], g;
      if (k) { key = "k" + k; name = k; }
      else {
        var e = EVENT.find(function (x) { return x[1].test(r.title); }), b = BRAND.find(function (x) { return x[1].test(r.title); });
        if (e && e[2] && reset) { key = "k" + reset; name = reset; } else if (e && (b || e[2])) { key = e[0] + (e[2] ? "" : b[0]); name = e[2] ? "额度重置" : b[0] + "：" + e[0]; }
      }
      if (key && by[key]) { by[key].rows.push(r); return; }
      if (!key) { g = grams(r.title); var s = out.find(function (o) { return o.g && alike(o.g, g) > .56; }); if (s) { s.rows.push(r); return; } }
      var o = { name: name, rows: [r], g: g }; out.push(o); if (key) by[key] = o;
    });
    var big = function (o) { return o.rows.length >= 5 ? o.rows.length : 0; };
    return out.map(function (o, i) { return [o, i]; }).sort(function (a, b) { return big(b[0]) - big(a[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
  }

  /* ---------- 免费额度 ---------- */
  var NUM = "(\\d[\\d,.]*)\\s*(亿|万|千|[KMBkmb])?";
  var UNIT = [["Token", "tokens?"], ["Neurons", "neurons"], ["积分", "积分"], ["条视频", "条(?=[，,、。；;\\s]|$)"], ["次", "次"], ["个月会员", "个月(?=\\s*(?:pro|max|plus|会员))"]];
  function due(s, date) {
    var y = date.slice(0, 4), m = /(?:至|截止|到)\s*(?:(20\d\d)[-\/.年])?(\d{1,2})[-\/.月](\d{1,2})日?(?:\s*(\d{1,2}):(\d\d))?/.exec(s); if (!m || +m[2] > 12 || +m[3] > 31) return "";
    if (!m[1] && +m[2] < 3 && date.slice(5, 7) === "12") y = String(+y + 1);
    var p = function (n) { return ("0" + n).slice(-2); }; return (m[1] || y) + "-" + p(m[2]) + "-" + p(m[3]) + "T" + (m[4] ? p(m[4]) + ":" + m[5] : "23:59") + ":00+08:00";
  }
  function offer(s, date) {
    if (!/免费|送|赠|领|额度|白嫖|试用/.test(s) || /重置|日报|汇总/.test(s)) return null;
    var big = "", unit = "", at = -1, m;
    for (var i = 0; i < UNIT.length && !unit; i++) { m = new RegExp(NUM + "\\s*(?:免费\\s*)?" + UNIT[i][1], "i").exec(s); if (m) { big = m[1] + (m[2] ? (/[a-z]/i.test(m[2]) ? m[2].toUpperCase() : " " + m[2]) : ""); unit = UNIT[i][0]; at = m.index; } }
    if (!unit) { m = /\$\s?\d[\d,.]*\+?/.exec(s); if (m && /算力|额度|赠金|credit/i.test(s)) { big = m[0]; unit = "算力"; at = m.index; } }
    if (!unit || unit === "Token" && !/[万亿KMB]/.test(big) && parseFloat(big.replace(/,/g, "")) < 10000) return null;
    if (/^\d{5,}$/.test(big)) big = Number(big).toLocaleString("en-US");
    var per = /(每天|每日|每周|每月|月约)[^，。、]{0,6}$/.exec(s.slice(0, at)); per = per ? { "每日": "每天", "月约": "每月" }[per[1]] || per[1] : "";
    var name = (s.match(/[A-Za-z][\w.\-]*(?:[ \/][A-Za-z\u667a\u8c31][\w.\-\u667a\u8c31]*)*/g) || []).find(function (x) { return !/^(ai|token|pro|mit|agent|称)$/i.test(x); }); if (!name) return null;
    name = name.replace(/\s+(?:Neurons|Tokens?)$/i, ""); if (/亚马逊/.test(s) && /^kiro/i.test(name)) name = "亚马逊 Kiro";
    return { big: big, unit: unit, per: per, name: name, card: /(?:不|免|无需|无须)\s?绑卡|免信用卡/.test(s) ? "no" : /(?:需|要|须)\s?绑卡/.test(s) ? "yes" : "", due: due(s, date), text: s };
  }
  /* ---------- 副业案例 ---------- */
  var RATE = { "美元": 7, "美金": 7, "刀": 7, "$": 7, "日元": .045, "兰特": .4, "欧元": 8, "元": 1, "人民币": 1, "块": 1, "w": 1 };
  var MUL = { "数亿": 3e8, "亿": 1e8, "千万": 1e7, "万": 1e4, "w": 1e4, "千": 1e3 };
  /* 只看金额左边那半句话里离得最近的词，判断是按月、按年、单笔还是累计 */
  var SAY = [["月", /月均|月入|单月最高|单月|首月|每月|月营收|月纯利|月收入|月(?=约|$)/g], ["年", /年营收|年化|年收入|今年预计销售额|20\d\d年收入/g], ["单", /单条报价|单空间|全屋|首单|次月|客单|一次任务|单品/g], ["计", /累计|营业额|GMV|首周流水|流水|预售|订单近|订单|总收入|收入过|收入|变现|营收|销售额|算力换|赚/g]];
  var COST = /VPS|成本|账单|买断|订阅配置|估|收购|花|售价|定价|不到|最高送|价值/;
  var RANK = { "月": 4, "年": 3, "计": 2, "单": 1 };
  function income(s) {
    var re = /(\$)?(\d[\d,.]*)(?:\s?[-–~至]\s?(\d[\d,.]*))?\s?(万|亿|w|千)?(?:多|余|\+)*(万)?\s?(美元|美金|日元|兰特|欧元|人民币|元|刀|块)?(\+)?/gi, m, best = null;
    while ((m = re.exec(s))) {
      if (!m[1] && !m[6] && !/w/i.test(m[4] || "")) continue;
      var left = s.slice(Math.max(0, m.index - 16), m.index).split(/[，。；、：\/]/).pop(), after = s.slice(m.index + m[0].length, m.index + m[0].length + 4), hit = null;
      if (COST.test(left) || /从每?月/.test(left) || /^(?:算力|收购|成本|\/月)/.test(after)) continue;
      SAY.forEach(function (x) { var q; x[1].lastIndex = 0; while ((q = x[1].exec(left))) if (!hit || q.index + q[0].length > hit.end || q.index + q[0].length === hit.end && q[0].length > hit.say.length) hit = { per: x[0], say: q[0], end: q.index + q[0].length }; });
      if (!hit) continue;
      if (/两年/.test(left)) hit = { per: "计", say: "两年收入", end: 0 };
      var v = parseFloat((m[3] || m[2]).replace(/,/g, "")) * (MUL[(m[4] || "").toLowerCase()] || 1) * (m[5] ? 1e4 : 1) * (RATE[m[1] || m[6]] || 1); if (!(v > 0) || v > 1e8) continue;
      var o = { v: v, per: hit.per, say: hit.say === "月" ? "每月" : hit.say === "算力换" ? "收益" : hit.say === "收入过" ? "收入超过" : hit.say.replace(/近$/, ""), text: m[0].trim() };
      if (!best || RANK[o.per] > RANK[best.per]) best = o;
    }
    return best;
  }
  function gig(raw) {
    var edge = /（边缘）|[（(]?边缘[）)]?$/.test(raw), s = raw.replace(/（(?:仅记录不操作|边缘)）/g, "").replace(/^(?:计费类|账号环境类)?仅记录：/, "").trim(), who = [], m;
    if ((m = /大[一二三四]学?生|大学生|学生/.exec(s))) who.push("学生在做"); if (/宝妈/.test(s)) who.push("宝妈在做");
    if (/一人|一个人|三人/.test(s)) who.push(/三人/.test(s) ? "三个人" : "一个人"); else if (/小团队/.test(s)) who.push("小团队"); else if (/团队/.test(s)) who.push("团队");
    if (/不会代码|不用代码|零代码/.test(s)) who.push("不会代码"); if ((m = /(\d+)元算力/.exec(s))) who.push("成本 " + m[1] + " 元算力");
    var tool = (s.match(/Muse|Codex|Claude|GPT-[\d.]+(?: Astra)?|Opus\s?[\d.]*|Grok|数字人|AI 短剧|WhatsApp|Steam/gi) || []).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 2);
    var doubt = (/（([^（）]*(?:无支付验证|来源偏弱|未披露)[^（）]*)）/.exec(s) || [])[1] || (/应收款/.test(s) ? "是应收款，还没到账" : "");
    return { text: s.replace(/（[^（）]*(?:无支付验证|来源偏弱|未披露)[^（）]*）/, ""), edge: edge, inc: edge ? null : income(s), who: who, face: /不露脸/.test(s) ? "不露脸" : "", tool: tool, doubt: doubt };
  }

  /* ---------- 开源项目 ---------- */
  var TECH = [["Rust", /\brust\b/i, "#f0a06a"], ["Python", /\bpython\b/i, "#7fb2f0"], ["TypeScript", /typescript|\bts\b/i, "#7fb2f0"], ["Go", /\bgolang\b|用 Go /i, "#7fd6d6"], ["C++", /c\+\+/i, "#e6a0c0"], ["WebAssembly", /webassembly|wasm/i, "#b3b0fa"], ["MCP", /\bmcp\b/i, "#c9a8ff"], ["智能体", /agent|智能体|编[码程]代理/i, "#c9a8ff"], ["Skill", /skill|技能/i, "#c9a8ff"], ["命令行", /\bcli\b|命令行|终端/i, "#9fb0c8"], ["Windows", /windows/i, "#9fb0c8"], ["macOS", /macos/i, "#9fb0c8"], ["浏览器", /chromium|浏览器/i, "#9fb0c8"]];
  function tech(s) { return TECH.filter(function (t) { return t[1].test(s); }).slice(0, 4).map(function (t) { return [t[0], t[2]]; }); }
  function odd(r, day) { /* 数据自相矛盾，或来源快照太旧 */
    if (r.d7 != null && r.d1 > r.d7) return "24 小时新增比 7 天新增还多。多半是来源刚开始收录它，7 天数据不全，走势先别当真";
    if (r.d1 > r.total) return "新增比总数还多，来源数据对不上";
    return day && day.old ? "来源榜单停在 " + day.old + "，这一期不是当天的数据" : "";
  }

  root.Derive = { stack: stack, offer: offer, income: income, gig: gig, tech: tech, odd: odd, due: due };
})(typeof window === "undefined" ? globalThis : window);
