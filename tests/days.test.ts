// Uji isian menu per tanggal: pindah tanggal, simpan 7 hari, dan hari baru.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, prune, rollDays, switchDay } from "@/lib/days";
import { baseState } from "./fixtures";

test("days: pindah ke tanggal mendatang lalu kembali, isian masing-masing tetap", () => {
  const s = baseState({ dt: "2026-12-13" });
  s.md.Breakfast.menu[0].n = "Nasi Kuning";
  const f = switchDay(s, "2026-12-15", "2026-12-13");
  assert.equal(f.dt, "2026-12-15");
  assert.notEqual(f.md.Breakfast.menu[0].n, "Nasi Kuning");
  f.md.Breakfast.menu[0].n = "Bubur";
  const back = switchDay(f, "2026-12-13", "2026-12-13");
  assert.equal(back.md.Breakfast.menu[0].n, "Nasi Kuning");
  assert.equal(back.days!["2026-12-15"].md.Breakfast.menu[0].n, "Bubur");
  assert.ok(!("2026-12-13" in back.days!));
});

test("days: lebih dari 7 hari lalu dihapus, data rusak dibuang", () => {
  const md = baseState().md, d = { md, tema: "", live: false, liveMenu: "" };
  const p = prune({ "2026-12-05": d, "2026-12-06": d, "2026-12-20": d, bad: d, "2026-12-07": { x: 1 } }, "2026-12-13");
  assert.deepEqual(Object.keys(p).sort(), ["2026-12-06", "2026-12-20"]);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("days: hari baru menyimpan isian kemarin dan membuka isian hari ini yang sudah diisi lebih dulu", () => {
  const old = baseState({ dt: "2026-12-12" });
  old.md.Dinner.menu[0].n = "Kemarin";
  const today = baseState({ dt: "2026-12-13" }).md;
  today.Dinner.menu[0].n = "Disiapkan";
  old.days = { "2026-12-13": { md: today, tema: "Mie Aceh", live: false, liveMenu: "" } };
  const r = rollDays(old, "2026-12-13");
  assert.equal(r.open!.md.Dinner.menu[0].n, "Disiapkan");
  assert.equal(r.open!.tema, "Mie Aceh");
  assert.equal(r.days["2026-12-12"].md.Dinner.menu[0].n, "Kemarin");
  assert.ok(!("2026-12-13" in r.days));
});
