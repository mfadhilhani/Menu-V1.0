// Uji karakterisasi teks laporan (src/lib/report.ts). Teks laporan dipakai di WhatsApp, jadi hasilnya dikunci persis.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kaloriInfo, kaloriReport, testFoodReport, warnaMessage } from "@/lib/report";
import { baseState } from "./fixtures";

test("laporan Test Food Breakfast site BCP (format nilai 1-5, bawaan)", () => {
  const s = baseState();
  s.md.Breakfast.menu[1].n = "nasi pecel";
  s.md.Breakfast.menu[2].n = "Bubur Sumsum";
  assert.equal(testFoodReport(s), [
    "*Test Food Menu*",
    "*Jumat, 06 November 2026*",
    "",
    "*Menu Breakfast Site BCP*",
    "1. Nasi Putih : 5",
    "2. Nasi Pecel : 5",
    "3. Bubur Sumsum : 5",
    "4. Sambal : 5",
    "",
    "Ket:",
    "* 5 : Baik Sekali",
    "* 4 : Baik",
    "* 3 : Cukup",
    "* 2 : Kurang",
    "* 1 : Sangat Kurang",
    "",
    "Kesimpulan : Makanan dalam kondisi layak untuk dikonsumsi",
  ].join("\n"));
});

test("laporan Test Food format lama (tfFmt 1): keterangan bebas", () => {
  const s = baseState({ tfFmt: 1 });
  s.md.Breakfast.menu[0].k = "Ok";
  const t = testFoodReport(s).split("\n");
  assert.equal(t[0], "*Test Food Menu Reguler*");
  assert.equal(t[1], "*Jum’at, 06 November 2026*");
  assert.ok(t.includes("1. Nasi Putih: Ok"));
  assert.ok(t.includes("*Kesimpulan :*"));
});

test("Pukul dan Live Cooking: Live Cooking hanya di Dinner", () => {
  const dinner = baseState({ meal: "Dinner", live: true, liveMenu: "menu lalapan", pukul: true, jam: "10:34" });
  const t = testFoodReport(dinner).split("\n");
  assert.equal(t[1], "*Live Cooking : Menu Lalapan*");
  assert.equal(t[3], "*Pukul : 10.34 WITA*");
  const bf = baseState({ live: true, liveMenu: "menu lalapan" });
  assert.ok(!testFoodReport(bf).includes("Live Cooking"));
});

test("Dinner: Snack dan Buah tampil kalau diisi", () => {
  const s = baseState({ meal: "Dinner" });
  s.md.Dinner.snack[0].n = "Kue Lapis";
  s.md.Dinner.buah[0].n = "Pisang";
  const t = testFoodReport(s);
  assert.ok(t.includes("*Snack*\nKue Lapis : 5"));
  assert.ok(t.includes("*Buah*\nPisang : 5"));
});

test("laporan kalori: aturan 1.800 kkal tidak menghitung sambal dan kerupuk", () => {
  const s = baseState();
  const rows = s.md.Breakfast.rows;
  rows[0].kkal = "1500"; rows[0].gram = "100";
  rows[5].kkal = "300"; // Sambal
  rows[6].kkal = "100"; // Kerupuk
  const info = kaloriInfo(s);
  assert.equal(info.all, 1900);
  assert.equal(info.skip, true);
  assert.equal(info.tot, 1500);
  const r = kaloriReport(s).split("\n");
  assert.equal(r[0], "🍽️ Menu Breakfast DH BCP 🍽️");
  assert.equal(r[2], "🌈 Camp Pelangi 🌈");
  assert.ok(kaloriReport(s).includes("Total Kalori = 1.500kkal"));
  // porsi (gram) hanya untuk web: laporan WhatsApp tetap per 100 g
  rows[1].n = "Ayam Bakar"; rows[1].kkal = "200"; // porsi standar 75 g
  assert.ok(kaloriReport(s).includes("Ayam Bakar (200 kkal)") && !kaloriReport(s).includes("porsi"));
  assert.equal(kaloriInfo(s, true).all, 1500 + 150 + 30 + 10); // nasi 100 g (diubah), ayam 75 g, sambal & kerupuk 10 g
});

test("pesan kode warna", () => {
  assert.equal(warnaMessage(baseState()), "Kode warna makanan Breakfast site BCP\nJum’at, 06 November 2026");
});

test("nama site custom berawalan 'Site' tidak ditulis ganda (B9)", () => {
  const s = baseState({ site: "Site Tambang ABC" });
  assert.ok(testFoodReport(s).includes("\n*Menu Breakfast Site Tambang ABC*\n"));
  assert.equal(warnaMessage(s).split("\n")[0], "Kode warna makanan Breakfast Site Tambang ABC");
  const k = baseState({ site: "Kintap Project" });
  assert.ok(testFoodReport(k).includes("\n*Menu Breakfast Site Kintap Project*\n"));
});

test("draf lama dengan site custom kosong tidak menulis 'Site -' (B10)", () => {
  const s = baseState({ site: "__x", sxi: " " });
  assert.ok(testFoodReport(s).includes("\n*Menu Breakfast*\n"));
  assert.ok(!testFoodReport(s).includes("Site -"));
});
