// Checklist Inspeksi Penerimaan (HSE-FSA-SFM-014, General Checklist Receiving) untuk Frozen, Chilled, dan Dry.
// Isi pertanyaan disalin dari form Excel DPS. Murni (tanpa React/DOM): data, isian, dan penomoran bisa diuji.
import type { Suhu } from "./harian";

// Butir berawalan "~" = lanjutan butir sebelumnya (tanpa nomor), seperti di form aslinya.
export type Sec = { name: string; items: string[]; note?: [string, string][] };
export type Ckl = { title: string; vehicle: string[]; sections: Sec[] };

const SIZE_NOTE: [string, string][] = [
  ["1. Ikan fillet; 5 potong/kg", "5. Medium Prawn; 25-30 buah/kg"],
  ["2. Ikan Laut (Bandeng/kakap/kembung/bawal); 5-8 ekor/kg", "6. King Prawn; 6-8 buah/kg"],
  ["3. Ikan Tawar (Nila/Patin/Mas Kuniran); 4-7 ekor/kg", "7. Kepiting; 2-3 ekor/kg"],
  ["4. Cumi-cumi; 10-15 cm/buah", ""],
];
const SESUAI_PO = "Produk yang dikirimkan sesuai dengan spesifikasi/permintaan dalam PO DPS.";
const KEMASAN = "Kemasan luar produk bersih, tidak rusak/robek, dan tidak lembab.";
const LABEL = "Kemasan luar produk terdapat label yang jelas (sekurang-kurangnya terdapat informasi nama produk, gramasi, dan tanggal produksi/tanggal kemas/tanggal kadaluarsa)";
const EXP = "Produk tidak kadaluarsa dan sisa masa kadaluarsa masih panjang ketika diterima (fast moving minimal 3 bulan dan slow moving minimal 6 bulan)";
const LOGGER = "Download data logger, untuk melihat trend suhu selama pengiriman";
const BEKU = "Produk beku sempurna, tidak ada tanda-tanda pelelehan. Lakukan pengecekan Suhu produk/ suhu inti dengan menggunakan thermometer tusuk: Standard minimal (-12°C). Catat suhu produk yang disampling (5%) di product sampling sheet/form";
const BAU = "Tidak tercium bau asam/busuk";
const BERSIH = "Permukaan produk bersih, tidak ada kotoran";
const HALAL_PISAH = "Produk halal dipisahkan dengan produk non halal.";
const VAKUM = "Kemasan tidak lepas vakum";
const BOKS_DINGIN = "Boks kendaraan berpendingin bersih, tidak ada benda lain yang dapat mengkontaminasi produk (seperti ban, trolley, barang pribadi, dongkrak dll)";
const MESIN_1 = "Kendaraan tetap dinyalakan selama produk masih di dalam boks mobil berpendingin (sebelum kegiatan unloading dilakukan)";
const MESIN_2 = "Kendaraan tetap dinyalakan selama proses unloading dilakukan.";
const PINTU = "Pintu truk rapat/tidak rusak, dan tidak ditemukan lubang atau celah";
const PADAT = "Susunan produk tidak padat, sesuai dengan kapasitas kendaraan";
const PALLET = "Lantai kendaraan menggunakan pallet plastik";

