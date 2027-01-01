// Penyusun teks laporan (port dari versi HTML).
import type { Days } from "./days";
import type { PMs } from "./gramasi";
import type { ImgMap } from "./imgref";
import { dateParts, fmt, icon, num, pad, siteKeyOf, siteLabel, toTitle } from "./text";

// k = keterangan bebas (format lama, mis. "Ok"). Format baru, nilai 1-5 (bawaan 5): sc = Rasa, st = Tampilan, sh = Higiene.
export type TF = { id: string; n: string; k: string; sc?: number; st?: number; sh?: number; sid?: string };
export type KR = { id: string; n: string; kkal: string; gram: string; ic?: string; sid?: string; pf?: boolean };
export type Slot = { id: string; n: string; kkal: string; desc: string; sid?: string };
export type MealKey = "Breakfast" | "Lunch" | "Dinner" | "Supper";
export type MealData = { menu: TF[]; snack: TF[]; buah: TF[]; rows: KR[]; slots: Slot[] };
export type Origin = "menu" | "snack" | "buah" | "rows" | "slots";
export type FoodLite = { nama: string; kkal: number | null; deskripsi: string; ikon: string };
// Sinkronisasi baris yang sid-nya sama (nama, kalori, dan data dari Sheet) di semua daftar pada waktu makan yang sedang dipilih.
export type Sync = {
  name: (origin: Origin, sid: string, v: string) => void;
  food: (sid: string, f: FoodLite) => void;
  kkal: (sid: string, v: string) => void;
};
export type State = {
  tab: "tf" | "kal" | "gram" | "his" | "har" | "trm" | "scn" | "lap";
  pukul: boolean; jam: string; zona: string;
  mealAuto: boolean; jn: string; live: boolean; liveMenu: string; dt: string; meal: string; site: string; sxi: string; ks: string;
  ksite: string; camp: string; rule: boolean;
  tfFmt: 1 | 2;                       // format laporan Test Food: 2 = nilai 1-5 (bawaan), 1 = keterangan bebas (lama)
  md: Record<MealKey, MealData>;
  tema?: string;                      // nama menu untuk jenis selain Reguler, mis. "Mie Aceh" -> "Tematik Mie Aceh"
  pm?: PMs;                           // isian form Gramasi Packmeal per Lunch/Supper (lib/gramasi.ts)
  fn?: string;                        // nama pelaksana di Food Sample Record (lib/foodSample.ts)
  pl?: Record<string, string>;        // tulisan pengganti BREAKFAST/DINNER (poster tema & sampul video tema); kosong = nama waktu makan. Tidak terbawa ke hari berikutnya (lib/local.ts)
  pt?: Record<string, number>;        // desain: "<Meal>" = poster biasa, "<Meal>-kolase" = poster kode warna; 0 = asli (bawaan), 1-3 = tema (lib/canvas.ts)
  days?: Days;                        // isian menu tanggal lain (lib/days.ts)
  img?: ImgMap;                       // daftar gambar yang tersinkron lewat Vercel Blob (lihat lib/imgsync.ts)
};
// Bagian isian yang disinkronkan per site. Tab yang dibuka dan pilihan site milik perangkat masing-masing.
export const synced = (s: State) => {
  const { tab, site, sxi, ...rest } = s;
  void tab; void site; void sxi;
  return rest;
};
export const DEFAULT_SITE = "BCP";
export const KS = { 1: "Makanan dalam kondisi layak untuk dikonsumsi", 2: "Makanan layak untuk dikonsumsi" } as const;
export const SKOR: [number, string][] = [[5, "Baik Sekali"], [4, "Baik"], [3, "Cukup"], [2, "Kurang"], [1, "Sangat Kurang"]];
export const ASPEK = [["sc", "Rasa"], ["st", "Tampilan"], ["sh", "Higiene"]] as const;
export type Aspek = (typeof ASPEK)[number][0];
const nilai = (v?: number) => (v && v >= 1 && v <= 5 ? Math.round(v) : 5);
export const skorOf = (r: TF, k: Aspek = "sc") => nilai(r[k]);
export const cur = (s: State): MealData => s.md[s.meal as MealKey] ?? s.md.Breakfast;
export const LIMIT = 1800;
const EXC = /sambal|sambel|kerupuk|krupuk/i;

