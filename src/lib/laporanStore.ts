"use client";
// Penyimpanan Laporan Harian di perangkat ini:
// - gambar slot (Dokumentasi, Daftar Hadir, Hygiene, Organolpetik, Kegiatan, Kode Warna, Before/After): IndexedDB kunci
//   "lap:<slot>", tidak dihapus otomatis. Form Harian, Test Food, dan poster Dinner mengisinya sendiri lewat setLapImage;
// - rekap Summary Briefing per tanggal: localStorage "tfm2_rekap", tetap ada sampai direset per bulan (resetRekapLama);
// - isian laporan: localStorage "tfm2_laporan".
// Isian laporan dan rekap ikut tersinkron ke perangkat lain pada site yang sama (lib/docsync.ts).
import { useSyncExternalStore } from "react";
import { idbDel, idbGet, idbSet } from "./idb";
import { docTouched, registerDoc } from "./docsync";
import { dropImg, onImgChange, pushImg } from "./imgsync";
import { clearAllPhotos } from "./harianPhotos";
import { briefToRekap, dailyLaporan, defaultLaporan, sanitizeLaporan, sanitizeRekap, type Laporan, type Rekap, type RekapIsi } from "./laporan";
import { todayStr } from "./text";

export const LAP_SLOTS = ["dok", "hadir", "hyg", "dok-malam", "hadir-malam", "org-Breakfast", "org-Lunch", "org-Dinner", "kegiatan", "warna", "before", "after"] as const;
export type LapSlot = (typeof LAP_SLOTS)[number];
type Rec = { blob: Blob; at: number };

const imgs = new Map<string, Rec>(), subs = new Set<() => void>();
let ver = 0, loading: Promise<void> | null = null;
const emit = () => { ver++; subs.forEach((f) => f()); };
const sub = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };

export function loadLapImages() {
  return (loading ??= (async () => {
    await rolloverLaporan();
    for (const k of LAP_SLOTS) {
      const v = await idbGet<Rec>("lap:" + k);
      if (v?.blob instanceof Blob) imgs.set(k, v);
    }
    emit();
  })());
}
export const useLapVersion = () => useSyncExternalStore(sub, () => ver, () => 0);
export const lapImage = (slot: string) => imgs.get(slot);
export async function setLapImage(slot: LapSlot, blob: Blob) {
  await rolloverLaporan();
  const rec = { blob, at: Date.now() };
  imgs.set(slot, rec); emit();
  await idbSet("lap:" + slot, rec);
  pushImg("lap:" + slot, rec);
}
export async function clearLapImage(slot: LapSlot) {
  imgs.delete(slot); emit();
  await idbDel("lap:" + slot);
  dropImg("lap:" + slot);
}
// Gambar slot diganti dari perangkat lain (lihat imgsync.ts): ambil dari IndexedDB lalu tampilkan.
onImgChange(async (k) => {
  const slot = k.slice(4);
  if (!k.startsWith("lap:") || !(LAP_SLOTS as readonly string[]).includes(slot)) return;
  const v = await idbGet<Rec>(k);
  if (v?.blob instanceof Blob) imgs.set(slot, v); else imgs.delete(slot);
  emit();
});

// ---------- pergantian hari ----------
// Setiap hari baru (pukul 00.00) gambar slot, foto form Harian, dan isian harian Laporan dikosongkan. Rekap Summary
// Briefing tetap disimpan karena itu riwayat bulanan. Pertama kali dipakai (belum ada catatan hari) tidak ada yang dihapus.
const DKEY = "tfm2_lapday";
let rolling: Promise<boolean> | null = null;
const rollSubs = new Set<() => void>();
export const onRollover = (cb: () => void) => { rollSubs.add(cb); return () => { rollSubs.delete(cb); }; };
export function rolloverLaporan(): Promise<boolean> {
  if (rolling) return rolling;
  const t = todayStr();
  let last: string | null = null;
  try { last = localStorage.getItem(DKEY); } catch { /* abaikan */ }
  if (last === t) return Promise.resolve(false);
  try { localStorage.setItem(DKEY, t); } catch { /* abaikan */ }
  if (last === null) return Promise.resolve(false);
  imgs.clear(); clearAllPhotos(); emit();
  try { saveLaporan(dailyLaporan(loadLaporan(), t)); } catch { /* abaikan */ }
  rollSubs.forEach((f) => f());
  rolling = Promise.all(LAP_SLOTS.map((k) => idbDel("lap:" + k))).then(() => true, () => true).finally(() => { rolling = null; });
  return rolling;
}

// ---------- rekap Summary Briefing ----------
const RKEY = "tfm2_rekap", LKEY = "tfm2_laporan", CKEY = "tfm2_rekap_cut";
// Bulan terakhir yang sudah direset ("YYYY-MM"): tanggal sampai bulan itu tidak dimuat lagi (juga dari perangkat lain).
export function loadRekapCut(): string { try { const v = JSON.parse(localStorage.getItem(CKEY) || '""'); return typeof v === "string" && /^\d{4}-\d{2}$/.test(v) ? v : ""; } catch { return ""; } }
export function loadRekap(): Rekap {
  try {
    const r = sanitizeRekap(JSON.parse(localStorage.getItem(RKEY) || "null")), cut = loadRekapCut();
    return cut ? Object.fromEntries(Object.entries(r).filter(([d]) => d.slice(0, 7) > cut)) : r;
  } catch { return {}; }
}
export function saveRekap(r: Rekap) { try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch { /* penyimpanan penuh */ } docTouched(); }
// Bulan sebelum bulan ini yang masih punya isian rekap ("YYYY-MM", urut).
export const rekapLama = (r: Rekap, today: string) => [...new Set(Object.keys(r).map((d) => d.slice(0, 7)))].filter((m) => m < today.slice(0, 7)).sort();
// Reset bulanan: buang rekap semua bulan sebelum bulan ini, di semua perangkat. Excel bulan-bulan itu diunduh dulu (LaporanTab).
export function resetRekapLama(today: string): Rekap {
  const [y, m] = today.split("-").map(Number), prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  try { localStorage.setItem(CKEY, JSON.stringify(prev > loadRekapCut() ? prev : loadRekapCut())); } catch { /* penyimpanan penuh */ }
  const r = loadRekap();
  saveRekap(r);
  return r;
}
export function upsertRekap(date: string, isi: Partial<RekapIsi>): Rekap {
  const r = loadRekap(), cur = r[date] ?? { jml: "", bahas: "", hasil: "" };
  const next = { ...r, [date]: { ...cur, ...isi } };
  if (!next[date].jml && !next[date].bahas && !next[date].hasil) delete next[date];
  saveRekap(next);
  return next;
}
// Dipanggil saat briefing berubah: briefing yang sudah berjumlah peserta dicatat ke rekap tanggalnya.
export function recordBriefing(b: { date: string; jml: string; materi: string[]; rev: string }) {
  const e = briefToRekap(b);
  if (e) upsertRekap(e[0], e[1]);
}

export const loadLaporan = (): Laporan => { try { return sanitizeLaporan(JSON.parse(localStorage.getItem(LKEY) || "null"), todayStr()); } catch { return defaultLaporan(todayStr()); } };
export const saveLaporan = (l: Laporan) => { try { localStorage.setItem(LKEY, JSON.stringify(l)); } catch { /* penyimpanan penuh */ } docTouched(); };

registerDoc("laporan", LKEY, loadLaporan, { bcp: true, prep: rolloverLaporan });
registerDoc("rekap", RKEY, loadRekap);
registerDoc("rekapCut", CKEY, loadRekapCut);
