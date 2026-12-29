// Uji teks Gramasi Packmeal dan baris jenis menu (Tematik Mie Aceh).
import { test } from "node:test";
import assert from "node:assert/strict";
import { gramasiText, pmOf, pmRows, zipName } from "@/lib/gramasi";
import type { PM } from "@/lib/gramasi";
import { kaloriReport, testFoodReport } from "@/lib/report";
import { baseState } from "./fixtures";

function supper() {
  const s = baseState({ dt: "2026-12-05", meal: "Supper" });
  const m = s.md.Supper.menu; // Nasi Putih, m1-m4, Sambal
  m[1].n = "Ayam goreng kremes"; m[2].n = "Ikan asam manis"; m[3].n = "kwetiau goreng"; m[4].n = "cah sayuran";
  s.pm = { Supper: { ...pmOf(s), g: ["310", "77", "79", "46", "108", "22", "16", "43"], n: ["", "", "", "", "", "", "", ""] } };
  return s;
}

test("gramasi: teks sesuai contoh (nomor 1 nasi, 2-5 dari Test Food, 6-7 bawaan, 8 agar-agar)", () => {
  const t = gramasiText(supper());
  assert.equal(t.split("\n").slice(0, 7).join("\n"), [
    "🍽️ GRAMASI PACKMEAL SUPPER 🍽️", "", "🗓️ Sabtu, 05 Desember 2026", "⏰️ Menu : Supper", "", "CATERING PT DPS", "",
  ].join("\n"));
  const rows = t.split("\n").slice(7).map((l) => l.replace(/^\S+ /, ""));
  assert.deepEqual(rows, [
    "Nasi Putih : 310 gr", "Ayam Goreng Kremes : 77 gr", "Ikan Asam Manis : 79 gr", "Kwetiau Goreng : 46 gr",
    "Cah Sayuran : 108 gr", "Sambal : 22 gr", "Kerupuk : 16 gr", "Agar-agar : 43 gr",
  ]);
});

test("gramasi: nomor 1, 6, 7 bisa diganti; nomor 8 bisa buah; baris tanpa nama dilewati; gram kosong ditulis -", () => {
  const s = supper();
  s.md.Supper.menu[4].n = "";
  s.pm = { Supper: { ...pmOf(s), n: ["Nasi Merah", "", "", "", "", "Sambal Matah", "Emping", "Semangka"], buah: true, g: [...pmOf(s).g.slice(0, 7), ""] } };
  const r = pmRows(s, pmOf(s));
  assert.deepEqual(r.map((x) => x.name), ["Nasi Merah", "Ayam Goreng Kremes", "Ikan Asam Manis", "Kwetiau Goreng", "", "Sambal Matah", "Emping", "Semangka"]);
  const t = gramasiText(s);
  assert.ok(t.includes("Semangka : - gr") && !t.includes("Cah Sayuran"));
});

test("gramasi: nama file ZIP aman", () => {
  const r = pmRows(supper(), pmOf(supper()));
  assert.equal(zipName(r[1]), "2-ayam-goreng-kremes.jpg");
  assert.equal(zipName({ ...r[0], name: "///" }), "1-foto.jpg");
});

test("jenis menu selain Reguler: baris 'Tematik Mie Aceh' di Test Food dan Menu & Kalori", () => {
  const s = baseState({ jn: "Tematik", tema: "mie aceh" });
  assert.ok(testFoodReport(s).startsWith("*Test Food Menu Tematik*\n*Tematik Mie Aceh*\n*Jumat"));
  assert.ok(kaloriReport(s).includes("🌟 Tematik Mie Aceh 🌟"));
  assert.ok(!testFoodReport({ ...s, tema: "" }).includes("*Tematik Mie Aceh*"));
  assert.ok(!testFoodReport({ ...s, jn: "Reguler" }).includes("Mie Aceh"));
});

test("gramasi: standar 300/75/70/40/100, di bawah standar = tidak sesuai, nomor 6-8 tanpa penilaian", () => {
  const ok = pmRows(supper(), pmOf(supper()));
  assert.deepEqual(ok.map((r) => r.ok), [true, true, true, true, true, null, null, null]); // contoh pengguna: semuanya di atas standar
  const s = supper();
  s.pm = { Supper: { ...pmOf(s), g: ["299,9", "75", "", "39", "100", "1", "1", "1"] } };
  assert.deepEqual(pmRows(s, pmOf(s)).map((r) => r.ok), [false, true, null, false, true, null, null, null]);
  assert.ok(!gramasiText(s).includes("standar")); // penanda warna hanya di web, tidak di teks WhatsApp
});

test("gramasi: nomor tanpa foto tidak masuk teks chat", () => {
  const t = gramasiText(supper(), [true, false, false, false, false, false, true, false]);
  assert.match(t, /Nasi Putih/); assert.match(t, /Kerupuk/);
  assert.ok(!t.includes("Sambal") && !t.includes("Agar-agar"));
});

test("emptyFields: kolom kosong Test Food dan Menu & Kalori terdeteksi", async () => {
  const { emptyFields } = await import("@/lib/report");
  const s = supper();
  s.md.Supper.menu[1].n = "";
  s.ks = "";
  const tf = emptyFields(s, "tf");
  assert.ok(tf.includes("Nama menu 2") && tf.includes("Kesimpulan"));
  s.md.Supper.menu.forEach((r) => (r.n = r.n || "x")); s.ks = "ok";
  assert.deepEqual(emptyFields(s, "tf"), []);
  s.md.Supper.rows = [{ id: "a", n: "Nasi", kkal: "", gram: "" }];
  assert.deepEqual(emptyFields(s, "kal"), ["Kalori Nasi"]);
});

test("kalori gramasi = gram / 100 × kkal per 100 g", async () => {
  const { kalOf } = await import("@/lib/gramasi");
  assert.equal(kalOf("310", 130), 403);
  assert.equal(kalOf("77,5", 200), 155);
  assert.equal(kalOf("", 130), null);
  assert.equal(kalOf("100", null), null);
});

test("gramasi: waktu makan mengikuti Info umum, isian Lunch dan Supper terpisah, isian lama tetap terbaca", () => {
  const s = supper();
  assert.equal(pmOf(s).meal, "Supper");
  assert.equal(pmOf({ ...s, meal: "Lunch" }).g[0], ""); // Lunch belum diisi; Supper tidak ikut
  assert.equal(pmOf({ ...s, meal: "Lunch" }, "Supper").g[0], "310");
  assert.equal(pmOf({ ...s, meal: "Dinner" }).meal, "Lunch"); // Breakfast/Dinner: tidak ada packmeal, form tidak ditampilkan
  const lama: PM = { ...pmOf(s), cat: "KATERING LAMA" }; // bentuk lama: satu isian dengan .meal
  const old = { ...s, pm: lama as never };
  assert.equal(pmOf(old).g[0], "310");
  assert.equal(pmOf({ ...old, meal: "Lunch" }).cat, "KATERING LAMA"); // katering dipakai bersama
});
