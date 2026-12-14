// Uji isian menu per tanggal: pindah tanggal, simpan 7 hari, dan hari baru.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, oldSlot, prune, pruneImg, rollDays, slotKey, switchDay } from "@/lib/days";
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

test("days: isian tanggal D terhapus pada D+7, data rusak dibuang", () => {
  const md = baseState().md, d = { md, tema: "", live: false, liveMenu: "" };
  const p = prune({ "2026-12-06": d, "2026-12-07": d, "2026-12-20": d, bad: d, "2026-12-08": { x: 1 } }, "2026-12-13");
  assert.deepEqual(Object.keys(p).sort(), ["2026-12-07", "2026-12-20"]);
  assert.deepEqual(Object.keys(prune({ "2026-12-15": d }, "2026-12-21")), ["2026-12-15"]);
  assert.deepEqual(Object.keys(prune({ "2026-12-15": d }, "2026-12-22")), []);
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

test("days: foto poster per tanggal ikut terhapus 7 hari kemudian", () => {
  const k = "slot:" + slotKey("", "2026-12-15", "D-sl-m1"), ks = "slot:" + slotKey("Abc|", "2026-12-15", "D-sl-m1");
  assert.equal(oldSlot(k, "2026-12-21"), false);
  assert.equal(oldSlot(k, "2026-12-22"), true);
  assert.equal(oldSlot(ks, "2026-12-22"), true);
  assert.equal(oldSlot("slot:D-sl-m1", "2026-12-15"), true);      // format lama tanpa tanggal
  assert.equal(oldSlot("slot:gram-L-1", "2026-12-15"), false);    // foto Gramasi bukan foto poster
  const ref = { f: ["a".repeat(32)], m: [{}] };
  const img = { [k]: ref, "slot:gram-L-1": ref, tfphotos: ref, "slot:2026-12-01:D-sl-m1": ref };
  assert.deepEqual(Object.keys(pruneImg(img, "2026-12-16")).sort(), [k, "slot:gram-L-1", "tfphotos"].sort());
  assert.deepEqual(Object.keys(pruneImg(img, "2026-12-16", true)), [k]);
});