const BASE: Record<Suhu, Ckl> = {
  Frozen: {
    title: "FROZEN PRODUCT",
    vehicle: [
      PINTU,
      "Indikator suhu kendaraan tidak rusak dan sesuai (menunjukkan suhu (-18°C)). Catat suhu indikator ketika kendaraan supplier tiba",
      "Produk dikirimkan menggunakan kendaraan frozen (setting suhu minimal (-20°C))",
      "~Suhu kendaraan sesuai, pengecekan menggunakan thermometer dan catat suhunya.",
      PADAT,
      "Susunan produk rapi, sesuai kategori produk dan urutan pengiriman. Semua produk sesuai dengan daftar bahan halal",
      PALLET, BOKS_DINGIN, MESIN_1, MESIN_2,
    ],
    sections: [
      {
        name: "Meat Product (Beef & Poultry)",
        items: [
          SESUAI_PO, "Produk daging halal dipisahkan dengan produk non halal.",
          "Tiap brand/jenis produk halal memiliki sertifikat halal yang valid dan terdapat kode label halal pada kemasan.",
          KEMASAN, LABEL, EXP,
          "Terdapat logo halal dan sertifikat halal (khusus unggas, dilampirkan sertifikat bebas flu burung)",
          LOGGER, BEKU, BAU, BERSIH,
          "Warna produk daging segar (merah segar untuk daging dan putih kekuningan untuk unggas)",
        ],
      },
      {
        name: "Fishery Product",
        items: [SESUAI_PO, KEMASAN, LABEL, EXP, BERSIH, LOGGER, BEKU, BAU, "Lapisan es/glazing rata pada permukaan", "Ukuran produk sesuai *)"],
        note: SIZE_NOTE,
      },
      {
        name: "Dairy & Others Product",
        items: [
          SESUAI_PO, HALAL_PISAH, "Tiap brand/jenis produk halal memiliki sertifikat halal yang valid dan terdapat kode label halal pada kemasan.",
          KEMASAN, "Kemasan luar produk terdapat label yang jelas (sekurang-kurangnya terdapat informasi nama produk, gramasi, dan tanggal produksi/tanggal kadaluarsa)",
          EXP, VAKUM, BERSIH, LOGGER, BEKU,
        ],
      },
    ],
  },
  Chilled: {
    title: "CHILLED PRODUCT",
    vehicle: [
      PINTU,
      "Indikator suhu kendaraan tidak rusak dan sesuai (menunjukkan suhu (5°C)). Catat suhu indikator ketika kendaraan supplier tiba",
      "Produk dikirimkan menggunakan kendaraan bersuhu chiller. Catat suhu kendaraan, pengecekkan menggunakan thermometer",
      PADAT, "Susunan produk rapi, sesuai kategori produk dan urutan pengiriman", PALLET, BOKS_DINGIN, MESIN_1, MESIN_2,
    ],
    sections: [
      {
        name: "Dairy Product",
        items: [
          SESUAI_PO, HALAL_PISAH, "Produk halal memiliki sertifikat halal lengkap/aktif dan atau kode halal pada kemasan", KEMASAN, LABEL, EXP, VAKUM,
          "Warna produk sesuai, tidak ditemukan tanda-tanda kerusakan produk",
          "Suhu produk maksimal 5°C. Catat suhu produk yang disampling (5%) di product sampling sheet/form", LOGGER,
        ],
      },
      {
        name: "Fruits & Vegetable Product",
        items: [
          SESUAI_PO, "Suhu produk chilled (maksimal 5°C)",
          "Produk sayur dan buah segar/tidak layu, dan tidak terdapat bagian yang mengalami perubahan warna/bentuk",
          "Permukaan produk bersih, tidak ada kotoran/hama/ulat/siput atau tanda-tanda keberadaan kontaminan lainnya",
          "Tingkat kematangan produk sesuai (tidak terlalu matang/terlalu muda) dan tidak busuk",
          "Produk tidak dikemas dalam kantong plastik kresek", "Keranjang dan kemasan produk bersih, bebas dari bau",
          "Sayuran berdaun dikemas dalam plastik bening yang telah dilubangi. Ukuran kemasan plastik disesuaikan dengan ukuran sayur",
          "Sayuran dan buah lokal berkulit lunak yang tidak menggunakan karton, disusun kembali dalam keranjang plastik untuk meminimalkan kerusakan pada produk (seperti: tomat, pisang, terong, dll)",
          "Susunan produk sayur/buah yang dikirimkan tidak tumpang tindih dan meminimalkan kerusakan pada kulit/produk (seperti: membungkus kertas per buah pepaya, kol/lettuce, dll)",
          LOGGER,
        ],
      },
      {
        name: "Fishery Product",
        items: [
          SESUAI_PO, KEMASAN,
          "Kondisi pengemasan dapat mempertahankan kualitas kesegaran dan suhu ikan. Contoh: dikemas dalam wadah styrofoam lengkap dengan media pendingin dengan jumlah yang cukup.",
          LABEL, EXP, "Permukaan produk bersih, tidak ada kotoran dan ikan telah bersih (buang isi perut dan insang)",
          "Produk utuh, tidak cacat, warna cemerlang, daging padat dan elastis", BAU, LOGGER,
          "Suhu produk maksimal 5°C. Catat suhu produk yang disampling (5%) di product sampling sheet/form", "Ukuran produk sesuai *)",
        ],
        note: SIZE_NOTE,
      },
    ],
  },
  Dry: {
    title: "DRY PRODUCT",
    vehicle: [
      PINTU, "Boks kendaraan bersih, tidak ada benda lain yang dapat mengkontaminasi produk (seperti ban, trolley, barang pribadi, dongkrak dll)",
      "Susunan produk rapi, sesuai kategori produk dan urutan pengiriman",
    ],
    sections: [
      {
        name: "Dry Food",
        items: [
          "Produk yang dikirimkan sesuai dengan spesifikasi/permintaan dalam PO DPS", HALAL_PISAH,
          "Produk halal memiliki sertifikat halal lengkap/aktif dan atau kode halal pada kemasan",
          "Produk makanan terpisah dengan produk bukan makanan/bahan kimia pembersih.",
          "Kemasan luar produk bersih, tidak rusak/robek, dan tidak lembab/berjamur.",
          "Kemasan produk terdapat label yang jelas (sekurang-kurangnya terdapat informasi nama produk, gramasi, dan tanggal produksi/tanggal kadaluarsa)",
          EXP, "Terdapat nomor registrasi pendaftaran produk dari Badan POM/ Depkes (Kode MD/ML/P-IRT) sesuai dengan ketentuan yang berlaku",
          "Produk bersegel rapat, tidak bocor/pecah/rusak.", "Kaleng tidak penyok, tidak menggelembung, dan tidak berkarat",
          "Produk bebas dari hama/kutu/serangga/kerikil dan cemaran lainnya (khususnya produk beras dan kacang-kacangan, Ikan teri & Sereal)",
          "Produk tidak menggumpal atau separasi atau perubahan warna",
        ],
      },
      {
        name: "Dry Non Food (Household Chemical)",
        items: [
          SESUAI_PO, "Produk makanan terpisah dengan produk bukan makanan/bahan kimia pembersih.", "Pemisahan bahan kimia food grade dan non food grade.",
          "Kemasan luar produk bersih, tidak rusak/robek, dan tidak lembab/berjamur.",
          "Kemasan produk terdapat label yang jelas (sekurang-kurangnya terdapat informasi nama produk, gramasi, kode produksi, dan tanggal kadaluarsa)",
          "Produk bersegel rapat, tidak bocor/pecah/rusak.", "Terdapat MSDS (Manajemen Safety Data Sheet)",
        ],
      },
    ],
  },
};

