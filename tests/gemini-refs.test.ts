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

test("askGemini: model utama sibuk (503) langsung ke cadangan tanpa coba ulang, lalu dilewati sementara", async () => {
  const env = { ...process.env }, of = globalThis.fetch, calls: string[] = [];
  Object.assign(process.env, { MOCK_BACKEND: "", GEMINI_API_KEY: "tes", GEMINI_MODEL: "m-utama", GEMINI_FALLBACK_MODELS: "m-cadangan" });
  globalThis.fetch = (async (url: string) => {
    const m = String(url).match(/models\/([^:]+)/)![1]; calls.push(m);
    if (m === "m-utama") return new Response("sibuk", { status: 503 });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"nama":"Sop Iga","deskripsi":"Sup iga sapi.","kkal":120}' }] } }] }), { status: 200 });
  }) as typeof fetch;
  try {
    const { askGemini } = await import("@/lib/gemini");
    assert.equal((await askGemini("Sop Iga Tes A")).kkal, 120);
    assert.deepEqual(calls, ["m-utama", "m-cadangan"]); // tidak mengulang model yang sibuk
    calls.length = 0;
    await askGemini("Sop Iga Tes B");
    assert.deepEqual(calls, ["m-cadangan"]); // permintaan berikutnya langsung ke cadangan
  } finally { globalThis.fetch = of; process.env = env; }
});
