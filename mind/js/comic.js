// 避坑漫画：用线条画出人物表情和场景。同一个人在四格里长相不变。
const s = (d, o = '') => `<path d="${d}" ${o}/>`; const c = (x, y, r, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${o}/>`;
// 画布 320×170，地面在 156
const BG = {
  office: s('M176 112h112v44M184 112v44M206 112V84h50v28M222 112v-6h18v6') + s('M18 24h64v46H18zM50 24v46M18 47h64', 'opacity=".6"'),
  home: s('M190 156v-34q0-8 8-8h78q8 0 8 8v34M190 136h94M236 114v22') + s('M36 156V70M20 70l8-26h16l8 26z', 'opacity=".75"') + s('M196 40h44v32h-44zM202 66l12-14 9 9 6-6 8 11', 'opacity=".5"'),
  street: s('M10 156V62h40v94M50 156V34h46v122M96 156V80h34v76M206 156V48h44v108M250 156V72h50v84', 'opacity=".6"') + s('M20 76h8M20 92h8M34 76h8M60 50h8M76 50h8M60 68h8M76 68h8M216 64h8M232 64h8M216 84h8M262 88h8M278 88h8', 'opacity=".5"'),
  cafe: s('M136 156v-38M112 118h50') + s('M130 118v-10h13v10M143 110h5v5h-5M133 103q3-4 0-8M139 103q3-4 0-8') + s('M34 20v18M22 38h24l5 12H17zM264 20v18M252 38h24l5 12h-34z', 'opacity=".6"') + s('M100 22h110M100 22v26M210 22v26M112 48h86', 'opacity=".35"'),
  phone: s('M186 34q0-8 8-8h50q8 0 8 8v104q0 8-8 8h-50q-8 0-8-8zM212 32h14') + s('M196 50h32v14h-32zM210 74h32v14h-32zM196 98h26v14h-26z', 'opacity=".65"') + s('M262 58q12 14 0 28M272 48q20 24 0 48', 'opacity=".5"'),
  class: s('M150 26h138v66H150zM168 46h56M168 60h84M168 74h40M150 98h138') + s('M206 156v-26h62v26', 'opacity=".7"'),
  night: s('M184 26h78v64h-78zM223 26v64M184 58h78', 'opacity=".6"') + `<path d="M242 36a10 10 0 1 0 9 15 8 8 0 0 1-9-15z" fill="currentColor" stroke="none" opacity=".9"/>` + s('M168 156v-26h126v26M168 138h126M180 130v-10h28v10') + c(200, 40, 1.2) + c(208, 72, 1.2),
  shop: s('M150 60h144l-10-26H160zM156 60v96M288 60v96M174 60q0 10-9 10t-9-10M198 60q0 10-12 10t-12-10M222 60q0 10-12 10t-12-10M246 60q0 10-12 10t-12-10M270 60q0 10-12 10t-12-10', 'opacity=".75"') + s('M168 116h108v40M168 116v40M186 116V98h18v18M214 116V90h14v26M240 116v-14h20v14'),
};
const FACE = {
  calm: s('M-6 7q6 4 12 0'), happy: s('M-7 4q7 10 14 0z', 'fill="currentColor" fill-opacity=".35"'), worry: s('M-6 9q3-4 6 0t6 0') + s('M-11-9l7-3M11-9l-7-3') + s('M17-10q4 6 0 8-4-2 0-8', 'fill="currentColor" fill-opacity=".4"'),
  angry: s('M-6 9q6-5 12 0') + s('M-11-11l8 4M11-11l-8 4') + s('M15-19l6-6M19-15l7-3M11-22l2-8'), sad: s('M-6 10q6-6 12 0') + s('M-11-8l7-3M11-8l-7-3') + s('M-8 3v6M8 3v6', 'opacity=".7"'), think: s('M-3 8h8') + s('M-10-9h6M4-11l7 1') + c(20, -20, 2.4) + c(27, -28, 3.6),
};
const ARMS = { calm: 'M-13 38l-7 22M13 38l7 22', happy: 'M-13 38l-15-18M13 38l15-18', worry: 'M-13 38l-9 14 14-18M13 38l9 14-14-18', angry: 'M-13 38l-13 10 11 10M13 38l13 10-11 10', sad: 'M-13 38l-2 25M13 38l2 25', think: 'M-13 38l-8 17 17 1M13 38l7 12-13-20' };
const HAIR = ['M-20-2q-2-22 20-21 22-1 20 21-6-10-14-11-14 1-26 11z', 'M-20 0q-4-24 20-24t20 24l3 22M-20 0l-3 22M-19-6q18 2 28-12 4 8 10 12', 'M-20-4l1-13 7 4 5-10 7 7 8-7 4 9 7-2 1 12'];
const hair = (name, look) => HAIR[/妈|姐|妹|女|奶|姨|婆|娘|嫂/.test(name) ? 1 : [0, 2, 1][look % 3]];
function person(x, mood, look, flip, name) {
  const dy = mood === 'sad' ? 5 : 0; return `<g class="p${look % 3}" transform="translate(${x} 84)"><g transform="scale(${flip ? -1 : 1} 1)">${s('M-13 34q13-7 26 0l2 24h-30zM-7 58v14M7 58v14M-12 72h7M5 72h7', 'fill="#0b1726"')}${s(ARMS[mood])}<g transform="translate(0 ${dy})">${c(0, 0, 20, 'fill="#0b1726"')}${s(hair(name, look), 'fill="currentColor" fill-opacity=".22"')}${c(-7, -2, 1.7, 'fill="currentColor"')}${c(7, -2, 1.7, 'fill="currentColor"')}${FACE[mood]}</g></g></g>`;
}
export function scene(p, cast) {
  const two = p.who.length > 1, xs = two ? [92, 214] : [104]; return `<svg viewBox="0 0 320 170" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${p.who.map((_, i) => ({ calm: '平静', happy: '开心', worry: '着急', angry: '生气', sad: '难过', think: '在想事情' }[p.mood[i]])).join('，')}"><g class="bg">${BG[p.place]}${s('M8 156h304', 'opacity=".8"')}</g>${p.who.map((w, i) => person(xs[i], p.mood[i], cast.indexOf(w), i === 1, w)).join('')}</svg>`;
}
