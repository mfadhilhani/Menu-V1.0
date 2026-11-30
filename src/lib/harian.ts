// Laporan harian berfoto: Daftar Hadir, Dokumentasi, Hygiene, Packmeal, dan Penerimaan Barang.
// Murni (tanpa React/DOM): keterangan gambar yang dikirim ke WhatsApp disusun di sini supaya bisa diuji.
import type { Lay } from "./harianPhotos";
import { dateParts, pad, todayStr } from "./text";

export const hariOf = (d: string) => dateParts(d).hari;
export const lng = (d: string) => { const p = dateParts(d); return `${p.d} ${p.m} ${p.y}`; };
export const dmy = (d: string) => { const [y, m, dd] = (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : todayStr()).split("-"); return `${dd}/${m}/${y.slice(2)}`; };
export const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// Shift otomatis: Pagi 05.00-16.59, Malam di luar itu.
export const shiftAt = (h: number) => (h >= 5 && h < 17 ? "Pagi" : "Malam");

export type FormId = "hadir" | "dok" | "hyg" | "pack";
// Foto Dokumentasi dan Daftar Hadir disimpan terpisah per shift, jadi isian jam 18.00 ke atas (Malam) tidak bercampur
// dengan foto Pagi dan masuk ke slide Shift Malam di Laporan.
export const photoId = (id: FormId, shift: string) => ((id === "dok" || id === "hadir") && shift === "Malam" ? id + "-malam" : id);
export type FormVals = { date: string; site: string; shift: string; time: string };
export type FormDef = { id: FormId; nav: string; title: string; fields: ("date" | "site" | "shift" | "time")[]; lay: Lay; cap: (v: FormVals) => string };
const site = (v: FormVals) => v.site.trim() || "BCP";
export const FORMS: FormDef[] = [
  { id: "hadir", nav: "Daftar Hadir", title: "Daftar Hadir Safety Briefing", fields: ["date", "site", "shift"], lay: "v", cap: (v) => `Daftar Hadir Safety Briefing tgl ${dmy(v.date)} site ${site(v)} Shift ${v.shift}` },
  { id: "dok", nav: "Dokumentasi", title: "Dokumentasi Safety Briefing", fields: ["date", "site", "shift"], lay: "v", cap: (v) => `Dokumentasi Safety Briefing tgl ${dmy(v.date)} site ${site(v)} Shift ${v.shift}` },
  { id: "hyg", nav: "Hygiene", title: "Daily Inspection Personal Hygiene Sanitasi", fields: ["date", "site"], lay: "h", cap: (v) => `Daily Inspection Personal Hygiene Sanitasi tgl ${dmy(v.date)} site ${site(v)}` },
  { id: "pack", nav: "Packmeal", title: "Pengantaran Packmeal", fields: ["date", "time"], lay: "v", cap: (v) => `Pengantaran Packmeal ${hariOf(v.date)}, ${lng(v.date)} Pukul ${v.time.replace(":", ".")}wita` },
];

// ---- Penerimaan Barang ----
export type Rep = { name: string; lay: Lay; cap: (site: string, date: string) => string };
export type Grp = { key: string; label: string; reps?: Rep[] };   // tanpa reps = segera hadir
const fz = (m: string): Rep[] => [
  { name: "Penerimaan", lay: "v", cap: (s, d) => `Penerimaan Frozen Material (${m}) Site ${s} ${lng(d)}` },
  { name: "Pengecekan Suhu, Exp & Kualitas", lay: "g", cap: (s, d) => `Pengecekan Suhu, Exp, dan Kualitas Frozen Material (${m}) Site ${s} ${lng(d)}` },
];
const vc = (t: string) => (s: string, d: string) => `${t} Fresh Raw Material Site ${s}\n${hariOf(d)}, ${lng(d)}`;
const veg: Rep[] = [
  { name: "Penerimaan", lay: "h", cap: vc("Penerimaan") },
  { name: "Pengecekan Kualitas", lay: "g", cap: vc("Pengecekan Kualitas") },
  { name: "Pencucian", lay: "g", cap: vc("Pencucian") },
];
export const SUHU = ["Frozen", "Chilled", "Dry"] as const;
export type Suhu = (typeof SUHU)[number];
export const BARANG: Record<Suhu, Grp[]> = {
  Frozen: [{ key: "poultry", label: "Poultry", reps: fz("Poultry") }, { key: "ikan", label: "Ikan", reps: fz("Ikan") }, { key: "beef", label: "Beef" }, { key: "dairy", label: "Dairy & Lainnya" }],
  Chilled: [{ key: "veg", label: "Sayur & Buah", reps: veg }, { key: "dairy", label: "Dairy" }, { key: "ikan", label: "Ikan" }],
  Dry: [{ key: "dry", label: "Dry" }],
};