export const siteName = (s: State) => (s.site === "__x" ? s.sxi.trim() || "-" : s.site);
// "Site BCP"; nama yang sudah berawalan "Site" tidak digandakan; site Lainnya yang belum diberi nama tidak ditulis ("Site -").
const siteText = (s: State, kata = "Site") => siteLabel(s.site === "__x" ? s.sxi : s.site, kata);
const withSite = (head: string, t: string) => (t ? `${head} ${t}` : head);
// Kunci site ("" kalau site Lainnya belum diberi nama). Site bawaan (BCP) memakai desain poster asli.
export const siteKey = (s: Pick<State, "site" | "sxi">) => siteKeyOf(s.site === "__x" ? s.sxi : s.site);
export const isDefaultSite = (s: Pick<State, "site" | "sxi">) => siteKey(s) === siteKeyOf(DEFAULT_SITE);
// Baris Live Cooking: hanya untuk Dinner (kosong kalau bukan Dinner, tidak dicentang, atau belum diisi).
const liveText = (s: State) => (s.meal === "Dinner" && s.live && s.liveMenu.trim() ? toTitle(s.liveMenu) : "");
// Baris jenis menu + namanya, mis. "Tematik Mie Aceh" (kosong untuk Reguler atau kalau namanya belum diisi).
const temaText = (s: State) => { const jn = s.jn.trim(); return jn && jn.toLowerCase() !== "reguler" && s.tema?.trim() ? `${jn} ${toTitle(s.tema)}` : ""; };
// Baris "Pukul" (hanya kalau dicentang dan jamnya valid), format "10.34 WITA".
const pukulText = (s: State) => (s.pukul && /^\d{1,2}:\d{2}$/.test(s.jam) ? `${s.jam.replace(":", ".")} ${s.zona}` : "");
const dateText = (s: State, baku = false) => { const p = dateParts(s.dt, baku); return `${p.hari}, ${pad(p.d)} ${p.m} ${p.y}`; };

// Format lama: "1. Nasi Putih: Ok"
function lines(arr: TF[], always: boolean) {
  const a = arr.filter((i) => i.n.trim());
  return a.map((i, x) => (always || a.length > 1 ? `${x + 1}. ` : "") + toTitle(i.n) + ": " + i.k.trim()).join("\n");
}
// Format baru: "1. Nasi Putih : 5" (nilai = Rasa saja)
function lines2(arr: TF[], always: boolean) {
  const a = arr.filter((i) => i.n.trim());
  return a.map((i, x) => (always || a.length > 1 ? `${x + 1}. ` : "") + toTitle(i.n) + " : " + skorOf(i)).join("\n");
}
function extras(s: State, fn: (arr: TF[], always: boolean) => string) {
  if (s.meal !== "Dinner") return "";
  let t = "";
  ([["Snack", cur(s).snack], ["Buah", cur(s).buah]] as [string, TF[]][]).forEach(([h, arr]) => {
    const l = fn(arr, false);
    if (l) t += `\n\n*${h}*\n${l}`;
  });
  return t;
}
function testFoodV1(s: State) {
  const live = liveText(s), tema = temaText(s);
  const t = `*${("Test Food Menu " + s.jn.trim()).trim()}*\n${tema ? `*${tema}*\n` : ""}${live ? `*Live Cooking : ${live}*\n` : ""}*${dateText(s)}*${pukulText(s) ? `\n*Pukul : ${pukulText(s)}*` : ""}\n\n*${withSite("Menu " + s.meal, siteText(s))}*\n${lines(cur(s).menu, true)}`;
  return `${t}${extras(s, lines)}\n\n*Kesimpulan :*\n${s.ks.trim()}`;
}
// Format baru (bawaan): nilai 1-5 per menu, keterangan nilai, lalu kesimpulan satu baris.
// Jenis menu hanya ditulis di judul kalau bukan "Reguler" (contoh format dari pengguna: "*Test Food Menu*").
function testFoodV2(s: State) {
  const live = liveText(s), tema = temaText(s), jn = s.jn.trim();
  const judul = "Test Food Menu" + (jn && jn.toLowerCase() !== "reguler" ? ` ${jn}` : "");
  const t = `*${judul}*\n${tema ? `*${tema}*\n` : ""}${live ? `*Live Cooking : ${live}*\n` : ""}*${dateText(s, true)}*${pukulText(s) ? `\n*Pukul : ${pukulText(s)}*` : ""}\n\n*${withSite("Menu " + s.meal, siteText(s))}*\n${lines2(cur(s).menu, true)}`;
  const ket = "Ket:\n" + SKOR.map(([n, l]) => `* ${n} : ${l}`).join("\n");
  return `${t}${extras(s, lines2)}\n\n${ket}\n\nKesimpulan : ${s.ks.trim()}`;
}
export const testFoodReport = (s: State) => (s.tfFmt === 1 ? testFoodV1(s) : testFoodV2(s));
// Menu yang nilainya 2 ke bawah (format baru), untuk mengingatkan supaya kesimpulan diperiksa.
export function lowScores(s: State) {
  if (s.tfFmt === 1) return [];
  const d = cur(s), all = [...d.menu, ...(s.meal === "Dinner" ? [...d.snack, ...d.buah] : [])];
  return all.filter((r) => r.n.trim() && skorOf(r) <= 2).map((r) => toTitle(r.n));
}

