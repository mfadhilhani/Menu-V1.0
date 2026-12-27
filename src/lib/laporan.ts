// Laporan "Safety Daily Report DPS": 6 slide (sampul, P5M & presensi, Safe Day & Summary Briefing, Daily Activity,
// Daily Inspeksi, penutup). Murni (tanpa React/DOM): isian disusun jadi deskripsi slide (koordinat dalam poin, 1440 x 810)
// yang digambar oleh dua penyaji berbeda (PPTX dan canvas untuk PDF), jadi hasil keduanya sama.
import { BULAN } from "./text";

export const SLIDE_W = 1440, SLIDE_H = 810;
const pad2 = (n: number) => String(n).padStart(2, "0");

// ---------- data ----------
export type RekapIsi = { jml: string; bahas: string; hasil: string };
export type Rekap = Record<string, RekapIsi>;                    // kunci: tanggal YYYY-MM-DD
export type RekapRow = RekapIsi & { date: string };

export type Laporan = {
  date: string; shift: "Pagi" | "Malam";   // shift inspeksi (slide 5)
  malam: boolean;                          // ada shift malam: tambah slide "P5M & Presensi Shift Malam" setelah slide 2
  safe: { day: string; hours: string; lti: string };
  kegiatan: { on: boolean; judul: string };
  area: string; lokasi: string; observer: string; pengawas: string;
  jenis: "negatif" | "positif"; temuan: string; tindakan: string; status: "Close" | "Open";
  judul: Record<string, string>;           // judul kotak Daily Activity (slide 4) per gambar; bawaan = ACT
};
export const defaultLaporan = (today: string): Laporan => ({
  date: today, shift: "Pagi", malam: false, safe: { day: "577", hours: "17920", lti: "Never" },
  kegiatan: { on: false, judul: "Minggu bersih (operasi semut) site BCP" },
  area: "BCP – Monitoring Area Camp Pelangi", lokasi: "BCP Camp Pelangi", observer: "Fadhil", pengawas: "",
  jenis: "negatif", temuan: "", tindakan: "", status: "Close",
  judul: Object.fromEntries(ACT),
});
// Isian laporan hari baru: kembali ke isian bawaan (permintaan pengguna: semua default tiap ganti hari).
export const dailyLaporan = (_prev: Laporan, today: string): Laporan => defaultLaporan(today);
const s = (v: unknown, d: string, max = 200) => (typeof v === "string" ? v.slice(0, max) : d);
export function sanitizeLaporan(raw: unknown, today: string): Laporan {
  const d = defaultLaporan(today);
  if (!raw || typeof raw !== "object") return d;
  const x = raw as Record<string, unknown>;
  const safe = (x.safe ?? {}) as Record<string, unknown>, keg = (x.kegiatan ?? {}) as Record<string, unknown>;
  return {
    date: typeof x.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : d.date,
    shift: x.shift === "Malam" ? "Malam" : "Pagi", malam: x.malam === true,
    safe: { day: s(safe.day, d.safe.day, 8), hours: s(safe.hours, d.safe.hours, 10), lti: s(safe.lti, d.safe.lti, 20) },
    kegiatan: { on: keg.on === true, judul: s(keg.judul, d.kegiatan.judul, 100) },
    area: s(x.area, d.area, 100), lokasi: s(x.lokasi, d.lokasi, 100), observer: s(x.observer, d.observer, 60), pengawas: s(x.pengawas, d.pengawas, 60),
    jenis: x.jenis === "positif" ? "positif" : "negatif", temuan: s(x.temuan, "", 400), tindakan: s(x.tindakan, "", 400), status: x.status === "Open" ? "Open" : "Close",
    judul: Object.fromEntries(ACT.map(([k, def]) => [k, s((x.judul as Record<string, unknown> | undefined)?.[k], def, 100)])),
  };
}

