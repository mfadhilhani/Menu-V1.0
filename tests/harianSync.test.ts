// Uji penggabungan isian Harian & Laporan antar perangkat: yang terbaru menimpa, rekap Summary Briefing terkumpul.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeHarian } from "@/lib/merge";

const R = (j: string) => ({ jml: j, bahas: "", hasil: "" });

test("laporan/brief/ckl: server menimpa kalau di sini tidak diubah; ketikan di sini yang belum terkirim tetap", () => {
  const base = { laporan: { area: "A" }, brief: { jml: "1" }, ckl: { po: "" }, rekap: {} };
  const local = { laporan: { area: "A" }, brief: { jml: "9" }, ckl: { po: "" }, rekap: {} };
  const remote = { laporan: { area: "B" }, brief: { jml: "2" }, ckl: { po: "77" }, rekap: {} };
  const m = mergeHarian(base, local, remote, true);
  assert.deepEqual(m.laporan, { area: "B" });
  assert.deepEqual(m.brief, { jml: "9" });
  assert.deepEqual(m.ckl, { po: "77" });
});

test("pertama kali di site ini: ikut server, rekap kedua perangkat digabung", () => {
  const m = mergeHarian(null, { laporan: { area: "lokal" }, rekap: { "2026-12-01": R("5") } }, { laporan: { area: "server" }, rekap: { "2026-12-02": R("7") } }, true);
  assert.deepEqual(m.laporan, { area: "server" });
  assert.deepEqual(Object.keys(m.rekap as object).sort(), ["2026-12-01", "2026-12-02"]);
});

test("draf server dari kemarin: isian hari ini tidak ditimpa, rekap kemarin tetap masuk", () => {
  const m = mergeHarian(null, { laporan: { area: "hari ini" }, rekap: { "2026-12-27": R("3") } }, { laporan: { area: "kemarin" }, rekap: { "2026-12-26": R("8") } }, false);
  assert.deepEqual(m.laporan, { area: "hari ini" });
  assert.deepEqual(m.rekap, { "2026-12-26": R("8"), "2026-12-27": R("3") });
});

test("rekap: per tanggal, hapus di satu perangkat ikut terhapus, reset bulanan membuang bulan lama di semua perangkat", () => {
  const base = { rekap: { "2026-11-30": R("4"), "2026-12-01": R("5"), "2026-12-02": R("6") }, rekapCut: "" };
  const local = { rekap: { "2026-12-01": R("5"), "2026-12-02": R("60") }, rekapCut: "2026-11" };        // reset November, ubah tgl 2
  const remote = { rekap: { "2026-11-30": R("4"), "2026-12-01": R("50"), "2026-12-03": R("9") }, rekapCut: "" }; // ubah tgl 1, hapus tgl 2, tambah tgl 3
  const m = mergeHarian(base, local, remote, true);
  assert.equal(m.rekapCut, "2026-11");
  assert.deepEqual(m.rekap, { "2026-12-01": R("50"), "2026-12-02": R("60"), "2026-12-03": R("9") });
});
