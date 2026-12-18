// Uji checklist penerimaan: penomoran butir, simpanan per hari, progres.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CKL, blankFill, defaultCkl, numbered, progress, sanitizeCkl } from "@/lib/checklist";

test("checklist: butir '~' tidak bernomor, sesuai Excel", () => {
  assert.deepEqual(numbered(CKL.Frozen.vehicle).map((x) => x.no), ["1", "2", "3", "", "4", "5", "6", "7", "8", "9"]);
  assert.equal(CKL.Dry.vehicle.length, 3);
  assert.equal(CKL.Chilled.vehicle.length, 9);
});

test("checklist: hari baru mengosongkan jawaban, nama inspector & penanda tangan tetap", () => {
  const s = defaultCkl("2026-12-17");
  s.inspector = "Budi";
  s.ttd[1].nama = "Sari";
  s.fill.Frozen.veh[0] = { v: "Y", r: "ok" };
  s.fill.Frozen.supplier = "PT A";
  s.fill.Frozen.veh[1] = { v: "N/A", r: "" };
  const raw = JSON.parse(JSON.stringify(s));
  const same = sanitizeCkl(raw, "2026-12-17");
  assert.equal(same.fill.Frozen.veh[0].v, "Y");
  assert.equal(same.fill.Frozen.supplier, "PT A");
  assert.equal(same.fill.Frozen.veh[1].v, "N/A");
  const next = sanitizeCkl(raw, "2026-12-18");
  assert.equal(next.fill.Frozen.veh[0].v, "");
  assert.equal(next.fill.Frozen.supplier, "");
  assert.equal(next.inspector, "Budi");
  assert.equal(next.ttd[1].nama, "Sari");
  assert.equal(next.ttd[1].jab, "HSE-Nutritionist");
});

test("checklist: isian rusak tidak bikin crash, panjang butir tetap", () => {
  const s = sanitizeCkl({ day: "2026-12-18", fill: { Dry: { veh: [{ v: "X" }], sec: "rusak" } } }, "2026-12-18");
  assert.equal(s.fill.Dry.veh.length, CKL.Dry.vehicle.length);
  assert.equal(s.fill.Dry.veh[0].v, "");
  assert.equal(s.fill.Dry.sec.length, CKL.Dry.sections.length);
});

test("checklist: progres menghitung butir terjawab", () => {
  const f = blankFill("Dry");
  f.veh[0].v = "Y";
  f.sec[0][0].v = "N";
  const p = progress(f);
  assert.equal(p.done, 2);
  assert.equal(p.total, CKL.Dry.vehicle.length + CKL.Dry.sections.reduce((n, s) => n + s.items.length, 0));
});
