// Bentuk daftar gambar yang disinkronkan antar perangkat (state.img di draf) dan terjemahannya ke/dari isi IndexedDB.
// Satu kunci IndexedDB = satu entri: f = hash tiap file (urutan = urutan di daftar), m = data tambahan per file.
export type Meta = Record<string, unknown>;
export type ImgRef = { f: string[]; m: Meta[] };
export type ImgMap = Record<string, ImgRef | 0>; // 0 = sudah dihapus (tanda hapus, supaya penghapusan ikut tersinkron)

const HASH = /^[a-f0-9]{32}$/;
export const validRef = (r: unknown): r is ImgRef => {
  const o = r as ImgRef;
  return !!o && Array.isArray(o.f) && Array.isArray(o.m) && o.f.length > 0 && o.f.length <= 30 && o.f.length === o.m.length
    && o.f.every((h) => typeof h === "string" && HASH.test(h)) && o.m.every((x) => !!x && typeof x === "object" && !Array.isArray(x));
};

// Kunci IndexedDB yang ikut disinkronkan pada site dengan awalan ns ("" untuk BCP, "<site>|" untuk site lain).
// Gambar Laporan Harian (lap:) dan foto form Harian/Penerimaan Barang (tp:) khusus Site BCP.
export const isSyncKey = (k: string, ns: string) =>
  ns ? k.startsWith(`slot:${ns}`) || k === `${ns}foto` || k === `${ns}tfphotos`
    : k.startsWith("lap:") || k.startsWith("tp:") || k === "foto" || k === "tfphotos" || (k.startsWith("slot:") && !k.includes("|"));

type Rec = { f?: Blob; auto?: string; blob?: Blob; at?: number; adj?: unknown };
// Isi IndexedDB -> file + data tambahan. Bentuknya mengikuti yang ditulis photos.ts dan laporanStore.ts:
// daftar [{ f, adj }], kotak poster { f, auto }, gambar laporan { blob, at }, atau Blob polos (format lama).
export function encode(v: unknown): { blobs: Blob[]; metas: Meta[] } | null {
  const items = Array.isArray(v) ? (v as (Blob | Rec)[]) : [v as Blob | Rec];
  const blobs: Blob[] = [], metas: Meta[] = [];
  for (const x of items) {
    if (x instanceof Blob) { blobs.push(x); metas.push({}); continue; }
    const r = x as Rec | undefined, b = r?.blob ?? r?.f;
    if (!(b instanceof Blob)) return null;
    blobs.push(b);
    metas.push(JSON.parse(JSON.stringify({ at: r?.at, auto: r?.auto, adj: r?.adj })) as Meta);
  }
  return blobs.length ? { blobs, metas } : null;
}

// Foto Penerimaan Barang disimpan 24 jam sejak terakhir diubah (at); yang lebih lama tidak diambil lagi dari server.
export const TP_MS = 24 * 3600000;
export const stale = (k: string, r: ImgRef) => k.startsWith("tp:") && !(Date.now() - (Number(r.m[0]?.at) || 0) < TP_MS);

// File + data tambahan -> isi IndexedDB untuk kunci itu.
export function decode(key: string, files: File[], metas: Meta[]): unknown {
  const m = metas[0] ?? {};
  if (key.startsWith("lap:")) return { blob: files[0], at: Number(m.at) || Date.now() };
  if (key.startsWith("tp:")) return files.map((f, i) => ({ f, at: Number(metas[i]?.at) || 0, adj: metas[i]?.adj }));
  if (key.startsWith("slot:")) return { f: files[0], auto: typeof m.auto === "string" ? m.auto.slice(0, 120) : undefined };
  return files.map((f, i) => ({ f, adj: metas[i]?.adj }));
}
