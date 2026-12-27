import { test } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { briefToRekap, buildSlides, gridOf, dailyLaporan, daysInMonth, defaultLaporan, fit, IMG, jmlText, laporanName, periode, rekapName, rekapRows, rekapSlide, rekapWindow, sanitizeLaporan, sanitizeRekap, tglPanjang, type Box, type Dims, type El } from "@/lib/laporan";
import { makePdf } from "@/lib/pdf";
import { makeXlsx, XS } from "@/lib/xlsx";

const L = () => defaultLaporan("2026-11-01");
const boxes = (els: El[]) => els.filter((e): e is Box => e.t === "box");
const texts = (els: El[]) => boxes(els).map((b) => b.text).filter(Boolean);
const dims = (keys: string[]): Dims => Object.fromEntries(keys.map((k) => [k, { w: 1000, h: 500 }]));

test("tanggal dan rekap: teks panjang, periode, jumlah hari, baris sebulan", () => {
  assert.equal(tglPanjang("2026-11-01"), "01 November 2026");
  assert.equal(periode("2026-11-14"), "November 2026");
  assert.equal(daysInMonth("2026-02-10"), 28);
  assert.equal(jmlText("13"), "13 Orang"); assert.equal(jmlText(" "), "");
  const rows = rekapRows({ "2026-11-01": { jml: "13", bahas: "Kegiatan Operasi Semut", hasil: "Aman" } }, "2026-11-14");
  assert.equal(rows.length, 30);
  assert.deepEqual(rows[0], { date: "2026-11-01", jml: "13", bahas: "Kegiatan Operasi Semut", hasil: "Aman" });
  assert.equal(rows[1].jml, "");
  assert.equal(rekapRows({}, "2026-11-14", 7).length, 7);
});

test("jendela slide 3: awal bulan minimal 7 baris, selebihnya dari tanggal 1 sampai tanggal laporan", () => {
  assert.deepEqual(rekapWindow({}, "2026-11-01").map((r) => r.date.slice(8)), ["01", "02", "03", "04", "05", "06", "07"]);
  assert.equal(rekapWindow({}, "2026-11-10").length, 10);
  const w = rekapWindow({}, "2026-11-30");
  assert.equal(w.length, 30); assert.equal(w[0].date, "2026-11-01"); assert.equal(w[29].date, "2026-11-30");
  assert.equal(rekapWindow({}, "2026-11-14").length, 14);
});

test("briefing masuk rekap: pembahasan = materi terakhir; tanpa jumlah peserta tidak dicatat", () => {
  assert.deepEqual(briefToRekap({ date: "2026-11-01", jml: "13", materi: ["A", "Kegiatan Operasi Semut"], rev: "Aman" }), ["2026-11-01", { jml: "13", bahas: "Kegiatan Operasi Semut", hasil: "Aman" }]);
  assert.equal(briefToRekap({ date: "2026-11-01", jml: "", materi: ["A"], rev: "Aman" }), null);
  assert.equal(briefToRekap({ date: "2026-11-01", jml: "5", materi: [], rev: "Aman" }), null);
});

test("sanitize: data rusak jadi bawaan dan rekap tidak sah dibuang", () => {
  assert.deepEqual(sanitizeLaporan(null, "2026-11-01"), L());
  const l = sanitizeLaporan({ date: "x", shift: "Malam", jenis: "positif", status: "Open", safe: { day: 5 }, kegiatan: { on: true } }, "2026-11-01");
  assert.equal(l.date, "2026-11-01"); assert.equal(l.shift, "Malam"); assert.equal(l.jenis, "positif"); assert.equal(l.status, "Open");
  assert.equal(l.safe.day, "577"); assert.equal(l.kegiatan.on, true);
  assert.deepEqual(sanitizeRekap({ bad: { jml: "1" }, "2026-11-02": { jml: "7x", bahas: "B", hasil: "Aman" }, "2026-11-03": 5 }), { "2026-11-02": { jml: "7", bahas: "B", hasil: "Aman" } });
});

