// Three.js 公共件：发光点材质、连线、标签层、循环控制（离屏、切后台、减弱动效时停画）。
import * as T from '../vendor/three.module.min.js';
import { still } from './lib.js';
export { T };
/** 发光材质：画布是透明的，自带的叠加混合会在光晕外圈留黑边。让透明度等于发光的亮度，边缘就能干净地融进页面背景。 */
export const ADD = { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
  onBeforeCompile(x) { const f = x.fragmentShader, i = f.lastIndexOf('}'); x.fragmentShader = f.slice(0, i) + ' gl_FragColor.rgb*=gl_FragColor.a; gl_FragColor.a=min(1.,max(max(gl_FragColor.r,gl_FragColor.g),gl_FragColor.b)); }'; } };
export const rgb = c => { const x = new T.Color(c); return [x.r, x.g, x.b]; };
export const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/** 每颗点：尺寸、颜色、亮度、光晕强度。一次绘制画完全部。 */
export function glowPoints(n, { depth = true } = {}) {
  const g = new T.BufferGeometry(); for (const [k, s] of [['position', 3], ['color', 3], ['size', 1], ['glow', 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: depth, ...ADD, uniforms: { px: { value: 1 }, scale: { value: 1 }, minPx: { value: 2.2 } },
    vertexShader: `attribute vec3 color; attribute float size; attribute float glow; varying vec3 c; varying float g; uniform float px, scale, minPx; void main(){ c=color; g=glow; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; float s=size*scale/-p.z; gl_PointSize=clamp(s,minPx,110.)*px; }`,
    fragmentShader: `varying vec3 c; varying float g; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.||g<.002) discard; float core=smoothstep(.26,.08,d); float halo=pow(1.-d,3.); vec3 k=mix(c,vec3(1.),core*.55); gl_FragColor=vec4(k*(core*1.1+halo*.55)*g,1.); }` });
  const p = new T.Points(g, m); p.frustumCulled = false; return p;
}
export function lines(n) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 6), 3).setUsage(T.DynamicDrawUsage));
  const l = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, ...ADD, depthWrite: false })); l.frustumCulled = false; return l;
}
let soft; export function softTex() { if (soft) return soft; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const r = Math.hypot(i % 256 - 128, (i >> 8) - 128) / 128; const v = Math.max(0, 1 - r); const a = v * v * v * 255 + (v > 0 ? (Math.random() - .5) * 3 : 0); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = a; } x.putImageData(d, 0, 0); return soft = new T.CanvasTexture(c); }

/** 画布宿主：处理尺寸、像素比、可见性。frame(t, dt) 返回 false 表示没有动静，可以歇着。 */
export class Stage {
  constructor(host, { fov = 40, near = .1, far = 6000 } = {}) {
    this.host = host; this.r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); this.r.setClearColor(0, 0); host.prepend(this.r.domElement); this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(fov, 1, near, far); this.vis = true; this.dead = false; this.last = 0; this.need = 3;
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.io = new IntersectionObserver(e => { this.vis = e[0].isIntersecting; this.kick(); }); this.io.observe(host); this.onv = () => this.kick(); document.addEventListener('visibilitychange', this.onv); this.size();
  }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.w = w; this.h = h; const px = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (w * h))); this.px = px; this.r.setPixelRatio(px); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.onsize?.(); this.cam.updateProjectionMatrix(); this.scene.traverse(o => { const u = o.material?.uniforms; if (u?.px) { u.px.value = px; u.scale.value = h / 2 / Math.tan(this.cam.fov * Math.PI / 360); } }); this.wake(); }
  wake(n = 3) { this.need = Math.max(this.need, n); this.kick(); }
  kick() { if (this.raf || this.dead || !this.vis || document.hidden) return; this.raf = requestAnimationFrame(t => this.tick(t)); }
  tick(t) { this.raf = 0; if (this.dead || !this.vis || document.hidden) { this.last = 0; return; } const dt = Math.min(.05, this.last ? (t - this.last) / 1000 : .016); this.last = t; const more = this.frame?.(t / 1000, dt); this.r.render(this.scene, this.cam); this.after?.(); if (this.need > 0) this.need--; if (this.need > 0 || (more !== false && (!still() || more === 'must'))) this.kick(); else this.last = 0; }
  project(v, out) { const p = (this._v ||= new T.Vector3()).copy(v).project(this.cam); out.x = (p.x + 1) / 2 * this.w; out.y = (1 - p.y) / 2 * this.h; out.z = p.z; return out; }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); document.removeEventListener('visibilitychange', this.onv); this.scene.traverse(o => { o.geometry?.dispose(); const m = o.material; m && [m].flat().forEach(x => x.dispose()); }); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); }
}
export const starfield = (n, r0, r1) => { const p = glowPoints(n), a = p.geometry.attributes; for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, th = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), s = Math.sqrt(1 - u * u); a.position.setXYZ(i, Math.cos(th) * s * r, u * r, Math.sin(th) * s * r); const w = Math.random(); a.color.setXYZ(i, .65 + w * .2, .78 + w * .1, 1); a.size.setX(i, r0 * .0035 * (.5 + Math.random())); a.glow.setX(i, .12 + Math.random() ** 3 * .5); } return p; };
