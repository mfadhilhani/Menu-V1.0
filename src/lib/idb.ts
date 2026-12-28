// Penyimpanan gambar di browser (IndexedDB) supaya tidak hilang saat reload.
// Ada dua jenis kunci:
// - sementara (kolase, foto Gramasi): dihapus saat dibuka di hari kerja baru (lewat pukul 00.00) dan saat "Mulai baru";
// - foto poster bertanggal ("slot:...<tanggal>:..."): disimpan sampai tanggal + 7 hari (lib/days.ts), lalu dihapus;
// - tetap (awalan "logo:" = logo site, "lib:" = simpanan foto per nama menu, "lap:" = gambar Laporan Harian,
//   "ttd:" = tanda tangan Checklist Penerimaan, "tp:" = foto Penerimaan Barang, dihapus sendiri setelah 24 jam): tidak ikut dihapus.
import { oldSlot } from "./days";
import { workDay } from "./text";

const DAY_KEY = "__hari";
const KEEP = ["logo:", "lib:", "lap:", "ttd:", "tp:"];
const keep = (k: IDBValidKey) => k === DAY_KEY || (typeof k === "string" && KEEP.some((p) => k.startsWith(p)));
const DATED = /\d{4}-\d{2}-\d{2}:/;
const base = (k: string) => (k.startsWith("imgref:") ? k.slice(7) : k);
// Foto poster bertanggal yang masih dalam masa simpan: tidak ikut dihapus saat hari berganti.
const live = (k: string, today: string) => { const b = base(k); return b.startsWith("slot:") && DATED.test(b) && !oldSlot(b, today); };
let dbp: Promise<IDBDatabase> | null = null;

// Hapus semua kunci sementara dalam satu transaksi.
function clearTemp(st: IDBObjectStore, only?: (k: string) => boolean) {
  const rq = st.openKeyCursor();
  rq.onsuccess = () => {
    const c = rq.result;
    if (!c) return;
    if (!keep(c.key) && (!only || only(String(c.key)))) st.delete(c.key);
    c.continue();
  };
}
function sweep(d: IDBDatabase) {
  return new Promise<void>((res) => {
    try {
      const t = d.transaction("f", "readwrite"), st = t.objectStore("f"), today = workDay();
      const g = st.get(DAY_KEY);
      g.onsuccess = () => {
        const v = g.result as string | undefined;
        if (v && v < today) clearTemp(st, (k) => !live(k, today)); // foto dari hari kerja sebelumnya
        st.put(today, DAY_KEY);
      };
      t.oncomplete = () => res();
      t.onerror = () => res();
      t.onabort = () => res();
    } catch { res(); }
  });
}
const open = () =>
  dbp ??= new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open("tesfoodNext", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("f");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }).then(async (d) => { await sweep(d); return d; });
async function op<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  try {
    const d = await open();
    return await new Promise<T | undefined>((res) => {
      const t = d.transaction("f", mode);
      const rq = fn(t.objectStore("f"));
      t.oncomplete = () => res(rq ? (rq.result as T) : undefined);
      t.onerror = () => res(undefined);
      t.onabort = () => res(undefined);
    });
  } catch { return undefined; }
}
export const idbGet = <T,>(k: string) => op<T>("readonly", (s) => s.get(k) as IDBRequest<T>);
export const idbSet = (k: string, v: unknown) => op("readwrite", (s) => { s.put(v, k); });
export const idbDel = (k: string) => op("readwrite", (s) => { s.delete(k); });
// Menghapus foto sementara saja; logo site dan simpanan foto menu tetap ada.
// ns = awalan site pada kunci foto ("" untuk site bawaan, "<site>|" untuk site lain): hanya foto site itu yang dihapus.
// dt = "Mulai baru" untuk satu tanggal: foto poster tanggal lain tetap disimpan.
export const idbClear = (ns?: string, dt?: string) =>
  op("readwrite", (s) => {
    const site = ns === undefined ? () => true : ns ? (k: string) => k.includes(ns) : (k: string) => !k.includes("|");
    clearTemp(s, (k) => site(k) && !(dt && DATED.test(base(k)) && !base(k).includes(dt + ":")));
  });
export const idbKeys = async (prefix: string) =>
  ((await op<IDBValidKey[]>("readonly", (s) => s.getAllKeys())) || []).filter((k): k is string => typeof k === "string" && k.startsWith(prefix));