test("fit: gambar utuh di tengah kotak", () => {
  const r = fit({ w: 1000, h: 500 }, 0, 0, 200, 200);
  assert.deepEqual(r, { x: 0, y: 50, w: 200, h: 100 });
});

test("6 slide dengan latar yang benar; slide 2 selalu Shift Pagi", () => {
  const sl = buildSlides({ ...L(), shift: "Malam" }, rekapRows({}, "2026-11-01", 7), {});
  assert.equal(sl.length, 6);
  assert.deepEqual(sl.map((s) => s.bg), ["cover.jpg", "bg-2.png", "bg-3.png", "bg-4.png", "bg-5.png", "bg-6.png"]);
  assert.ok(texts(sl[1].els).includes("Laporan P5M & Presensi Shift Pagi"));
});

test("slide opsional Shift Malam: muncul setelah slide 2 hanya kalau ada shift malam, dengan foto malam sendiri", () => {
  const d = dims([IMG.dok, IMG.hadir, IMG.dokMalam, IMG.hadirMalam]);
  assert.equal(buildSlides(L(), [], d).length, 6);
  const sl = buildSlides({ ...L(), malam: true }, [], d);
  assert.equal(sl.length, 7);
  assert.deepEqual(sl.map((s) => s.bg), ["cover.jpg", "bg-2.png", "bg-2.png", "bg-3.png", "bg-4.png", "bg-5.png", "bg-6.png"]);
  assert.ok(texts(sl[2].els).includes("Laporan P5M & Presensi Shift Malam"));
  const keys = (i: number) => sl[i].els.filter((e) => e.t === "img").map((e) => (e as { key: string }).key);
  assert.deepEqual(keys(1), [IMG.dok, IMG.hadir]);
  assert.deepEqual(keys(2), [IMG.dokMalam, IMG.hadirMalam]);
  assert.deepEqual(keys(6), [IMG.dok]);   // penutup tetap memakai dokumentasi shift pagi
});

test("slide 2 dan 6 memakai foto dokumentasi yang sama; tanpa foto tidak ada gambar", () => {
  const ada = buildSlides(L(), [], dims([IMG.dok, IMG.hadir]));
  assert.equal(ada[1].els.filter((e) => e.t === "img").length, 2);
  assert.equal(ada[5].els.filter((e) => e.t === "img").length, 1);
  const none = buildSlides(L(), [], {});
  assert.equal(none[5].els.length, 0);
});

test("slide 3: rekap, Safe Day bawaan, hasil hijau hanya bila terisi", () => {
  const rows = rekapRows({ "2026-11-01": { jml: "13", bahas: "Kegiatan Operasional Semut", hasil: "Aman" } }, "2026-11-01", 7);
  const s3 = buildSlides(L(), rows, {})[2].els;
  const t = texts(s3);
  ["SUMMARY BRIEFING", "Periode : November 2026", "01 November 2026", "13 Orang", "Kegiatan Operasional Semut", "Aman", "577", "17920", "Never", "HARI KERJA AMAN TANPA LTI"].forEach((x) => assert.ok(t.includes(x), x));
  const hijau = boxes(s3).filter((b) => b.fill === "70AD47");
  assert.equal(hijau.length, 1);
  assert.ok(boxes(s3).every((b) => b.y + b.h <= 810));
});

test("slide 4: tanpa kegiatan, Kode Warna di kolom 2 dan kolom 3 kosong", () => {
  const s4 = buildSlides(L(), [], dims([IMG.hyg, IMG.orgBreakfast, IMG.orgLunch, IMG.orgDinner, IMG.warna, IMG.kegiatan]))[3].els;
  const lab = boxes(s4).filter((b) => b.fill === "FFD965").map((b) => b.text);
  assert.deepEqual(lab, ["Daily personal hygiene inspection", "Organolpetik Breakfest", "Organolpetik Lunch", "Organolpetik Dinner", "Kode Warna Makanan Dinner"]);
  const imgs = s4.filter((e) => e.t === "img").map((e) => (e as { key: string }).key);
  assert.ok(!imgs.includes(IMG.kegiatan));
  assert.ok(imgs.includes(IMG.warna));
});