// ---------- rekap Summary Briefing ----------
export const tglPanjang = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return `${pad2(dd)} ${BULAN[m - 1]} ${y}`; };
// Nama berkas: "Safety Daily Report DPS 01 November 2026" (PPTX dan PDF) dan "Summary Briefing November 26" (Excel).
export const laporanName = (d: string) => `Safety Daily Report DPS ${tglPanjang(d)}`;
export const rekapName = (d: string) => { const [y, m] = d.split("-").map(Number); return `Summary Briefing ${BULAN[m - 1]} ${String(y).slice(2)}`; };
export const periode = (d: string) => { const [y, m] = d.split("-").map(Number); return `${BULAN[m - 1]} ${y}`; };
export const jmlText = (j: string) => (j.trim() ? `${j.trim()} Orang` : "");
export const daysInMonth = (d: string) => { const [y, m] = d.split("-").map(Number); return new Date(y, m, 0).getDate(); };
// Semua tanggal pada bulan dari `date` sampai hari ke-`upto` (bawaan seluruh bulan).
export function rekapRows(rekap: Rekap, date: string, upto = daysInMonth(date)): RekapRow[] {
  const ym = date.slice(0, 7);
  return Array.from({ length: Math.min(upto, daysInMonth(date)) }, (_, i) => {
    const d = `${ym}-${pad2(i + 1)}`, r = rekap[d];
    return { date: d, jml: r?.jml ?? "", bahas: r?.bahas ?? "", hasil: r?.hasil ?? "" };
  });
}
// Baris yang tampil di slide 3: dari tanggal 1 sampai tanggal laporan (tabel "bertambah" tiap hari, seperti potongan
// Excel), minimal 7 baris di awal bulan. Hari yang belum lewat tampil kosong. Excel memuat sebulan penuh.
export function rekapWindow(rekap: Rekap, date: string, max = 31): RekapRow[] {
  const day = Number(date.slice(8, 10)) || 1, last = Math.min(Math.max(day, 7), daysInMonth(date));
  return rekapRows(rekap, date, last).slice(Math.max(0, last - max));
}
// Baris tabel Summary Briefing di slide 3: hanya tanggal yang sudah terisi (bulan laporan, sampai tanggal laporan),
// paling banyak 7 terbaru.
export const rekapSlide = (rekap: Rekap, date: string, max = 7): RekapRow[] =>
  rekapRows(rekap, date, Number(date.slice(8, 10)) || 1).filter((r) => r.jml.trim() || r.bahas.trim() || r.hasil.trim()).slice(-max);
// Briefing yang sudah punya jumlah peserta dicatat ke rekap: pembahasan = materi terakhir, hasil = review kerja.
export function briefToRekap(b: { date: string; jml: string; materi: string[]; rev: string }): [string, RekapIsi] | null {
  if (!b.jml.trim() || !b.materi.length) return null;
  return [b.date, { jml: b.jml.trim(), bahas: b.materi[b.materi.length - 1], hasil: b.rev.trim() }];
}
export function sanitizeRekap(raw: unknown): Rekap {
  const out: Rekap = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    out[k] = { jml: s(o.jml, "", 6).replace(/\D/g, ""), bahas: s(o.bahas, "", 200), hasil: s(o.hasil, "", 40) };
  }
  return out;
}

// ---------- deskripsi slide ----------
export type Box = {
  t: "box"; x: number; y: number; w: number; h: number; fill?: string; line?: boolean;
  text?: string; size?: number; bold?: boolean; color?: string; align?: "l" | "c" | "r"; valign?: "t" | "m" | "b"; font?: "Arial" | "Calibri"; pad?: number;
  tb?: string;   // kotak dengan tb yang sama = sel satu tabel: di PPTX jadi tabel asli (mudah diedit), di PDF tetap kotak
};
export type Pic = { t: "img"; key: string; x: number; y: number; w: number; h: number };
export type El = Box | Pic;
export type Slide = { bg: string; els: El[] };
export type Dim = { w: number; h: number };
export type Dims = Record<string, Dim | undefined>;   // ukuran asli gambar tiap kunci (kunci tanpa gambar = tidak ada)

export const IMG = { dok: "dok", hadir: "hadir", dokMalam: "dok-malam", hadirMalam: "hadir-malam", hyg: "hyg", orgBreakfast: "org-Breakfast", orgLunch: "org-Lunch", orgDinner: "org-Dinner", kegiatan: "kegiatan", warna: "warna", before: "before", after: "after" } as const;
// Kotak Daily Activity: gambar dan judul bawaannya (judul bisa diganti di tab Laporan; kegiatan memakai nama kegiatannya).
export const ACT: [string, string][] = [
  [IMG.hyg, "Daily personal hygiene inspection"], [IMG.orgBreakfast, "Organolpetik Breakfest"], [IMG.orgLunch, "Organolpetik Lunch"],
  [IMG.orgDinner, "Organolpetik Dinner"], [IMG.warna, "Kode Warna Makanan Dinner"],
];
export const BG = ["cover.jpg", "bg-2.png", "bg-3.png", "bg-4.png", "bg-5.png", "bg-6.png"];

