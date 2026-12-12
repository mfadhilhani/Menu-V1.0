// Daily Safety Briefing: data pilihan (dari Rekap Daily Safety Briefing DPS) dan penyusun teksnya.
// Murni (tanpa React/DOM) supaya bisa diuji langsung.
import { dateParts, todayStr } from "./text";

// Dua materi ini selalu jadi isian awal; sisanya dipilih dari daftar atau diketik sendiri.
export const MATERI_UTAMA = ["Pembacaan Golden Rules", "Review Planning kerja"];
export const MATERI_LIST = [
  ...MATERI_UTAMA,
  "Review kegiatan operasional seluruh departemen (All Department)",
  "Planning kerja Housekeeping & Laundry",
  "Meeting Plan Menu",
  "Kewajiban pelaksanaan P5M/Briefing sebelum memulai pekerjaan",
  "Waspada ISPA (Infeksi Saluran Pernapasan Akut)",
  "Persiapan Rapat Kerja (Rakers)",
  "Partisipasi dan keikutsertaan dalam lomba KPC",
  "Penerapan 5R di lingkungan kerja",
  "Pencegahan kontaminasi silang saat cleaning",
  "Pengelolaan lalu lintas di area tambang",
  "Kegiatan Operasi Semut",
  "Ergonomi di tempat kerja",
  "Menjaga keselamatan di luar jam kerja",
  "Memastikan kebersihan peralatan makan",
];

export type Tim = { id: string; nama: string; judul: string; alasan: string[] };
// nama = label di tombol; judul = tulisan di laporan.
export const TIMS: Tim[] = [
  { id: "all", nama: "All Dept", judul: "All Dept", alasan: [
    "Memastikan seluruh karyawan dalam kondisi fit to work sebelum memulai pekerjaan",
    "Tidak merokok di area yang dilarang",
    "Saling menjaga dan merawat fasilitas perusahaan",
    "Menerapkan komunikasi dua arah untuk mencegah kesalahpahaman dalam pekerjaan",
    "Menggunakan APD sesuai dengan jenis pekerjaan",
    "Menciptakan lingkungan kerja yang aman, bersih, nyaman, dan kondusif",
  ] },
  { id: "kitchen", nama: "Kitchen", judul: "Tim Kitchen / Dapur", alasan: [
    "Mencuci tangan sebelum memulai pekerjaan dan menggunakan APD saat memasuki area dapur",
    "Memastikan seluruh peralatan kerja aman digunakan dan berfungsi dengan baik",
    "Memastikan area kerja aman, bersih, serta lantai tidak licin",
    "Memastikan kabel listrik pada mesin tidak mengalami kerusakan",
    "Mengoperasikan mesin dengan kondisi tangan kering/tidak basah",
    "Tidak mengisi jar blender secara berlebihan (overload)",
    "Menggunakan sarung tangan saat menangani bahan makanan",
    "Menutup bahan makanan mentah dan makanan matang untuk mencegah kontaminasi",
    "Memastikan tidak terjadi kontaminasi silang selama proses pengolahan makanan",
    "Memastikan kondisi sayuran dan bahan makanan dalam keadaan baik",
    "Memastikan penggunaan pisau dilakukan dengan aman",
    "Memastikan tidak terdapat sudut meja yang tajam dan berpotensi menyebabkan cedera",
    "Memeriksa suhu makanan setelah proses memasak",
    "Melakukan pembersihan area dan peralatan kerja setelah pekerjaan selesai",
    "Memastikan tidak terdapat komplain selama kegiatan operasional",
  ] },
  { id: "maintenance", nama: "Maintenance", judul: "Tim Maintenance", alasan: [
    "Memastikan karyawan dalam kondisi fit to work dan mendapatkan waktu istirahat yang cukup",
    "Melakukan observasi area kerja sebelum memulai pekerjaan",
    "Memastikan peralatan kerja aman digunakan dan berfungsi dengan baik",
    "Mengikuti SOP dan memastikan izin kerja telah dipenuhi",
    "Memastikan area kerja dalam kondisi aman dan bersih",
    "Mengisi checklist kebersihan sesuai ketentuan",
    "Menggunakan APD sesuai dengan jenis dan risiko pekerjaan",
    "Mematikan serta mengunci sumber energi sebelum melakukan pekerjaan melalui penerapan LOTO (Lock Out Tag Out)",
  ] },
  { id: "driver", nama: "Driver", judul: "Tim Driver", alasan: [
    "Melakukan pemeriksaan P2H (Pemeriksaan dan Perawatan Harian) sebelum mengoperasikan kendaraan",
    "Menerapkan prinsip As You Go",
    "Tidak membawa rokok ke dalam area tambang",
    "Menerapkan perilaku keselamatan selama berkendara",
    "Menciptakan komunikasi dua arah",
    "Menjaga jarak aman antarunit kendaraan",
    "Mematuhi batas kecepatan yang telah ditentukan",
    "Tetap fokus dan berkonsentrasi saat mengemudi",
  ] },
  { id: "bakery", nama: "Bakery", judul: "Tim Bakery", alasan: [
    "Mencuci tangan sebelum memulai pekerjaan",
    "Menggunakan APD sesuai ketentuan",
    "Memastikan oven dan mixer tidak mengalami kerusakan serta aman digunakan",
    "Memastikan area kerja bebas dari potensi bahaya",
    "Memastikan lantai dalam kondisi kering dan tidak licin",
    "Mencuci seluruh bahan makanan sebelum diolah",
    "Melakukan proses memasak sesuai prosedur",
    "Melakukan test food terhadap makanan sebelum disajikan",
    "Menutup makanan matang untuk menjaga kebersihan dan mencegah kontaminasi",
    "Memberikan label atau kode produksi pada bahan makanan dan makanan matang",
  ] },
  { id: "waitress", nama: "Waitress", judul: "Tim Waitress", alasan: [
    "Memastikan karyawan dalam kondisi fit to work dan mendapatkan waktu istirahat yang cukup",
    "Melakukan observasi area kerja sebelum memulai pekerjaan",
    "Mencuci tangan sebelum bekerja",
    "Memastikan tidak ada makanan yang tertinggal setelah kegiatan pelayanan",
    "Menggunakan APD sesuai dengan ketentuan pekerjaan",
  ] },
];
export const timById = (id: string) => TIMS.find((t) => t.id === id);

