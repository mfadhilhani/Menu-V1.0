import { test } from "node:test";
import assert from "node:assert/strict";
import { BARANG, dmy, FORMS, lng, shiftAt } from "@/lib/harian";

const v = { date: "2026-11-30", site: "BCP", shift: "Pagi", time: "07:05" };
const cap = (id: string) => FORMS.find((f) => f.id === id)!.cap(v);

test("tanggal: dd/mm/yy dan teks panjang", () => {
  assert.equal(dmy("2026-11-05"), "05/11/26");
  assert.equal(lng("2026-11-30"), "30 November 2026");
});
test("keterangan form berfoto", () => {
  assert.equal(cap("hadir"), "Daftar Hadir Safety Briefing tgl 30/11/26 site BCP Shift Pagi");
  assert.equal(cap("dok"), "Dokumentasi Safety Briefing tgl 30/11/26 site BCP Shift Pagi");
  assert.equal(cap("hyg"), "Daily Inspection Personal Hygiene Sanitasi tgl 30/11/26 site BCP");
  assert.equal(cap("pack"), "Pengantaran Packmeal Senin, 30 November 2026 Pukul 07.05wita");
});
test("site kosong jatuh ke BCP", () => {
  assert.ok(FORMS[0].cap({ ...v, site: "  " }).includes("site BCP"));
});
test("shift otomatis", () => {
  assert.equal(shiftAt(4), "Malam"); assert.equal(shiftAt(5), "Pagi"); assert.equal(shiftAt(16), "Pagi"); assert.equal(shiftAt(17), "Malam");
});
test("penerimaan: keterangan frozen dan sayur", () => {
  const p = BARANG.Frozen[0].reps!;
  assert.equal(p[0].cap("BCP", "2026-11-30"), "Penerimaan Frozen Material (Poultry) Site BCP 30 November 2026");
  assert.equal(BARANG.Chilled[0].reps![2].cap("BCP", "2026-11-30"), "Pencucian Fresh Raw Material Site BCP\nSenin, 30 November 2026");
  assert.equal(BARANG.Dry[0].reps, undefined);
});

import { quadArea, smooth, stable } from "@/lib/scan";
test("kamera live: stabil, luas, dan penghalusan bingkai", () => {
  const a: [number, number][] = [[10, 10], [100, 10], [100, 150], [10, 150]];
  const b: [number, number][] = [[11, 10], [101, 11], [100, 151], [10, 149]];
  assert.ok(stable(a, b, 3));
  assert.ok(!stable(a, [[30, 10], [100, 10], [100, 150], [10, 150]], 3));
  assert.ok(!stable(null, b, 3));
  assert.equal(quadArea(a), 90 * 140);
  assert.deepEqual(smooth(null, b), b);
  assert.deepEqual(smooth(a, b, 0.5)[0], [10.5, 10]);
});