// Jenis checklist: Fishery = form FROZEN PRODUCT yang diisi bagian Fishery Product (penerimaan ikan beku).
export type Jenis = Suhu | "Fishery";
export const CKL: Record<Jenis, Ckl> = { ...BASE, Fishery: BASE.Frozen };
// Nomor tampil tiap butir ("" untuk butir lanjutan) dan teksnya tanpa tanda "~".
export const numbered = (items: string[]) => {
  let n = 0;
  return items.map((t) => (t.startsWith("~") ? { no: "", text: t.slice(1) } : { no: String(++n), text: t }));
};

// ---------- isian ----------
export type Ans = { v: "" | "Y" | "N" | "N/A"; r: string };
export type CklFill = { supplier: string; truck: string; po: string; tiba: string; veh: Ans[]; sec: Ans[][] };
export type Signer = { role: string; jab: string; nama: string };
export type CklState = {
  day: string; date: string; lokasi: string; inspector: string;
  fill: Record<Jenis, CklFill>;
  ttd: Signer[];
  v?: number;
};
// Naikkan saat isian bawaan diganti: isian tersimpan versi lama diganti isian bawaan yang baru (tanda tangan tetap).
const CKL_V = 2;
export const SIGN_ROLES = ["Inspeksi oleh,", "Disetujui oleh,", "Diketahui oleh,"];
// Jawaban dari kode per butir ("Y", "N", "A" = N/A, lainnya = kosong) dan catatan per nomor urut butir (mulai 0).
const ansOf = (code: string, n: number, notes: Record<number, string> = {}): Ans[] =>
  Array.from({ length: n }, (_, i) => ({ v: code[i] === "Y" ? "Y" : code[i] === "N" ? "N" : code[i] === "A" ? "N/A" : "", r: notes[i] ?? "" }));
const fillOf = (t: Jenis, supplier: string, truck: string, veh: string, vehNote: Record<number, string>, secs: [string, Record<number, string>?][]): CklFill => ({
  supplier, truck, po: "", tiba: "", veh: ansOf(veh, CKL[t].vehicle.length, vehNote),
  sec: CKL[t].sections.map((s, i) => ansOf(secs[i]?.[0] ?? "", s.items.length, secs[i]?.[1])),
});
// Isian bawaan = arsip PDF penerimaan BCP terbaru per jenis (Frozen Poultry 26 Okt, Fishery Product 26 Agu, Fresh Raw 28 Des 2026).
// Jam tiba tidak dibawa: terisi otomatis saat surat mulai diisi.
const PU = "Menggunakan Pick Up";
export const sampleFill = (t: Jenis): CklFill =>
  t === "Frozen" ? fillOf(t, "Ciomas", "", "NYYYYYYYYY", {}, [["YYYYYYYYYYYY"]])
  : t === "Fishery" ? fillOf(t, "Ciomas", "", "NYYYYYYYYY", {}, [[""], ["YYYYYYYYYY"]])
  : t === "Chilled" ? fillOf(t, "Sekurau", "W 8842 D0", "YNNNNYNNN", { 0: PU, 2: PU, 6: PU, 8: PU },
    [["YAYYYYYYN", { 8: PU }], ["YNYYYNYNYYN", { 1: PU, 5: "Menggunakan kresek berwarna", 7: "Dilapisi dengan plastik berwarna" }]])
  : fillOf(t, "", "", "YYY", {}, [["YYYYYYYYYYYY"], ["YYYYYYY"]]);
