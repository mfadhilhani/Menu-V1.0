import { test } from "node:test";
import assert from "node:assert/strict";
import { briefingText, daftarMateri, defaultBrief, MATERI_LIST, MATERI_UTAMA, poinTim, sanitizeBrief, TIMS } from "@/lib/briefing";

test("bawaan: dua materi utama dan tim All Dept dengan semua poinnya", () => {
  const b = defaultBrief();
  assert.deepEqual(b.materi, ["Pembacaan Golden Rules", "Review Planning kerja"]);
  assert.deepEqual(b.teams, ["all"]);
  assert.equal(b.alasan.all.length, 6);
});

test("daftar materi: semua unik dan memuat materi utama", () => {
  assert.equal(new Set(MATERI_LIST).size, MATERI_LIST.length);
  MATERI_UTAMA.forEach((m) => assert.ok(MATERI_LIST.includes(m)));
  TIMS.forEach((t) => assert.equal(new Set(t.alasan).size, t.alasan.length));
});

test("teks briefing: format tetap, materi bernomor, alasan per tim", () => {
  const b = { ...defaultBrief(), date: "2026-11-30", jml: "42", teams: ["all", "driver"], alasan: { all: ["Menggunakan APD sesuai dengan jenis pekerjaan"], driver: ["Menerapkan prinsip As You Go", "Tetap fokus dan berkonsentrasi saat mengemudi"] } };
  const t = briefingText(b);
  assert.ok(t.startsWith("Daily Safety Briefing DPS\nHari : Senin\nTanggal : 30 November 2026\nLokasi : BCP\n"));
  assert.ok(t.includes("Materi Pembahasan\n1. Pembacaan Golden Rules\n2. Review Planning kerja\n\nReview kerja : Aman\nAlasan :\nAll Dept\n* Menggunakan APD sesuai dengan jenis pekerjaan\n\nTim Driver\n* Menerapkan prinsip As You Go\n* Tetap fokus"));
  assert.ok(t.includes("Jumlah peserta : 42 orang"));
  assert.ok(t.endsWith('Golden Rules DPS\n"Kami bisa, Yakin bisa, Harus bisa"'));
});

test("teks briefing: kosong tidak menulis baris rusak", () => {
  const t = briefingText({ ...defaultBrief(), materi: [], teams: [], alasan: {} });
  assert.ok(t.includes("Materi Pembahasan\n-\n"));
  assert.ok(t.includes("Alasan :\n-\n"));
  assert.ok(t.includes("Jumlah peserta : .. orang"));
});

test("poin tim dan daftar materi memuat pilihan ketikan sendiri", () => {
  const b = { custom: { materi: ["Materi baru", MATERI_LIST[0]], alasan: { kitchen: ["Poin baru"] } } };
  assert.equal(daftarMateri(b).filter((m) => m === MATERI_LIST[0]).length, 1);
  assert.ok(daftarMateri(b).includes("Materi baru"));
  assert.equal(poinTim(b, "kitchen").at(-1), "Poin baru");
  assert.deepEqual(poinTim(b, "tidak-ada"), []);
});

test("sanitizeBrief: data rusak jadi bawaan, tim tak dikenal dibuang, tanggal lama jadi hari ini", () => {
  assert.deepEqual(sanitizeBrief(null).materi, MATERI_UTAMA);
  const s = sanitizeBrief({ date: "2020-01-01", jml: "12abc", materi: ["A", 5, "  B  "], teams: ["driver", "xx"], alasan: { driver: ["P"], xx: ["Q"] } });
  assert.equal(s.date, defaultBrief().date);
  assert.equal(s.jml, "12");
  assert.deepEqual(s.materi, ["A", "B"]);
  assert.deepEqual(s.teams, ["driver"]);
  assert.deepEqual(s.alasan, { driver: ["P"] });
});
