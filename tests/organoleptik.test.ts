// Uji Form Organoleptic: menu 2-5 tiap waktu makan, centang Rasa/Tampilan/Higiene di Excel, dan nilai rata-rata di WA.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import JSZip from "jszip";
import { orgRows, orgXlsx, setCell } from "@/lib/organoleptik";
import { avgOf, testFoodReport } from "@/lib/report";
import { baseState } from "./fixtures";

function lunch() {
  const s = baseState({ dt: "2026-12-27", meal: "Lunch" });
  const m = s.md.Lunch.menu; // Nasi Putih, m1-m4, Sambal
  m[1].n = "ayam goreng"; m[1].sc = 5; m[1].st = 4; m[1].sh = 3;
  m[2].n = "Ikan Asam Manis"; m[2].sc = 2; m[2].st = 2; m[2].sh = 3;
  m[3].n = "Tempe Orek";
  return s;
}

test("baris form = menu 2-5 dengan tiga nilai (bawaan 5), baris kosong tanpa nilai", () => {
  assert.deepEqual(orgRows(lunch(), "Lunch"), [
    { nama: "Ayam Goreng", skor: [5, 4, 3] }, { nama: "Ikan Asam Manis", skor: [2, 2, 3] },
    { nama: "Tempe Orek", skor: [5, 5, 5] }, { nama: "", skor: null },
  ]);
});

test("WhatsApp memakai rata-rata ketiga nilai, dibulatkan 1-5", () => {
  const m = lunch().md.Lunch.menu;
  assert.equal(avgOf(m[1]), 4);
  assert.equal(avgOf(m[2]), 2);   // 2,33
  assert.equal(avgOf({ id: "x", n: "a", k: "", sc: 4, st: 5, sh: 5 }), 5); // 4,67
  const t = testFoodReport(lunch());
  assert.ok(t.includes("Ayam Goreng : 4") && t.includes("Ikan Asam Manis : 2") && t.includes("Nasi Putih : 5"));
});

test("setCell mempertahankan gaya sel dan mengganti isi lama", () => {
  const x = '<row r="4"><c r="C4" s="23" t="s"><v>1</v></c><c r="D4" s="24"/></row>';
  assert.equal(setCell(x, "D4", "a<b"), '<row r="4"><c r="C4" s="23" t="s"><v>1</v></c><c r="D4" s="24" t="inlineStr"><is><t xml:space="preserve">a&lt;b</t></is></c></row>');
  assert.equal(setCell(x, "C4", "x"), '<row r="4"><c r="C4" s="23" t="inlineStr"><is><t xml:space="preserve">x</t></is></c><c r="D4" s="24"/></row>');
});

test("Excel: tanggal, nama, centang, dan tanda tangan masuk ke template", async () => {
  const tpl = fs.readFileSync("public/templates/organoleptik.xlsx");
  const sig = { png: new Uint8Array([137, 80, 78, 71]), w: 300, h: 100 };
  const z = await JSZip.loadAsync(await orgXlsx(tpl, lunch(), [sig, null, sig]));
  const x = await z.file("xl/worksheets/sheet1.xml")!.async("string");
  const cell = (r: string) => x.match(new RegExp(`<c r="${r}"[^>]*?(?:/>|>([\\s\\S]*?)</c>)`))?.[1] ?? "";
  assert.ok(cell("D4").includes("Minggu, 27 Desember 2026"));
  assert.ok(cell("C12").includes("Ayam Goreng"));
  // Ayam Goreng: Rasa 5 = H, Tampilan 4 = L, Higiene 3 = P
  for (const r of ["H12", "L12", "P12"]) assert.ok(cell(r).includes("✓"), r);
  for (const r of ["G12", "M12", "D12"]) assert.ok(!cell(r).includes("✓"), r);
  assert.equal(cell("C15"), "");                    // menu 5 kosong
  assert.ok(!cell("C7").includes("<t"));            // Breakfast belum diisi
  const d = await z.file("xl/drawings/drawing1.xml")!.async("string");
  assert.equal((d.match(/name="TTD /g) || []).length, 2);
  assert.ok(z.file("xl/media/ttd0.png") && z.file("xl/media/ttd2.png") && !z.file("xl/media/ttd1.png"));
});
