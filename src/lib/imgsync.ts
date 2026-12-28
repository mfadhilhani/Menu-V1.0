"use client";
// Sinkronisasi gambar antar perangkat pada site yang sama. Gambar tetap disimpan di IndexedDB seperti biasa;
// salinannya dikirim ke Supabase Storage lewat /api/img (nama file = hash isinya, dihapus otomatis 15 hari kemudian).
// Daftar "kunci foto -> hash" ada di state.img pada draf yang sudah tersinkron (lihat useDraftSync), jadi perangkat lain
// tahu foto mana yang harus diambil tanpa menanyakan server. Kalau sinkron mati atau server belum punya kunci Supabase,
// semuanya diam dan gambar tetap hanya di perangkat ini.
import { idbDel, idbGet, idbKeys, idbSet } from "./idb";
import { decode, encode, ImgMap, ImgRef, isSyncKey, stale, validRef } from "./imgref";

type Bind = { ns: string; set: (key: string, ref: ImgRef | 0) => void };
let bound: Bind | null = null;
let probe: Promise<boolean> | null = null;
let seeded = false;
const listeners = new Set<(key: string) => void>();

// Dipanggil App: null = sinkron mati. ns = awalan kunci foto site ini ("" untuk BCP).
export const bindImgSync = (b: Bind | null) => { bound = b; seeded = false; };
// Dipanggil hook foto setelah gambar sebuah kunci diganti dari perangkat lain, supaya tampilannya dimuat ulang.
export const onImgChange = (cb: (key: string) => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const emit = (key: string) => listeners.forEach((f) => f(key));

const serverOn = () => (probe ??= fetch("/api/img?info=1", { cache: "no-store" })
  .then((r) => (r.ok ? r.json() : { enabled: false }))
  .then((j: { enabled?: boolean }) => !!j.enabled)
  .catch(() => { probe = null; return false; }));

const hashes = new WeakMap<Blob, Promise<string>>();
const hashOf = (b: Blob) => {
  let p = hashes.get(b);
  if (!p) {
    p = b.arrayBuffer().then((buf) => crypto.subtle.digest("SHA-256", buf))
      .then((d) => [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32));
    hashes.set(b, p);
  }
  return p;
};

// Server menolak > 4 MB. Gambar laporan berformat PNG bisa lebih besar, jadi yang melewati 3,5 MB dijadikan JPEG dulu.
async function fit(b: Blob): Promise<Blob> {
  if (b.size <= 3_500_000) return b;
  const bmp = await createImageBitmap(b), c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  const x = c.getContext("2d");
  if (!x) { bmp.close(); return b; }
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0); bmp.close();
  return (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85))) ?? b;
}

const sent = new Set<string>();            // hash yang sudah ada di server (diketahui perangkat ini)
const inflight = new Map<string, Promise<boolean>>();
function upload(h: string, b: Blob) {
  if (sent.has(h)) return Promise.resolve(true);
  let p = inflight.get(h);
  if (!p) {
    p = fetch(`/api/img?h=${h}`, { method: "PUT", headers: { "Content-Type": b.type || "image/jpeg" }, body: b })
      .then((r) => { if (r.ok) sent.add(h); return r.ok; })
      .catch(() => false)
      .finally(() => inflight.delete(h));
    inflight.set(h, p);
  }
  return p;
}

// "imgref:<kunci>" di IndexedDB = ringkasan (hash + data tambahan) isi kunci itu yang terakhir sama dengan server, atau "0" = dihapus.
// Dihapus otomatis saat hari kerja berganti, bersama foto sementara.
const sig = (r: ImgRef) => JSON.stringify([r.f, r.m]);
const REF = "imgref:";
const chain = new Map<string, Promise<unknown>>();   // satu kunci diproses berurutan, supaya kiriman lama tidak menimpa yang baru
const run = (key: string, fn: () => Promise<void>) => {
  const p = (chain.get(key) ?? Promise.resolve()).then(fn, fn);
  chain.set(key, p);
  return p;
};