// porsi = hitung memakai gram tiap baris (hanya di web). Tanpa porsi = per 100 g, seperti laporan WhatsApp.
export function kaloriInfo(s: State, porsi = false) {
  const rows = cur(s).rows.filter((r) => r.n.trim()).map((r) => ({ ...r, kv: num(r.kkal), gv: porsi ? num(r.gram) ?? 100 : 100 }));
  const all = rows.reduce((a, r) => a + (r.kv != null ? (r.kv * r.gv) / 100 : 0), 0);
  const skip = s.rule && all >= LIMIT;
  const tot = rows.reduce((a, r) => a + (r.kv != null && !(skip && EXC.test(r.n)) ? (r.kv * r.gv) / 100 : 0), 0);
  return { rows, all, tot, skip };
}
export function kaloriReport(s: State) {
  const { rows, tot } = kaloriInfo(s);
  const p = dateParts(s.dt);
  const L = [`🍽️ Menu ${s.meal} ${s.ksite} 🍽️`, `✨ ${p.hari} ${pad(p.d)} ${p.m} ${p.y} ✨`, ...(s.camp.trim() ? [`🌈 ${s.camp.trim()} 🌈`] : []), `💫 Menu ${s.jn.trim()} 💫`, ...(temaText(s) ? [`🌟 ${temaText(s)} 🌟`] : []), ...(liveText(s) ? [`👩‍🍳 Live Cooking : ${liveText(s)} 👩‍🍳`] : []), "", "🍽️Kalori Persaji 100 gram🍽️", ""];
  rows.forEach((r) => {
    const e = r.ic || icon(r.n) || "🍽️", nm = toTitle(r.n);
    if (r.kv == null) { L.push(`${e} ${nm}`, ""); return; }
    L.push(`${e} ${nm} (${fmt(r.kv)} kkal)`, "");
  });
  L.push(`Total Kalori = ${fmt(tot)}kkal`, "", "🌹Selamat Menikmati 🌹");
  return L.join("\n");
}
export function warnaMessage(s: State) {
  const p = dateParts(s.dt);
  return `${withSite("Kode warna makanan " + s.meal, siteText(s, "site"))}\n${p.hari}, ${pad(p.d)} ${p.m} ${p.y}`;
}

// Kolom yang belum diisi, untuk konfirmasi sebelum mengirim. tab "tf" = Test Food, "kal" = Menu & Kalori.
export function emptyFields(s: State, tab: "tf" | "kal"): string[] {
  const d = cur(s), out: string[] = [], jn = s.jn.trim();
  if (!jn) out.push("Jenis menu (Info umum)");
  else if (jn.toLowerCase() !== "reguler" && !s.tema?.trim()) out.push(`Nama menu ${jn} (Info umum)`);
  if (s.meal === "Dinner" && s.live && !s.liveMenu.trim()) out.push("Menu Live Cooking (Info umum)");
  const names = (l: { n: string }[], what: string) => l.forEach((r, i) => { if (!r.n.trim()) out.push(`Nama ${what} ${i + 1}`); });
  if (tab === "tf") {
    if (!d.menu.length) out.push("Daftar menu masih kosong");
    names(d.menu, "menu");
    if (s.meal === "Dinner") { names(d.snack, "snack"); names(d.buah, "buah"); }
    if (s.pukul && !s.jam) out.push("Jam (Pukul)");
    if (!s.ks.trim()) out.push("Kesimpulan");
  } else {
    if (!d.rows.length) out.push("Daftar makanan masih kosong");
    d.rows.forEach((r, i) => { if (!r.n.trim()) out.push(`Nama makanan ${i + 1}`); else if (num(r.kkal) == null) out.push(`Kalori ${toTitle(r.n)}`); });
    if (s.meal === "Breakfast" || s.meal === "Dinner") names(d.slots, "menu poster");
  }
  return out;
}
