"use client";
// Sinkron isian tab Harian & Laporan antar perangkat pada site yang sama: isian Laporan, rekap Summary Briefing,
// isian Briefing, dan Checklist Penerimaan. Tiap isian tetap di localStorage perangkat (cepat, aman saat offline);
// server (/api/harian, tab "harian" Google Sheet) menyimpan satu salinan per site. Caranya sama dengan isian menu
// (components/useDraftSync.ts): diambil saat dibuka, tiap 20 detik selama terlihat, dan saat kembali ke tab; dikirim
// 1,5 detik setelah berubah dan saat tab ditutup. Aturan gabung: lib/merge.ts mergeHarian.
import { mergeHarian } from "./merge";
import { todayStr } from "./text";

type Doc = { key: string; load: () => unknown; bcp: boolean; prep?: () => Promise<unknown> };
type Remote = { at: number; day: string; device: string; state?: Record<string, unknown> };
type Meta = { site: string; ver: number; base: string };   // versi server terakhir dan isian saat itu
const docs = new Map<string, Doc>(), subs = new Set<(name: string) => void>();
const MKEY = "tfm2_hsync", POLL = 20000, DEBOUNCE = 1500;

// load = isian yang tersimpan, sudah dirapikan (urutan kunci tetap, supaya perbandingan JSON tepat).
// bcp = hanya untuk site bawaan (Laporan). prep = dijalankan sebelum membaca (mis. pergantian hari Laporan).
export function registerDoc(name: string, key: string, load: () => unknown, opt: { bcp?: boolean; prep?: () => Promise<unknown> } = {}) {
  docs.set(name, { key, load, bcp: !!opt.bcp, prep: opt.prep });
}
// Dipanggil komponen supaya memuat ulang isiannya setelah diganti dari perangkat lain.
export const onDocChange = (cb: (name: string) => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
// Dipanggil setiap isian disimpan ke localStorage.
export function docTouched() { if (site) { clearTimeout(timer); timer = setTimeout(() => void push(), DEBOUNCE); } }

let site = "", bcp = false, ready = false, busy = false, gen = 0;
let timer: ReturnType<typeof setTimeout> | undefined, poll: ReturnType<typeof setInterval> | undefined;
const device = () => (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "HP" : "Laptop/PC");
const active = () => [...docs].filter(([, d]) => bcp || !d.bcp);
const getMeta = (): Meta => {
  try { const m = JSON.parse(localStorage.getItem(MKEY) || "null") as Meta | null; if (m && m.site === site) return m; } catch { /* baru */ }
  return { site, ver: 0, base: "" };
};
const setMeta = (m: Meta) => { try { localStorage.setItem(MKEY, JSON.stringify(m)); } catch { /* penyimpanan penuh */ } };
const snapshot = () => Object.fromEntries(active().map(([n, d]) => [n, d.load()])) as Record<string, unknown>;
const prep = () => Promise.all(active().map(([, d]) => d.prep?.().catch(() => null)));

// Draf server lebih baru: gabungkan ke isian di sini, simpan, dan beri tahu komponen yang memakainya.
function apply(r: Remote) {
  const today = todayStr();
  if (!r.state || r.day > today) return;   // hari di depan (jam perangkat ini berbeda): abaikan
  const m = getMeta(), local = snapshot(), same = r.day === today;
  let base: Record<string, unknown> | null = null;
  try { base = same && m.base ? JSON.parse(m.base) : null; } catch { base = null; }
  const next = mergeHarian(base, local, r.state, same);
  for (const [n, d] of active()) {
    if (!(n in next) || JSON.stringify(next[n]) === JSON.stringify(local[n])) continue;
    try { localStorage.setItem(d.key, JSON.stringify(next[n])); } catch { continue; }
    subs.forEach((f) => f(n));
  }
  // Draf kemarin: base dikosongkan supaya isian hari ini segera dikirim (server menerima hari yang lebih baru).
  setMeta({ site, ver: r.at, base: same ? JSON.stringify(r.state) : "" });
}

async function pull() {
  if (!site || busy) return;
  const g = gen;
  busy = true;
  try {
    await prep();
    const res = await fetch(`/api/harian?site=${encodeURIComponent(site)}&since=${getMeta().ver}`, { cache: "no-store" });
    const j = (await res.json().catch(() => ({}))) as { draft?: Remote | null };
    if (g !== gen || !res.ok) return;
    if (j.draft?.state) apply(j.draft);
    ready = true;
  } catch { /* offline: coba lagi nanti */ } finally { if (g === gen) busy = false; }
  if (g === gen && ready) void push();
}

async function push(keepalive = false) {
  if (!site || !ready) return;
  if (busy && !keepalive) { docTouched(); return; }
  const m = getMeta(), body = JSON.stringify(snapshot());
  if (body === m.base) return;
  const g = gen;
  busy = true;
  let again = false;
  try {
    const r = await fetch("/api/harian", {
      method: "PUT", keepalive, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site, base: m.ver, day: todayStr(), device: device(), state: JSON.parse(body) }),
    });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; at?: number; draft?: Remote | null };
    if (g !== gen) return;
    if (j.ok && j.at) { setMeta({ site, ver: j.at, base: body }); again = JSON.stringify(snapshot()) !== body; }
    else if (j.draft) { apply(j.draft); again = j.draft.day <= todayStr(); }   // perangkat lain lebih dulu: gabung, kirim ulang
  } catch { /* offline: terkirim saat berikutnya */ } finally { if (g === gen) busy = false; }
  if (again && g === gen) { clearTimeout(timer); timer = setTimeout(() => void push(), 400); }
}

// site = kunci site ("" atau null = sinkron mati). isBcp = site bawaan (Laporan ikut disinkronkan).
export function bindDocSync(s: string | null, isBcp: boolean) {
  const nx = s || "";
  if (nx === site && isBcp === bcp) return;
  gen++; site = nx; bcp = isBcp; ready = false; busy = false;
  clearTimeout(timer); clearInterval(poll);
  if (!site) return;
  poll = setInterval(() => { if (!document.hidden) void pull(); }, POLL);
  void pull();
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (!site) return; if (document.hidden) void push(true); else void pull(); });
}