// Kotak-kotak satu tabel (tb sama) -> kisi tabel: lebar kolom, tinggi baris, dan letak tiap kotak (baris, kolom, rentang).
// Garis kisi diambil dari semua tepi kotak, jadi kotak yang melebar ke dua kolom (mis. "HARI KERJA AMAN") jadi sel gabungan.
export type Grid = { x: number; y: number; colW: number[]; rowH: number[]; cells: { r: number; c: number; rs: number; cs: number; box: Box }[] };
export function gridOf(boxes: Box[]): Grid {
  const key = (v: number) => Math.round(v * 100) / 100;
  const edges = (a: number[]) => [...new Set(a.map(key))].sort((p, q) => p - q);
  const xs = edges(boxes.flatMap((b) => [b.x, b.x + b.w])), ys = edges(boxes.flatMap((b) => [b.y, b.y + b.h]));
  const at = (e: number[], v: number) => e.indexOf(key(v));
  return {
    x: xs[0], y: ys[0], colW: xs.slice(1).map((v, i) => v - xs[i]), rowH: ys.slice(1).map((v, i) => v - ys[i]),
    cells: boxes.map((box) => {
      const r = at(ys, box.y), c = at(xs, box.x);
      return { r, c, rs: at(ys, box.y + box.h) - r, cs: at(xs, box.x + box.w) - c, box };
    }),
  };
}

// Gambar dimuat utuh (tanpa terpotong) dan ditaruh di tengah kotak.
export function fit(d: Dim, x: number, y: number, w: number, h: number): { x: number; y: number; w: number; h: number } {
  const k = Math.min(w / d.w, h / d.h), pw = d.w * k, ph = d.h * k;
  return { x: x + (w - pw) / 2, y: y + (h - ph) / 2, w: pw, h: ph };
}
const pic = (els: El[], dims: Dims, key: string, x: number, y: number, w: number, h: number) => {
  const d = dims[key]; if (d) els.push({ t: "img", key, ...fit(d, x, y, w, h) });
};
const title = (text: string): Box => ({ t: "box", x: 39.8, y: 18.8, w: 1286, h: 65.9, text, size: 40, bold: true, valign: "m", font: "Arial", pad: 0 });