export type Brief = {
  date: string; lok: string; fas: string; tim: string; rev: string; plan: string; jml: string; gr: string;
  materi: string[];                       // materi terpilih, berurutan
  teams: string[];                        // id tim terpilih, berurutan
  alasan: string[];                       // poin alasan terpilih, berurutan (satu daftar untuk semua tim terpilih)
  custom: { materi: string[]; alasan: string[] };  // pilihan yang diketik sendiri (tersimpan untuk dipakai lagi)
};

// ---- Aturan alasan ----
// 1 tim: maksimal 5 poin. 2 tim: 7 poin, judul "Tim A & Tim B". 3 tim atau lebih: 5 poin, judul "All Dept".
// Batas ini ukuran isian otomatis dan acak; poin tambahan yang dipilih atau diketik sendiri tetap boleh.
export const limitAlasan = (nTim: number) => (nTim === 2 ? 7 : 5);
export const labelTim = (id: string) => (id === "all" ? "All Dept" : `Tim ${timById(id)?.nama ?? id}`);
export const headerAlasan = (teams: string[]) => (teams.length === 0 || teams.length >= 3 ? "All Dept" : teams.map(labelTim).join(" & "));
const uniq = (a: string[]) => [...new Set(a)];
// Semua poin yang bisa dipilih: poin tim terpilih + yang diketik sendiri.
export const poolAlasan = (b: Pick<Brief, "teams" | "custom">) => uniq([...b.teams.flatMap((id) => timById(id)?.alasan ?? []), ...b.custom.alasan]);
// Nama tim asal sebuah poin (untuk label di daftar pilihan); kosong kalau diketik sendiri.
export const asalPoin = (p: string, teams: string[]) => teams.filter((id) => timById(id)?.alasan.includes(p)).map((id) => timById(id)!.nama).join(", ");

