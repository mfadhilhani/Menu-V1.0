"use client";
// Foto untuk form berfoto (Daftar Hadir, Dokumentasi, Hygiene, Packmeal, Penerimaan). Disimpan di memori halaman,
// bukan di komponen, jadi tidak hilang saat pindah tab. Hasil Scan juga bisa dititipkan ke form tujuan lewat sini.
import { useSyncExternalStore } from "react";
import { idbDel, idbGet, idbKeys, idbSet } from "./idb";
import { TP_MS } from "./imgref";
import { workDay } from "./text";
import { dropImg, onImgChange, pushImg } from "./imgsync";

export type Lay = "v" | "h" | "g";
export type PhotoSet = { files: File[]; lay: Lay; sent: boolean };
const EMPTY: PhotoSet = { files: [], lay: "v", sent: false };
const sets = new Map<string, PhotoSet>();
const subs = new Set<() => void>();
let ver = 0;
const emit = () => { ver++; subs.forEach((f) => f()); };
const get = (id: string) => sets.get(id) ?? EMPTY;
const put = (id: string, p: Partial<PhotoSet>) => { sets.set(id, { ...get(id), ...p }); persist(id); emit(); };

// Semua foto form juga disimpan di IndexedDB ("tp:<id>") dan disinkronkan antar perangkat (lib/imgsync), jadi tidak hilang
// saat halaman ditutup. Foto Penerimaan Barang (id "terima-...") baru dihapus 24 jam setelah terakhir diubah; foto form
// Harian lain dihapus saat hari kerja berganti. Isi IndexedDB: [{ f, at, adj }] per foto; adj foto pertama = { lay, sent }.
const TP = "tp:";
const kept = (id: string) => id.startsWith("terima-");
const today = (at: number) => workDay(new Date(at)) === workDay();
const ats = new Map<string, number>();
const fresh = (id: string) => Date.now() - (ats.get(id) ?? 0) < TP_MS;
type Rec = { f: File; at: number; adj?: { lay?: Lay; sent?: boolean } };
function persist(id: string) {
  const s = sets.get(id), at = Date.now(), k = TP + id;
  ats.set(id, at);
  if (!s?.files.length) { void idbDel(k); dropImg(k); return; }
  const v: Rec[] = s.files.map((f, i) => ({ f, at, adj: i ? undefined : { lay: s.lay, sent: s.sent } }));
  void idbSet(k, v); pushImg(k, v);
}
function expire(k: string) { void idbDel(k); dropImg(k); }
// Isi tersimpan -> memori. Kosong, Penerimaan lewat 24 jam, atau foto Harian dari hari kerja lain: dihapus.
function take(k: string, v: Rec[] | undefined) {
  const id = k.slice(TP.length), old = sets.get(id);
  const at = Array.isArray(v) ? Number(v[0]?.at) || 0 : 0;
  if (!at || Date.now() - at >= TP_MS || (!kept(id) && !today(at))) { if (v) expire(k); if (old) { old.files.forEach(release); sets.delete(id); } return; }
  if (old) old.files.forEach((f) => { if (!v!.some((x) => x.f === f)) release(f); });
  sets.set(id, { files: v!.map((x) => x.f), lay: v![0].adj?.lay ?? old?.lay ?? "v", sent: !!v![0].adj?.sent }); ats.set(id, at);
}
let loaded: Promise<void> | null = null;
export const loadKeptPhotos = () => (loaded ??= (async () => {
  for (const k of await idbKeys(TP)) if (!sets.has(k.slice(TP.length))) take(k, await idbGet<Rec[]>(k));
  emit();
})());
// Foto dari perangkat lain sudah masuk IndexedDB: muat ke memori.
onImgChange(async (k) => { if (k.startsWith(TP)) { take(k, await idbGet<Rec[]>(k)); emit(); } });

const bmp = new WeakMap<File, ImageBitmap | HTMLCanvasElement>();
const urls = new WeakMap<File, string>();
export const fileUrl = (f: File) => { let u = urls.get(f); if (!u) { u = URL.createObjectURL(f); urls.set(f, u); } return u; };
function release(f: File) {
  const u = urls.get(f); if (u) URL.revokeObjectURL(u); urls.delete(f);
  const b = bmp.get(f); if (b && "close" in b) b.close(); bmp.delete(f);
}
async function drawable(f: File) {
  const hit = bmp.get(f); if (hit) return hit;
  let b: ImageBitmap | HTMLCanvasElement = await createImageBitmap(f);
  const m = Math.max(b.width, b.height);
  if (m > 1600) {
    const s = 1600 / m, c = document.createElement("canvas");
    c.width = Math.round(b.width * s); c.height = Math.round(b.height * s);
    c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height); (b as ImageBitmap).close(); b = c;
  }
  bmp.set(f, b); return b;
}