export function buildSlides(L: Laporan, rows: RekapRow[], dims: Dims): Slide[] {
  const out: Slide[] = [];
  out.push({ bg: BG[0], els: [] });

  // 2. P5M & presensi shift pagi (+ shift malam kalau ada)
  const p5m = (shift: string, dok: string, hadir: string) => {
    const els: El[] = [title(`Laporan P5M & Presensi Shift ${shift}`)];
    pic(els, dims, dok, 60, 130, 850, 590);
    pic(els, dims, hadir, 949, 120, 374, 581);
    return { bg: BG[1], els };
  };
  out.push(p5m("Pagi", IMG.dok, IMG.hadir));
  if (L.malam) out.push(p5m("Malam", IMG.dokMalam, IMG.hadirMalam));   // slide opsional, hanya kalau ada shift malam

  // 3. Safe Day & Summary Briefing
  const s3: El[] = [title("Safe Day Report PT.DPS-BCP & Summary Brieifng")];
  const X = 92, cw = [160, 160, 471, 160], W = cw.reduce((a, b) => a + b, 0);
  s3.push({ t: "box", x: X, y: 168, w: W, h: 26, text: "SUMMARY BRIEFING", size: 15, bold: true, align: "c", valign: "m", font: "Calibri", pad: 0 });
  s3.push({ t: "box", x: X, y: 196, w: W, h: 22, text: `Periode : ${periode(L.date)}`, size: 12, bold: true, valign: "m", font: "Calibri", pad: 2 });
  const hy = 222, hh = 30, n = Math.max(rows.length, 1), rh = Math.min(30, (770 - hy - hh) / n), fs = Math.max(8, Math.min(13, rh * 0.45));
  const head = ["Tanggal", "Jumlah Peserta", "Pembahasan", "Hasil"];
  let cx = X;
  head.forEach((t, i) => { s3.push({ t: "box", x: cx, y: hy, w: cw[i], h: hh, fill: "8EA9DB", line: true, text: t, size: 13, bold: true, align: "c", valign: "m", font: "Calibri", tb: "rekap" }); cx += cw[i]; });
  rows.forEach((r, ri) => {
    const y = hy + hh + ri * rh, cells = [tglPanjang(r.date), jmlText(r.jml), r.bahas, r.hasil];
    cx = X;
    cells.forEach((t, i) => {
      s3.push({ t: "box", x: cx, y, w: cw[i], h: rh, line: true, fill: i === 3 ? (t ? "70AD47" : r.date > L.date ? "548235" : undefined) : undefined, text: t, size: fs, bold: true, align: "c", valign: "m", font: "Calibri", pad: 4, tb: "rekap" });
      cx += cw[i];
    });
  });
  const sx = 1043, sy = 563.4, c1 = 212, c2 = 156.6;
  s3.push({ t: "box", x: sx, y: sy, w: c1 + c2, h: 67.1, fill: "92D050", line: true, text: "HARI KERJA AMAN TANPA LTI", size: 18, bold: true, align: "c", valign: "m", font: "Calibri", tb: "safe" });
  [["SAFE DAY", L.safe.day, 14], ["SAFE HOURS", L.safe.hours, 14], ["LAST LTI", L.safe.lti, 16]].forEach(([a, b, sz], i) => {
    const y = sy + 67.1 + i * 47.9;
    s3.push({ t: "box", x: sx, y, w: c1, h: 47.9, fill: "DDEBF7", line: true, text: String(a), size: 16, bold: true, align: "c", valign: "m", font: "Calibri", tb: "safe" });
    s3.push({ t: "box", x: sx + c1, y, w: c2, h: 47.9, fill: "DDEBF7", line: true, text: String(b), size: Number(sz), bold: true, align: "c", valign: "m", font: "Calibri", tb: "safe" });
  });
  out.push({ bg: BG[2], els: s3 });

  // 4. Daily Activity: tabel 3 kolom x (gambar, label) x 2 baris
  const s4: El[] = [title("Daily Activity HSE DPS")];
  const gx = 119.3, gy = 97.1, gw = [401.6, 413.2, 343], gh = [254.2, 82.5, 246.8, 79.6];
  const colX = (c: number) => gx + gw.slice(0, c).reduce((a, b) => a + b, 0), rowY = (r: number) => gy + gh.slice(0, r).reduce((a, b) => a + b, 0);
  type Cell = { key?: string; label?: string };
  const lab = (key: string): Cell => ({ key, label: L.judul?.[key] ?? ACT.find(([k]) => k === key)?.[1] });
  const top: Cell[] = [lab(IMG.hyg), lab(IMG.orgBreakfast), lab(IMG.orgLunch)];
  const bot: Cell[] = L.kegiatan.on
    ? [lab(IMG.orgDinner), { key: IMG.kegiatan, label: L.kegiatan.judul }, lab(IMG.warna)]
    : [lab(IMG.orgDinner), lab(IMG.warna), {}];
  [top, bot].forEach((cells, ri) => cells.forEach((c, ci) => {
    const x = colX(ci), iy = rowY(ri * 2), ly = rowY(ri * 2 + 1);
    s4.push({ t: "box", x, y: iy, w: gw[ci], h: gh[ri * 2], line: true });
    if (c.key) pic(s4, dims, c.key, x + 10, iy + 10, gw[ci] - 20, gh[ri * 2] - 20);
    s4.push({ t: "box", x, y: ly, w: gw[ci], h: gh[ri * 2 + 1], line: true, fill: c.label ? "FFD965" : undefined, text: c.label ?? "", size: 18, bold: true, align: "c", valign: "m", font: "Arial", pad: 8 });
  }));
  out.push({ bg: BG[3], els: s4 });

  // 5. Daily Inspeksi
  const s5: El[] = [title("Daily Inspeksi HSE DPS")];
  pic(s5, dims, IMG.before, 70, 175, 235, 340);
  pic(s5, dims, IMG.after, 310, 347, 225, 340);
  const tx = 576.3, tw = 512.6;
  s5.push({ t: "box", x: tx, y: 167.5, w: tw, h: 41.2, line: true, text: L.area, size: 16, bold: true, valign: "m", font: "Arial", pad: 7 });
  s5.push({ t: "box", x: tx, y: 208.7, w: tw, h: 58.2, line: true });
  s5.push({ t: "box", x: tx + 7, y: 212, w: 110, h: 25, text: "Lokasi", size: 16, bold: true, valign: "m", font: "Arial", pad: 0 });
  s5.push({ t: "box", x: tx + 117, y: 212, w: tw - 124, h: 25, text: `:  ${L.lokasi}`, size: 16, bold: true, valign: "m", font: "Arial", pad: 0 });
  s5.push({ t: "box", x: tx + 7, y: 238, w: 110, h: 25, text: "Shift", size: 16, bold: true, valign: "m", font: "Arial", pad: 0 });
  s5.push({ t: "box", x: tx + 117, y: 238, w: tw - 124, h: 25, text: `:  ${L.shift}`, size: 16, bold: true, valign: "m", font: "Arial", pad: 0 });
  s5.push({ t: "box", x: tx, y: 276.9, w: tw, h: 45.6, line: true });
  s5.push({ t: "box", x: tx + 7, y: 279, w: 110, h: 20, text: "Observer", size: 16, bold: true, valign: "m", font: "Arial", pad: 0 });
  s5.push({ t: "box", x: tx + 117, y: 279, w: tw - 124, h: 20, text: `:  ${L.observer}`, size: 16, bold: true, valign: "m", font: "Arial", pad: 0 });
  s5.push({ t: "box", x: tx + 7, y: 300, w: 110, h: 20, text: "Pengawas", size: 16, bold: true, valign: "m", font: "Arial", pad: 0 });
  s5.push({ t: "box", x: tx + 117, y: 300, w: tw - 124, h: 20, text: `:  ${L.pengawas}`, size: 16, bold: true, valign: "m", font: "Arial", pad: 0 });
  s5.push({ t: "box", x: tx, y: 322.5, w: tw, h: 34.8, line: true, text: "Temuan Positif:", size: 16, bold: true, valign: "m", font: "Arial", pad: 7 });
  s5.push({ t: "box", x: tx, y: 357.3, w: tw, h: 138.6, line: true, text: L.jenis === "positif" ? L.temuan : "", size: 14, valign: "t", font: "Arial", pad: 8 });
  if (L.jenis === "negatif") {
    const cols = [37, 204.5, 198.3, 91.9], ty = 525.7, ox = 577.9;
    const hd = ["No", "Temuan Negatif", "Action/Tindakan Perbaikan", "Status"], hr = 50, dr = 112.5;
    let x = ox;
    cols.forEach((w, i) => {
      s5.push({ t: "box", x, y: ty, w, h: hr, line: true, fill: "FFFFFF", text: hd[i], size: 14, bold: true, align: "c", valign: "m", font: "Arial", pad: 4, tb: "temuan" });
      const body = [L.temuan || L.tindakan ? "1" : "", L.temuan, L.tindakan, ""][i];
      s5.push({ t: "box", x, y: ty + hr, w, h: dr, line: true, fill: "FFFFFF", text: body, size: 14, bold: i === 0, align: i === 0 ? "r" : i === 3 ? "c" : "l", valign: "m", font: "Arial", pad: 6, tb: "temuan" });
      x += w;
    });
    if (L.temuan || L.tindakan) {
      const sw = 56, sxx = ox + cols[0] + cols[1] + cols[2] + (cols[3] - sw) / 2;
      s5.push({ t: "box", x: sxx, y: ty + hr + dr / 2 - 11, w: sw, h: 22, fill: L.status === "Close" ? "00FF00" : "FF7C80", text: L.status, size: 14, align: "c", valign: "m", font: "Arial", pad: 0 });
    }
  }
  out.push({ bg: BG[4], els: s5 });

  // Penutup: foto dokumentasi briefing yang sama dengan slide 2 (shift pagi)
  const s6: El[] = [];
  pic(s6, dims, IMG.dok, 140, 190, 780, 520);
  out.push({ bg: BG[5], els: s6 });
  return out;
}
