import { test } from "node:test";
import assert from "node:assert/strict";
import { acakPoin, briefingText, daftarMateri, defaultBrief, headerAlasan, limitAlasan, MATERI_LIST, MATERI_UTAMA, poolAlasan, sanitizeBrief, selaraskan, timById, TIMS } from "@/lib/briefing";

// Pengacak deterministik supaya uji stabil.
const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test("bawaan: dua materi utama, tim All Dept, maksimal 5 poin", () => {
  const b = defaultBrief();
  assert.deepEqual(b.materi, ["Pembacaan Golden Rules", "Review Planning kerja"]);
  assert.deepEqual(b.teams, ["all"]);
  assert.equal(b.alasan.length, 5);
});

test("daftar materi dan poin tim: semua unik, memuat materi utama", () => {
  assert.equal(new Set(MATERI_LIST).size, MATERI_LIST.length);
  MATERI_UTAMA.forEach((m) => assert.ok(MATERI_LIST.includes(m)));
  TIMS.forEach((t) => assert.equal(new Set(t.alasan).size, t.alasan.length));
});

test("batas dan judul alasan: 1 tim 5 poin, 2 tim 7 poin dengan &, 3+ tim 5 poin All Dept", () => {
  assert.equal(limitAlasan(1), 5); assert.equal(limitAlasan(2), 7); assert.equal(limitAlasan(3), 5); assert.equal(limitAlasan(6), 5);
  assert.equal(headerAlasan(["kitchen"]), "Tim Kitchen");
  assert.equal(headerAlasan(["all"]), "All Dept");
  assert.equal(headerAlasan(["kitchen", "driver"]), "Tim Kitchen & Tim Driver");
  assert.equal(headerAlasan(["all", "driver"]), "All Dept & Tim Driver");
  assert.equal(headerAlasan(["kitchen", "driver", "bakery"]), "All Dept");
  assert.equal(headerAlasan(["kitchen", "driver", "bakery", "waitress"]), "All Dept");
});

test("acak: jumlah tepat, tanpa duplikat, hanya dari tim terpilih, semua tim terwakili", () => {
  for (const [teams, n] of [[["kitchen"], 5], [["kitchen", "driver"], 7], [["kitchen", "driver", "bakery"], 5]] as [string[], number][]) {
    const r = acakPoin(teams, n, [], seeded(3));
    assert.equal(r.length, n);
    assert.equal(new Set(r).size, n);
    const pool = teams.flatMap((id) => timById(id)!.alasan);
    r.forEach((p) => assert.ok(pool.includes(p)));
    teams.forEach((id) => assert.ok(r.some((p) => timById(id)!.alasan.includes(p)), `tim ${id} terwakili`));
  }
});

test("acak: hasil berbeda untuk pengacak berbeda, dan tim kecil tidak melebihi poinnya", () => {
  assert.notDeepEqual(acakPoin(["kitchen"], 5, [], seeded(1)), acakPoin(["kitchen"], 5, [], seeded(99)));
  assert.equal(acakPoin(["waitress"], 7, [], seeded(2)).length, 5);   // Waitress hanya punya 5 poin
});

test("selaraskan: pertahankan poin yang masih berlaku, potong ke batas, isi kekurangan acak", () => {
  const b = { teams: ["kitchen", "driver"], alasan: [...timById("kitchen")!.alasan.slice(0, 2), "poin tim lain"], custom: { materi: [], alasan: [] } };
  const r = selaraskan(b, seeded(5));
  assert.equal(r.length, 7);
  assert.deepEqual(r.slice(0, 2), b.alasan.slice(0, 2));
  assert.ok(!r.includes("poin tim lain"));
  // 3 tim: dipotong ke 5
  const tiga = { teams: ["kitchen", "driver", "bakery"], alasan: acakPoin(["kitchen", "driver"], 7, [], seeded(4)), custom: { materi: [], alasan: [] } };
  assert.equal(selaraskan(tiga, seeded(5)).length, 5);
  assert.deepEqual(selaraskan({ ...tiga, teams: [] }), []);
});

test("poin ketikan sendiri ikut daftar pilihan dan tidak dibuang saat menyelaraskan", () => {
  const b = { teams: ["driver"], alasan: ["Poin saya", ...timById("driver")!.alasan.slice(0, 2)], custom: { materi: [], alasan: ["Poin saya"] } };
  assert.ok(poolAlasan(b).includes("Poin saya"));
  assert.ok(selaraskan(b, seeded(1)).includes("Poin saya"));
});

