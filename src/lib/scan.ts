// Mesin scan dokumen: deteksi tepi otomatis, luruskan perspektif, perbaiki gambar. Tanpa pustaka luar, hanya di browser.
export type Pt = [number, number];
export type Img = { data: Uint8ClampedArray; width: number; height: number };
export type ScanMode = "doc" | "bw" | "warna" | "asli";

// blur kotak terpisah (cepat, O(n))
function blur(g: Uint8Array, w: number, h: number, r: number) {
  const o = new Uint8Array(w * h), t = new Float32Array(w * h), n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let s = 0; const b = y * w;
    for (let x = -r; x <= r; x++) s += g[b + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) { t[b + x] = s / n; s += g[b + Math.min(w - 1, x + r + 1)] - g[b + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; }
  }
  return o;
}
function otsu(g: Uint8Array) {
  const hs = new Uint32Array(256), tot = g.length; let sum = 0;
  for (let i = 0; i < tot; i++) hs[g[i]]++;
  for (let i = 0; i < 256; i++) sum += i * hs[i];
  let wb = 0, sb = 0, best = -1, th = 127;
  for (let i = 0; i < 256; i++) {
    wb += hs[i]; if (!wb) continue;
    const wf = tot - wb; if (!wf) break;
    sb += i * hs[i];
    const mb = sb / wb, mf = (sum - sb) / wf, v = wb * wf * (mb - mf) * (mb - mf);
    if (v > best) { best = v; th = i; }
  }
  return th;
}
// isi lubang: piksel latar yang tidak terhubung ke tepi gambar dianggap bagian objek (mis. tulisan di kertas)
function fill(m: Uint8Array, w: number, h: number) {
  const N = w * h, R = new Uint8Array(N), st = new Int32Array(N); let sp = 0;
  const push = (i: number) => { if (!m[i] && !R[i]) { R[i] = 1; st[sp++] = i; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (sp) {
    const i = st[--sp], x = i % w;
    if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < N - w) push(i + w);
  }
  const o = new Uint8Array(N); for (let i = 0; i < N; i++) o[i] = R[i] ? 0 : 1;
  return o;
}
function morph(m: Uint8Array, w: number, h: number, r: number, dil: boolean) {
  const N = w * h, t = new Uint8Array(N), o = new Uint8Array(N);
  for (let y = 0; y < h; y++) {
    const b = y * w;
    for (let x = 0; x < w; x++) {
      let v = dil ? 0 : 1;
      for (let k = -r; k <= r; k++) { const xx = Math.min(w - 1, Math.max(0, x + k)), a = m[b + xx]; if (dil) { if (a) { v = 1; break; } } else if (!a) { v = 0; break; } }
      t[b + x] = v;
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = dil ? 0 : 1;
    for (let k = -r; k <= r; k++) { const yy = Math.min(h - 1, Math.max(0, y + k)), a = t[yy * w + x]; if (dil) { if (a) { v = 1; break; } } else if (!a) { v = 0; break; } }
    o[y * w + x] = v;
  }
  return o;
}
function edgeMask(b: Uint8Array, w: number, h: number) {
  const N = w * h, mag = new Uint16Array(N), hs = new Uint32Array(2100);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x,
      gx = -b[i - w - 1] - 2 * b[i - 1] - b[i + w - 1] + b[i - w + 1] + 2 * b[i + 1] + b[i + w + 1],
      gy = -b[i - w - 1] - 2 * b[i - w] - b[i - w + 1] + b[i + w - 1] + 2 * b[i + w] + b[i + w + 1],
      m = Math.abs(gx) + Math.abs(gy);
    mag[i] = m; hs[m]++;
  }
  let c = 0, t = 0; const lim = N * 0.88;
  for (; t < 2099; t++) { c += hs[t]; if (c >= lim) break; }
  t = Math.max(t, 60);
  const o = new Uint8Array(N); for (let i = 0; i < N; i++) o[i] = mag[i] > t ? 1 : 0;
  return o;
}
function comps(m: Uint8Array, w: number, h: number, minA: number) {
  const N = w * h, lab = new Int32Array(N), st = new Int32Array(N), out: { id: number; a: number }[] = []; let id = 0;
  for (let s = 0; s < N; s++) {
    if (!m[s] || lab[s]) continue;
    id++; let sp = 0, a = 0; st[sp++] = s; lab[s] = id;
    while (sp) {
      const i = st[--sp], x = i % w; a++;
      if (x > 0 && m[i - 1] && !lab[i - 1]) { lab[i - 1] = id; st[sp++] = i - 1; }
      if (x < w - 1 && m[i + 1] && !lab[i + 1]) { lab[i + 1] = id; st[sp++] = i + 1; }
      if (i >= w && m[i - w] && !lab[i - w]) { lab[i - w] = id; st[sp++] = i - w; }
      if (i < N - w && m[i + w] && !lab[i + w]) { lab[i + w] = id; st[sp++] = i + w; }
    }
    if (a >= minA) out.push({ id, a });
  }
  return { lab, out };
}
// geometri
const cr = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(P: Pt[]) {
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lo: Pt[] = [], up: Pt[] = [];
  for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}
const area = (p: Pt[]) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function simp(p: Pt[], n: number) {
  p = p.slice();
  while (p.length > n) {
    let bi = 0, ba = 1e18;
    for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length], ar = Math.abs(cr(a, b, c)) / 2; if (ar < ba) { ba = ar; bi = i; } }
    p.splice(bi, 1);
  }
  return p;
}
function inter(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const den = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]); if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - c[0]) * (c[1] - d[1]) - (a[1] - c[1]) * (c[0] - d[0])) / den;
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}
// sederhanakan poligon cembung jadi 4 sudut: gabungkan sisi terpendek dengan memperpanjang sisi tetangganya
function quad(p: Pt[]): Pt[] | null {
  p = p.slice(); if (p.length < 4) return null;
  while (p.length > 4) {
    const n = p.length; let bi = -1, ba = 1e18, bp: Pt | null = null;
    for (let i = 0; i < n; i++) {
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n], X = inter(a, b, c, d); if (!X) continue;
      const side = cr(b, c, X); if (side >= 0) continue; // titik harus di luar sisi b-c
      const add = -side / 2; if (add < ba) { ba = add; bi = i; bp = X; }
    }
    if (bi < 0 || !bp) return null;
    const np: Pt[] = [];
    for (let k = 0; k < n; k++) { if (k === bi) np.push(bp); else if (k === (bi + 1) % n) continue; else np.push(p[k]); }
    p = np;
  }
  return p;
}
// urutan sudut: kiri-atas, kanan-atas, kanan-bawah, kiri-bawah
export function order(q: Pt[]): Pt[] {
  if (area(q) < 0) q = q.slice().reverse();
  let s = 0, bs = 1e18; q.forEach((p, i) => { const v = p[0] + p[1]; if (v < bs) { bs = v; s = i; } });
  return [0, 1, 2, 3].map((k) => q[(s + k) % 4]);
}
export function isConvex(q: Pt[]) {
  if (q.length !== 4) return false;
  let sg = 0;
  for (let i = 0; i < 4; i++) { const c = cr(q[i], q[(i + 1) % 4], q[(i + 2) % 4]); if (Math.abs(c) < 1e-6) return false; const s = c > 0 ? 1 : -1; if (sg && s !== sg) return false; sg = s; }
  return Math.abs(area(q)) > 16;
}
// deteksi: g = gray (w x h) -> 4 sudut dokumen atau null
export function detect(g: Uint8Array, w: number, h: number): { q: Pt[]; score: number; name: string } | null {
  const N = w * h, b = blur(g, w, h, 2), t = otsu(b), br = new Uint8Array(N), dk = new Uint8Array(N);
  for (let i = 0; i < N; i++) { if (b[i] > t) br[i] = 1; else dk[i] = 1; }
  const open = (m: Uint8Array) => morph(morph(m, w, h, 2, false), w, h, 2, true);
  const C: [string, () => Uint8Array][] = [["terang", () => open(fill(br, w, h))], ["gelap", () => open(fill(dk, w, h))],
    ["garis", () => morph(fill(morph(edgeMask(b, w, h), w, h, 2, true), w, h), w, h, 2, false)]];
  let best: { score: number; q: Pt[]; name: string } | null = null;
  for (const [name, mk] of C) {
    const m = mk(), { lab, out } = comps(m, w, h, N * 0.12);
    for (const c of out) {
      if (c.a / N > 0.985) continue;
      const lo = new Int16Array(h).fill(w), hi = new Int16Array(h).fill(-1);
      for (let i = 0; i < N; i++) if (lab[i] === c.id) { const y = (i / w) | 0, x = i - y * w; if (x < lo[y]) lo[y] = x; if (x > hi[y]) hi[y] = x; }
      const P: Pt[] = []; for (let y = 0; y < h; y++) if (hi[y] >= 0) P.push([lo[y], y], [hi[y] + 1, y], [lo[y], y + 1], [hi[y] + 1, y + 1]);
      const H = hull(P), ha = area(H); if (ha <= 0) continue;
      const sol = Math.min(1, c.a / ha), q = quad(simp(H, 14)); if (!q) continue;
      const qa = area(q); if (qa <= 0) continue;
      const fit = Math.min(1, ha / qa), sc = (ha / N) * sol * sol * fit * fit * (name === "terang" ? 1.03 : 1);
      if (!best || sc > best.score) best = { score: sc, q, name };
    }
  }
  if (!best || best.score < 0.15) return null;
  const q = best.q.map(([x, y]): Pt => [Math.min(w, Math.max(0, x)), Math.min(h, Math.max(0, y))]);
  if (!isConvex(q)) return null;
  return { q: order(q), score: best.score, name: best.name };
}
// perkiraan rasio lebar/tinggi asli kertas dari bentuk perspektif (Zhang & He); titik utama = tengah foto
export function aspect(q: Pt[], cx: number, cy: number) {
  const d = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]), simple = (d(q[0], q[1]) + d(q[3], q[2])) / (d(q[0], q[3]) + d(q[1], q[2]));
  type V = [number, number, number];
  const m = q.map(([x, y]): V => [x - cx, y - cy, 1]), m1 = m[0], m2 = m[1], m3 = m[3], m4 = m[2];
  const cs = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const k2 = dt(cs(m1, m4), m3) / dt(cs(m2, m4), m3), k3 = dt(cs(m1, m4), m2) / dt(cs(m3, m4), m2);
  const n2: V = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 - 1], n3: V = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 - 1];
  const f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]);
  if (!(f2 > 0) || !isFinite(f2) || Math.abs(n2[2]) < 1e-3 || Math.abs(n3[2]) < 1e-3) return simple;
  const r = Math.sqrt(((n2[0] * n2[0] + n2[1] * n2[1]) / f2 + n2[2] * n2[2]) / ((n3[0] * n3[0] + n3[1] * n3[1]) / f2 + n3[2] * n3[2]));
  return isFinite(r) && r > simple / 1.6 && r < simple * 1.6 ? r : simple;
}
// luruskan perspektif
export function homo(d: Pt[], s: Pt[]) {
  const A: number[][] = [], B: number[] = [];
  for (let i = 0; i < 4; i++) { const [x, y] = d[i], [u, v] = s[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); }
  for (let i = 0; i < 8; i++) {
    let m = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    [A[i], A[m]] = [A[m], A[i]]; [B[i], B[m]] = [B[m], B[i]];
    for (let r = i + 1; r < 8; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c]; B[r] -= f * B[i]; }
  }
  const X: number[] = Array(8);
  for (let i = 7; i >= 0; i--) { let s = B[i]; for (let c = i + 1; c < 8; c++) s -= A[i][c] * X[c]; X[i] = s / A[i][i]; }
  return X;
}
// src: RGBA; q: 4 titik; hasil Img W x H
export function warp(src: Img, q: Pt[], W: number, H: number): Img {
  const sw = src.width, sh = src.height, sd = src.data, k = homo([[0, 0], [W, 0], [W, H], [0, H]], q), o = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const w = k[6] * x + k[7] * y + 1, u = (k[0] * x + k[1] * y + k[2]) / w, v = (k[3] * x + k[4] * y + k[5]) / w, i = (y * W + x) * 4; o[i + 3] = 255;
    if (!(u >= 0 && v >= 0 && u < sw - 1 && v < sh - 1)) { o[i] = o[i + 1] = o[i + 2] = 255; continue; }
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, p = (y0 * sw + x0) * 4, p2 = p + sw * 4;
    for (let c = 0; c < 3; c++) o[i + c] = (sd[p + c] * (1 - fx) + sd[p + 4 + c] * fx) * (1 - fy) + (sd[p2 + c] * (1 - fx) + sd[p2 + 4 + c] * fx) * fy;
  }
  return { data: o, width: W, height: H };
}
// perbaiki gambar: 'doc' (bersih), 'bw', 'warna' (bersih berwarna), 'asli'
const LUT = new Uint8Array(1001); for (let i = 0; i <= 1000; i++) LUT[i] = Math.round(255 * Math.pow(i / 1000, 1.8));
export function enh(od: Img, mode: ScanMode) {
  if (mode === "asli") return od;
  const D = od.data, W = od.width, H = od.height, N = W * H, g = new Uint8Array(N);
  for (let i = 0; i < N; i++) g[i] = (77 * D[i * 4] + 150 * D[i * 4 + 1] + 29 * D[i * 4 + 2]) >> 8;
  const S = W + 1, I = new Uint32Array(S * (H + 1));
  for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += g[y * W + x]; I[(y + 1) * S + x + 1] = I[y * S + x + 1] + r; } }
  const k = Math.max(8, W >> 4), bw = mode === "bw", col = mode === "warna";
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - k), y1 = Math.min(H, y + k + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - k), x1 = Math.min(W, x + k + 1),
        m = (I[y1 * S + x1] - I[y0 * S + x1] - I[y1 * S + x0] + I[y0 * S + x0]) / ((x1 - x0) * (y1 - y0)), i = (y * W + x) * 4, f = 1.03 / (m + 1);
      if (bw) { const o = g[y * W + x] < m * 0.88 ? 0 : 255; D[i] = D[i + 1] = D[i + 2] = o; }
      else if (col) { for (let c = 0; c < 3; c++) { const r = D[i + c] * f; D[i + c] = LUT[r >= 1 ? 1000 : (r * 1000) | 0]; } }
      else { const r = g[y * W + x] * f, o = LUT[r >= 1 ? 1000 : (r * 1000) | 0]; D[i] = D[i + 1] = D[i + 2] = o; }
    }
  }
  return od;
}

// ---- Kamera live ----
// Luas segi empat (selalu positif). Dipakai untuk menolak deteksi yang terlalu kecil.
export const quadArea = (q: Pt[]) => Math.abs(area(q));
// Dua deteksi dianggap sama (kamera diam) kalau tiap sudut bergeser tidak lebih dari tol piksel.
export const stable = (a: Pt[] | null, b: Pt[] | null, tol: number) =>
  !!a && !!b && a.length === 4 && b.length === 4 && a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) <= tol);
// Haluskan gerakan bingkai: campur deteksi baru ke bingkai lama (k = bobot deteksi baru, 0..1).
export const smooth = (prev: Pt[] | null, next: Pt[], k = 0.5): Pt[] =>
  prev && prev.length === 4 ? next.map((p, i): Pt => [prev[i][0] + (p[0] - prev[i][0]) * k, prev[i][1] + (p[1] - prev[i][1]) * k]) : next;
