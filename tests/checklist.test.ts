// Uji checklist penerimaan: penomoran butir, isian contoh, simpanan per hari, progres.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CKL, cklName, defaultCkl, numbered, progress, sampleFill, sanitizeCkl } from "@/lib/checklist";

test("checklist: butir '~' tidak bernomor, sesuai Excel", () => {
  assert.deepEqual(numbered(CKL.Frozen.vehicle).map((x) => x.no), ["1", "2", "3", "", "4", "5", "6", "7", "8", "9"]);
  assert.equal(CKL.Dry.vehicle.length, 3);
  assert.equal(CKL.Chilled.vehicle.length, 9);
});

test("checklist: isian bawaan = isi file contoh Excel", () => {
  const s = defaultCkl("2026-12-17");
  assert.equal(s.inspector, "Muhammad Fadhil Hani");
  assert.equal(s.lokasi, "BCP");
  const F = s.fill.Frozen, C = s.fill.Chilled, D = s.fill.Dry;
  assert.equal(F.supplier, "Ciomas");
  assert.deepEqual(F.veh.map((a) => a.v), ["N", "Y", "Y", "Y", "Y", "Y", "Y", "Y", "Y", "Y"]);
  assert.ok(F.sec[0].every((a) => a.v === "Y"));
  assert.ok([...F.sec[1], ...F.sec[2]].every((a) => !a.v && !a.r));     // kosong di contoh
  assert.equal(C.supplier, "Sekurau");
  assert.equal(C.truck, "W 8842 D0");
  assert.deepEqual(C.veh.map((a) => a.v), ["Y", "N", "N", "N", "N", "Y", "N", "N", "N"]);
  assert.equal(C.veh.filter((a) => a.r === "Menggunakan Pick Up").length, 5);
  assert.deepEqual(C.sec[1].map((a) => a.v), ["Y", "N", "Y", "Y", "Y", "N", "Y", "N", "Y", "Y", "N"]);
  assert.equal(C.sec[1][5].r, "Menggunakan kresek berwarna");
  assert.equal(C.sec[1][7].r, "Dilapisi dengan plastik berwarna");
  assert.ok([...C.sec[0], ...C.sec[2]].every((a) => !a.v));
  const pd = progress(D);
  assert.equal(pd.done, pd.total);                                       // Dry: semua Y
  assert.ok([F, C, D].every((f) => f.tiba === "" && f.po === ""));
});

test("checklist: hari baru membawa isian terakhir, PO/DO dan jam tiba dikosongkan", () => {
  const s = defaultCkl("2026-12-17");
  s.inspector = "Budi";
  s.ttd[1].nama = "Sari";
  s.date = "2026-12-16";
  s.fill.Frozen.veh[0] = { v: "Y", r: "ok" };
  s.fill.Frozen.veh[1] = { v: "N/A", r: "" };
  Object.assign(s.fill.Frozen, { supplier: "PT A", truck: "KT 1 AB", po: "PO-9", tiba: "08:15" });
  const raw = JSON.parse(JSON.stringify(s));
  const same = sanitizeCkl(raw, "2026-12-17");
  assert.equal(same.date, "2026-12-16");
  assert.equal(same.fill.Frozen.veh[1].v, "N/A");
  assert.equal(same.fill.Frozen.po, "PO-9");
  assert.equal(same.fill.Frozen.tiba, "08:15");
  const next = sanitizeCkl(raw, "2026-12-18");
  assert.equal(next.date, "2026-12-18");
  assert.deepEqual(next.fill.Frozen.veh[0], { v: "Y", r: "ok" });
  assert.equal(next.fill.Frozen.supplier, "PT A");
  assert.equal(next.fill.Frozen.truck, "KT 1 AB");
  assert.equal(next.fill.Frozen.po, "");
  assert.equal(next.fill.Frozen.tiba, "");
  assert.equal(next.inspector, "Budi");
  assert.equal(next.ttd[1].nama, "Sari");
  assert.equal(next.ttd[1].jab, "HSE-Nutritionist");
});

test("checklist: isian tersimpan yang belum pernah diisi memakai isian contoh", () => {
  const blank = { veh: [], sec: [], supplier: "", truck: "", po: "", tiba: "09:30" };
  const s = sanitizeCkl({ day: "2026-12-18", inspector: "", fill: { Frozen: blank } }, "2026-12-18");
  assert.equal(s.fill.Frozen.supplier, "Ciomas");
  assert.equal(s.fill.Frozen.tiba, "09:30");
  assert.equal(s.inspector, "Muhammad Fadhil Hani");
});

test("checklist: isian rusak tidak bikin crash, panjang butir tetap", () => {
  const s = sanitizeCkl({ day: "2026-12-18", fill: { Dry: { veh: [{ v: "X" }, { v: "N" }], sec: "rusak" } } }, "2026-12-18");
  assert.equal(s.fill.Dry.veh.length, CKL.Dry.vehicle.length);
  assert.deepEqual(s.fill.Dry.veh.map((a) => a.v), ["", "N", ""]);
  assert.equal(s.fill.Dry.sec.length, CKL.Dry.sections.length);
});

test("checklist: progres menghitung butir terjawab", () => {
  const p = progress(sampleFill("Chilled"));
  assert.equal(p.done, CKL.Chilled.vehicle.length + CKL.Chilled.sections[1].items.length);
  assert.equal(p.total, CKL.Chilled.vehicle.length + CKL.Chilled.sections.reduce((n, s) => n + s.items.length, 0));
});

test("checklist: nama PDF mengikuti format arsip", () => {
  assert.equal(cklName("Frozen", "2026-10-18", "BCP"), "20261018_BCP Inspeksi Penerimaan Barang (Frozen Poultry)");
  assert.equal(cklName("Chilled", "2026-10-12", "BCP"), "20261012_BCP Inspeksi Penerimaan Barang (Fresh Raw)");
});
