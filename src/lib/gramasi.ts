// Form Gramasi Packmeal (Lunch dan Supper): 8 baris berfoto timbangan, teks untuk WhatsApp, dan nama file ZIP.
// Murni (tanpa React/DOM) supaya teksnya bisa diuji. Isiannya ikut tersinkron lewat state.pm.
import type { State } from "./report";
import { dateParts, icon, num, pad, toTitle } from "./text";

export type PMeal = "Lunch" | "Supper";
// n[i] = nama yang diketik untuk baris i (kosong = bawaan; baris 2-5 selalu mengikuti Test Food). g[i] = gramasi.
// buah = baris 8 berisi buah (nama buahnya di n[7]), kalau tidak: Agar-agar.
export type PM = { meal: PMeal; cat: string; n: string[]; g: string[]; buah: boolean };
// Isian disimpan per waktu makan, jadi pindah Lunch <-> Supper di Info umum tidak menghapus isian yang lain.
export type PMs = Partial<Record<PMeal, PM>>;
export const PM_ROWS = 8;
export const pmDefault = (meal: PMeal = "Lunch"): PM => ({ meal, cat: "CATERING PT DPS", n: Array(PM_ROWS).fill(""), g: Array(PM_ROWS).fill(""), buah: false });
// Waktu makan Gramasi = waktu makan di Info umum; null kalau Breakfast/Dinner (tidak ada packmeal).
export const pmMeal = (s: State): PMeal | null => (s.meal === "Lunch" || s.meal === "Supper" ? s.meal : null);
// Isian lama (satu PM dengan .meal) dibaca sebagai isian waktu makan itu.
export const pmAll = (s: State): PMs => { const a = s.pm as PMs | PM | undefined; return a && typeof (a as PM).meal === "string" ? { [(a as PM).meal]: a as PM } : (a as PMs) ?? {}; };
export const pmOf = (s: State, meal: PMeal = pmMeal(s) ?? "Lunch"): PM => {
  const all = pmAll(s), p = all[meal];
  const d = pmDefault(meal), pad8 = (a: unknown, v: string) => Array.from({ length: PM_ROWS }, (_, i) => (Array.isArray(a) && typeof a[i] === "string" ? (a[i] as string) : v));
  return { meal, cat: typeof p?.cat === "string" ? p.cat : Object.values(all).find((x) => typeof x?.cat === "string")?.cat ?? d.cat, n: pad8(p?.n, ""), g: pad8(p?.g, ""), buah: !!p?.buah };
};

// Gramasi standar (gram) per nomor: Rice, MC Ayam, MC Ikan, Second, Vegetable. Nomor 6-8 tanpa standar.
// Hanya untuk penanda warna di web (tidak masuk teks WhatsApp). Sesuai = gramasi di atas atau sama dengan standar.
export const STD: (number | null)[] = [300, 75, 70, 40, 100, null, null, null];
export type PRow = { no: number; name: string; gram: string; ic: string; fixed: boolean; std: number | null; ok: boolean | null }; // fixed = nama dari Test Food; ok null = belum bisa dinilai
const FALLBACK = ["🍚", "🍽️", "🍽️", "🍽️", "🍽️", "🌶️", "🍥", "🍮"];
// Posisi menu Test Food untuk baris i (1-4 = m1-m4), -1 kalau tidak ada.
export const tfIdx = (menu: { sid?: string }[], i: number) => { const k = menu.findIndex((r) => r.sid === `m${i}`); return k >= 0 ? k : i < menu.length ? i : -1; };
// Baris 1 Nasi Putih | 2-5 menu Test Food (m1-m4) | 6 Sambal | 7 Kerupuk | 8 Agar-agar atau buah.
export function pmRows(s: State, p: PM): PRow[] {
  const menu = s.md[p.meal]?.menu ?? [];
  return Array.from({ length: PM_ROWS }, (_, i) => {
    const tf = i >= 1 && i <= 4 ? menu[tfIdx(menu, i)] : undefined;
    const typed = p.n[i].trim();
    const name = tf ? tf.n.trim() : i === 7 ? (p.buah ? typed || "Buah" : "Agar-agar") : typed || ["Nasi Putih", "", "", "", "", "Sambal", "Kerupuk"][i];
    const ic = (name && icon(name)) || (i === 7 && p.buah ? "🍉" : FALLBACK[i]);
    const v = num(p.g[i]), std = STD[i];
    return { no: i + 1, name: name ? toTitle(name) : "", gram: p.g[i].trim(), ic, fixed: !!tf, std, ok: std == null || v == null ? null : v >= std };
  });
}
export const rowLabel = (r: PRow) => `${r.no} · ${r.name || "-"}${r.gram ? ` · ${r.gram} gr` : ""}`; // teks di kotak kolase

// has[i] = nomor i+1 punya foto; kalau diberikan, nomor tanpa foto tidak ditulis.
export function gramasiText(s: State, has?: boolean[]): string {
  const p = pmOf(s), d = dateParts(s.dt), M = p.meal.toUpperCase();
  const L = [`🍽️ GRAMASI PACKMEAL ${M} 🍽️`, "", `🗓️ ${d.hari}, ${pad(d.d)} ${d.m} ${d.y}`, `⏰️ Menu : ${p.meal}`, "", p.cat.trim(), ""];
  pmRows(s, p).forEach((r, i) => { if (r.name && (!has || has[i])) L.push(`${r.ic} ${r.name} : ${r.gram || "-"} gr`); });
  return L.join("\n");
}

// Nama file di dalam ZIP: "1-nasi-putih.jpg". Hanya huruf, angka, dan strip.
export const zipName = (r: PRow) => `${r.no}-${(r.name || "foto").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "foto"}.jpg`;

// Kalori porsi = gram / 100 × kkal per 100 g (dibulatkan 0,1). null kalau gram atau kkal belum ada.
export const kalOf = (gram: string, per100: number | null) => { const g = num(gram); return g == null || per100 == null ? null : Math.round(g * per100 / 10) / 10; };
