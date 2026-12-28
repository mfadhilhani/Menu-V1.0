// Uji Food Sample Record: 4 hari sampai tanggal Info umum, OUT = IN + 2, menu dua kolom, OK dan paraf per baris.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import JSZip from "jszip";
import { dayOf } from "@/lib/days";
import { fsrData, fsrName, fsrPeriode, fsrXlsx } from "@/lib/foodSample";
import { baseState } from "./fixtures";

function state() {
  const s = baseState({ dt: "2026-12-28", meal: "Lunch" });
  const m = s.md.Lunch.menu;
  m[1].n = "ayam balado"; m[2].n = "Ikan gr Ketumbar"; m[3].n = "Tahu Bumbu Kuning"; m[4].n = "Sayur Sop";
  const old = baseState({ dt: "2026-12-25" });
  old.md.Breakfast.menu[1].n = "Nasi gr Bakso";
  s.days = { "2026-12-25": dayOf(old) };
  return s;
}

test("4 hari sampai tanggal Info umum, OUT = IN + 2, menu 2-3 kiri dan 4-5 kanan", () => {
  const d = fsrData(state());
  assert.deepEqual(d.map((x) => [x.in, x.out]), [["25", "27"], ["26", "28"], ["27", "29"], ["28", "30"]]);
  assert.deepEqual(d[3].rows[1], { meal: "L", kiri: ["Ayam Balado", "Ikan Gr Ketumbar"], kanan: ["Tahu Bumbu Kuning", "Sayur Sop"], ada: true });
  assert.equal(d[0].rows[0].kiri[0], "Nasi Gr Bakso");     // tanggal lain diambil dari s.days
  assert.equal(d[1].rows.some((r) => r.ada), false);          // tanggal tanpa isian: kosong
  assert.equal(fsrPeriode("2026-12-28"), "25 - 28 Desember 2026");
  assert.equal(fsrPeriode("2027-01-02"), "30 Desember 2026 - 2 Januari 2027");
  assert.equal(fsrName("2026-12-28"), "Food Sample Record 2026-12-25 sd 2026-12-28");
});

test("Excel: tanggal, dua kolom menu, OK + nama + paraf per baris yang berisi menu", async () => {
  const tpl = fs.readFileSync("public/templates/food-sample.xlsx");
  const sig = { png: new Uint8Array([137, 80, 78, 71]), w: 100, h: 40 };
  const z = await JSZip.loadAsync(await fsrXlsx(tpl, state(), "BCP", "Yuspa", [sig, null, sig]));
  const x = await z.file("xl/worksheets/sheet1.xml")!.async("string");
  const cell = (r: string) => x.match(new RegExp(`<c r="${r}"[^>]*?(?:/>|>([\\s\\S]*?)</c>)`))?.[1] ?? "";
  assert.ok(cell("A5").includes("25 - 28 Desember 2026") && cell("F5").includes("Lokasi : BCP"));
  assert.ok(cell("A8").includes(">25<") && cell("B8").includes(">27<") && cell("A20").includes(">28<"));
  assert.ok(cell("D21").includes("Ayam Balado\nIkan Gr Ketumbar") && cell("E21").includes("Tahu Bumbu Kuning\nSayur Sop"));
  assert.ok(cell("F21").includes("OK") && cell("G21").includes("Yuspa"));
  assert.ok(cell("F8").includes("OK") && !cell("F9").includes("OK"));   // 25 Breakfast terisi, Lunch kosong
  assert.ok(cell("F30").includes("Senin, 28 Desember 2026") && !cell("A30").includes("Desember"));
  const d = await z.file("xl/drawings/drawing1.xml")!.async("string");
  assert.equal((d.match(/name="TTD /g) || []).length, 3);   // paraf 2 baris + PM
  assert.ok(/Extension="png"/.test(await z.file("[Content_Types].xml")!.async("string")));
});
