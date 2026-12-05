// Uji terjemahan gambar <-> daftar sinkron (src/lib/imgref.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, encode, isSyncKey, validRef } from "@/lib/imgref";

const jpg = (n: string) => new File([n], "a.jpg", { type: "image/jpeg" });
const H = "a".repeat(32);

test("kunci yang disinkronkan: per site, dan gambar Laporan khusus BCP", () => {
  assert.ok(isSyncKey("foto", "") && isSyncKey("tfphotos", "") && isSyncKey("slot:abc", "") && isSyncKey("lap:dok", ""));
  assert.ok(!isSyncKey("slot:x|abc", "") && !isSyncKey("x|foto", ""));
  assert.ok(isSyncKey("x|foto", "x|") && isSyncKey("slot:x|abc", "x|"));
  assert.ok(!isSyncKey("lap:dok", "x|") && !isSyncKey("foto", "x|") && !isSyncKey("lib:nasi", "") && !isSyncKey("logo:x", "") && !isSyncKey("__hari", ""));
});

test("daftar foto: encode lalu decode mengembalikan urutan dan geser/putar", () => {
  const v = [{ f: jpg("1"), adj: { x: 1 } }, { f: jpg("2"), adj: undefined }];
  const e = encode(v)!;
  assert.equal(e.blobs.length, 2);
  assert.deepEqual(e.metas, [{ adj: { x: 1 } }, {}]);
  const back = decode("tfphotos", e.blobs as File[], e.metas) as { f: File; adj?: unknown }[];
  assert.deepEqual(back.map((x) => x.adj), [{ x: 1 }, undefined]);
  assert.equal(back[0].f, e.blobs[0]);
});

test("kotak poster dan gambar Laporan", () => {
  const s = encode({ f: jpg("1"), auto: "nasi" })!;
  assert.deepEqual(decode("slot:a", s.blobs as File[], s.metas), { f: s.blobs[0], auto: "nasi" });
  const l = encode({ blob: jpg("2"), at: 5 })!;
  assert.deepEqual(decode("lap:dok", l.blobs as File[], l.metas), { blob: l.blobs[0], at: 5 });
  assert.equal(encode([]), null);
  assert.equal(encode({ f: "bukan file" }), null);
});

test("ref dari server divalidasi (hash 32 heksa, jumlah sama, maksimal 30)", () => {
  assert.ok(validRef({ f: [H], m: [{}] }));
  assert.ok(!validRef({ f: ["../x"], m: [{}] }));
  assert.ok(!validRef({ f: [H, H], m: [{}] }));
  assert.ok(!validRef({ f: Array(31).fill(H), m: Array(31).fill({}) }));
  assert.ok(!validRef(0) && !validRef(null));
});
