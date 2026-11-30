// Ekspor Summary Briefing bulanan ke Excel, mengikuti contoh "Summary Briefing November 26": Calibri 18 tebal,
// header biru, kolom Hasil hijau, kolom Keterangan, dan blok tanda tangan di bawah.
import { periode, tglPanjang, jmlText, type RekapRow } from "./laporan";
import { makeXlsx, XS, type Cell } from "./xlsx";

export async function rekapXlsx(date: string, rows: RekapRow[]) {
  const c = (v: string | number, s: number): Cell => ({ v, s });
  const data: Cell[][] = [
    [c("SUMMARY BRIEFING", XS.title), c("", XS.title), c("", XS.title), c("", XS.title), c("", XS.title)],
    [c(`Periode : ${periode(date)}`, XS.periode)],
    ["Tanggal", "Jumlah Peserta", "Pembahasan", "Hasil", "Keterangan"].map((t) => c(t, XS.head)),
    ...rows.map((r) => [c(tglPanjang(r.date), XS.body), c(jmlText(r.jml), XS.body), c(r.bahas, XS.body), c(r.hasil, r.hasil ? XS.ok : XS.body), c("", XS.body)]),
    [], [c("Dibuat Oleh", XS.bold), c(""  , 0), c("", 0), c("", 0), c("Diketahui Oleh", XS.bold)],
    [], [], [],
    [c("Devi P.S", XS.bold), c("", 0), c("", 0), c("", 0), c("Zainal Arifin", XS.bold)],
    [c("HSE/Nutritionist", 0), c("", 0), c("", 0), c("", 0), c("PJO", 0)],
  ];
  const heights: Record<number, number> = { 1: 24, 2: 30, 3: 28 };
  rows.forEach((_, i) => { heights[4 + i] = 45; });
  return makeXlsx(`Summary ${periode(date)}`.slice(0, 31), data, [34, 24, 95, 24, 60], ["A1:E1", "A2:B2"], heights);
}
