"use client";
// Penyimpanan Laporan Harian di perangkat ini:
// - gambar slot (Organolpetik, Kegiatan, Kode Warna, Before/After): IndexedDB kunci "lap:<slot>", tidak dihapus otomatis;
// - rekap Summary Briefing per tanggal: localStorage "tfm2_rekap";
// - isian laporan: localStorage "tfm2_laporan".
import { useSyncExternalStore } from "react";
import { idbDel, idbGet, idbSet } from "./idb";
import { briefToRekap, defaultLaporan, sanitizeLaporan, sanitizeRekap, type Laporan, type Rekap, type RekapIsi } from "./laporan";
import { todayStr } from "./text";

export const LAP_SLOTS = ["dok-malam", "hadir-malam", "org-Breakfast", "org-Lunch", "org-Dinner", "kegiatan", "warna", "before", "after"] as const;
export type LapSlot = (typeof LAP_SLOTS)[number];
type Rec = { blob: Blob; at: number };

const imgs = new Map<string, Rec>(), subs = new Set<() => void>();
let ver = 0, loading: Promise<void> | null = null;
const emit = () => { ver++; subs.forEach((f) => f()); };
const sub = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };

export function loadLapImages() {
  return (loading ??= (async () => {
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
  const rec = { blob, at: Date.now() };
  imgs.set(slot, rec); emit();
  await idbSet("lap:" + slot, rec);
}
export async function clearLapImage(slot: LapSlot) {
  imgs.delete(slot); emit();
  await idbDel("lap:" + slot);
}

// ---------- rekap Summary Briefing ----------
const RKEY = "tfm2_rekap", LKEY = "tfm2_laporan";
export function loadRekap(): Rekap { try { return sanitizeRekap(JSON.parse(localStorage.getItem(RKEY) || "null")); } catch { return {}; } }
export function saveRekap(r: Rekap) { try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch { /* penyimpanan penuh */ } }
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
export const saveLaporan = (l: Laporan) => { try { localStorage.setItem(LKEY, JSON.stringify(l)); } catch { /* penyimpanan penuh */ } };