// value = persis yang baru ditulis ke IndexedDB untuk kunci itu.
export function pushImg(key: string, value: unknown) {
  const b = bound;
  if (!b || !isSyncKey(key, b.ns)) return;
  return run(key, async () => {
    try {
      if (!(await serverOn())) return;
      const e = encode(value);
      if (!e) return;
      const blobs = await Promise.all(e.blobs.map(fit));
      const f = await Promise.all(blobs.map(hashOf));
      const ok = await Promise.all(blobs.map((x, i) => upload(f[i], x)));
      if (ok.includes(false) || bound !== b) return;   // gagal kirim: tetap lokal, dicoba lagi saat halaman dibuka berikutnya
      const ref: ImgRef = { f, m: e.metas };
      await idbSet(REF + key, sig(ref));
      b.set(key, ref);
    } catch { /* tanpa crypto.subtle atau offline: tetap lokal */ }
  });
}
export function dropImg(key: string) {
  const b = bound;
  if (!b || !isSyncKey(key, b.ns)) return;
  return run(key, async () => {
    if (!(await serverOn())) return;
    await idbSet(REF + key, "0");
    b.set(key, 0);
  });
}

async function fetchImg(h: string): Promise<File | null> {
  try {
    const r = await fetch(`/api/img?h=${h}`);
    if (!r.ok) return null;
    const b = await r.blob();
    return new File([b], "foto.jpg", { type: b.type || "image/jpeg" });
  } catch { return null; }
}

// Naikkan GEN saat tempat simpan di server diganti (kosong lagi): catatan "sudah sama dengan server" di perangkat ini
// dibuang, lalu foto yang masih dipegang perangkat ini diunggah ulang lewat heal(). v2 = pindah dari Vercel Blob ke Supabase.
const GEN = "2", GKEY = "tfm2_imggen";
async function seed() {
  if (seeded) return;
  seeded = true;
  if (localStorage.getItem(GKEY) !== GEN) {
    await Promise.all((await idbKeys(REF)).map((k) => idbDel(k)));
    localStorage.setItem(GKEY, GEN);
  }
  for (const k of await idbKeys(REF)) {
    try { for (const h of JSON.parse((await idbGet<string>(k)) || "0")[0]) sent.add(h); } catch { /* "0" atau rusak */ }
  }
}

async function applyOnce(img: ImgMap) {
  const b = bound;
  if (!b) return;
  await seed();
  for (const [key, ref] of Object.entries(img)) {
    if (bound !== b || !isSyncKey(key, b.ns)) continue;
    const have = await idbGet<string>(REF + key);
    if (ref === 0) {                                  // dihapus di perangkat lain (hanya yang pernah tersinkron di sini)
      if (have && have !== "0") { await idbDel(key); await idbSet(REF + key, "0"); emit(key); }
      continue;
    }
    if (!validRef(ref) || have === sig(ref) || stale(key, ref)) continue;
    const files = await Promise.all(ref.f.map(fetchImg));
    if (files.some((x) => !x)) { if (bound === b) await heal(key, ref); continue; } // belum ada, kedaluwarsa, atau offline: dicoba lagi nanti
    if (bound !== b) continue;
    await idbSet(key, decode(key, files as File[], ref.m));
    await idbSet(REF + key, sig(ref));
    ref.f.forEach((h) => sent.add(h));
    emit(key);
  }
  // Gambar di perangkat ini yang belum pernah terkirim (dipasang saat offline atau sebelum sinkron gambar ada): kirim sekarang.
  for (const k of (await idbKeys("")).filter((x) => isSyncKey(x, b.ns))) {
    if (k in img || (await idbGet<string>(REF + k))) continue;
    const v = await idbGet<unknown>(k);
    if (v) await pushImg(k, v);
  }
}

// Server tidak punya foto sebuah kunci, padahal perangkat ini memegang isi yang persis sama: unggah ulang.
async function heal(key: string, ref: ImgRef) {
  const v = await idbGet<unknown>(key), e = v ? encode(v) : null;
  if (!e) return;
  const blobs = await Promise.all(e.blobs.map(fit));
  const f = await Promise.all(blobs.map(hashOf));
  if (sig({ f, m: e.metas }) !== sig(ref)) return;   // isi di sini berbeda (lebih lama/baru): jangan sentuh
  if ((await Promise.all(blobs.map((x, i) => upload(f[i], x)))).every(Boolean)) await idbSet(REF + key, sig(ref));
}

// Panggil setiap state.img berubah (dari draf server atau dari perangkat ini).
let latest: ImgMap = {}, applying = false;
export async function applyRemote(img?: ImgMap) {
  latest = img ?? {};
  if (applying) return;
  applying = true;
  try {
    if (!(await serverOn())) return;
    let seen: ImgMap;
    do { seen = latest; await applyOnce(seen); } while (seen !== latest);
  } finally { applying = false; }
}
