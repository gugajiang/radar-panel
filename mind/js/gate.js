// 密码门：密码只在浏览器里用来推导钥匙，不会发到任何地方。
import { start } from './runtime.js';
const app = document.getElementById('app'); const te = new TextEncoder();
const DB = 'mind-os', idb = f => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('k', 'readwrite'); const q = f(t.objectStore('k')); t.oncomplete = () => { r.result.close(); ok(q?.result); }; t.onerror = () => { r.result.close(); no(t.error); }; }; });
const saved = () => idb(s => s.get('key')).catch(() => null), keep = k => idb(s => s.put(k, 'key')), drop = () => idb(s => s.delete('key')).catch(() => {});
/** 大小写、空格、连字符都不影响，手机上好输 */
export const norm = s => s.normalize('NFKC').toLowerCase().replace(/[\s\-—–_]/g, '');
async function derive(pw, m) { const b = await crypto.subtle.importKey('raw', te.encode(norm(pw)), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(m.salt), c => c.charCodeAt(0)), iterations: m.iter }, b, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); }
export async function open(key, buf, aad) { const u = new Uint8Array(buf); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: te.encode(aad) }, key, u.subarray(12)); }
const get = async f => { let r; try { r = await fetch(f); } catch { throw new Error('网络不通，稍后再试'); } if (!r.ok) throw new Error(`文件没取到（${r.status}），网站可能正在更新，过几分钟再试`); return r.arrayBuffer(); };
const el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };

const enter = async (key, m, tell) => {
  tell('正在取内容…'); const [a, b] = await Promise.all([get(m.core), get(m.study)]); tell('正在解密…');
  const gun = async (buf, n) => JSON.parse(await new Response(new Blob([await open(key, buf, n)]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  const [core, study] = await Promise.all([gun(a, 'core'), gun(b, 'study')]); tell('正在建索引…'); await new Promise(r => setTimeout(r, 30));
  globalThis.MOS = start(core, study, { image: async f => open(key, await get('data/' + f), 'img'), lock: async () => { await drop(); location.reload(); } }); await import('./main.js');
};
function form(m) {
  const pw = el('input', { type: 'password', className: 'field', autocomplete: 'current-password', autocapitalize: 'off', spellcheck: false, required: true }); pw.setAttribute('aria-label', '密码');
  const rem = el('input', { type: 'checkbox', checked: true }), msg = el('p', { className: 'msg' }); msg.setAttribute('role', 'status'); const go = el('button', { type: 'submit', className: 'btn main', textContent: '打开' });
  const say = (t, wait) => { msg.textContent = t; msg.classList.toggle('wait', !!wait); };
  const f = el('form', {}, el('img', { src: 'icon.svg', alt: '' }), el('h1', { textContent: '这座知识库上了锁' }), el('p', { textContent: '内容在你的浏览器里解密，密码不会发出去。' }), pw, el('label', { className: 'rem' }, rem, '记住这台设备'), go, msg);
  f.addEventListener('submit', async e => { e.preventDefault(); go.disabled = true; say('正在核对密码…', true); try { const k = await derive(pw.value, m); try { await open(k, Uint8Array.from(atob(m.probe), c => c.charCodeAt(0)), 'probe'); } catch { say('密码不对，再试一次'); go.disabled = false; pw.select(); return; } if (rem.checked) { await keep(k).catch(() => {}); navigator.storage?.persist?.().catch(() => {}); } else await drop(); await enter(k, m, t => say(t, true)); } catch (x) { say(x.message); go.disabled = false; } });
  app.replaceChildren(el('div', { className: 'gate' }, f)); pw.focus();
}
(async () => {
  if (!globalThis.crypto?.subtle || !globalThis.DecompressionStream || !Intl.Segmenter) { app.replaceChildren(el('p', { className: 'boot', textContent: '这个浏览器太旧，打不开。换新版 Safari、Chrome 或 Edge。' })); return; }
  try { const r = await fetch('data/meta.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(`没取到内容（${r.status}）`); const m = await r.json(); const k = await saved(); if (k) { let ok = true; try { await open(k, Uint8Array.from(atob(m.probe), c => c.charCodeAt(0)), 'probe'); } catch { ok = false; } if (ok) return await enter(k, m, t => { app.replaceChildren(el('p', { className: 'boot', textContent: t })); }); await drop(); } form(m); } catch (e) { app.replaceChildren(el('div', { className: 'gate' }, el('div', {}, el('p', { textContent: e.message }), el('button', { className: 'btn main', textContent: '重新读取', onclick: () => location.reload() })))); }
})();