test("slide 4: dengan kegiatan, kegiatan di kolom 2 lalu Kode Warna di kolom 3", () => {
  const s4 = buildSlides({ ...L(), kegiatan: { on: true, judul: "Kerja bakti" } }, [], dims([IMG.orgDinner, IMG.warna, IMG.kegiatan]))[3].els;
  const bottom = boxes(s4).filter((b) => b.fill === "FFD965" && b.y > 400).map((b) => b.text);
  assert.deepEqual(bottom, ["Organolpetik Dinner", "Kerja bakti", "Kode Warna Makanan Dinner"]);
  const xs = Object.fromEntries(s4.filter((e) => e.t === "img").map((e) => [(e as { key: string }).key, e.x]));
  assert.ok(xs[IMG.orgDinner] < xs[IMG.kegiatan] && xs[IMG.kegiatan] < xs[IMG.warna]);
});

test("slide 5: negatif memakai tabel dan status; positif mengisi kotak Temuan Positif tanpa tabel", () => {
  const neg = buildSlides({ ...L(), temuan: "Sabun di atas freezer", tindakan: "Dipindahkan", pengawas: "Azwar" }, [], {})[4].els;
  const tn = texts(neg);
  ["Observer", ":  Fadhil", ":  Azwar", "Temuan Negatif", "Sabun di atas freezer", "Dipindahkan", "Close", "1"].forEach((x) => assert.ok(tn.includes(x), x));
  assert.ok(boxes(neg).some((b) => b.fill === "00FF00"));
  const pos = buildSlides({ ...L(), jenis: "positif", temuan: "Area bersih" }, [], {})[4].els;
  const tp = texts(pos);
  assert.ok(tp.includes("Area bersih")); assert.ok(!tp.includes("Temuan Negatif"));
  const open = buildSlides({ ...L(), temuan: "x", status: "Open" }, [], {})[4].els;
  assert.ok(boxes(open).some((b) => b.fill === "FF7C80" && b.text === "Open"));
});

