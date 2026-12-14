// Uji rujukan AI: hanya makanan yang sudah dicek dan berbagi kata dengan nama yang ditanyakan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { refsFor } from "@/lib/gemini";

test("refsFor: rujukan dari makanan sudah dicek yang mirip, paling banyak 5", () => {
  const f = (nama: string, kkal: number | null, status = "sudah dicek") => ({ key: nama.toLowerCase(), nama, kkal, status });
  const foods = [f("Ayam Goreng", 260), f("Ayam Bakar", 200), f("Ayam Rica", 210, "belum dicek"), f("Tempe Goreng", 350), f("Ayam Kosong", null), f("Sup Oyong", 19)];
  assert.deepEqual(refsFor("Ayam Goreng Lengkuas", foods).map((r) => r.nama), ["Ayam Goreng", "Ayam Bakar", "Tempe Goreng"]);
  assert.deepEqual(refsFor("Es", foods), []);
});