export const usePhotos = (id: string, lay: Lay = "v"): PhotoSet => {
  const s = useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => get(id), () => EMPTY);
  return s === EMPTY ? { ...EMPTY, lay } : s;
};
const sub = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
// Dipakai komponen yang perlu tampil ulang setiap ada foto berubah di form mana pun (mis. tombol "Kirim berikutnya").
export const usePhotoVersion = () => useSyncExternalStore(sub, () => ver, () => 0);
export const peekPhotos = (id: string) => get(id);
export const photoCount = (id: string) => get(id).files.length;
// Hemat ruang (IndexedDB + server sinkron): foto kamera dikecilkan ke sisi terpanjang 1600 px (ukuran yang dipakai saat
// disusun jadi satu gambar, jadi hasil kiriman tidak berubah), JPEG 0.85. Foto yang sudah kecil dipakai apa adanya.
async function shrink(f: File): Promise<File> {
  try {
    const b = await createImageBitmap(f), m = Math.max(b.width, b.height);
    if (m <= 1600 && f.size < 600_000) { b.close(); return f; }
    const k = Math.min(1, 1600 / m), c = document.createElement("canvas");
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height); b.close();
    const o = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return o && o.size < f.size ? new File([o], f.name.replace(/\.[^.]*$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }   // format yang tidak bisa dibaca peramban: simpan aslinya
}
export async function addPhotos(id: string, fs: Iterable<File>, defLay: Lay = "v") {
  const add = await Promise.all([...fs].filter((f) => f.type.startsWith("image/")).map(shrink));
  if (!add.length) return;
  const cur = sets.get(id);
  sets.set(id, { files: [...(cur?.files ?? []), ...add], lay: cur?.lay ?? defLay, sent: false }); persist(id); emit();
}
export function removePhoto(id: string, i: number) {
  const s = get(id), f = s.files[i]; if (!f) return;
  release(f); put(id, { files: s.files.filter((_, k) => k !== i), sent: false });
}
export function movePhoto(id: string, i: number) {
  const fs = get(id).files.slice(); if (i < 1 || i >= fs.length) return;
  [fs[i - 1], fs[i]] = [fs[i], fs[i - 1]]; put(id, { files: fs });
}
// Pergantian hari: foto form Harian dibuang, kecuali foto Penerimaan Barang yang belum 24 jam.
export function clearAllPhotos() {
  sets.forEach((s, id) => {
    if (kept(id) && fresh(id)) return;
    s.files.forEach(release); sets.delete(id);
    expire(TP + id);
  });
  emit();
}
export const setLay = (id: string, lay: Lay) => put(id, { lay });
export const markSent = (id: string, sent = true) => put(id, { sent });
// Hasil scan menjadi Foto 1; hasil scan sebelumnya (nama berawalan "scan-") diganti.
export function setScan(id: string, f: File, defLay: Lay = "v") {
  const s = get(id), keep = s.files.filter((x) => { if (x.name.startsWith("scan-")) { release(x); return false; } return true; });
  sets.set(id, { files: [f, ...keep], lay: sets.get(id)?.lay ?? defLay, sent: false }); persist(id); emit();
}

// Susun semua foto jadi satu gambar JPEG: atas-bawah, berjajar, atau kolase 2 kolom.
export async function buildImage(files: File[], lay: Lay): Promise<Blob | null> {
  if (!files.length) return null;
  const im = await Promise.all(files.map(drawable)), G = 8;
  if (im.length === 1) lay = "v";   // satu foto: dipakai utuh, tidak dipotong jadi kotak kolase
  let W = 0, H = 0; const pos: [number, number, number, number][] = [];
  if (lay === "g") {
    // Kolase 2 kolom (kotak, dipotong rapi). Foto terakhir yang sendirian dipasang selebar kolase dengan bentuk aslinya.
    const cw = 540, n = im.length, odd = n % 2 === 1; W = cw * 2 + G;
    im.forEach((_, i) => { if (!(odd && i === n - 1)) pos.push([(i % 2) * (cw + G), (i >> 1) * (cw + G), cw, cw]); });
    H = (n >> 1) * (cw + G) - (odd ? 0 : G);
    if (odd) { const last = im[n - 1], h = Math.round((last.height * W) / last.width); pos.push([0, H, W, h]); H += h; }
  } else if (lay === "v") {
    W = 1080; let y = 0; im.forEach((i) => { const x = Math.round((i.height * W) / i.width); pos.push([0, y, W, x]); y += x + G; }); H = y - G;
  } else {
    H = 1080; let x = 0; im.forEach((i) => { const w = Math.round((i.width * H) / i.height); pos.push([x, 0, w, H]); x += w + G; }); W = x - G;
  }
  const k = Math.min(1, Math.sqrt(16e6 / (W * H))), c = document.createElement("canvas");
  c.width = Math.round(W * k); c.height = Math.round(H * k);
  const x = c.getContext("2d")!; x.scale(k, k); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
  im.forEach((i, j) => {
    const [dx, dy, dw, dh] = pos[j], s = Math.max(dw / i.width, dh / i.height), sw = dw / s, sh = dh / s;
    x.drawImage(i, (i.width - sw) / 2, (i.height - sh) / 2, sw, sh, dx, dy, dw, dh);
  });
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
}