test("teks briefing: 1 tim", () => {
  const t = briefingText({ ...defaultBrief(), date: "2026-11-30", jml: "42" });
  assert.ok(t.startsWith("Daily Safety Briefing DPS\nHari : Senin\nTanggal : 30 November 2026\nLokasi : BCP\n"));
  assert.ok(t.includes("Review kerja : Aman\nAlasan :\nAll Dept\n* Memastikan seluruh karyawan"));
  assert.equal(t.split("\n").filter((l) => l.startsWith("* ")).length, 5);
  assert.ok(t.includes("Jumlah peserta : 42 orang"));
  assert.ok(t.endsWith('Golden Rules DPS\n"Kami bisa, Yakin bisa, Harus bisa"'));
});

test("teks briefing: 2 tim memakai & dan 7 poin; 3 tim memakai All Dept dan 5 poin", () => {
  const dua = { ...defaultBrief(), teams: ["kitchen", "driver"], alasan: [] as string[] };
  dua.alasan = selaraskan(dua, seeded(8));
  const t2 = briefingText(dua);
  assert.ok(t2.includes("Alasan :\nTim Kitchen & Tim Driver\n* "));
  assert.equal(t2.split("\n").filter((l) => l.startsWith("* ")).length, 7);
  const tiga = { ...defaultBrief(), teams: ["kitchen", "driver", "bakery"], alasan: [] as string[] };
  tiga.alasan = selaraskan(tiga, seeded(8));
  const t3 = briefingText(tiga);
  assert.ok(t3.includes("Alasan :\nAll Dept\n* "));
  assert.equal(t3.split("\n").filter((l) => l.startsWith("* ")).length, 5);
});

test("teks briefing: kosong tidak menulis baris rusak", () => {
  const t = briefingText({ ...defaultBrief(), materi: [], teams: [], alasan: [] });
  assert.ok(t.includes("Materi Pembahasan\n-\n"));
  assert.ok(t.includes("Alasan :\n-\n"));
  assert.ok(t.includes("Jumlah peserta : .. orang"));
});

test("daftar materi memuat ketikan sendiri tanpa duplikat", () => {
  const b = { custom: { materi: ["Materi baru", MATERI_LIST[0]], alasan: [] } };
  assert.equal(daftarMateri(b).filter((m) => m === MATERI_LIST[0]).length, 1);
  assert.ok(daftarMateri(b).includes("Materi baru"));
});

test("sanitizeBrief: hari baru kembali ke bawaan, materi ketik sendiri tetap di daftar", () => {
  const s = sanitizeBrief({ date: "2020-01-01", jml: "12", materi: ["A"], custom: { materi: ["Materi saya"], alasan: [] } });
  assert.deepEqual({ ...s, custom: undefined }, { ...defaultBrief(), custom: undefined });
  assert.deepEqual(s.custom.materi, ["Materi saya"]);
});

test("sanitizeBrief: data rusak jadi bawaan, tim tak dikenal dibuang", () => {
  assert.deepEqual(sanitizeBrief(null).materi, MATERI_UTAMA);
  const s = sanitizeBrief({ date: defaultBrief().date, jml: "12abc", materi: ["A", 5, "  B  "], teams: ["driver", "xx"], alasan: [timById("driver")!.alasan[0], "bukan poin tim"] });
  assert.equal(s.date, defaultBrief().date);
  assert.equal(s.jml, "12");
  assert.deepEqual(s.materi, ["A", "B"]);
  assert.deepEqual(s.teams, ["driver"]);
  assert.deepEqual(s.alasan, [timById("driver")!.alasan[0]]);
});

test("sanitizeBrief: format lama (poin per tim) diratakan", () => {
  const k = timById("kitchen")!.alasan, d = timById("driver")!.alasan;
  const s = sanitizeBrief({ teams: ["kitchen", "driver"], alasan: { kitchen: [k[0], k[1]], driver: [d[0]] }, custom: { materi: [], alasan: { kitchen: ["Poin lama saya"] } } });
  assert.deepEqual(s.alasan, [k[0], k[1], d[0]]);
  assert.deepEqual(s.custom.alasan, ["Poin lama saya"]);
});
