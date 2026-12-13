// Isian menu per tanggal. Tanggal yang sedang dibuka (s.dt) ada di bagian utama State (md, tema, live, liveMenu);
// tanggal lain disimpan di s.days. Isian tersimpan sampai KEEP hari setelah tanggalnya lalu dihapus, dan tanggal
// mendatang bisa diisi lebih dulu. Ikut tersinkron antar perangkat bersama draf.
import { fillMealPattern, initMD } from "./pattern";
import type { MealData, MealKey, State } from "./report";

export const KEEP = 7;
export type DayData = { md: Record<MealKey, MealData>; tema: string; live: boolean; liveMenu: string };
export type Days = Record<string, DayData>;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const addDays = (d: string, n: number) => {
  const [y, m, dd] = d.split("-").map(Number), t = new Date(Date.UTC(y, m - 1, dd + n));
  return t.toISOString().slice(0, 10);
};
export const dayOf = (s: Pick<State, "md" | "tema" | "live" | "liveMenu">): DayData => ({ md: s.md, tema: s.tema ?? "", live: !!s.live, liveMenu: s.liveMenu ?? "" });
export const freshDay = (): DayData => ({ md: initMD(), tema: "", live: false, liveMenu: "" });

// Buang tanggal yang lebih dari KEEP hari lalu dan data rusak.
export function prune(days: unknown, today: string): Days {
  const out: Days = {}, cut = addDays(today, -KEEP);
  if (!days || typeof days !== "object") return out;
  for (const [k, v] of Object.entries(days as Record<string, unknown>)) {
    const d = v as Partial<DayData> | null;
    if (!DATE.test(k) || k < cut || !d || typeof d !== "object" || !d.md || typeof d.md !== "object") continue;
    out[k] = { md: fillMealPattern(d.md), tema: typeof d.tema === "string" ? d.tema : "", live: d.live === true, liveMenu: typeof d.liveMenu === "string" ? d.liveMenu : "" };
  }
  return out;
}

// Pindah ke tanggal lain: isian tanggal yang terbuka disimpan, isian tanggal tujuan dibuka (atau pola kosong).
// shortcut: dua perangkat yang mengisi tanggal berbeda pada saat bersamaan bisa saling menimpa isian utama; cukup
// selama satu site biasanya mengisi tanggal yang sama, ubah ke penyimpanan per tanggal penuh kalau itu sering terjadi.
export function switchDay(s: State, to: string, today: string): State {
  if (!DATE.test(to) || to === s.dt) return s;
  const days = prune({ ...s.days, [s.dt]: dayOf(s) }, today);
  const next = days[to] ?? freshDay();
  delete days[to];
  return { ...s, ...next, dt: to, days };
}

// Hari baru: isian hari sebelumnya disimpan di days, isian hari ini dibuka kalau sudah pernah diisi lebih dulu.
export function rollDays(old: Partial<State>, today: string): { open: DayData | null; days: Days } {
  const days = prune({ ...(old.days ?? {}), ...(old.md && old.dt ? { [old.dt]: dayOf(old as State) } : {}) }, today);
  const open = days[today] ?? null;
  delete days[today];
  return { open, days };
}