function shuffle<T>(a: T[], rng: () => number) {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
// Ambil n poin acak dari tim terpilih, bergiliran antar tim supaya semua tim terwakili. Poin di "pakai" dilewati.
export function acakPoin(teams: string[], n: number, pakai: string[] = [], rng: () => number = Math.random): string[] {
  const groups = teams.map((id) => shuffle((timById(id)?.alasan ?? []).filter((p) => !pakai.includes(p)), rng));
  const out: string[] = [];
  if (!groups.length) return out;
  let g = Math.floor(rng() * groups.length);
  for (let guard = 0; out.length < n && guard < 1000; guard++) {
    const grp = groups[g % groups.length]; g++;
    const p = grp.shift();
    if (p !== undefined && !out.includes(p) && !pakai.includes(p)) out.push(p);
    if (groups.every((x) => x.length === 0)) break;
  }
  return out;
}
// Setelah pilihan tim berubah: poin yang masih berlaku dipertahankan (maks. batas), kekurangannya diisi acak.
export function selaraskan(b: Pick<Brief, "teams" | "alasan" | "custom">, rng: () => number = Math.random): string[] {
  if (!b.teams.length) return [];
  const n = limitAlasan(b.teams.length), pool = poolAlasan(b);
  const keep = b.alasan.filter((p) => pool.includes(p)).slice(0, Math.max(n, 0));
  return keep.length >= n ? keep : [...keep, ...acakPoin(b.teams, n - keep.length, keep, rng)];
}

export const defaultBrief = (): Brief => ({
  date: todayStr(), lok: "BCP", fas: "SPV & HSE", tim: "Muhammad Fadhil Hani", rev: "Aman",
  plan: "Continue kegiatan operasional All Dept & closing temuan inspeksi internal", jml: "", gr: "Kami bisa, Yakin bisa, Harus bisa",
  materi: [...MATERI_UTAMA], teams: ["all"], alasan: TIMS[0].alasan.slice(0, 5), custom: { materi: [], alasan: [] },
});

export const daftarMateri = (b: Pick<Brief, "custom">) => [...MATERI_LIST, ...b.custom.materi.filter((m) => !MATERI_LIST.includes(m))];

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const strs = (v: unknown, max = 60): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map(clean).filter(Boolean).slice(0, max) : []);
// Format lama menyimpan poin per tim ({ idTim: [poin] }); diratakan jadi satu daftar.
const flat = (v: unknown, max: number): string[] => {
  if (Array.isArray(v)) return uniq(strs(v, max));
  if (v && typeof v === "object") return uniq(Object.values(v as Record<string, unknown>).flatMap((x) => strs(x, max))).slice(0, max);
  return [];
};

// Memeriksa data dari localStorage (bisa rusak atau dari versi lama) dan mengisi yang kurang dengan nilai bawaan.
export function sanitizeBrief(raw: unknown): Brief {
  const d = defaultBrief();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, unknown>;
  const str = (k: keyof Brief, max = 200) => (typeof r[k] === "string" ? (r[k] as string).slice(0, max) : (d[k] as string));
  const hasTeams = Array.isArray(r.teams);
  const teams = uniq(strs(r.teams, 10).filter((id) => timById(id)));
  const cu = r.custom && typeof r.custom === "object" ? (r.custom as Record<string, unknown>) : {};
  const date = typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : d.date;
  const base = { teams: hasTeams ? teams : d.teams, custom: { materi: strs(cu.materi, 30), alasan: flat(cu.alasan, 30) } };
  // Hari baru: briefing kembali ke isian bawaan (jumlah peserta kosong, supaya rekap Laporan tidak menyalin angka kemarin).
  // Materi dan poin yang pernah diketik sendiri tetap ada di daftar pilihan.
  if (date < d.date) return { ...d, custom: base.custom };
  const alasan = hasTeams ? flat(r.alasan, 40).filter((p) => poolAlasan(base).includes(p)) : d.alasan;
  return {
    date,
    lok: str("lok", 60), fas: str("fas", 80), tim: str("tim", 80), rev: str("rev", 60), plan: str("plan", 300), jml: str("jml", 6).replace(/\D/g, ""), gr: str("gr", 200),
    materi: Array.isArray(r.materi) ? strs(r.materi) : d.materi, teams: base.teams, alasan, custom: base.custom,
  };
}

export function briefingText(b: Brief): string {
  const p = dateParts(b.date), v = (s: string) => s.trim();
  const materi = b.materi.map((t, i) => `${i + 1}. ${t}`).join("\n");
  const alasan = b.teams.length ? [headerAlasan(b.teams), ...b.alasan.filter(Boolean).map((x) => "* " + x)].join("\n") : "-";
  return `Daily Safety Briefing DPS
Hari : ${p.hari}
Tanggal : ${p.d} ${p.m} ${p.y}
Lokasi : ${v(b.lok)}
Fasilitator : ${v(b.fas)}
Tim Safety : ${v(b.tim)}

Materi Pembahasan
${materi || "-"}

Review kerja : ${v(b.rev)}
Alasan :
${alasan}

Plan kerja hari ini : ${v(b.plan)}

Jumlah peserta : ${v(b.jml) || ".."} orang

Golden Rules DPS
"${v(b.gr)}"`;
}