const untouched = (f: CklFill) => !f.supplier && !f.truck && !f.po && [...f.veh, ...f.sec.flat()].every((a) => !a.v && !a.r);
export const defaultCkl = (today: string, lokasi = "BCP"): CklState => ({
  day: today, date: today, lokasi, inspector: "Muhammad Fadhil Hani", v: CKL_V,
  fill: { Frozen: sampleFill("Frozen"), Fishery: sampleFill("Fishery"), Chilled: sampleFill("Chilled"), Dry: sampleFill("Dry") },
  ttd: [{ role: SIGN_ROLES[0], jab: "Storeman", nama: "" }, { role: SIGN_ROLES[1], jab: "HSE-Nutritionist", nama: "" }, { role: SIGN_ROLES[2], jab: "PM-PJO", nama: "" }],
});

const str = (v: unknown, max: number, d = "") => (typeof v === "string" ? v.slice(0, max) : d);
const ans = (raw: unknown, n: number): Ans[] => {
  const a = Array.isArray(raw) ? raw : [];
  return Array.from({ length: n }, (_, i) => {
    const x = (a[i] ?? {}) as Record<string, unknown>;
    return { v: x.v === "Y" || x.v === "N" || x.v === "N/A" ? x.v : "", r: str(x.r, 120) };
  });
};
// Isian tersimpan -> isian sah. Isian yang belum pernah diubah memakai isian contoh.
// Hari baru: isian terakhir dibawa (jawaban, catatan, supplier), tetapi tanggal jadi hari ini, PO/DO dan jam tiba dikosongkan.
export function sanitizeCkl(raw: unknown, today: string, lokasi = "BCP"): CklState {
  const d = defaultCkl(today, lokasi);
  if (!raw || typeof raw !== "object") return d;
  const x = raw as Record<string, unknown>, fresh = x.day !== today, old = x.v !== CKL_V;
  const ttd = Array.isArray(x.ttd) ? x.ttd : [];
  const fill = (x.fill ?? {}) as Record<string, unknown>;
  const f = (t: Jenis): CklFill => {
    const o = (fill[t] ?? {}) as Record<string, unknown>, secs = Array.isArray(o.sec) ? o.sec : [];
    const r: CklFill = {
      supplier: str(o.supplier, 60), truck: str(o.truck, 30), po: fresh ? "" : str(o.po, 40), tiba: fresh ? "" : str(o.tiba, 20),
      veh: ans(o.veh, CKL[t].vehicle.length), sec: CKL[t].sections.map((s, i) => ans(secs[i], s.items.length)),
    };
    return old || untouched(r) ? { ...d.fill[t], po: r.po, tiba: r.tiba } : r;
  };
  return {
    ...d, inspector: str(x.inspector, 60) || d.inspector, lokasi: str(x.lokasi, 40, lokasi) || lokasi,
    ttd: d.ttd.map((s, i) => { const o = (ttd[i] ?? {}) as Record<string, unknown>; return { role: s.role, jab: str(o.jab, 40, s.jab), nama: str(o.nama, 60) }; }),
    date: !fresh && typeof x.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : today,
    fill: { Frozen: f("Frozen"), Fishery: f("Fishery"), Chilled: f("Chilled"), Dry: f("Dry") },
  };
}
// Jumlah butir terjawab / semua butir untuk satu jenis suhu.
export const progress = (f: CklFill) => {
  const all = [...f.veh, ...f.sec.flat()];
  return { done: all.filter((a) => a.v).length, total: all.length };
};
// Nama file mengikuti arsip yang sudah ada: "20261018_BCP Inspeksi Penerimaan Barang (Frozen Poultry)".
export const CKL_JENIS: Record<Jenis, string> = { Frozen: "Frozen Poultry", Fishery: "Fishery Product", Chilled: "Fresh Raw", Dry: "Dry" };
export const cklName = (t: Jenis, date: string, site: string) => `${date.replace(/-/g, "")}_${site} Inspeksi Penerimaan Barang (${CKL_JENIS[t]})`;