test("PDF: struktur sah (header, jumlah halaman, xref menunjuk objek)", () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const pdf = makePdf([{ jpg, w: 10, h: 5 }, { jpg, w: 10, h: 5 }]);
  const txt = new TextDecoder("latin1").decode(pdf);
  assert.ok(txt.startsWith("%PDF-1.4"));
  assert.ok(txt.includes("/Count 2"));
  assert.ok(txt.trimEnd().endsWith("%%EOF"));
  const startxref = Number(txt.match(/startxref\n(\d+)/)![1]);
  assert.equal(txt.slice(startxref, startxref + 4), "xref");
  const offs = [...txt.slice(startxref).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
  assert.equal(offs.length, 8);   // katalog, daftar halaman, dan 3 objek per halaman
  offs.forEach((o, i) => assert.equal(txt.slice(o, o + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
});

test("XLSX: berkas zip sah, teks dan gaya terbaca", async () => {
  const bytes = await makeXlsx("Rekap", [[{ v: "SUMMARY BRIEFING", s: XS.title }], [{ v: "Tanggal & <x>", s: XS.head }, { v: 13, s: XS.body }]], [20, 10], ["A1:B1"]);
  const z = await JSZip.loadAsync(bytes);
  assert.deepEqual(Object.keys(z.files).sort(), ["[Content_Types].xml", "_rels/", "_rels/.rels", "xl/", "xl/_rels/", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/", "xl/worksheets/sheet1.xml"]);
  const sh = await z.file("xl/worksheets/sheet1.xml")!.async("string");
  assert.ok(sh.includes("SUMMARY BRIEFING")); assert.ok(sh.includes("Tanggal &amp; &lt;x&gt;")); assert.ok(sh.includes("<v>13</v>")); assert.ok(sh.includes('<mergeCell ref="A1:B1"/>'));
});

test("nama berkas: Safety Daily Report DPS <tanggal> dan Summary Briefing <bulan> <yy>", () => {
  assert.equal(laporanName("2026-11-01"), "Safety Daily Report DPS 01 November 2026");
  assert.equal(laporanName("2026-12-14"), "Safety Daily Report DPS 14 Desember 2026");
  assert.equal(rekapName("2026-11-14"), "Summary Briefing November 26");
});

test("dailyLaporan: hari baru kembali ke isian bawaan", () => {
  const prev = { ...L(), malam: true, pengawas: "Budi", temuan: "x", tindakan: "y", jenis: "positif" as const, status: "Open" as const,
    safe: { day: "600", hours: "18000", lti: "Never" }, observer: "Rina", kegiatan: { on: true, judul: "Kerja bakti" } };
  const n = dailyLaporan(prev, "2026-11-02");
  assert.equal(n.date, "2026-11-02");
  assert.equal(n.malam, false);
  assert.equal(n.pengawas, ""); assert.equal(n.temuan, ""); assert.equal(n.tindakan, "");
  assert.equal(n.jenis, "negatif"); assert.equal(n.status, "Close");
  assert.deepEqual(n, defaultLaporan("2026-11-02"));
});

test("slide 4: judul kotak bisa diganti, kosong/rusak kembali ke bawaan", () => {
  const s4 = buildSlides({ ...L(), judul: { ...L().judul, hyg: "Inspeksi gudang" } }, [], {})[3].els;
  assert.equal(boxes(s4).filter((b) => b.fill === "FFD965")[0].text, "Inspeksi gudang");
  assert.equal(sanitizeLaporan({ judul: { hyg: 5 } }, "2026-11-01").judul.hyg, "Daily personal hygiene inspection");
});

test("PPTX tabel: kotak bertanda tb jadi kisi tabel dengan sel gabungan", () => {
  const s3 = buildSlides(L(), rekapWindow({}, "2026-11-03"), {})[2].els;
  const safe = gridOf(boxes(s3).filter((b) => b.tb === "safe"));
  assert.equal(safe.colW.length, 2);
  assert.equal(safe.rowH.length, 4);
  assert.deepEqual(safe.cells.filter((c) => c.cs === 2).map((c) => c.box.text), ["HARI KERJA AMAN TANPA LTI"]);
  const rek = gridOf(boxes(s3).filter((b) => b.tb === "rekap"));
  assert.equal(rek.colW.length, 4);
  assert.equal(rek.rowH.length, 1 + 7);   // judul kolom + minimal 7 baris di awal bulan
  assert.ok(rek.cells.every((c) => c.rs === 1 && c.cs === 1));
});

test("slide Summary Briefing: tanggal kosong tidak tampil, maks. 7 terbaru sampai tanggal laporan", () => {
  const isi = (j: string) => ({ jml: j, bahas: "", hasil: "" });
  const rk = Object.fromEntries([1, 2, 4, 5, 6, 8, 9, 10, 12, 20].map((d) => [`2026-12-${String(d).padStart(2, "0")}`, isi("10")]));
  rk["2026-12-03"] = isi(" ");   // hanya spasi = kosong
  assert.deepEqual(rekapSlide(rk, "2026-12-15").map((r) => r.date.slice(8)), ["04", "05", "06", "08", "09", "10", "12"]);
  assert.deepEqual(rekapSlide(rk, "2026-12-02").map((r) => r.date.slice(8)), ["01", "02"]);
  assert.deepEqual(rekapSlide({}, "2026-12-15"), []);
});
